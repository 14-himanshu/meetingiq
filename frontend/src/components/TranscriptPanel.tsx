import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { getSpeakerColor, formatTime } from '../lib/speakers'
import { Skeleton } from './ui/skeleton'
import type { TranscriptLine } from '../lib/api'

interface Props {
  lines: TranscriptLine[]
  isProcessing: boolean
}

export function TranscriptPanel({ lines, isProcessing }: Props) {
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
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 50
    autoScrollRef.current = atBottom
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Transcript
        </h2>
      </div>

      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 space-y-3"
      >
        {isProcessing && lines.length === 0 && (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex gap-2 items-start">
                <Skeleton className="h-5 w-16 rounded-full" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        )}

        <AnimatePresence>
          {lines.map((line, i) => {
            const color = getSpeakerColor(line.speaker)
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="flex gap-3 items-start"
              >
                <div className="flex-shrink-0 pt-0.5">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${color.bg}`}
                  >
                    {line.speaker}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-xs text-muted-foreground mr-2">
                    {formatTime(line.start)}
                  </span>
                  <span className="text-sm">{line.text}</span>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>

        <div ref={bottomRef} />
      </div>
    </div>
  )
}
