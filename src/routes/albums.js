// /api/albums?id=...  or  /api/albums?link=...

import { formatAlbum } from '../format.js'
import { callSaavn } from '../saavn.js'
import { HttpError, tokenFromLink } from '../utils.js'

export const albumRoutes = [
  {
    path: '/api/albums',
    handler: async ({ query }) => {
      const token = tokenFromLink(query.link, 'album')
      if (!token && !query.id) throw new HttpError(400, 'Either album ID or link is required')

      const { data } = token
        ? await callSaavn('webapi.get', { token, type: 'album' })
        : await callSaavn('content.getAlbumDetails', { albumid: query.id })

      if (!data?.id) throw new HttpError(404, 'album not found')
      return formatAlbum(data)
    }
  }
]
