// Fake JioSaavn replies, shaped like the real ones, so the tests run without internet.
// The values are made up. Only the shape matters.

import { encryptDes } from '../src/des.js'

const DES_KEY = '38346591'
const encryptedLink = encryptDes('https://aac.saavncdn.com/123/sample-song-id_96.mp4', DES_KEY)

const rawArtist = (id, name, role, token) => ({
  id,
  name,
  role,
  type: 'artist',
  image: `http://c.saavncdn.com/artists/${name.replace(/ /g, '_')}_150x150.jpg`,
  perma_url: `https://www.jiosaavn.com/artist/${name.toLowerCase().replace(/ /g, '-')}-songs/${token}`
})

const artistMap = {
  primary_artists: [rawArtist('456863', 'Sample Artist', 'primary_artists', 'AbCdEf12345_')],
  featured_artists: [],
  artists: [rawArtist('456863', 'Sample Artist', 'primary_artists', 'AbCdEf12345_')]
}

export const rawSong = (id = '3IoDK8qI', title = 'Sample Song') => ({
  id,
  title,
  subtitle: 'Sample Artist - Sample Album',
  header_desc: '',
  type: 'song',
  perma_url: `https://www.jiosaavn.com/song/sample-song/${id}`,
  image: 'http://c.saavncdn.com/111/Sample-Album-English-2020-20200101000000-150x150.jpg',
  language: 'english',
  year: '2020',
  play_count: '1234567',
  explicit_content: '0',
  list_count: '0',
  list_type: '',
  list: '',
  more_info: {
    music: 'Sample Artist',
    album_id: '1142502',
    album: 'Sample Album',
    label: 'Sample Records',
    origin: 'none',
    is_dolby_content: false,
    '320kbps': 'true',
    encrypted_media_url: encryptedLink,
    encrypted_cache_url: '',
    album_url: 'https://www.jiosaavn.com/album/sample-album/XyZ98765432_',
    duration: '204',
    cache_state: 'false',
    has_lyrics: 'true',
    lyrics_snippet: '',
    starred: 'false',
    copyright_text: '(P) 2020 Sample Records',
    artistMap,
    release_date: '2020-01-01',
    label_url: '/label/sample-records-albums/abc',
    vcode: '',
    vlink: '',
    triller_available: false,
    request_jiotune_flag: false,
    webp: 'true',
    lyrics_id: '3IoDK8qI'
  }
})

export const rawAlbum = () => ({
  id: '23241654',
  title: 'Sample Album',
  subtitle: 'Sample Artist',
  header_desc: '',
  type: 'album',
  perma_url: 'https://www.jiosaavn.com/album/sample-album/XyZ98765432_',
  image: 'http://c.saavncdn.com/111/Sample-Album-English-2020-20200101000000-150x150.jpg',
  language: 'english',
  year: '2020',
  play_count: '98765',
  explicit_content: '0',
  list_count: '2',
  list_type: 'song',
  list: [rawSong('3IoDK8qI', 'Sample Song'), rawSong('4IoDK8qI', 'Second Sample Song')],
  more_info: { artistMap, song_count: '2', copyright_text: '(P) 2020 Sample Records', is_dolby_content: false, label_url: '' }
})

export const rawPlaylist = () => ({
  id: '82914609',
  title: 'Sample Playlist',
  subtitle: 'JioSaavn',
  header_desc: 'A few good songs',
  type: 'playlist',
  perma_url: 'https://www.jiosaavn.com/featured/sample-playlist/AMoxtXyKHoU_',
  image: 'http://c.saavncdn.com/playlists/Sample_150x150.jpg',
  language: 'english',
  year: '2024',
  play_count: '5000',
  explicit_content: '0',
  list_count: '3',
  list_type: 'song',
  list: [rawSong('3IoDK8qI', 'Sample Song'), rawSong('4IoDK8qI', 'Second Sample Song'), rawSong('5IoDK8qI', 'Third Sample Song')],
  more_info: { artists: artistMap.primary_artists }
})

export const rawArtistPage = () => ({
  artistId: '1274170',
  id: '1274170',
  name: 'Sample Artist',
  subtitle: 'Sample Artist',
  image: 'http://c.saavncdn.com/artists/Sample_Artist_150x150.jpg',
  follower_count: '1500000',
  type: 'artist',
  isVerified: true,
  dominantLanguage: 'english',
  dominantType: 'singer',
  topSongs: [rawSong('3IoDK8qI', 'Sample Song')],
  topAlbums: [rawAlbum()],
  singles: [rawSong('4IoDK8qI', 'Second Sample Song')],
  similarArtists: [
    {
      id: '999',
      name: 'Similar Artist',
      perma_url: 'https://www.jiosaavn.com/artist/similar-artist-songs/ZzZzZz11111_',
      image_url: 'http://c.saavncdn.com/artists/Similar_Artist_150x150.jpg',
      languages: '{"english":"English"}',
      wiki: '',
      dob: '',
      fb: '',
      twitter: '',
      isRadioPresent: true,
      type: 'artist',
      dominantType: 'singer',
      aka: '',
      bio: '[{"text":"Short bio.","title":"","sequence":1}]',
      similar: '[{"id":"1","name":"Another Artist"}]'
    }
  ],
  isRadioPresent: true,
  bio: '[{"text":"A sample bio.","title":"Bio","sequence":1}]',
  dob: '1990-01-01',
  fb: 'https://www.facebook.com/sample',
  twitter: 'https://twitter.com/sample',
  wiki: 'https://en.wikipedia.org/wiki/Sample',
  urls: { overview: 'https://www.jiosaavn.com/artist/sample-artist-songs/AbCdEf12345_' },
  availableLanguages: ['english', 'hindi'],
  fan_count: '12000'
})

export const rawSearchAll = () => ({
  topquery: {
    data: [
      {
        id: '3IoDK8qI',
        title: 'Sample Song',
        image: 'http://c.saavncdn.com/111/Sample-150x150.jpg',
        perma_url: 'https://www.jiosaavn.com/song/sample-song/3IoDK8qI',
        type: 'song',
        description: 'Sample Artist',
        more_info: { album: 'Sample Album', language: 'english', primary_artists: 'Sample Artist', singers: 'Sample Artist' }
      }
    ],
    position: 1
  },
  songs: {
    data: [
      {
        id: '3IoDK8qI',
        title: 'Sample Song',
        image: 'http://c.saavncdn.com/111/Sample-150x150.jpg',
        perma_url: 'https://www.jiosaavn.com/song/sample-song/3IoDK8qI',
        type: 'song',
        description: 'Sample Album',
        more_info: { album: 'Sample Album', language: 'english', primary_artists: 'Sample Artist', singers: 'Sample Artist' }
      }
    ],
    position: 2
  },
  albums: {
    data: [
      {
        id: '23241654',
        title: 'Sample Album',
        image: 'http://c.saavncdn.com/111/Sample-150x150.jpg',
        perma_url: 'https://www.jiosaavn.com/album/sample-album/XyZ98765432_',
        type: 'album',
        description: '2020 - Sample Artist',
        more_info: { music: 'Sample Artist', year: '2020', song_pids: '3IoDK8qI, 4IoDK8qI', language: 'english' }
      }
    ],
    position: 3
  },
  artists: {
    data: [
      {
        id: '456863',
        title: 'Sample Artist',
        image: 'http://c.saavncdn.com/artists/Sample_Artist_150x150.jpg',
        type: 'artist',
        description: 'Singer',
        position: 1
      }
    ],
    position: 4
  },
  playlists: {
    data: [
      {
        id: '82914609',
        title: 'Sample Playlist',
        image: 'http://c.saavncdn.com/playlists/Sample_150x150.jpg',
        perma_url: 'https://www.jiosaavn.com/featured/sample-playlist/AMoxtXyKHoU_',
        type: 'playlist',
        description: '',
        more_info: { language: 'english' }
      }
    ],
    position: 5
  }
})

export const rawSearchSongs = () => ({
  total: 2,
  start: 1,
  results: [rawSong('3IoDK8qI', 'Sample Song'), rawSong('4IoDK8qI', 'Second Sample Song')]
})

export const rawSearchAlbums = () => ({
  total: '1',
  start: '1',
  results: [
    {
      id: '23241654',
      title: 'Sample Album',
      header_desc: '',
      perma_url: 'https://www.jiosaavn.com/album/sample-album/XyZ98765432_',
      year: '2020',
      type: 'album',
      play_count: '98765',
      language: 'english',
      explicit_content: '0',
      image: 'http://c.saavncdn.com/111/Sample-150x150.jpg',
      more_info: { artistMap }
    }
  ]
})

export const rawSearchArtists = () => ({
  total: 1,
  start: 1,
  results: [rawArtist('456863', 'Sample Artist', 'primary_artists', 'AbCdEf12345_')]
})

export const rawSearchPlaylists = () => ({
  total: '1',
  start: '1',
  results: [
    {
      id: '82914609',
      title: 'Sample Playlist',
      type: 'playlist',
      image: 'http://c.saavncdn.com/playlists/Sample_150x150.jpg',
      perma_url: 'https://www.jiosaavn.com/featured/sample-playlist/AMoxtXyKHoU_',
      explicit_content: '0',
      more_info: { song_count: '3', language: 'english' }
    }
  ]
})

// Replace global fetch with a fake JioSaavn. It remembers every call in `calls`
// so tests can check what we asked for.
export function installFakeSaavn(overrides = {}) {
  const calls = []

  const replies = {
    'song.getDetails': () => ({ songs: [rawSong()] }),
    'webapi.get': (p) => {
      if (p.type === 'song') return { songs: [rawSong()] }
      if (p.type === 'album') return rawAlbum()
      if (p.type === 'artist') return rawArtistPage()
      if (p.type === 'playlist') return rawPlaylist()
    },
    'webradio.createEntityStation': () => ({ stationid: 'station-1' }),
    'webradio.getSong': () => ({
      stationid: 'station-1',
      0: { song: rawSong('4IoDK8qI', 'Second Sample Song') },
      1: { song: rawSong('5IoDK8qI', 'Third Sample Song') }
    }),
    'content.getAlbumDetails': () => rawAlbum(),
    'playlist.getDetails': () => rawPlaylist(),
    'artist.getArtistPageDetails': () => rawArtistPage(),
    'artist.getArtistMoreSong': () => ({ topSongs: { total: 1, songs: [rawSong()] } }),
    'artist.getArtistMoreAlbum': () => ({ topAlbums: { total: 1, albums: [rawAlbum()] } }),
    'autocomplete.get': () => rawSearchAll(),
    'search.getResults': () => rawSearchSongs(),
    'search.getAlbumResults': () => rawSearchAlbums(),
    'search.getArtistResults': () => rawSearchArtists(),
    'search.getPlaylistResults': () => rawSearchPlaylists(),
    ...overrides
  }

  const realFetch = globalThis.fetch
  globalThis.fetch = async (input) => {
    const url = new URL(typeof input === 'string' ? input : input.url || input.href)
    const params = Object.fromEntries(url.searchParams)
    calls.push({ method: params.__call, params })
    const reply = replies[params.__call]
    return new Response(JSON.stringify(reply ? reply(params) : {}), { headers: { 'Content-Type': 'application/json' } })
  }

  return { calls, restore: () => (globalThis.fetch = realFetch) }
}
