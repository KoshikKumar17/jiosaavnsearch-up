# Example responses

One sample reply for each endpoint. They are only here to show you what the JSON looks like. Nothing in the code reads this folder, so you can edit or delete these files freely.

The names, ids and links inside are made up. The structure (field names, types, how images and download links are listed) is exactly what the API returns.

| File | Request it matches |
| --- | --- |
| `search.json` | `/api/search?query=sample` |
| `search-songs.json` | `/api/search/songs?query=sample&limit=2` |
| `search-albums.json` | `/api/search/albums?query=sample` |
| `search-artists.json` | `/api/search/artists?query=sample` |
| `search-playlists.json` | `/api/search/playlists?query=sample` |
| `songs-by-ids.json` | `/api/songs?ids=3IoDK8qI` (same shape with `?link=`) |
| `songs-by-id.json` | `/api/songs/3IoDK8qI` |
| `songs-suggestions.json` | `/api/songs/3IoDK8qI/suggestions?limit=2` |
| `albums.json` | `/api/albums?id=23241654` (same shape with `?link=`) |
| `artists.json` | `/api/artists?id=1274170` (same shape with `?link=`) |
| `artists-by-id.json` | `/api/artists/1274170` |
| `artists-songs.json` | `/api/artists/1274170/songs` |
| `artists-albums.json` | `/api/artists/1274170/albums` |
| `playlists.json` | `/api/playlists?id=82914609&limit=3` (same shape with `?link=`) |

The `errors/` folder shows what failures look like:

| File | When you get it |
| --- | --- |
| `400-missing-parameter.json` | a required parameter is missing or wrong |
| `404-song-not-found.json` | the id does not exist (albums, artists and playlists reply the same way) |
| `404-route-not-found.json` | the URL does not match any endpoint |
| `429-too-many-requests.json` | too many requests from one IP |

Two things worth knowing when you read them:

- `image` and `downloadUrl` are lists of `{ quality, url }`, so you can pick the size or bitrate you want.
- Fields JioSaavn does not have come back as `null` (or are left out for the artist lists inside songs).
