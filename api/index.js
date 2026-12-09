// Entry file for Vercel. vercel.json sends every URL here.

import '../src/docs-node.js'
import { handle } from '../src/app.js'
import { toNodeHandler } from '../src/node.js'

export default toNodeHandler(handle, { trust: 'vercel' })
