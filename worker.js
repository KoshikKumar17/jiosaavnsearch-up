// Entry file for Cloudflare Workers. Deno Deploy can use it too,
// because it only uses the standard web "fetch" shape.

import { handle } from './src/app.js'
import { setDocsHtml } from './src/pages/docs.js'
import docsHtml from './src/pages/docs.html' // wrangler bundles .html files as plain text

setDocsHtml(docsHtml)

export default {
  // CF-Connecting-IP is set by Cloudflare itself, so it can be trusted here.
  fetch: (request, env) => handle(request, env, { trust: 'cloudflare' })
}
