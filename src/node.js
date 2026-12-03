// Lets plain Node.js (http server, Vercel functions, Render, Railway, Koyeb, a VPS...)
// use our handle() function. It turns a Node request into a web Request and
// writes the web Response back.

export function toNodeHandler(handle) {
  return async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)

      const headers = new Headers()
      for (const [name, value] of Object.entries(req.headers)) {
        if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value)
      }

      // If no proxy told us the visitor's IP, use the connection's own address.
      if (!headers.has('x-forwarded-for') && !headers.has('x-real-ip') && req.socket?.remoteAddress) {
        headers.set('x-real-ip', req.socket.remoteAddress.replace(/^::ffff:/, ''))
      }

      const response = await handle(new Request(url, { method: req.method, headers }), process.env)

      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()))
    } catch (error) {
      console.error(error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: false, message: 'something went wrong' }))
    }
  }
}
