// Entry file for Netlify. The "config" below makes this function answer every URL.

import '../../src/docs-node.js'
import { handle } from '../../src/app.js'

export default (request) => handle(request, process.env)

export const config = { path: '/*' }
