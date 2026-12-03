// The heart of the project: one function, handle(request, env), that takes a
// standard web Request and returns a standard web Response.
// Every host (Cloudflare, Vercel, Netlify, plain Node...) just passes requests in here.

import { allowRequest, getClientIp, isBlocked } from './protect.js'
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
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': request.headers.get('Access-Control-Request-Headers') || '*',
  'Access-Control-Max-Age': '86400'
})

// Build a JSON response. Add ?pretty to any URL to get indented JSON.
function jsonResponse(request, body, status = 200) {
  const pretty = new URL(request.url).searchParams.has('pretty')
  const headers = { 'Content-Type': 'application/json; charset=UTF-8', ...corsHeaders(request) }
  if (status === 200) headers['Cache-Control'] = 'public, s-maxage=300, stale-while-revalidate'
  return new Response(JSON.stringify(body, null, pretty ? 2 : undefined), { status, headers })
}

const htmlResponse = (request, html) =>
  new Response(html, { headers: { 'Content-Type': 'text/html; charset=UTF-8', ...corsHeaders(request) } })

const errorResponse = (request, status, message) => jsonResponse(request, { success: false, message }, status)

export async function handle(request, env) {
  env = env || (typeof process !== 'undefined' ? process.env : {})

  try {
    const url = new URL(request.url)
    const path = url.pathname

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
    if (path === '/new-docs') return Response.redirect(new URL('/docs', url), 301) // old link

    // API
    if (path.startsWith('/api/') || path === '/api') {
      const ip = getClientIp(request)

      if (isBlocked(ip, env)) {
        return new Response('IP Blocked. Ask https://koshik.pages.dev to unblock.', { status: 403 })
      }

      if (!(await allowRequest(ip, env))) {
        const response = errorResponse(request, 429, 'Too many requests. Try again in a minute.')
        response.headers.set('Retry-After', '60')
        return response
      }

      const found = findRoute(path)
      if (found) {
        const query = Object.fromEntries(url.searchParams)
        const data = await found.route.handler({ query, params: found.params })
        return jsonResponse(request, { success: true, data })
      }
    }

    return errorResponse(request, 404, 'route not found, check the docs at /docs')
  } catch (error) {
    if (error instanceof HttpError) return errorResponse(request, error.status, error.message)

    console.error(error)
    return errorResponse(request, 500, error?.message || 'something went wrong')
  }
}
