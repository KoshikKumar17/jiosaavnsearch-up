// Two small guards for /api/*: an IP block list and a rate limit.
// Both are optional and controlled with environment variables (see README).

// Different hosts put the visitor's IP in different headers. We check the common ones.
export function getClientIp(request) {
  const h = request.headers
  return (
    h.get('cf-connecting-ip') || // Cloudflare
    h.get('x-nf-client-connection-ip') || // Netlify
    h.get('fly-client-ip') || // Fly.io
    h.get('x-real-ip') || // Vercel, nginx
    (h.get('x-forwarded-for') || '').split(',')[0].trim() || // Render, Railway, Koyeb and most proxies
    'unknown'
  )
}

// BLOCKED_IPS is a comma separated list. Examples:
//   203.0.113.5            one exact IPv4 address
//   198.51.100.            every address starting with that (note the trailing dot)
//   2a01:4f8:212:9d3:      a whole IPv6 /64 range (note the trailing colon)
export function isBlocked(ip, env) {
  const list = (env.BLOCKED_IPS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

  return list.some((entry) => ip === entry || ((entry.endsWith('.') || entry.endsWith(':')) && ip.startsWith(entry)))
}

// Fallback counter that lives in memory. It is per running instance, so on
// serverless hosts it is only a soft limit. On Cloudflare we use their rate limit binding instead.
const hits = new Map()

// Returns true if this visitor may continue, false if they sent too many requests.
export async function allowRequest(ip, env) {
  // Group IPv6 addresses by /64 so one person cannot dodge the limit by switching addresses.
  const key = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip

  if (env.RATE_LIMITER) {
    const { success } = await env.RATE_LIMITER.limit({ key })
    return success
  }

  const limit = env.RATE_LIMIT === undefined || env.RATE_LIMIT === '' ? 20 : Number(env.RATE_LIMIT)
  if (!(limit > 0)) return true // RATE_LIMIT=0 switches the limit off

  const now = Date.now()
  const hit = hits.get(key)
  if (hits.size > 5000) hits.clear() // keep memory small

  if (!hit || now - hit.start > 60_000) {
    hits.set(key, { count: 1, start: now })
    return true
  }
  hit.count += 1
  return hit.count <= limit
}
