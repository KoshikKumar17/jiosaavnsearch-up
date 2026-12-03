// The page you see at "/". Plain HTML + a little CSS, no frameworks, no external files,
// so it loads instantly and works on every host.

const endpoints = [
  ['/api/search?query=imagine dragons', 'Search everything at once'],
  ['/api/search/songs?query=believer&limit=5', 'Search songs'],
  ['/api/search/albums?query=evolve', 'Search albums'],
  ['/api/search/artists?query=adele', 'Search artists'],
  ['/api/search/playlists?query=indie', 'Search playlists'],
  ['/api/songs?ids=3IoDK8qI', 'Songs by id (comma separated) or link'],
  ['/api/songs/3IoDK8qI/suggestions', 'Songs similar to one song'],
  ['/api/albums?id=23241654', 'Album by id or link'],
  ['/api/artists?id=1274170', 'Artist by id or link'],
  ['/api/artists/1274170/songs', 'More songs of an artist'],
  ['/api/artists/1274170/albums', 'More albums of an artist'],
  ['/api/playlists?id=82914609', 'Playlist by id or link']
]

const rows = endpoints
  .map(([path, text]) => `<tr><td><a href="${path}" target="_blank"><code>${path}</code></a></td><td>${text}</td></tr>`)
  .join('')

export const homeHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>JioSaavn API</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Ccircle cx=%2716%27 cy=%2716%27 r=%2716%27 fill=%27%23ff7d78%27/%3E%3Cpath d=%27M13 9v10.5a3 3 0 1 0 2 2.8V13h5V9z%27 fill=%27white%27/%3E%3C/svg%3E">
<meta name="description" content="A small unofficial JSON API for JioSaavn. Search and fetch songs, albums, artists and playlists with download links.">
<style>
  :root { --bg:#0b0b0f; --card:#14141b; --text:#ececf1; --muted:#8d8d9a; --line:#25252f; --accent:#ff7d78; color-scheme: dark; }
  @media (prefers-color-scheme: light) {
    :root { --bg:#f7f6f2; --card:#fff; --text:#18181b; --muted:#6b6b76; --line:#e4e2db; --accent:#e5484d; color-scheme: light; }
  }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; }
  main { max-width:760px; margin:0 auto; padding:56px 20px 40px; }
  h1 { margin:0; font-size:34px; letter-spacing:-.02em; }
  h1 span { color:var(--accent); }
  .tag { display:inline-block; margin-left:8px; padding:2px 8px; border:1px solid var(--line); border-radius:99px; color:var(--muted); font-size:12px; vertical-align:middle; }
  p.lead { color:var(--muted); margin:12px 0 24px; }
  .buttons { display:flex; gap:10px; flex-wrap:wrap; }
  .btn { padding:9px 18px; border-radius:10px; border:1px solid var(--line); background:var(--card); color:var(--text); text-decoration:none; font-weight:600; }
  .btn.main { background:var(--accent); border-color:var(--accent); color:#fff; }
  h2 { margin:40px 0 12px; font-size:18px; }
  form { display:flex; gap:8px; }
  input { flex:1; min-width:0; padding:10px 12px; border-radius:10px; border:1px solid var(--line); background:var(--card); color:var(--text); font:inherit; }
  button { padding:10px 18px; border-radius:10px; border:0; background:var(--accent); color:#fff; font:inherit; font-weight:600; cursor:pointer; }
  ul#results { list-style:none; margin:14px 0 0; padding:0; display:grid; gap:8px; }
  ul#results li { display:flex; gap:12px; align-items:center; padding:10px; background:var(--card); border:1px solid var(--line); border-radius:12px; }
  ul#results img { width:48px; height:48px; border-radius:8px; object-fit:cover; flex:none; }
  ul#results small { color:var(--muted); display:block; }
  ul#results a { margin-left:auto; color:var(--accent); font-size:14px; white-space:nowrap; }
  table { width:100%; border-collapse:collapse; background:var(--card); border:1px solid var(--line); border-radius:12px; overflow:hidden; }
  td { padding:9px 12px; border-top:1px solid var(--line); font-size:14px; vertical-align:top; }
  tr:first-child td { border-top:0; }
  td:last-child { color:var(--muted); }
  a { color:var(--accent); }
  code { font:13px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; word-break:break-all; }
  footer { margin-top:40px; color:var(--muted); font-size:13px; }
  @media (max-width:560px) { td:last-child { display:none; } }
</style>
</head>
<body>
<main>
  <h1>Jio<span>Saavn</span> API <span class="tag">unofficial</span></h1>
  <p class="lead">A small JSON API for JioSaavn. Search and fetch songs, albums, artists and playlists, with download links in every quality.</p>
  <div class="buttons">
    <a class="btn main" href="/docs">Read the docs</a>
    <a class="btn" href="/api/search/songs?query=believer&limit=3&pretty" target="_blank">See a sample response</a>
  </div>

  <h2>Try it</h2>
  <form id="form">
    <input id="q" placeholder="Search a song, e.g. believer" autocomplete="off" required>
    <button>Search</button>
  </form>
  <ul id="results"></ul>

  <h2>Endpoints</h2>
  <table>${rows}</table>

  <footer>
  Not affiliated with JioSaavn. Please be gentle with it.<p></p>
  <center>
  <a href="/docs"><b>Docs</b></a> • <a href="https://github.com/KoshikKumar17/jiosaavnsearch-up"><b>GitHub</b></a> • <a href="https://koshik.pages.dev"><b>Contact</b></a>
  </center>
  </footer>
</main>

<script>
  const form = document.getElementById('form')
  const results = document.getElementById('results')

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    results.innerHTML = '<li>Searching...</li>'

    try {
      const response = await fetch('/api/search/songs?limit=6&query=' + encodeURIComponent(document.getElementById('q').value))
      const json = await response.json()
      if (!json.success) throw new Error(json.message)

      results.replaceChildren(...json.data.results.map((song) => {
        const li = document.createElement('li')

        const img = document.createElement('img')
        img.src = (song.image[1] || {}).url || ''
        img.alt = ''

        const text = document.createElement('div')
        const title = document.createElement('div')
        title.textContent = song.name
        const sub = document.createElement('small')
        sub.textContent = (song.artists.primary || []).map((artist) => artist.name).join(', ')
        text.append(title, sub)

        li.append(img, text)

        const audio = song.downloadUrl.find((item) => item.quality === '160kbps')
        if (audio) {
          const link = document.createElement('a')
          link.href = audio.url
          link.target = '_blank'
          link.textContent = 'Listen'
          li.append(link)
        }
        return li
      }))

      if (!json.data.results.length) results.innerHTML = '<li>Nothing found.</li>'
    } catch (error) {
      results.innerHTML = ''
      const li = document.createElement('li')
      li.textContent = error.message
      results.append(li)
    }
  })
</script>
</body>
</html>
`
