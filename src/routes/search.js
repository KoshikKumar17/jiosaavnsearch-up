// /api/search, /api/search/songs, /api/search/albums, /api/search/artists, /api/search/playlists

import { formatArtistMini, formatSearchAlbums, formatSearchAll, formatSearchPlaylists, formatSong } from '../format.js'
import { callSaavn } from '../saavn.js'
import { HttpError, numberParam, requiredParam } from '../utils.js'

// ?query=...&page=0&limit=10 -- the same three options on every search
function searchOptions(query) {
  return {
    text: requiredParam(query, 'query'),
    page: numberParam(query, 'page', 0),
    limit: numberParam(query, 'limit', 10)
  }
}

export const searchRoutes = [
  {
    path: '/api/search',
    handler: async ({ query }) => {
      const text = requiredParam(query, 'query')
      const { data } = await callSaavn('autocomplete.get', { query: text })
      if (!data) throw new HttpError(404, `no results found for ${text}`)
      return formatSearchAll(data)
    }
  },
  {
    path: '/api/search/songs',
    handler: async ({ query }) => {
      const { text, page, limit } = searchOptions(query)
      const { data } = await callSaavn('search.getResults', { q: text, p: page, n: limit })
      return {
        total: data?.total,
        start: data?.start,
        results: (data?.results || []).map(formatSong).slice(0, limit)
      }
    }
  },
  {
    path: '/api/search/albums',
    handler: async ({ query }) => {
      const { text, page, limit } = searchOptions(query)
      const { data } = await callSaavn('search.getAlbumResults', { q: text, p: page, n: limit })
      return formatSearchAlbums(data || {})
    }
  },
  {
    path: '/api/search/artists',
    handler: async ({ query }) => {
      const { text, page, limit } = searchOptions(query)
      const { data } = await callSaavn('search.getArtistResults', { q: text, p: page, n: limit })
      if (!data) throw new HttpError(404, 'artist not found')
      return {
        total: data.total,
        start: data.start,
        results: (data.results || []).map(formatArtistMini).slice(0, limit)
      }
    }
  },
  {
    path: '/api/search/playlists',
    handler: async ({ query }) => {
      const { text, page, limit } = searchOptions(query)
      const { data } = await callSaavn('search.getPlaylistResults', { q: text, p: page, n: limit })
      if (!data) throw new HttpError(404, 'playlist not found')
      return formatSearchPlaylists(data)
    }
  }
]
