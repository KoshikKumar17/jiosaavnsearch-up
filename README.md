# jiosaavnsearch-up

A small, unofficial API for JioSaavn. You give it a search or an id, it asks JioSaavn, tidies up the reply and hands you clean JSON. Song results come with download links in five bitrates (12 to 320 kbps).

> **Note: This is a lightweight fork/clone of [jiosaavn-api](https://github.com/sumitkolhe/jiosaavn-api) by [@sumitkolhe](https://github.com/sumitkolhe).**

> **Read [disclaimer](https://github.com/KoshikKumar17/jiosaavnsearch-up#disclaimer) before using this API.**


This version has no framework, no build step and no packages to install. It is plain JavaScript and runs on Node 18 or newer, and on edge hosts like Cloudflare Workers.

It is not made by or connected to JioSaavn. Use it for learning and personal projects, and go easy on it.

## Run it

```bash
git clone <your repo url> jiosaavnsearch-up
cd jiosaavnsearch-up
npm start
```

Open http://localhost:3000. There is no `npm install` step because there is nothing to install.

To restart automatically while you edit code, use `npm run dev`.

## Endpoints

Everything is a GET request and everything comes back as JSON.

| Endpoint | What it does |
| --- | --- |
| `/api/search?query=` | Search songs, albums, artists and playlists at once |
| `/api/search/songs?query=` | Search songs |
| `/api/search/albums?query=` | Search albums |
| `/api/search/artists?query=` | Search artists |
| `/api/search/playlists?query=` | Search playlists |
| `/api/songs?ids=` or `?link=` | Songs by id (comma separated) or by JioSaavn link |
| `/api/songs/:id` | One song by id |
| `/api/songs/:id/suggestions` | Songs similar to a song |
| `/api/albums?id=` or `?link=` | An album with its songs |
| `/api/artists?id=` or `?link=` | An artist with top songs and albums |
| `/api/artists/:id` | Same as above, by id in the path |
| `/api/artists/:id/songs` | More songs by an artist |
| `/api/artists/:id/albums` | More albums by an artist |
| `/api/playlists?id=` or `?link=` | A playlist with its songs |

Paging and sorting options, where they apply:

- `page` starts at 0, `limit` defaults to 10 (search, suggestions).
- For playlist maximum is 1000, but you can always set a number of result by using `?limit=` at last
- Artists take `page`, `songCount`, `albumCount`, `sortBy` (`popularity`, `latest`, `alphabetical`) and `sortOrder` (`asc`, `desc`).
- Add `?pretty` to any URL to get indented JSON.

A good reply looks like `{ "success": true, "data": ... }`. A bad one looks like `{ "success": false, "message": "..." }` with a matching status code (400 for a missing or wrong parameter, 404 for nothing found, 429 for too many requests).

The full list with every parameter is on the `/docs` page of your running server. The `examples/` folder has a sample response for every endpoint.

### Cloudflare Workers

```bash
npx wrangler login
npx wrangler deploy
```

You can also connect the repo from the Cloudflare dashboard (Workers & Pages, then import a Git repository) and leave the build command empty.

Change the rate limit in the `[vars]` block of `wrangler.toml` (`RATE_LIMIT`, `RATE_WINDOW`). Set `BLOCKED_IPS` under Settings, Variables. On Workers the counters live in each instance's memory, so the limit is best-effort (see "How the rate limit works").

### Vercel

1. Import the repo on vercel.com. No build command or output directory is needed. Vercel runs the root `server.js` as the app.
2. Add the environment variable `TRUST_PROXY` = `vercel`, so the rate limit sees each visitor's own IP.

Or from the terminal:

```bash
npx vercel --prod
```

`vercel.json` only picks the Mumbai region (`bom1`). If your plan does not allow choosing a region, remove the `regions` line. There is no `api/` folder and no rewrite.

### Netlify

Import the repo on netlify.com. Leave the build command empty. `netlify.toml` already points to the functions folder and the `public` folder. From the terminal:

```bash
npx netlify deploy --prod
```

### Render

New, Web Service, pick the repo, then:

- Build command: `npm install`
- Start command: `npm start`

Or use the included `render.yaml` with New, Blueprint. Free instances go to sleep when nobody uses them, so the first request after a break is slow.

### Railway

New Project, Deploy from GitHub repo. Railway finds the Dockerfile and builds it. Then open Settings, Networking and generate a domain.

### Koyeb

Create a Service from GitHub. Choose the Dockerfile builder (or the buildpack, which runs `npm start`). The server listens on whatever `PORT` is set to and defaults to 3000, so make the exposed port match.

### Your own server (VPS)

With Node 18+ installed:

```bash
git clone <your repo url> jiosaavnsearch-up
cd jiosaavnsearch-up
npm install -g pm2
PORT=3000 pm2 start server.js --name jiosaavnsearch-up
pm2 save && pm2 startup
```

Or with Docker:

```bash
docker compose up -d --build
```

For a domain with HTTPS, put Caddy or nginx in front. With Caddy it is two lines:

```
api.example.com {
  reverse_proxy localhost:3000
}
```

Keep port 3000 closed to the outside world and let only the proxy reach it, and set `TRUST_PROXY=1`. Then the rate limit reads the visitor's IP from the end of `X-Forwarded-For`, the part your proxy wrote.

### Anything else

Fly.io works with the Dockerfile. Deno Deploy can run `worker.js`, which exports a standard `fetch` handler. If you use another framework, call `handle(request, env, { ip })` from `src/app.js`, where `ip` is the visitor's address as your framework reports it. It takes a normal web `Request` and returns a normal `Response`.

## Settings

All optional, set as environment variables on your host.

| Name | Default | What it does |
| --- | --- | --- |
| `PORT` | 3000 | Port for the Node server. Most hosts set it for you. |
| `RATE_LIMIT` | 20 | Requests per visitor in any rolling `RATE_WINDOW`, on `/api`. `0` turns ALL the guards below off. A typo falls back to 20, never to "off". |
| `RATE_WINDOW` | 60 | Window length in seconds. |
| `BURST_LIMIT` / `BURST_WINDOW` | 6 / 1 | At most this many requests per this many seconds. `BURST_LIMIT=0` turns it off. |
| `MAX_CONCURRENT` | 6 | Requests of one visitor being served at the same moment. `0` = no cap. |
| `ABUSE_STRIKES` | 15 | Refused requests (within 5 minutes) before a ban. `0` = never ban. |
| `BAN_SECONDS` | 600 | First ban length. Each repeat ban doubles it, up to 24 hours. |
| `RATE_LIMIT_GLOBAL` | 0 (off) | Extra cap for all visitors together. The only defence against someone rotating through many IPs. |
| `MAX_URL_LENGTH` | 3000 | Longer URLs get a 414. |
| `TRUST_PROXY` | none | How to find the real IP: `none`, a number of proxies (`1`), `cloudflare`, `fly` or `vercel`. |
| `IPV6_PREFIX` | 56 | IPv6 visitors are counted per block of this many bits. |
| `CACHE_TTL` | 300 | Seconds a CDN may cache answers. Keep 0: cached answers never reach the limiter. |
| `BLOCKED_IPS` | empty | Comma separated IPs to block on `/api`. A plain IP blocks that address. A prefix ending in `.` (IPv4) or `:` (IPv6) blocks the whole range, for example `198.51.100.` or `2a01:4f8:212:9d3:` |

## How the rate limit works

Everything is in memory: no database, no extra service, nothing to pay for. The guards cover `/api` only; the home page and docs are never limited.

For every `/api` request, in this order:

1. **Block list** (`BLOCKED_IPS`).
2. **Ban**: an IP that keeps getting refused is locked out for 10 minutes, then 20, 40... up to 24 hours.
3. **Concurrency cap**: no flooding with parallel requests.
4. **Burst limit**: no more than 10 per second.
5. **Rolling window**: never more than `RATE_LIMIT` in any `RATE_WINDOW` seconds. No fixed minute resets, so the "20 at 0:59 plus 20 at 1:01" trick fails.
6. **Global cap** (optional).

A refused request is not counted by any layer, so hammering does not lengthen the wait (it only earns strikes toward a ban).

Faking the IP does not work: `X-Forwarded-For`, `X-Real-IP` and friends are ignored unless `TRUST_PROXY` says a proxy you control writes them. With `TRUST_PROXY=1` only the right-most `X-Forwarded-For` entry (written by your proxy) is read. `::ffff:1.2.3.4` equals `1.2.3.4`, IPv6 spellings are normalised, and IPv6 is counted per `/56`. Open `/api/ip` to see which IP the server sees for you.

**What memory means:**

- On **one server** (VPS, Docker, Render, Railway, Koyeb) the limit is exact.
- On **Cloudflare Workers, Vercel and Netlify** many instances run side by side, each with its own memory. The limit is best-effort there: a visitor who lands on different instances gets more than the limit. Fixing that needs a shared store, which this version deliberately does not use.
- A restart clears all counters and bans.
- One person with hundreds of different real IPs gets the limit on each one. Set `RATE_LIMIT_GLOBAL` for that.
- Behind Cloudflare, firewall your server so only Cloudflare can reach it, or people can skip Cloudflare.

## How the code is laid out

```
server.js              starts a Node server (VPS, Docker, Vercel, Render, Railway, Koyeb)
worker.js              entry for Cloudflare Workers
netlify/functions/     entry for Netlify

src/
  app.js               the main handler: pages, routing, CORS, errors
  protect.js           IP block list (and the one import point for the guards)
  ip.js                finds the visitor's real IP and normalises it
  rate-limit.js        rate limit, burst limit, concurrency cap and bans (memory only)
  saavn.js             the one place that talks to JioSaavn
  format.js            turns JioSaavn's replies into our clean JSON
  des.js               decrypts the audio links (so we need no packages)
  utils.js             small helpers for reading query parameters
  routes/              one file per feature: songs, albums, artists, playlists, search
  pages/               the home page (home.js) and the docs page (docs.html)
  docs-node.js         loads docs.html from disk on Node-based hosts

examples/              sample responses for every endpoint (just documentation)
test/                  tests that run without internet
```

To read how an endpoint works, open its file in `src/routes/`. It is short and goes top to bottom: read the parameters, call JioSaavn, format the answer.

## Adding an endpoint

Add an object to one of the route files (or make a new file and add it to the list in `src/app.js`):

```js
{
  path: '/api/songs/:id/lyrics',
  handler: async ({ params, query }) => {
    const { data } = await callSaavn('lyrics.getLyrics', { lyrics_id: params.id })
    return data
  }
}
```

Whatever the handler returns ends up inside `data`. To send an error, `throw new HttpError(404, 'not found')`.


## Tests

```bash
npm test
```

The tests use a fake JioSaavn, so they run without internet and check every endpoint, the rate limit and the IP block.

## If requests fail on your host

If everything works locally but you get 502 or 504 errors once deployed, JioSaavn may be refusing that host's IP range. Try another region or another platform. Nothing in the code needs to change for that.

## License

MIT, see the [LICENSE](/LICENSE) file.

## Disclaimer

**Unofficial project. Not for piracy, use responsibly.** This project is not made, endorsed, sponsored by or connected to JioSaavn or any of their affiliates. "JioSaavn" and related names, logos and marks belong to their owners and are used only to describe what this software works with.

**Content and copyright.** This API does not host, store or own any music, images, lyrics or other media. All content comes from JioSaavn's servers and belongs to JioSaavn and its content owners, labels and artists.

**Your responsibility.** You are responsible for how you use this software and the data it returns. Follow JioSaavn's terms of service, copyright law and the laws of your country. Do not use it to pirate, resell or redistribute content, or to harm any service. Use it for learning and personal projects, and keep your request rate low.

**No warranty.** The software is provided "as is", without warranty of any kind, under the MIT license. It depends on an undocumented third-party service that can change or block access at any time, so it may stop working without notice. The authors are not liable for any damage, loss, legal claim or service ban that results from using it.

**Rate limits and blocking.** The public instance limits requests per IP and may block IPs that abuse it, without notice. There is no guarantee of availability or uptime.

**Privacy.** The server reads your IP address only to apply the rate limit and the block list. It keeps that in memory and does not store it in a database. Your hosting provider (for example Cloudflare, Vercel or Render) may keep its own logs under its own policy.

**Takedown.** If you are a rights holder and believe something here infringes your rights, either open an [issue](https://github.com/KoshikKumar17/jiosaavnsearch-up/issues) here or drop a message [here](https://koshik.pages.dev) and it will be reviewed promptly.
