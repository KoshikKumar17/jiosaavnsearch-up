// /api/artists, /api/artists/:id, /api/artists/:id/songs, /api/artists/:id/albums

import { formatAlbum, formatArtist, formatSong } from '../format.js'
import { callSaavn } from '../saavn.js'
import { choiceParam, HttpError, numberParam, tokenFromLink } from '../utils.js'

const SORT_BY = ['popularity', 'latest', 'alphabetical']
const SORT_ORDER = ['asc', 'desc']

// The artist page (profile + top songs + top albums). Works with an id or a link token.
async function artistPage({ id, token, query }) {
  const options = {
    n_song: numberParam(query, 'songCount', 10),
    n_album: numberParam(query, 'albumCount', 10),
    page: numberParam(query, 'page', 0),
    sort_order: choiceParam(query, 'sortOrder', SORT_ORDER, 'asc'),
    category: choiceParam(query, 'sortBy', SORT_BY, 'popularity')
  }

  const { data } = token
    ? await callSaavn('webapi.get', { token, ...options, type: 'artist' })
    : await callSaavn('artist.getArtistPageDetails', { artistId: id, ...options })

  if (!data?.artistId && !data?.id) throw new HttpError(404, 'artist not found')
  return formatArtist(data)
}

// "More songs" / "more albums" share the same paging and sorting options.
function moreOptions(query) {
  return {
    page: numberParam(query, 'page', 0),
    sort_order: choiceParam(query, 'sortOrder', SORT_ORDER, 'desc'),
    category: choiceParam(query, 'sortBy', SORT_BY, 'popularity')
  }
}

export const artistRoutes = [
  {
    path: '/api/artists',
    handler: ({ query }) => {
      const token = tokenFromLink(query.link, 'artist')
      if (!token && !query.id) throw new HttpError(400, 'Either artist ID or link is required')
      return artistPage({ id: query.id, token, query })
    }
  },
  {
    path: '/api/artists/:id',
    handler: ({ params, query }) => artistPage({ id: params.id, query })
  },
  {
    path: '/api/artists/:id/songs',
    handler: async ({ params, query }) => {
      const { data } = await callSaavn('artist.getArtistMoreSong', { artistId: params.id, ...moreOptions(query) })
      if (!data?.topSongs) throw new HttpError(404, 'artist songs not found')
      return { total: data.topSongs.total, songs: data.topSongs.songs.map(formatSong) }
    }
  },
  {
    path: '/api/artists/:id/albums',
    handler: async ({ params, query }) => {
      const { data } = await callSaavn('artist.getArtistMoreAlbum', { artistId: params.id, ...moreOptions(query) })
      if (!data?.topAlbums) throw new HttpError(404, 'artist albums not found')
      return { total: data.topAlbums.total, albums: data.topAlbums.albums.map(formatAlbum) }
    }
  }
]
