import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IconCheck,
  IconFileText,
  IconMessage,
  IconSearch,
} from '@tabler/icons-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { searchSessions, type SearchResult } from '../lib/api'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function highlight(text: string, query: string) {
  if (!query.trim()) return text
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark key={i} className="bg-indigo-500/30 text-indigo-200 rounded px-0.5">
        {part}
      </mark>
    ) : (
      part
    )
  )
}

export function SearchModal({ open, onOpenChange }: Props) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) {
      setQuery('')
      setResults([])
    }
  }, [open])

  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      return
    }
    const timer = window.setTimeout(async () => {
      setLoading(true)
      try {
        setResults(await searchSessions(query.trim()))
      } catch {
        setResults([])
      } finally {
        setLoading(false)
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query])

  const iconFor = (type: string) => {
    if (type === 'transcript') return <IconMessage className="h-3.5 w-3.5 text-zinc-400" stroke={1.6} />
    if (type === 'action_item') return <IconCheck className="h-3.5 w-3.5 text-zinc-400" stroke={1.6} />
    return <IconFileText className="h-3.5 w-3.5 text-zinc-400" stroke={1.6} />
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl modal-surface text-zinc-100 p-0 overflow-hidden gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Search meetings</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800/80">
          <IconSearch className="h-4 w-4 text-zinc-500 flex-shrink-0" stroke={1.6} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, transcripts, summaries, action items..."
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
        </div>

        <div className="max-h-96 overflow-y-auto p-1.5">
          {loading && (
            <p className="text-xs text-zinc-500 text-center py-8">Searching...</p>
          )}
          {!loading && query.trim() && results.length === 0 && (
            <p className="text-xs text-zinc-500 text-center py-8">
              No matches for &ldquo;{query}&rdquo;
            </p>
          )}
          {!loading && !query.trim() && (
            <p className="text-xs text-zinc-500 text-center py-8">
              Type to search across all your meetings
            </p>
          )}

          {results.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                onOpenChange(false)
                navigate(`/session/${r.id}`)
              }}
              className="w-full text-left p-2.5 rounded-md hover:bg-zinc-900 transition-colors space-y-1"
            >
              <div className="flex items-center gap-2">
                {iconFor(r.match_type)}
                <span className="text-sm font-medium text-zinc-100 truncate">
                  {highlight(r.title, query)}
                </span>
                <span className="ml-auto text-[11px] text-zinc-500 flex-shrink-0">
                  {new Date(r.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <p className="text-xs text-zinc-400 line-clamp-2 pl-5">
                {highlight(r.excerpt, query)}
              </p>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
