// Lets plain Node.js (http server, Vercel functions, Render, Railway, Koyeb, a VPS...)
// use our handle() function. It turns a Node request into a web Request and
// writes the web Response back.

// options.trust: which proxy header to believe (see src/ip.js). Plain servers leave it out and use TRUST_PROXY.
export function toNodeHandler(handle, options = {}) {
  return async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)

      const headers = new Headers()
      for (const [name, value] of Object.entries(req.headers)) {
        if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value)
      }

      const response = await handle(new Request(url, { method: req.method, headers }), process.env, {
        socketIp: req.socket?.remoteAddress, // the real connection address; headers are NOT used unless trusted
        trust: options.trust
      })

      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()))
    } catch (error) {
      console.error(error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: false, message: 'something went wrong' }))
    }
  }
}
