// JioSaavn sends back messy data. These functions turn it into the clean JSON
// that this API returns. One function per thing: song, album, artist, playlist...
// Nothing here talks to the network, so it is easy to read and test.

import { decryptDes } from './des.js'

// ---------- images and audio links ----------

// JioSaavn gives one small image link. We return the same picture in 3 sizes.
export function imageLinks(link) {
  if (!link) return []

  return ['50x50', '150x150', '500x500'].map((quality) => ({
    quality,
    url: link.replace(/150x150|50x50/, quality).replace(/^http:\/\//, 'https://')
  }))
}

// The audio link comes encrypted. We decrypt it, then swap "_96" in the link
// to get the other bitrates.
const DES_KEY = '38346591'
const BITRATES = [
  ['_12', '12kbps'],
  ['_48', '48kbps'],
  ['_96', '96kbps'],
  ['_160', '160kbps'],
  ['_320', '320kbps']
]

export function downloadLinks(encryptedUrl) {
  if (!encryptedUrl) return []

  let link
  try {
    link = decryptDes(encryptedUrl, DES_KEY)
  } catch {
    return []
  }

  return BITRATES.map(([suffix, quality]) => ({ quality, url: link.replace('_96', suffix) }))
}

// Some fields arrive as JSON written inside a string. This reads them safely.
function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const toNumber = (value) => (value ? Number(value) : null)

// ---------- artist (short version, used inside songs and albums) ----------

export const formatArtistMini = (artist) => ({
  id: artist.id,
  name: artist.name,
  role: artist.role,
  image: imageLinks(artist.image),
  type: artist.type,
  url: artist.perma_url
})

// songs, albums and search results all list their artists the same way
const formatArtistMap = (artistMap) => ({
  primary: artistMap?.primary_artists?.map(formatArtistMini),
  featured: artistMap?.featured_artists?.map(formatArtistMini),
  all: artistMap?.artists?.map(formatArtistMini)
})

// ---------- song ----------

export const formatSong = (song) => ({
  id: song.id,
  name: song.title,
  type: song.type,
  year: song.year || null,
  releaseDate: song.more_info?.release_date || null,
  duration: toNumber(song.more_info?.duration),
  label: song.more_info?.label || null,
  explicitContent: song.explicit_content === '1',
  playCount: toNumber(song.play_count),
  language: song.language,
  hasLyrics: song.more_info?.has_lyrics === 'true',
  lyricsId: song.more_info?.lyrics_id || null,
  url: song.perma_url,
  copyright: song.more_info?.copyright_text || null,
  album: {
    id: song.more_info?.album_id || null,
    name: song.more_info?.album || null,
    url: song.more_info?.album_url || null
  },
  artists: formatArtistMap(song.more_info?.artistMap),
  image: imageLinks(song.image),
  downloadUrl: downloadLinks(song.more_info?.encrypted_media_url)
})

// ---------- album ----------

export const formatAlbum = (album) => ({
  id: album.id,
  name: album.title,
  description: album.header_desc,
  type: album.type,
  year: toNumber(album.year),
  playCount: toNumber(album.play_count),
  language: album.language,
  explicitContent: album.explicit_content === '1',
  url: album.perma_url,
  songCount: toNumber(album.more_info?.song_count),
  artists: formatArtistMap(album.more_info?.artistMap),
  image: imageLinks(album.image),
  songs: (album.list && album.list.map(formatSong)) || null
})

// ---------- playlist ----------

export const formatPlaylist = (playlist) => ({
  id: playlist.id,
  name: playlist.title,
  description: playlist.header_desc,
  type: playlist.type,
  year: toNumber(playlist.year),
  playCount: toNumber(playlist.play_count),
  language: playlist.language,
  explicitContent: playlist.explicit_content === '1',
  url: playlist.perma_url,
  songCount: toNumber(playlist.list_count),
  artists: playlist.more_info?.artists?.map(formatArtistMini) || null,
  image: imageLinks(playlist.image),
  songs: (playlist.list && playlist.list.map(formatSong)) || null
})

// ---------- artist (full page) ----------

export const formatArtist = (artist) => ({
  id: artist.artistId || artist.id,
  name: artist.name,
  url: artist.urls?.overview || artist.perma_url,
  type: artist.type,
  followerCount: toNumber(artist.follower_count),
  fanCount: artist.fan_count || null,
  isVerified: artist.isVerified || null,
  dominantLanguage: artist.dominantLanguage || null,
  dominantType: artist.dominantType || null,
  bio: artist.bio ? parseJson(artist.bio) : null,
  dob: artist.dob || null,
  fb: artist.fb || null,
  twitter: artist.twitter || null,
  wiki: artist.wiki || null,
  availableLanguages: artist.availableLanguages || null,
  isRadioPresent: artist.isRadioPresent || null,
  image: imageLinks(artist.image),
  topSongs: artist.topSongs?.map(formatSong) || null,
  topAlbums: artist.topAlbums?.map(formatAlbum) || null,
  singles: artist.singles?.map(formatSong) || null,
  similarArtists:
    artist.similarArtists?.map((similar) => ({
      id: similar.id,
      name: similar.name,
      url: similar.perma_url,
      image: imageLinks(similar.image_url),
      languages: similar.languages ? parseJson(similar.languages) : null,
      wiki: similar.wiki,
      dob: similar.dob,
      fb: similar.fb,
      twitter: similar.twitter,
      isRadioPresent: similar.isRadioPresent,
      type: similar.type,
      dominantType: similar.dominantType,
      aka: similar.aka,
      bio: similar.bio ? parseJson(similar.bio) : null,
      similarArtists: similar.similar ? parseJson(similar.similar) : null
    })) || null
})

// ---------- search results ----------

// /api/search (the "search everything" box)
export const formatSearchAll = (search) => ({
  topQuery: {
    results: search?.topquery?.data?.map((item) => ({
      id: item?.id,
      title: item?.title,
      image: imageLinks(item?.image),
      album: item?.more_info?.album,
      url: item?.perma_url,
      type: item?.type,
      language: item?.more_info?.language,
      description: item?.description,
      primaryArtists: item?.more_info?.primary_artists,
      singers: item?.more_info?.singers
    })),
    position: search?.topquery?.position
  },
  songs: {
    results: search?.songs?.data?.map((song) => ({
      id: song?.id,
      title: song?.title,
      image: imageLinks(song?.image),
      album: song?.more_info?.album,
      url: song?.perma_url,
      type: song?.type,
      description: song?.description,
      primaryArtists: song?.more_info?.primary_artists,
      singers: song?.more_info?.singers,
      language: song?.more_info?.language
    })),
    position: search?.songs?.position
  },
  albums: {
    results: search?.albums?.data?.map((album) => ({
      id: album?.id,
      title: album?.title,
      image: imageLinks(album?.image),
      artist: album?.more_info?.music,
      url: album?.perma_url,
      type: album?.type,
      description: album?.description,
      year: album?.more_info?.year,
      songIds: album?.more_info?.song_pids,
      language: album?.more_info?.language
    })),
    position: search?.albums?.position
  },
  artists: {
    results: search?.artists?.data?.map((artist) => ({
      id: artist?.id,
      title: artist?.title,
      image: imageLinks(artist?.image),
      type: artist?.type,
      description: artist?.description,
      position: artist?.position
    })),
    position: search?.artists?.position
  },
  playlists: {
    results: search?.playlists?.data?.map((playlist) => ({
      id: playlist?.id,
      title: playlist?.title,
      image: imageLinks(playlist?.image),
      url: playlist?.perma_url,
      type: playlist?.type,
      language: playlist?.more_info?.language,
      description: playlist?.description
    })),
    position: search?.playlists?.position
  }
})

// /api/search/albums
export const formatSearchAlbums = (data) => ({
  total: Number(data.total),
  start: Number(data.start),
  results: (data.results || []).map((item) => ({
    id: item.id,
    name: item.title,
    description: item.header_desc,
    url: item.perma_url,
    year: toNumber(item.year),
    type: item.type,
    playCount: toNumber(item.play_count),
    language: item.language,
    explicitContent: item.explicit_content === '1',
    artists: formatArtistMap(item.more_info?.artistMap),
    image: imageLinks(item.image)
  }))
})

// /api/search/playlists
export const formatSearchPlaylists = (data) => ({
  total: Number(data.total),
  start: Number(data.start),
  results: (data.results || []).map((item) => ({
    id: item.id,
    name: item.title,
    type: item.type,
    image: imageLinks(item.image),
    url: item.perma_url,
    songCount: toNumber(item.more_info?.song_count),
    language: item.more_info?.language,
    explicitContent: item.explicit_content === '1'
  }))
})
