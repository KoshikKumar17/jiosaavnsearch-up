// Entry file for Netlify. The "config" below makes this function answer every URL.

import '../../src/docs-node.js'
import { handle } from '../../src/app.js'

// Netlify tells us the visitor's IP in context.ip.
export default (request, context) =>
  handle(request, process.env, { ip: context?.ip, trust: 'netlify' })

export const config = { path: '/*' }
