// The heart of the project: one function, handle(request, env), that takes a
// standard web Request and returns a standard web Response.
// Every host (Cloudflare, Vercel, Netlify, plain Node...) just passes requests in here.

import { getClient, getRateConfig, guardApi, isBlocked } from './protect.js'
import { HttpError } from './utils.js'
import { albumRoutes } from './routes/albums.js'
import { artistRoutes } from './routes/artists.js'
import { playlistRoutes } from './routes/playlists.js'
import { searchRoutes } from './routes/search.js'
import { songRoutes } from './routes/songs.js'
import { getDocsHtml } from './pages/docs.js'
import { homeHtml } from './pages/home.js'

// All API routes in one list. To add an endpoint, add it to a file in ./routes.
const routes = [...searchRoutes, ...songRoutes, ...albumRoutes, ...artistRoutes, ...playlistRoutes].map((route) => ({
  ...route,
  names: [...route.path.matchAll(/:(\w+)/g)].map((match) => match[1]),
  regex: new RegExp('^' + route.path.replace(/:\w+/g, '([^/]+)') + '/?$')
}))

// Find the route that matches a path like /api/songs/abc123
function findRoute(pathname) {
  for (const route of routes) {
    const match = pathname.match(route.regex)
    if (!match) continue

    const params = {}
    route.names.forEach((name, index) => {
      try {
        params[name] = decodeURIComponent(match[index + 1])
      } catch {
        params[name] = match[index + 1]
      }
    })
    return { route, params }
  }
  return null
}

const corsHeaders = (request) => ({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': request.headers.get('Access-Control-Request-Headers') || '*',
  'Access-Control-Max-Age': '86400'
})

// Build a JSON response. Add ?pretty to any URL to get indented JSON.
// Caching is on (300 seconds) by default (CACHE_TTL=300). A cache in front of us (Vercel, Netlify, a CDN)
// would answer repeated URLs without ever running this code, so those requests would not be
// counted and blocked IPs would still get answers. Set CACHE_TTL=0 only if you don't want that.
const cacheControl = (env) => {
  const ttl = /^\d{1,7}$/.test(String(env.CACHE_TTL ?? '').trim()) ? Number(env.CACHE_TTL) : 300
  return ttl > 0 ? `public, s-maxage=${ttl}, stale-while-revalidate` : 'no-store'
}

function jsonResponse(request, body, status = 200, cache = 'no-store') {
  const pretty = new URL(request.url).searchParams.has('pretty')
  const headers = { 'Content-Type': 'application/json; charset=UTF-8', 'Cache-Control': cache, ...corsHeaders(request) }
  return new Response(JSON.stringify(body, null, pretty ? 2 : undefined), { status, headers })
}

const htmlResponse = (request, html) =>
  new Response(html, { headers: { 'Content-Type': 'text/html; charset=UTF-8', ...corsHeaders(request) } })

const errorResponse = (request, status, message) => jsonResponse(request, { success: false, message }, status)

const REFUSALS = {
  banned: (r) => [429, `Blocked for repeated abuse. Try again in ${r.retryAfter} seconds.`],
  concurrency: () => [429, 'Too many requests at the same time. Wait for your current ones to finish.'],
  burst: (r) => [429, `Too many requests too fast. Try again in ${r.retryAfter} seconds.`],
  limit: (r) => [429, `Too many requests. Try again in ${r.retryAfter} seconds.`],
  global: (r) => [503, `The server is busy. Try again in ${r.retryAfter} seconds.`],
  busy: (r) => [503, `The server is busy. Try again in ${r.retryAfter} seconds.`]
}

// `ctx` is filled in by our own entry files (worker.js, server.js...), never by the visitor:
//   ctx.ip, ctx.trust, ctx.socketIp   how to find the real IP (see src/ip.js)
//
// The guards (block list, rate limit...) protect /api only.
// Every route that talks to JioSaavn lives under /api.
export async function handle(request, env, ctx = {}) {
  env = env || (typeof process !== 'undefined' ? process.env : {})
  let release = () => {}

  try {
    const url = new URL(request.url)
    const path = url.pathname
    const isApi = path === '/api' || path.startsWith('/api/')
    let client
    let rate

    if (isApi) {
      client = getClient(request, env, ctx)

      // 1. Block list.
      if (isBlocked(client.ip, env)) {
        return errorResponse(request, 403, 'IP Blocked. Ask https://koshik.pages.dev to unblock.')
      }

      // 2. Rate limit and friends. This runs before anything else on /api, so every request
      //    counts: any method, any path under /api, even unknown ones and preflights.
      rate = guardApi(client, env)
      release = rate.release
      if (!rate.ok) {
        const [status, message] = REFUSALS[rate.reason](rate)
        const response = errorResponse(request, status, message)
        response.headers.set('Retry-After', String(rate.retryAfter))
        response.headers.set('X-RateLimit-Limit', String(rate.limit))
        response.headers.set('X-RateLimit-Remaining', '0')
        return response
      }

      // 3. Refuse absurdly long URLs (they can only be junk or an attack).
      if (request.url.length > getRateConfig(env).maxUrlLength) return errorResponse(request, 414, 'URL is too long')
    }

    const response = await route(request, env, url, path, client)
    if (rate && !rate.off) {
      response.headers.set('X-RateLimit-Limit', String(rate.limit))
      response.headers.set('X-RateLimit-Remaining', String(rate.remaining))
    }
    return response
  } catch (error) {
    if (error instanceof HttpError) return errorResponse(request, error.status, error.message)

    console.error(error)
    return errorResponse(request, 500, error?.message || 'something went wrong')
  } finally {
    release() // frees this visitor's "at the same time" slot
  }
}

// Everything after the guards: pages and API routes.
async function route(request, env, url, path, client) {
  // Browsers ask permission first (a "preflight") when a website calls our API.
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) })

  if (request.method !== 'GET' && request.method !== 'HEAD') return errorResponse(request, 404, 'route not found')

  // Web pages
  if (path === '/') return htmlResponse(request, homeHtml)
  if (path === '/docs') {
    const docsHtml = getDocsHtml()
    if (!docsHtml) return errorResponse(request, 500, 'docs page is not loaded on this host')
    return htmlResponse(request, docsHtml)
  }
  // (not Response.redirect: its headers cannot be changed, and we add rate limit headers)
  if (path === '/new-docs') return new Response(null, { status: 301, headers: { Location: new URL('/docs', url).href } })

  // Shows the IP and counter this server sees for you. Handy to check TRUST_PROXY is right.
  if (path === '/api/ip') return jsonResponse(request, { success: true, data: { ip: client.ip, counter: client.key } })

  if (path.startsWith('/api/') || path === '/api') {
    const found = findRoute(path)
    if (found) {
      const query = Object.fromEntries(url.searchParams)
      const data = await found.route.handler({ query, params: found.params })
      return jsonResponse(request, { success: true, data }, 200, cacheControl(env))
    }
  }

  return errorResponse(request, 404, 'route not found, check the docs at /docs')
}
