// Guards for /api: an IP block list and the rate limit layers.
//
//   ip.js          works out the visitor's real IP (headers are only trusted when told to)
//   rate-limit.js  rate limit, burst limit, concurrency cap and repeat-offender bans (memory only)
//   protect.js     this file: the block list, plus one place that app.js imports from

import { canonicalIp, parseIp } from './ip.js'

export { getClient } from './ip.js'
export { guardApi, getRateConfig } from './rate-limit.js'

// BLOCKED_IPS is a comma separated list. Examples:
//   203.0.113.5            one exact IP (any way of writing an IPv6 address works)
//   198.51.100.            every address starting with that (note the trailing dot)
//   2a01:4f8:212:9d3:      a whole IPv6 /64 range (note the trailing colon)
//
// `ip` must be the canonical text from getClient(), so "::ffff:203.0.113.5" is blocked too.
export function isBlocked(ip, env = {}) {
  const list = String(env.BLOCKED_IPS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)

  return list.some((entry) => {
    if (entry.endsWith('.')) return ip.startsWith(entry)
    if (entry.endsWith(':')) {
      // write the prefix the same way canonical IPs are written: no leading zeros in a group
      const prefix = entry.split(':').map((group) => group.replace(/^0+(?=.)/, '')).join(':')
      return ip.startsWith(prefix)
    }
    const parsed = parseIp(entry)
    return parsed ? canonicalIp(parsed) === ip : false
  })
}
