const SPEAKER_BORDERS = [
  { border: 'border-l-indigo-500', text: 'text-indigo-300', dot: 'bg-indigo-500' },
  { border: 'border-l-emerald-500', text: 'text-emerald-300', dot: 'bg-emerald-500' },
  { border: 'border-l-amber-500', text: 'text-amber-300', dot: 'bg-amber-500' },
  { border: 'border-l-sky-500', text: 'text-sky-300', dot: 'bg-sky-500' },
  { border: 'border-l-rose-500', text: 'text-rose-300', dot: 'bg-rose-500' },
  { border: 'border-l-teal-500', text: 'text-teal-300', dot: 'bg-teal-500' },
]

const speakerMap = new Map<string, number>()

export function getSpeakerColor(speaker: string) {
  if (!speakerMap.has(speaker)) {
    speakerMap.set(speaker, speakerMap.size % SPEAKER_BORDERS.length)
  }
  return SPEAKER_BORDERS[speakerMap.get(speaker)!]
}

export function getTagStyle(_tag?: string) {
  return 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700'
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return '—'
  if (seconds < 60) return `${Math.round(seconds)}s`
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}
