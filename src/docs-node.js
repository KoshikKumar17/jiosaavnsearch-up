// Loads src/pages/docs.html from disk for every host that runs real Node.js
// (plain Node, Docker, Render, Railway, Vercel, Netlify...).
// Just import this file once in the entry file: it does its work on import.
//
// Keep the readFileSync(new URL(..., import.meta.url)) shape exactly as it is:
// Vercel and Netlify spot it and copy docs.html into the deployed function.

import { readFileSync } from 'node:fs'
import { setDocsHtml } from './pages/docs.js'

setDocsHtml(readFileSync(new URL('./pages/docs.html', import.meta.url), 'utf8'))
