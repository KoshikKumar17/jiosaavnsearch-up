// Works out WHO is calling, in a way a caller cannot fake.
//
// Two problems are solved here:
//
// 1. Which IP is the visitor's? Headers like X-Forwarded-For or CF-Connecting-IP are just
//    text that anyone can send. We only read a header when the host (or you, with TRUST_PROXY)
//    says a proxy we trust writes it. Otherwise we use the real network connection address.
//
// 2. One visitor must always get ONE counter. "::ffff:1.2.3.4" and "1.2.3.4", or
//    "2001:DB8::1" and "2001:0db8:0:0:0:0:0:1", are the same visitor, so every IP is turned
//    into one canonical text form before it is counted or compared with the block list.

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/

// Text -> { v: 4, p: [a, b, c, d] } or { v: 6, g: [8 numbers] } or null when it is not an IP.
export function parseIp(input) {
  if (typeof input !== 'string') return null
  let text = input.trim().toLowerCase()
  if (!text || text.length > 64) return null

  // "[2001:db8::1]:443" -> "2001:db8::1"
  const bracket = text.match(/^\[([^\]]+)\](?::\d+)?$/)
  if (bracket) text = bracket[1]

  // "1.2.3.4:5678" -> "1.2.3.4"
  const withPort = text.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/)
  if (withPort) text = withPort[1]

  // "fe80::1%eth0" -> "fe80::1"
  text = text.replace(/%.*$/, '')

  const v4 = parseV4(text)
  if (v4) return { v: 4, p: v4 }

  const groups = parseV6(text)
  if (!groups) return null

  // IPv4 written inside IPv6 ("::ffff:1.2.3.4") is the same visitor as plain IPv4.
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
    return { v: 4, p: [groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255] }
  }
  return { v: 6, g: groups }
}

function parseV4(text) {
  const match = text.match(IPV4)
  if (!match) return null
  const parts = match.slice(1).map((n) => parseInt(n, 10)) // decimal on purpose: "010" is 10, not octal
  return parts.every((n) => n <= 255) ? parts : null
}

function parseV6(text) {
  if (!text.includes(':') || /[^0-9a-f:.]/.test(text)) return null

  // An IPv4 tail ("::ffff:1.2.3.4") becomes two normal groups.
  const tail = text.match(/^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/)
  if (tail) {
    const v4 = parseV4(tail[2])
    if (!v4) return null
    text = tail[1] + ((v4[0] << 8) | v4[1]).toString(16) + ':' + ((v4[2] << 8) | v4[3]).toString(16)
  }

  const halves = text.split('::')
  if (halves.length > 2) return null

  const toGroups = (part) => (part === '' ? [] : part.split(':'))
  const head = toGroups(halves[0])
  const rest = halves.length === 2 ? toGroups(halves[1]) : []
  const all = [...head, ...rest]
  if (all.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null

  let groups
  if (halves.length === 2) {
    const missing = 8 - head.length - rest.length
    if (missing < 1) return null
    groups = [...head, ...Array(missing).fill('0'), ...rest]
  } else {
    groups = head
  }
  return groups.length === 8 ? groups.map((g) => parseInt(g, 16)) : null
}

// One canonical text per address.
//   IPv4: "203.0.113.5"
//   IPv6: all 8 groups, lower case, no leading zeros, no "::"  ->  "2001:db8:0:0:0:0:0:1"
export function canonicalIp(parsed) {
  if (!parsed) return 'unknown'
  return parsed.v === 4 ? parsed.p.join('.') : parsed.g.map((g) => g.toString(16)).join(':')
}

// The counter name for a visitor.
// IPv4: the address itself. IPv6: only the first `prefix` bits, because one person usually
// owns a whole /64 (or even a /56) and could otherwise hop between billions of addresses.
export function counterKey(parsed, prefix = 56) {
  if (!parsed) return 'unknown'
  if (parsed.v === 4) return canonicalIp(parsed)

  const groups = parsed.g.map((g, i) => {
    const bits = prefix - i * 16
    if (bits >= 16) return g
    if (bits <= 0) return 0
    return g & ((0xffff << (16 - bits)) & 0xffff)
  })
  return canonicalIp({ v: 6, g: groups }) + '/' + prefix
}

export function ipv6Prefix(env) {
  const raw = String(env?.IPV6_PREFIX ?? '').trim()
  if (!/^\d+$/.test(raw)) return 56
  const bits = Number(raw)
  return bits >= 16 && bits <= 128 ? bits : 56
}

// Which header can we believe? Decided by TRUST_PROXY (or by the entry file for known hosts).
//
//   none (default)  ignore every header, use the real connection address.
//   1, 2, 3 ...     number of reverse proxies in front of the app (Caddy, nginx, a load balancer).
//                   Reads X-Forwarded-For counting from the RIGHT, because every proxy adds the
//                   address it saw at the end. Anything a visitor writes sits on the left and is ignored.
//   cloudflare      CF-Connecting-IP   (Cloudflare Workers, or Cloudflare in front of your server)
//   fly             Fly-Client-IP      (Fly.io)
//   vercel          set by the Vercel entry file
//   netlify         set by the Netlify entry file
function pickRawIp(request, mode, socketIp) {
  const headers = request.headers

  if (mode === 'cloudflare') return headers.get('cf-connecting-ip')
  if (mode === 'fly') return headers.get('fly-client-ip')
  if (mode === 'netlify') return headers.get('x-nf-client-connection-ip')
  if (mode === 'vercel') {
    return headers.get('x-vercel-forwarded-for') || headers.get('x-real-ip') || (headers.get('x-forwarded-for') || '').split(',')[0]
  }

  if (/^[1-9]\d{0,1}$/.test(mode)) {
    const hops = Number(mode)
    const chain = (headers.get('x-forwarded-for') || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
    // Fewer entries than proxies means the request did not come through them: do not trust the header.
    return chain.length >= hops ? chain[chain.length - hops] : socketIp
  }

  return socketIp // "none", or anything we do not recognise: the safe choice
}

// ctx (set by our own entry files, never by the visitor):
//   ctx.ip        an IP the host already gave us in a trusted way (e.g. Netlify's context.ip)
//   ctx.trust     which header to trust, same words as TRUST_PROXY
//   ctx.socketIp  the raw connection address (plain Node servers)
// Returns { ip, key } where ip is canonical and key is the name of the counter.
export function getClient(request, env = {}, ctx = {}) {
  const mode = String(ctx.trust ?? env.TRUST_PROXY ?? 'none').trim().toLowerCase()
  const raw = ctx.ip || pickRawIp(request, mode, ctx.socketIp)
  const parsed = parseIp(raw || '')
  return { ip: canonicalIp(parsed), key: counterKey(parsed, ipv6Prefix(env)) }
}
