// Start the API as a normal Node.js server.
// Used by: your own computer, a VPS, Docker, Render, Railway, Koyeb and similar hosts.

import { createServer } from 'node:http'
import './src/docs-node.js'
import { handle } from './src/app.js'
import { toNodeHandler } from './src/node.js'

const port = process.env.PORT || 3000

// Tight limits so slow or oversized connections cannot tie up the server
// (Node's defaults wait for minutes).
const server = createServer(
  {
    maxHeaderSize: 8192, // bytes of headers
    headersTimeout: 10_000, // ms to send all headers
    requestTimeout: 15_000, // ms to send the whole request
    keepAliveTimeout: 5_000
  },
  toNodeHandler(handle)
)

server.listen(port, () => {
  console.log(`jiosaavnsearch-up is running on http://localhost:${port}`)
})
