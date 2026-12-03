// /api/songs, /api/songs/:id, /api/songs/:id/suggestions

import { formatSong } from '../format.js'
import { callSaavn } from '../saavn.js'
import { HttpError, numberParam, tokenFromLink } from '../utils.js'

// Look songs up by their ids ("id1,id2,id3")
async function songsByIds(ids) {
  const { data } = await callSaavn('song.getDetails', { pids: ids })
  if (!data?.songs?.length) throw new HttpError(404, 'song not found')
  return data.songs.map(formatSong)
}

// Look a song up by the token from its JioSaavn link
async function songsByToken(token) {
  const { data } = await callSaavn('webapi.get', { token, type: 'song' })
  if (!data?.songs?.length) throw new HttpError(404, 'song not found')
  return data.songs.map(formatSong)
}

// Suggestions need two calls: first make a "radio station" from the song,
// then ask that station for songs. JioSaavn only allows this with the android context.
async function songSuggestions(songId, limit) {
  const station = await callSaavn(
    'webradio.createEntityStation',
    { entity_id: JSON.stringify([encodeURIComponent(songId)]), entity_type: 'queue' },
    'android'
  )
  if (!station.ok || !station.data?.stationid) throw new HttpError(500, 'could not create station')

  const { data, ok } = await callSaavn('webradio.getSong', { stationid: station.data.stationid, k: limit }, 'android')
  if (!data || !ok) throw new HttpError(404, 'no suggestions found for the given song')

  const { stationid, ...suggestions } = data // everything except "stationid" is a suggested song
  return Object.values(suggestions)
    .map((item) => item?.song && formatSong(item.song))
    .filter(Boolean)
    .slice(0, limit)
}

export const songRoutes = [
  {
    path: '/api/songs',
    handler: async ({ query }) => {
      const token = tokenFromLink(query.link, 'song')
      if (!token && !query.ids) throw new HttpError(400, 'Either song IDs or link is required')
      return token ? songsByToken(token) : songsByIds(query.ids)
    }
  },
  {
    path: '/api/songs/:id',
    handler: ({ params }) => songsByIds(params.id)
  },
  {
    path: '/api/songs/:id/suggestions',
    handler: ({ params, query }) => songSuggestions(params.id, numberParam(query, 'limit', 10))
  }
]
