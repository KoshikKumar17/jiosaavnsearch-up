// /api/playlists?id=...  or  /api/playlists?link=...

import { formatPlaylist } from '../format.js'
import { callSaavn } from '../saavn.js'
import { HttpError, numberParam, tokenFromLink } from '../utils.js'

export const playlistRoutes = [
  {
    path: '/api/playlists',
    handler: async ({ query }) => {
      const token = tokenFromLink(query.link, 'playlist')
      if (!token && !query.id) throw new HttpError(400, 'Either playlist ID or link is required')

      const page = numberParam(query, 'page', 0)
      const limit = numberParam(query, 'limit', 0)

      const { data } = token
        ? await callSaavn('webapi.get', { token, n: limit || 1000, p: page, type: 'playlist' })
        : await callSaavn('playlist.getDetails', { listid: query.id, n: limit || 1000, p: page })

      if (!data?.id) throw new HttpError(404, 'playlist not found')

      const playlist = formatPlaylist(data)
      return {
        ...playlist,
        songCount: playlist.songCount || playlist.songs?.length || null,
        songs: (limit ? playlist.songs?.slice(0, limit) : playlist.songs) || []
      }
    }
  }
]
