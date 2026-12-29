import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { getSpeakerColor, formatTime } from '../lib/speakers'
import { Skeleton } from './ui/skeleton'
import type { TranscriptLine } from '../lib/api'

interface Props {
  lines: TranscriptLine[]
  speakers?: Record<string, string>
  isProcessing: boolean
}

export function TranscriptPanel({ lines, speakers = {}, isProcessing }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const autoScrollRef = useRef(true)

  useEffect(() => {
    if (autoScrollRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [lines])

  const handleScroll = () => {
    const el = containerRef.current
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60
    autoScrollRef.current = atBottom
  }

  return (
    <div className="flex flex-col h-full bg-[#09090B]">
      <div className="px-6 py-3 border-b border-zinc-800/70 flex items-center justify-between">
        <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
          Transcript
        </h2>
        <span className="text-[11px] text-zinc-600 font-mono">
          {lines.length} segments
        </span>
      </div>

      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-6 py-5 space-y-5 pb-24"
      >
        {isProcessing && lines.length === 0 && (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="border-l-2 border-zinc-800 pl-4 space-y-2">
                <Skeleton className="h-3 w-20 bg-zinc-900" />
                <Skeleton className="h-4 w-full bg-zinc-900" />
                <Skeleton className="h-4 w-3/4 bg-zinc-900" />
              </div>
            ))}
          </div>
        )}

        {lines.map((line, i) => {
          const color = getSpeakerColor(line.speaker)
          const displayName = speakers[line.speaker] || line.speaker
          return (
            <motion.div
              key={`${i}-${line.start}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className={`group border-l-2 ${color.border} pl-4 py-0.5`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs font-medium ${color.text}`}>
                  {displayName}
                </span>
                <span className="text-[11px] text-zinc-600 font-mono opacity-0 group-hover:opacity-100 transition-opacity">
                  {formatTime(line.start)}
                </span>
              </div>
              <p className="text-sm text-zinc-300 leading-relaxed">
                {line.text}
              </p>
            </motion.div>
          )
        })}

        <div ref={bottomRef} />
      </div>
    </div>
  )
}
