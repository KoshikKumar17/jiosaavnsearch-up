// Small helpers used by the route files.

// Throw this when you want to send an error to the user, e.g.
//   throw new HttpError(404, 'song not found')
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// A text parameter that must be there, like ?query=believer
export function requiredParam(query, name) {
  const value = (query[name] || '').trim()
  if (!value) throw new HttpError(400, `${name} is required`)
  return value
}

// A number parameter like ?limit=20. If it is missing (or 0) we use the fallback.
export function numberParam(query, name, fallback) {
  const raw = query[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (Number.isNaN(value)) throw new HttpError(400, `${name} must be a number`)
  return value || fallback
}

// A parameter that can only be one of a few words, like ?sortOrder=asc
export function choiceParam(query, name, allowed, fallback) {
  const raw = query[name]
  if (raw === undefined || raw === '') return fallback
  if (!allowed.includes(raw)) throw new HttpError(400, `${name} must be one of: ${allowed.join(', ')}`)
  return raw
}

// JioSaavn page links end with a "token", for example
//   https://www.jiosaavn.com/song/houdini/OgwhbhtDRwM   ->   OgwhbhtDRwM
// JioSaavn needs that token (not the whole link), so we pull it out here.
const LINK_PATTERNS = {
  song: /jiosaavn\.com\/song\/[^/]+\/([^/?#]+)/,
  album: /jiosaavn\.com\/album\/[^/]+\/([^/?#]+)/,
  artist: /jiosaavn\.com\/artist\/[^/]+\/([^/?#]+)/,
  playlist: /(?:jiosaavn\.com|saavn\.com)\/(?:featured|s\/playlist)\/[^/]+\/([^/?#]+)/
}

export function tokenFromLink(link, kind) {
  if (!link) return undefined

  try {
    new URL(link)
  } catch {
    throw new HttpError(400, 'link must be a valid URL')
  }

  const match = link.match(LINK_PATTERNS[kind])
  if (match) return match[1]

  // playlist links come in many shapes, so for those just take the last part of the link
  if (kind === 'playlist') return link.match(/\/([^/?#]+)$/)?.[1]

  return undefined
}
