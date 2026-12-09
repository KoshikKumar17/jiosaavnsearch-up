// Protection for /api.
// Layers, checked in this order for every /api request:
//
//   1. Ban        an IP that keeps hitting the limit is locked out for longer and longer.
//   2. Concurrent at most MAX_CONCURRENT requests of one IP being served at the same moment.
//   3. Burst      at most BURST_LIMIT requests in BURST_WINDOW seconds (smooths out floods).
//   4. Window     at most RATE_LIMIT requests in ANY rolling RATE_WINDOW seconds (the main rule).
//   5. Global     optional cap for all visitors together (RATE_LIMIT_GLOBAL).
//
// The window is a "sliding log": we remember the time of every allowed request and count the
// ones from the last window.
// A refused request is recorded in NO layer, so hammering does not extend
// the wait (but it does earn a "strike", see below).
//
// Honest limit: memory belongs to one running process. On a single server (VPS, Docker, Render,
// Railway, Koyeb...) the count is exact. On serverless hosts (Cloudflare Workers, Vercel, Netlify)
// many instances run side by side and each has its own memory, so the limit is best-effort there.

const DAY = 86_400_000
const MAX_ENTRIES = 50_000 // memory safety valve for each table below

// Reads a whole number from the settings. Anything that is not a clean number gives the
// default, so a typo like RATE_LIMIT=abc can never switch protection off by accident.
function wholeNumber(value, fallback) {
  const text = String(value ?? '').trim()
  return /^\d{1,9}$/.test(text) ? Number(text) : fallback
}

export function getRateConfig(env = {}) {
  return {
    limit: wholeNumber(env.RATE_LIMIT, 20), // 0 turns ALL of these guards off (only an explicit 0)
    windowMs: (wholeNumber(env.RATE_WINDOW, 60) || 60) * 1000,
    globalLimit: wholeNumber(env.RATE_LIMIT_GLOBAL, 0), // 0 = no global cap
    burstLimit: wholeNumber(env.BURST_LIMIT, 6), // 0 = no burst rule
    burstMs: (wholeNumber(env.BURST_WINDOW, 1) || 1) * 1000,
    maxConcurrent: wholeNumber(env.MAX_CONCURRENT, 6), // 0 = no cap
    strikeLimit: wholeNumber(env.ABUSE_STRIKES, 15), // refused requests before a ban. 0 = never ban
    banMs: (wholeNumber(env.BAN_SECONDS, 600) || 600) * 1000,
    maxUrlLength: wholeNumber(env.MAX_URL_LENGTH, 3000) || 3000
  }
}

// ---------- the tables (all in memory) ----------

const windows = new Map() // counter name -> { times: [ascending request times], windowMs }
const strikes = new Map() // visitor -> { count, resetAt }
const bans = new Map() // visitor -> { until, level, forgetAt }
const inflight = new Map() // visitor -> requests being served right now
let lastSweep = 0

function sweep(now) {
  for (const [name, entry] of windows) {
    const last = entry.times[entry.times.length - 1]
    if (last === undefined || last <= now - entry.windowMs) windows.delete(name)
  }
  for (const [key, entry] of strikes) if (entry.resetAt <= now) strikes.delete(key)
  for (const [key, entry] of bans) if (entry.forgetAt <= now) bans.delete(key)
}

function maybeSweep(now) {
  if (now - lastSweep < 30_000) return
  lastSweep = now
  if (windows.size + strikes.size + bans.size > 1000) sweep(now)
}

// ---------- sliding window ----------

// Looks at a counter WITHOUT recording. Returns commit() to record the request once every
// layer has agreed, so a request refused by any layer leaves no trace in the others.
function check(name, limit, windowMs, now) {
  let entry = windows.get(name)
  if (!entry && windows.size >= MAX_ENTRIES) {
    sweep(now)
    // Full of visitors who are all still active. We never evict anyone (that would reset their
    // count and be a bypass), so a newcomer waits until space frees up.
    if (windows.size >= MAX_ENTRIES) return { ok: false, busy: true, retryAfter: Math.ceil(windowMs / 1000) }
  }

  const times = entry ? entry.times : []
  let at = now
  if (times.length && at < times[times.length - 1]) at = times[times.length - 1] // clock stepped back

  const cutoff = at - windowMs
  let expired = 0
  while (expired < times.length && times[expired] <= cutoff) expired++
  if (expired) times.splice(0, expired)

  if (times.length >= limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((times[0] + windowMs - at) / 1000)) }
  }
  return {
    ok: true,
    remaining: limit - times.length - 1,
    commit() {
      if (!entry) windows.set(name, (entry = { times, windowMs }))
      times.push(at)
    }
  }
}

// ---------- strikes and bans ----------

// Every refused request is a strike. Enough strikes in a short time = a ban, and each repeat
// ban (within a day of the last one) lasts twice as long, up to 24 hours.
function addStrike(key, config, now) {
  if (!config.strikeLimit || key === 'unknown') return // never ban the shared "unknown" visitor

  let entry = strikes.get(key)
  if (!entry || entry.resetAt <= now) {
    if (!entry && strikes.size >= MAX_ENTRIES) {
      sweep(now)
      if (strikes.size >= MAX_ENTRIES) return
    }
    entry = { count: 0, resetAt: now + Math.max(5 * config.windowMs, 300_000) }
    strikes.set(key, entry)
  }

  if (++entry.count < config.strikeLimit) return
  strikes.delete(key)

  const previous = bans.get(key)
  if (!previous && bans.size >= MAX_ENTRIES) {
    sweep(now)
    if (bans.size >= MAX_ENTRIES) return
  }
  const level = previous && previous.forgetAt > now ? previous.level + 1 : 1
  const length = Math.min(config.banMs * 2 ** (level - 1), DAY)
  bans.set(key, { until: now + length, level, forgetAt: now + length + DAY })
}

function banSecondsLeft(key, now) {
  const ban = bans.get(key)
  return ban && ban.until > now ? Math.ceil((ban.until - now) / 1000) : 0
}

// ---------- concurrency ----------

function takeSlot(key, max) {
  if (max <= 0) return () => {}
  const running = inflight.get(key) || 0
  if (running >= max) return null

  inflight.set(key, running + 1)
  let released = false
  return () => {
    if (released) return
    released = true
    const left = (inflight.get(key) || 1) - 1
    if (left <= 0) inflight.delete(key)
    else inflight.set(key, left)
  }
}

// ---------- the one function app.js calls ----------

// client = { ip, key } from ip.js.
// Returns { ok, reason, retryAfter, limit, remaining, release }.
// ALWAYS call release() when the request is finished (app.js does it in a finally block).
export function guardApi(client, env = {}, now = Date.now()) {
  const config = getRateConfig(env)
  const nothing = () => {}
  if (config.limit === 0) return { ok: true, off: true, limit: 0, remaining: 0, retryAfter: 0, release: nothing }

  maybeSweep(now)
  const key = client.key
  const refuse = (reason, retryAfter, release = nothing) => {
    release()
    if (reason !== 'banned' && reason !== 'global' && reason !== 'busy') addStrike(key, config, now)
    return { ok: false, reason, retryAfter, limit: config.limit, remaining: 0, release: nothing }
  }

  const banned = banSecondsLeft(key, now)
  if (banned) return refuse('banned', banned)

  const release = takeSlot(key, config.maxConcurrent)
  if (!release) return refuse('concurrency', 1)

  const checks = []
  if (config.burstLimit > 0 && config.burstLimit < config.limit) {
    const burst = check('burst:' + key, config.burstLimit, config.burstMs, now)
    if (!burst.ok) return refuse('burst', burst.retryAfter, release)
    checks.push(burst)
  }

  const main = check('ip:' + key, config.limit, config.windowMs, now)
  if (!main.ok) return refuse(main.busy ? 'busy' : 'limit', main.retryAfter, release)
  checks.push(main)

  // The global cap is checked last, so a visitor already refused above cannot burn the shared budget.
  if (config.globalLimit > 0) {
    const all = check('global', config.globalLimit, config.windowMs, now)
    if (!all.ok) return refuse('global', all.retryAfter, release)
    checks.push(all)
  }

  for (const item of checks) item.commit() // every layer agreed: record the request everywhere
  return { ok: true, limit: config.limit, remaining: main.remaining, retryAfter: 0, release }
}
