const COLORS = [
  { bg: 'bg-blue-100 text-blue-800', dot: 'bg-blue-500' },
  { bg: 'bg-green-100 text-green-800', dot: 'bg-green-500' },
  { bg: 'bg-purple-100 text-purple-800', dot: 'bg-purple-500' },
  { bg: 'bg-orange-100 text-orange-800', dot: 'bg-orange-500' },
  { bg: 'bg-pink-100 text-pink-800', dot: 'bg-pink-500' },
  { bg: 'bg-teal-100 text-teal-800', dot: 'bg-teal-500' },
]

const speakerMap = new Map<string, number>()

export function getSpeakerColor(speaker: string) {
  if (!speakerMap.has(speaker)) {
    speakerMap.set(speaker, speakerMap.size % COLORS.length)
  }
  return COLORS[speakerMap.get(speaker)!]
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}
