import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import '../src/docs-node.js'
import { handle } from '../src/app.js'
import { installFakeSaavn } from './fixtures.js'

let saavn
beforeEach(() => {
  saavn = installFakeSaavn()
})
afterEach(() => saavn.restore())

// helper: call the API like a browser would
const get = async (path, { env = { RATE_LIMIT: '0' }, headers = {} } = {}) => {
  const response = await handle(new Request('http://localhost' + path, { headers }), env)
  const text = await response.text()
  let body = text
  try {
    body = JSON.parse(text)
  } catch {}
  return { status: response.status, body, response }
}

// ---------- songs ----------
test('GET /api/songs?ids= returns songs with image + download links', async () => {
  const { status, body } = await get('/api/songs?ids=3IoDK8qI')
  assert.equal(status, 200)
  assert.equal(body.success, true)
  const song = body.data[0]
  assert.equal(song.name, 'Sample Song')
  assert.equal(song.duration, 204)
  assert.equal(song.hasLyrics, true)
  assert.deepEqual(song.image.map((i) => i.quality), ['50x50', '150x150', '500x500'])
  assert.ok(song.image[0].url.startsWith('https://'))
  assert.deepEqual(song.downloadUrl.map((d) => d.quality), ['12kbps', '48kbps', '96kbps', '160kbps', '320kbps'])
  assert.equal(song.downloadUrl[4].url, 'https://aac.saavncdn.com/123/sample-song-id_320.mp4')
  assert.equal(song.artists.primary[0].name, 'Sample Artist')
  assert.equal(saavn.calls[0].params.pids, '3IoDK8qI')
})

test('GET /api/songs?link= pulls the token out of the link', async () => {
  const { status } = await get('/api/songs?link=' + encodeURIComponent('https://www.jiosaavn.com/song/houdini/OgwhbhtDRwM'))
  assert.equal(status, 200)
  assert.equal(saavn.calls[0].params.token, 'OgwhbhtDRwM')
  assert.equal(saavn.calls[0].params.type, 'song')
})

test('GET /api/songs without ids or link is a 400', async () => {
  const { status, body } = await get('/api/songs')
  assert.equal(status, 400)
  assert.equal(body.success, false)
  assert.equal(body.message, 'Either song IDs or link is required')
})

test('GET /api/songs/:id works and a missing song is a 404', async () => {
  assert.equal((await get('/api/songs/3IoDK8qI')).status, 200)
  saavn.restore()
  saavn = installFakeSaavn({ 'song.getDetails': () => ({ songs: [] }) })
  const { status, body } = await get('/api/songs/nope')
  assert.equal(status, 404)
  assert.equal(body.message, 'song not found')
})

test('GET /api/songs/:id/suggestions makes a station, then asks it for songs', async () => {
  const { status, body } = await get('/api/songs/3IoDK8qI/suggestions?limit=1')
  assert.equal(status, 200)
  assert.equal(body.data.length, 1)
  assert.equal(body.data[0].name, 'Second Sample Song')
  assert.equal(saavn.calls[0].method, 'webradio.createEntityStation')
  assert.equal(saavn.calls[0].params.ctx, 'android')
  assert.equal(saavn.calls[1].params.stationid, 'station-1')
  assert.equal(saavn.calls[1].params.k, '1')
})

// ---------- albums ----------
test('GET /api/albums by id and by link', async () => {
  const byId = await get('/api/albums?id=23241654')
  assert.equal(byId.status, 200)
  assert.equal(byId.body.data.name, 'Sample Album')
  assert.equal(byId.body.data.songCount, 2)
  assert.equal(byId.body.data.songs.length, 2)
  assert.equal(saavn.calls[0].params.albumid, '23241654')

  await get('/api/albums?link=' + encodeURIComponent('https://www.jiosaavn.com/album/future-nostalgia/ITIyo-GDr7A_'))
  assert.equal(saavn.calls[1].params.token, 'ITIyo-GDr7A_')

  assert.equal((await get('/api/albums')).status, 400)
})

// ---------- artists ----------
test('GET /api/artists/:id uses the documented defaults', async () => {
  const { status, body } = await get('/api/artists/1274170')
  assert.equal(status, 200)
  assert.equal(body.data.name, 'Sample Artist')
  assert.equal(body.data.followerCount, 1500000)
  assert.equal(body.data.bio[0].text, 'A sample bio.')
  assert.equal(body.data.similarArtists[0].languages.english, 'English')
  const { artistId, n_song, n_album, page, sort_order, category } = saavn.calls[0].params
  assert.deepEqual(
    { artistId, n_song, n_album, page, sort_order, category },
    { artistId: '1274170', n_song: '10', n_album: '10', page: '0', sort_order: 'asc', category: 'popularity' }
  )
})

test('GET /api/artists by id, by link, and validation', async () => {
  assert.equal((await get('/api/artists?id=1274170&sortBy=latest&sortOrder=desc')).status, 200)
  assert.equal(saavn.calls[0].params.category, 'latest')
  assert.equal(saavn.calls[0].params.sort_order, 'desc')

  await get('/api/artists?link=' + encodeURIComponent('https://www.jiosaavn.com/artist/dua-lipa-songs/r-OWIKgpX2I_'))
  assert.equal(saavn.calls[1].params.token, 'r-OWIKgpX2I_')
  assert.equal(saavn.calls[1].params.type, 'artist')

  assert.equal((await get('/api/artists')).status, 400)
  assert.equal((await get('/api/artists?id=1&sortBy=banana')).status, 400)
  assert.equal((await get('/api/artists?id=1&page=abc')).status, 400)
})

test('GET /api/artists/:id/songs and /albums', async () => {
  const songs = await get('/api/artists/1274170/songs')
  assert.equal(songs.body.data.total, 1)
  assert.equal(songs.body.data.songs[0].name, 'Sample Song')
  assert.equal(saavn.calls[0].params.sort_order, 'desc')

  const albums = await get('/api/artists/1274170/albums?page=2')
  assert.equal(albums.body.data.albums[0].name, 'Sample Album')
  assert.equal(saavn.calls[1].params.page, '2')
})

// ---------- playlists ----------
test('GET /api/playlists by id and by link', async () => {
  const byId = await get('/api/playlists?id=82914609&limit=2')
  assert.equal(byId.status, 200)
  assert.equal(byId.body.data.songs.length, 2) // sliced to the limit
  assert.equal(byId.body.data.songCount, 3)
  assert.equal(saavn.calls[0].params.n, '2')

  await get('/api/playlists?link=' + encodeURIComponent('https://www.jiosaavn.com/featured/its-indie-english/AMoxtXyKHoU_'))
  assert.equal(saavn.calls[1].params.token, 'AMoxtXyKHoU_')
  assert.equal(saavn.calls[1].params.type, 'playlist')

  assert.equal((await get('/api/playlists')).status, 400)
})

// ---------- search ----------
test('GET /api/search', async () => {
  const { status, body } = await get('/api/search?query=sample')
  assert.equal(status, 200)
  assert.equal(body.data.songs.results[0].title, 'Sample Song')
  assert.equal(body.data.topQuery.position, 1)
  assert.equal(body.data.playlists.position, 5)
  assert.equal(saavn.calls[0].params.query, 'sample')
  assert.equal((await get('/api/search')).status, 400)
})

test('GET /api/search/songs|albums|artists|playlists', async () => {
  const songs = await get('/api/search/songs?query=x&page=1&limit=1')
  assert.equal(songs.body.data.total, 2)
  assert.equal(songs.body.data.results.length, 1)
  assert.deepEqual([saavn.calls[0].params.q, saavn.calls[0].params.p, saavn.calls[0].params.n], ['x', '1', '1'])

  const albums = await get('/api/search/albums?query=x')
  assert.equal(albums.body.data.total, 1)
  assert.equal(albums.body.data.results[0].artists.primary[0].name, 'Sample Artist')

  const artists = await get('/api/search/artists?query=x')
  assert.equal(artists.body.data.results[0].name, 'Sample Artist')
  assert.equal(artists.body.data.results[0].url.startsWith('https://www.jiosaavn.com/artist/'), true)

  const playlists = await get('/api/search/playlists?query=x')
  assert.equal(playlists.body.data.results[0].songCount, 3)
})

// ---------- pages, errors, extras ----------
test('home page and docs page', async () => {
  const home = await get('/')
  assert.equal(home.status, 200)
  assert.match(home.body, /jiosaavn/)
  const docs = await get('/docs')
  assert.equal(docs.status, 200)
  assert.match(docs.body, /jiosaavnsearch-up/)
  const old = await get('/new-docs')
  assert.equal(old.status, 301)
  assert.equal((await get('/swagger')).status, 404)
})

test('unknown routes are a JSON 404', async () => {
  const { status, body } = await get('/api/nothing')
  assert.equal(status, 404)
  assert.equal(body.success, false)
})

test('CORS headers, preflight and ?pretty', async () => {
  const { response } = await get('/api/search?query=x')
  assert.equal(response.headers.get('access-control-allow-origin'), '*')
  const preflight = await handle(new Request('http://localhost/api/songs', { method: 'OPTIONS' }), {})
  assert.equal(preflight.status, 204)
  const pretty = await get('/api/songs/abc?pretty')
  assert.ok(typeof pretty.body === 'object')
  const raw = await (await handle(new Request('http://localhost/api/songs/abc?pretty'), { RATE_LIMIT: '0' })).text()
  assert.match(raw, /\n {2}"success"/)
})

// helper: pretend we sit behind one proxy that adds the visitor's IP at the END of X-Forwarded-For
const behindProxy = { TRUST_PROXY: '1' }

test('BLOCKED_IPS blocks exact IPs and prefixes on /api (pages stay open)', async () => {
  const env = { ...behindProxy, BLOCKED_IPS: '203.0.113.5, 198.51.100., 2a01:4f8:212:9d3:, 2001:db8::7', RATE_LIMIT: '0' }
  const blocked = (ip, path = '/api/search?query=x') => get(path, { env, headers: { 'x-forwarded-for': ip } })
  assert.equal((await blocked('203.0.113.5')).status, 403)
  assert.equal((await blocked('::ffff:203.0.113.5')).status, 403) // IPv4 written as IPv6
  assert.equal((await blocked('198.51.100.77')).status, 403)
  assert.equal((await blocked('2a01:4f8:212:9d3:1:2:3:4')).status, 403)
  assert.equal((await blocked('2001:0DB8:0:0:0:0:0:7')).status, 403) // same address, written differently
  assert.equal((await blocked('203.0.113.6')).status, 200)
  assert.equal((await blocked('203.0.113.5', '/')).status, 200) // static pages are not guarded
})

test('rate limit answers 429 after the limit, and only for that visitor', async () => {
  const env = { ...behindProxy, RATE_LIMIT: '3' }
  const headers = { 'x-forwarded-for': '192.0.2.9' }
  for (let i = 0; i < 3; i++) assert.equal((await get('/api/songs/abc', { env, headers })).status, 200)
  const { status, body, response } = await get('/api/songs/abc', { env, headers })
  assert.equal(status, 429)
  assert.equal(body.success, false)
  assert.equal(response.headers.get('retry-after'), '60')
  assert.equal(response.headers.get('x-ratelimit-remaining'), '0')
  assert.equal((await get('/api/songs/abc', { env, headers: { 'x-forwarded-for': '192.0.2.10' } })).status, 200)
})

test('every method and every /api path counts; pages are never limited', async () => {
  const env = { ...behindProxy, RATE_LIMIT: '4' }
  const headers = { 'x-forwarded-for': '192.0.2.40' }
  const send = (path, method = 'GET') => handle(new Request('http://localhost' + path, { method, headers }), env)
  assert.equal((await send('/api/nope')).status, 404) // unknown API path
  assert.equal((await send('/api/songs/abc', 'POST')).status, 404) // wrong method
  assert.equal((await send('/api/songs/abc', 'OPTIONS')).status, 204) // preflight
  assert.equal((await send('/api/songs/abc')).status, 200)
  assert.equal((await send('/api/songs/abc')).status, 429) // 5th request in the window
  assert.equal((await send('/api/songs/abc', 'DELETE')).status, 429)
  // while blocked on /api, everything else still works
  assert.equal((await send('/docs')).status, 200)
  assert.equal((await send('/')).status, 200)
  assert.equal((await send('/favicon.ico')).status, 404) // not 429
})

test('very long URLs are refused', async () => {
  const { status } = await get('/api/search?query=' + 'a'.repeat(3500))
  assert.equal(status, 414)
})

test('faking IP headers does not give a new counter', async () => {
  const env = { RATE_LIMIT: '2' } // no TRUST_PROXY: headers are ignored, the connection address is used
  const send = (headers) => handle(new Request('http://localhost/api/songs/abc', { headers }), env, { socketIp: '192.0.2.50' })
  assert.equal((await send({ 'x-forwarded-for': '1.1.1.1' })).status, 200)
  assert.equal((await send({ 'x-real-ip': '2.2.2.2', 'cf-connecting-ip': '3.3.3.3' })).status, 200)
  assert.equal((await send({ 'x-forwarded-for': '4.4.4.4', 'x-nf-client-connection-ip': '5.5.5.5' })).status, 429)
})

test('with TRUST_PROXY=1 the left side of X-Forwarded-For (written by the visitor) is ignored', async () => {
  const env = { TRUST_PROXY: '1', RATE_LIMIT: '2' }
  const send = (n) =>
    handle(new Request('http://localhost/api/songs/abc', { headers: { 'x-forwarded-for': `${n}.9.9.9, 192.0.2.60` } }), env)
  assert.equal((await send(1)).status, 200)
  assert.equal((await send(2)).status, 200)
  assert.equal((await send(3)).status, 429) // different fake left entries, same real visitor
})

test('a bad RATE_LIMIT value does not switch the limit off', async () => {
  const env = { ...behindProxy, RATE_LIMIT: 'abc', BURST_LIMIT: '0' } // RATE_LIMIT falls back to 20
  const headers = { 'x-forwarded-for': '192.0.2.70' }
  const codes = []
  for (let i = 0; i < 25; i++) codes.push((await get('/api/songs/abc', { env, headers })).status)
  assert.equal(codes.filter((c) => c === 200).length, 20)
  assert.equal(codes[24], 429)
})

test('cache: 300 seconds by default, CACHE_TTL=0 turns it off, errors are never cached', async () => {
  const cache = async (env, path = '/api/songs/abc') => (await get(path, { env })).response.headers.get('cache-control')
  assert.equal(await cache({ RATE_LIMIT: '0' }), 'public, s-maxage=300, stale-while-revalidate')
  assert.equal(await cache({ RATE_LIMIT: '0', CACHE_TTL: '120' }), 'public, s-maxage=120, stale-while-revalidate')
  assert.equal(await cache({ RATE_LIMIT: '0', CACHE_TTL: '0' }), 'no-store')
  assert.equal(await cache({ RATE_LIMIT: '0' }, '/api/songs'), 'no-store') // a 400 must not be cached
})

test('a blocked IP gets a JSON 403, like every other error', async () => {
  const env = { ...behindProxy, BLOCKED_IPS: '203.0.113.5', RATE_LIMIT: '0' }
  const { status, body, response } = await get('/api/search?query=x', { env, headers: { 'x-forwarded-for': '203.0.113.5' } })
  assert.equal(status, 403)
  assert.equal(body.success, false)
  assert.match(body.message, /IP Blocked/)
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('/api/ip shows the counter in use', async () => {
  const { body } = await get('/api/ip', { env: { RATE_LIMIT: '0', TRUST_PROXY: '1' }, headers: { 'x-forwarded-for': '2001:DB8:1:2:3:4:5:6' } })
  assert.equal(body.data.ip, '2001:db8:1:2:3:4:5:6')
  assert.equal(body.data.counter, '2001:db8:1:0:0:0:0:0/56')
})

test('JioSaavn problems become clean errors', async () => {
  saavn.restore()
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => new Response('<html>blocked</html>', { status: 403 })
  const bad = await get('/api/songs/abc')
  assert.equal(bad.status, 502)
  globalThis.fetch = async () => {
    throw new Error('network down')
  }
  const down = await get('/api/songs/abc')
  assert.equal(down.status, 504)
  globalThis.fetch = realFetch
})
