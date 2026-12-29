import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { IconArrowDown, IconCheck, IconCopy } from '@tabler/icons-react'
import { getSpeakerColor, formatTime } from '../lib/speakers'
import { Skeleton } from './ui/skeleton'
import type { TranscriptLine } from '../lib/api'

interface Props {
  lines: TranscriptLine[]
  speakers?: Record<string, string>
  isProcessing: boolean
  activeIndex?: number | null
  onSelectLine?: (line: TranscriptLine, index: number) => void
  onSpeakerClick?: () => void
}

export function TranscriptPanel({
  lines,
  speakers = {},
  isProcessing,
  activeIndex = null,
  onSelectLine,
  onSpeakerClick,
}: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [autoScrollPaused, setAutoScrollPaused] = useState(false)
  const [copiedAll, setCopiedAll] = useState(false)

  const uniqueSpeakers = useMemo(() => {
    const set = new Set<string>()
    lines.forEach((l) => set.add(l.speaker))
    return Array.from(set)
  }, [lines])

  const wordCount = useMemo(
    () =>
      lines.reduce(
        (acc, l) => acc + l.text.trim().split(/\s+/).filter(Boolean).length,
        0
      ),
    [lines]
  )

  useEffect(() => {
    if (!autoScrollPaused && isProcessing) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [lines, autoScrollPaused, isProcessing])

  const handleScroll = () => {
    const el = containerRef.current
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60
    setAutoScrollPaused(!atBottom && isProcessing)
  }

  const copyAll = async () => {
    const text = lines
      .map(
        (l) =>
          `[${speakers[l.speaker] || l.speaker} - ${formatTime(l.start)}]: ${l.text}`
      )
      .join('\n\n')
    await navigator.clipboard.writeText(text)
    setCopiedAll(true)
    setTimeout(() => setCopiedAll(false), 1500)
  }

  const resumeScroll = () => {
    setAutoScrollPaused(false)
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="relative flex flex-col h-full bg-[#09090B]">
      {/* Header */}
      <div className="px-6 py-3 border-b border-zinc-800/70 flex items-center gap-3 flex-shrink-0">
        <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400">
          Transcript
        </h2>
        <span className="text-[11px] text-zinc-600 font-mono">
          {wordCount} words
        </span>
        {lines.length > 0 && (
          <button
            onClick={copyAll}
            className="ml-auto inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded hover:bg-zinc-900 transition-colors"
          >
            {copiedAll ? (
              <>
                <IconCheck className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <IconCopy className="h-3.5 w-3.5" stroke={1.6} />
                Copy all
              </>
            )}
          </button>
        )}
      </div>

      {/* Speaker legend chips */}
      {uniqueSpeakers.length > 0 && (
        <div className="px-6 py-2.5 border-b border-zinc-800/50 flex flex-wrap items-center gap-3 flex-shrink-0">
          {uniqueSpeakers.map((label) => {
            const color = getSpeakerColor(label)
            const name = speakers[label] || label
            return (
              <button
                key={label}
                onClick={onSpeakerClick}
                title="Click to rename speakers"
                className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white transition-colors"
              >
                <span
                  className="h-2 w-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: color.hex }}
                />
                <span>{name}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Granola-style readable prose transcript (NO chat bubbles) */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-6 sm:px-10 py-6 space-y-6 pb-28"
      >
        {isProcessing && lines.length === 0 && (
          <div className="space-y-6 max-w-2xl">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-20 bg-zinc-900" />
                  <Skeleton className="h-3 w-10 bg-zinc-900" />
                </div>
                <Skeleton className="h-4 w-full bg-zinc-900" />
                <Skeleton className="h-4 w-4/5 bg-zinc-900" />
              </div>
            ))}
          </div>
        )}

        <div className="max-w-2xl space-y-5">
          {lines.map((line, i) => {
            const color = getSpeakerColor(line.speaker)
            const displayName = speakers[line.speaker] || line.speaker
            const isSelected = activeIndex === i
            return (
              <motion.div
                key={`${i}-${line.start}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.25 }}
                data-speaker={displayName}
                data-timestamp={formatTime(line.start)}
                onClick={() => onSelectLine?.(line, i)}
                className={`-mx-3 px-3 py-2 rounded-md cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-indigo-500/10 ring-1 ring-indigo-500/30'
                    : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onSpeakerClick?.()
                    }}
                    className="text-xs font-medium hover:underline"
                    style={{ color: color.hex }}
                  >
                    {displayName}
                  </button>
                  <span className="text-[11px] text-zinc-500 font-mono">
                    {formatTime(line.start)}
                  </span>
                </div>
                <p className="text-[15px] text-zinc-200 leading-[1.7] font-normal">
                  {line.text}
                </p>
              </motion.div>
            )
          })}
        </div>

        <div ref={bottomRef} />
      </div>

      {/* Resume auto-scroll pill */}
      {autoScrollPaused && (
        <button
          onClick={resumeScroll}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-700 text-xs text-zinc-200 shadow-lg hover:bg-zinc-800 transition-colors"
        >
          <IconArrowDown className="h-3.5 w-3.5" />
          Resume scroll
        </button>
      )}
    </div>
  )
}
