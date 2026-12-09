import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canonicalIp, getClient, parseIp } from '../src/ip.js'
import { guardApi } from '../src/rate-limit.js'

// Only the layer under test is switched on; the others are set to 0 (off).
const base = { RATE_LIMIT: '20', BURST_LIMIT: '0', MAX_CONCURRENT: '0', ABUSE_STRIKES: '0' }
let n = 0
const visitor = () => ({ ip: '192.0.2.1', key: 'test-visitor-' + ++n })
// one request at time t (ms); the "at the same time" slot is freed right away
const hit = (client, env, t) => {
  const r = guardApi(client, env, t)
  r.release()
  return r
}

test('sliding window: never more than the limit in ANY rolling window', () => {
  const v = visitor()
  for (let i = 0; i < 20; i++) assert.equal(hit(v, base, 59_000 + i).ok, true)
  // the "20 more at second 61" fixed-window trick is refused
  for (let i = 0; i < 20; i++) assert.equal(hit(v, base, 61_000 + i).ok, false)
  // allowed again only once the first ones are 60s old
  assert.equal(hit(v, base, 59_000 + 60_000).ok, true)
})

test('refused requests are not recorded, so they do not extend the wait', () => {
  const v = visitor()
  const env = { ...base, RATE_LIMIT: '1' }
  assert.equal(hit(v, env, 0).ok, true)
  for (let t = 1000; t < 59_000; t += 1000) assert.equal(hit(v, env, t).ok, false)
  const late = hit(v, env, 60_001)
  assert.equal(late.ok, true)
})

test('retryAfter tells how long until the oldest request ages out', () => {
  const v = visitor()
  const env = { ...base, RATE_LIMIT: '1' }
  hit(v, env, 0)
  assert.equal(hit(v, env, 20_000).retryAfter, 40)
})

test('exactly the limit passes when many requests arrive at once', () => {
  const v = visitor()
  const results = Array.from({ length: 100 }, () => hit(v, base, 5))
  assert.equal(results.filter((r) => r.ok).length, 20)
})

test('burst rule: no more than BURST_LIMIT per BURST_WINDOW, and refusals cost nothing else', () => {
  const v = visitor()
  const env = { ...base, BURST_LIMIT: '2', BURST_WINDOW: '1' }
  let allowed = 0
  for (let second = 0; second < 15; second++) {
    for (let i = 0; i < 3; i++) if (hit(v, env, second * 1000 + 1 + i).ok) allowed++
  }
  // 2 per second would be 30, but the 20 per minute window stops it at exactly 20:
  // burst-refused requests were not counted against it
  assert.equal(allowed, 20)
})

test('concurrency cap: only N requests of one visitor at the same time', () => {
  const v = visitor()
  const env = { ...base, MAX_CONCURRENT: '2', RATE_LIMIT: '100' }
  const a = guardApi(v, env, 1)
  const b = guardApi(v, env, 2)
  const c = guardApi(v, env, 3)
  assert.equal(a.ok && b.ok, true)
  assert.equal(c.ok, false)
  assert.equal(c.reason, 'concurrency')
  a.release()
  a.release() // releasing twice must not free two slots
  const d = guardApi(v, env, 4)
  assert.equal(d.ok, true)
  assert.equal(guardApi(v, env, 5).ok, false)
  b.release()
  d.release()
})

test('repeat offenders are banned, and each ban is twice as long', () => {
  const v = visitor()
  const env = { ...base, RATE_LIMIT: '2', ABUSE_STRIKES: '5', BAN_SECONDS: '100' }
  const offend = (t0) => {
    hit(v, env, t0)
    hit(v, env, t0 + 1)
    for (let i = 0; i < 5; i++) assert.equal(hit(v, env, t0 + 10 + i).reason, 'limit') // 5 strikes
  }
  offend(0)
  const banned = hit(v, env, 1000)
  assert.equal(banned.reason, 'banned')
  assert.equal(banned.retryAfter, 100)
  assert.equal(hit(v, env, 100_000).reason, 'banned') // still inside the first ban

  offend(101_000) // ban over, the visitor is back and offends again
  const second = hit(v, env, 102_000)
  assert.equal(second.reason, 'banned')
  assert.equal(second.retryAfter, 200) // 200 s this time, double
  assert.equal(hit(v, env, 101_015 + 200_000).ok, true) // and it does end
})

test('banned requests add no strikes, other visitors are unaffected', () => {
  const bad = visitor()
  const good = visitor()
  const env = { ...base, RATE_LIMIT: '1', ABUSE_STRIKES: '3', BAN_SECONDS: '60' }
  hit(bad, env, 0)
  for (let i = 0; i < 3; i++) hit(bad, env, 10 + i)
  assert.equal(hit(bad, env, 50).reason, 'banned')
  assert.equal(hit(good, env, 50).ok, true)
})

test('the shared "unknown" visitor is never banned', () => {
  const env = { ...base, RATE_LIMIT: '1', ABUSE_STRIKES: '2', BAN_SECONDS: '60' }
  const unknown = { ip: 'unknown', key: 'unknown' }
  for (let i = 0; i < 10; i++) hit(unknown, env, 1000 + i)
  assert.equal(hit(unknown, env, 1000 + 61_000).ok, true) // only the plain window applied
})

test('global cap stops many different visitors together', () => {
  const env = { ...base, RATE_LIMIT: '5', RATE_LIMIT_GLOBAL: '8' }
  let allowed = 0
  for (let i = 0; i < 30; i++) if (hit(visitor(), env, 100).ok) allowed++
  assert.equal(allowed, 8)
  const refused = hit(visitor(), env, 100)
  assert.equal(refused.reason, 'global')
})

test('RATE_LIMIT=0 switches every guard off', () => {
  const v = visitor()
  for (let i = 0; i < 100; i++) assert.equal(guardApi(v, { RATE_LIMIT: '0' }, 1).ok, true)
})

test('IP spellings collapse to one visitor', () => {
  const same = ['2001:db8::1', '2001:DB8:0:0:0:0:0:1', '[2001:db8::1]:443', '2001:db8::1%eth0']
  assert.equal(new Set(same.map((ip) => canonicalIp(parseIp(ip)))).size, 1)
  assert.equal(canonicalIp(parseIp('::ffff:1.2.3.4')), '1.2.3.4')
  assert.equal(canonicalIp(parseIp('1.2.3.4:80')), '1.2.3.4')
  assert.equal(canonicalIp(parseIp('001.002.003.004')), '1.2.3.4')
  assert.equal(parseIp('not an ip'), null)
  assert.equal(parseIp('1.2.3.999'), null)
})

test('IPv6 addresses in the same /56 share a counter', () => {
  const key = (ip) => getClient(new Request('http://x'), {}, { ip }).key
  assert.equal(key('2001:db8:1:ab::1'), key('2001:db8:1:ff:aaaa::9'))
  assert.notEqual(key('2001:db8:1:ab::1'), key('2001:db8:2:ab::1'))
  assert.equal(getClient(new Request('http://x'), { IPV6_PREFIX: '64' }, { ip: '2001:db8:1:ab::1' }).key, '2001:db8:1:ab:0:0:0:0/64')
})
