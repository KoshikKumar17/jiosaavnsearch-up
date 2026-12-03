// Holds the docs page HTML. The HTML itself lives in docs.html (edit that file, nothing else).
//
// Each host loads docs.html in its own way and hands it over with setDocsHtml():
//   - Node, Vercel, Netlify, Docker, Render...  -> src/docs-node.js reads the file from disk
//   - Cloudflare Workers                        -> worker.js imports the file (wrangler bundles .html as text)

let docsHtml = ''

export const setDocsHtml = (html) => {
  docsHtml = html
}

export const getDocsHtml = () => docsHtml
