// Matches: youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID, music.youtube.com/watch?v=ID
const YT_PATTERN =
  /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[&?#].*)?$/

export function extractVideoId(input: string): string | null {
  const match = input.trim().match(YT_PATTERN)
  return match ? match[1] : null
}

export function isYouTubeUrl(input: string): boolean {
  return extractVideoId(input) !== null
}

export function normalizeYouTubeUrl(input: string): string | null {
  const id = extractVideoId(input)
  return id ? `https://www.youtube.com/watch?v=${id}` : null
}