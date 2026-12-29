const SPEAKER_PALETTE = [
  { hex: '#60A5FA', text: 'text-[#60A5FA]', dot: 'bg-[#60A5FA]', border: 'border-l-[#60A5FA]' },
  { hex: '#34D399', text: 'text-[#34D399]', dot: 'bg-[#34D399]', border: 'border-l-[#34D399]' },
  { hex: '#F59E0B', text: 'text-[#F59E0B]', dot: 'bg-[#F59E0B]', border: 'border-l-[#F59E0B]' },
  { hex: '#A78BFA', text: 'text-[#A78BFA]', dot: 'bg-[#A78BFA]', border: 'border-l-[#A78BFA]' },
  { hex: '#F87171', text: 'text-[#F87171]', dot: 'bg-[#F87171]', border: 'border-l-[#F87171]' },
]

const speakerMap = new Map<string, number>()

export function getSpeakerColor(speaker: string) {
  if (!speakerMap.has(speaker)) {
    speakerMap.set(speaker, speakerMap.size % SPEAKER_PALETTE.length)
  }
  return SPEAKER_PALETTE[speakerMap.get(speaker)!]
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
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}h ${m}m`
  if (s > 0) return `${m}m ${s}s`
  return `${m}m`
}
