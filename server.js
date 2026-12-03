// Start the API as a normal Node.js server.
// Used by: your own computer, a VPS, Docker, Render, Railway, Koyeb and similar hosts.

import { createServer } from 'node:http'
import './src/docs-node.js'
import { handle } from './src/app.js'
import { toNodeHandler } from './src/node.js'

const port = process.env.PORT || 3000

createServer(toNodeHandler(handle)).listen(port, () => {
  console.log(`jiosaavnsearch-up is running on http://localhost:${port}`)
})
