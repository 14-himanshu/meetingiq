import { useMemo, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  IconArrowRight,
  IconArrowUpRight,
  IconCheck,
  IconDots,
  IconFilter,
  IconMicrophone,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react'
import { Layout } from '../components/Layout'
import { Skeleton } from '../components/ui/skeleton'
import { NewMeetingModal } from '../components/NewMeetingModal'
import {
  getSessions,
  getAnalytics,
  createSession,
  updateSession,
  deleteSession,
  type Session,
} from '../lib/api'
import { formatDuration } from '../lib/speakers'
import { DEMO_SESSION_ID } from '../lib/demoSession'

type TimeFilter = 'all' | 'week' | 'month'

function groupByDate(sessions: Session[]): { label: string; items: Session[] }[] {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const yesterdayStart = todayStart - 86400000
  const weekStart = todayStart - 7 * 86400000

  const groups: Record<string, Session[]> = {
    Today: [],
    Yesterday: [],
    'This week': [],
    Earlier: [],
  }

  for (const s of sessions) {
    const t = new Date(s.created_at).getTime()
    if (t >= todayStart) groups.Today.push(s)
    else if (t >= yesterdayStart) groups.Yesterday.push(s)
    else if (t >= weekStart) groups['This week'].push(s)
    else groups.Earlier.push(s)
  }

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }))
}

function shortDate(created: string): string {
  return new Date(created).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

export default function Dashboard() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const quickFileRef = useRef<HTMLInputElement>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<'upload' | 'record'>('upload')
  const [searchQuery, setSearchQuery] = useState('')
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all')
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['sessions'],
    queryFn: () => getSessions(),
  })

  const { data: analytics } = useQuery({
    queryKey: ['analytics'],
    queryFn: getAnalytics,
  })

  const availableTags = useMemo(() => {
    const set = new Set<string>()
    sessions.forEach((s) => s.tags?.forEach((t) => set.add(t)))
    return Array.from(set).sort()
  }, [sessions])

  const filteredSessions = useMemo(() => {
    const now = Date.now()
    return sessions.filter((s) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const hit =
          s.title.toLowerCase().includes(q) ||
          (s.summary || '').toLowerCase().includes(q) ||
          (s.tags || []).some((t) => t.toLowerCase().includes(q))
        if (!hit) return false
      }
      if (selectedTag && !s.tags?.includes(selectedTag)) return false
      const ageDays = (now - new Date(s.created_at).getTime()) / 86400000
      if (timeFilter === 'week' && ageDays > 7) return false
      if (timeFilter === 'month' && ageDays > 30) return false
      return true
    })
  }, [sessions, searchQuery, selectedTag, timeFilter])

  const grouped = useMemo(() => groupByDate(filteredSessions), [filteredSessions])

  const deleteMutation = useMutation({
    mutationFn: deleteSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      queryClient.invalidateQueries({ queryKey: ['analytics'] })
    },
  })

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      updateSession(id, { title }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
  })

  const openModal = (tab: 'upload' | 'record' = 'upload') => {
    setModalTab(tab)
    setModalOpen(true)
  }

  const handleQuickFile = async (file: File) => {
    const { id } = await createSession(
      file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ') || 'Uploaded Recording',
      'live'
    )
    queryClient.invalidateQueries({ queryKey: ['sessions'] })
    navigate(`/session/${id}`, { state: { initialFile: file } })
  }

  const handleRename = (session: Session) => {
    setMenuOpenId(null)
    const next = window.prompt('Rename meeting:', session.title)
    if (next && next.trim() && next.trim() !== session.title) {
      renameMutation.mutate({ id: session.id, title: next.trim() })
    }
  }

  const stats = [
    {
      label: 'Total Meetings',
      value: analytics?.total_meetings ?? sessions.length,
    },
    {
      label: 'Action Items',
      value: analytics?.action_items?.total ?? 0,
    },
    {
      label: 'Hours Recorded',
      value: `${(analytics?.total_hours_recorded ?? 0).toFixed(1)}h`,
    },
    {
      label: 'This Week',
      value: analytics?.action_items_this_week ?? 0,
    },
  ]

  const hasFilters = Boolean(searchQuery.trim() || selectedTag || timeFilter !== 'all')

  return (
    <Layout onNewMeeting={openModal}>
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-zinc-800/70">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
          Meetings
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <IconSearch
              className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2"
              stroke={1.6}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search meetings..."
              className="w-44 sm:w-56 bg-zinc-950 border border-zinc-800 rounded-md pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
            />
          </div>

          {/* Filter Dropdown */}
          <div className="relative">
            <button
              onClick={() => setFilterOpen((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs transition-colors ${
                hasFilters
                  ? 'border-indigo-500/50 text-indigo-300 bg-indigo-500/10'
                  : 'border-zinc-800 text-zinc-300 hover:bg-zinc-900'
              }`}
            >
              <IconFilter className="h-3.5 w-3.5" stroke={1.6} />
              Filter
            </button>
            {filterOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setFilterOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-48 z-30 rounded-lg modal-surface shadow-2xl p-1.5 space-y-1 text-xs">
                  <p className="px-2 py-1 text-[10px] uppercase tracking-wider text-zinc-500">
                    Timeframe
                  </p>
                  {(
                    [
                      ['all', 'All'],
                      ['week', 'This week'],
                      ['month', 'This month'],
                    ] as [TimeFilter, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => {
                        setTimeFilter(val)
                        setFilterOpen(false)
                      }}
                      className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between hover:bg-zinc-800 ${
                        timeFilter === val ? 'text-white' : 'text-zinc-400'
                      }`}
                    >
                      {label}
                      {timeFilter === val && <IconCheck className="h-3.5 w-3.5 text-indigo-400" />}
                    </button>
                  ))}

                  {availableTags.length > 0 && (
                    <>
                      <div className="border-t border-zinc-800 my-1" />
                      <p className="px-2 py-1 text-[10px] uppercase tracking-wider text-zinc-500">
                        Tags
                      </p>
                      <button
                        onClick={() => {
                          setSelectedTag(null)
                          setFilterOpen(false)
                        }}
                        className={`w-full text-left px-2 py-1.5 rounded hover:bg-zinc-800 ${
                          selectedTag === null ? 'text-white' : 'text-zinc-400'
                        }`}
                      >
                        All tags
                      </button>
                      {availableTags.map((tag) => (
                        <button
                          key={tag}
                          onClick={() => {
                            setSelectedTag(tag)
                            setFilterOpen(false)
                          }}
                          className={`w-full text-left px-2 py-1.5 rounded hover:bg-zinc-800 flex items-center justify-between ${
                            selectedTag === tag ? 'text-white' : 'text-zinc-400'
                          }`}
                        >
                          <span className="truncate">{tag}</span>
                          {selectedTag === tag && (
                            <IconCheck className="h-3.5 w-3.5 text-indigo-400" />
                          )}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => openModal('upload')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white transition-colors"
          >
            <IconPlus className="h-3.5 w-3.5" stroke={2} />
            New Meeting
          </button>
        </div>
      </div>

      {/* Stats Row — always visible even at 0 meetings */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 py-6">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-zinc-800/80 bg-transparent px-4 py-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl font-semibold tracking-tight text-white">
                {stat.value}
              </span>
              <IconArrowUpRight className="h-3.5 w-3.5 text-zinc-600" stroke={1.6} />
            </div>
            <p className="text-xs text-zinc-500 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="space-y-2 py-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-md bg-zinc-900" />
          ))}
        </div>
      )}

      {/* Empty State + Quick Start (when 0 meetings total) */}
      {!isLoading && sessions.length === 0 && (
        <div className="pt-4 pb-12">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-white">No meetings yet</h2>
            <p className="text-sm text-[#94A3B8] mt-1">
              Upload a recording or start live capture to get started
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-4">
              <button
                onClick={() => openModal('upload')}
                className="px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white transition-colors"
              >
                Upload file
              </button>
              <button
                onClick={() => openModal('record')}
                className="px-4 py-2 rounded-md border border-zinc-800 hover:bg-zinc-900 text-xs font-medium text-zinc-200 transition-colors"
              >
                Start recording
              </button>
            </div>
          </div>

          {/* 2-Column Quick Start Grid */}
          <div className="grid md:grid-cols-2 gap-4">
            {/* Left: Upload a recording */}
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDragging(false)
                const f = e.dataTransfer.files[0]
                if (f) handleQuickFile(f)
              }}
              onClick={() => quickFileRef.current?.click()}
              className={`rounded-xl border border-dashed p-8 text-center cursor-pointer transition-colors flex flex-col items-center justify-center min-h-[220px] ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-500/5'
                  : 'border-zinc-800 hover:border-zinc-600 bg-zinc-950/50'
              }`}
            >
              <IconUpload className="h-6 w-6 text-zinc-400 mb-3" stroke={1.5} />
              <p className="text-sm font-medium text-zinc-100">
                Upload a recording
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Drag and drop or click to browse
              </p>
              <p className="text-[11px] font-mono text-zinc-600 mt-3">
                MP3 · MP4 · WAV · MOV · WEBM
              </p>
              <input
                ref={quickFileRef}
                type="file"
                accept="audio/*,video/mp4,video/quicktime,video/webm"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleQuickFile(f)
                }}
              />
            </div>

            {/* Right: Record live */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-8 text-center flex flex-col items-center justify-center min-h-[220px]">
              <button
                onClick={() => openModal('record')}
                className="group h-14 w-14 rounded-full border border-zinc-700 bg-zinc-900 hover:border-indigo-500 hover:bg-indigo-500/10 flex items-center justify-center mb-4 transition-all hover:scale-105"
              >
                <IconMicrophone
                  className="h-6 w-6 text-zinc-200 group-hover:text-indigo-400 group-hover:animate-pulse"
                  stroke={1.6}
                />
              </button>
              <p className="text-sm font-medium text-zinc-100">Record live</p>
              <p className="text-xs text-zinc-400 mt-1">
                Start recording from your microphone
              </p>
              <p className="text-[11px] text-zinc-600 mt-3">
                Works in Chrome, Firefox, Safari
              </p>
            </div>
          </div>

          {/* What you'll get + Sample link */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-zinc-800/60">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
              <span className="text-zinc-500">What you&apos;ll get:</span>
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-3.5 w-3.5 text-zinc-500" />
                Full transcript
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-3.5 w-3.5 text-zinc-500" />
                Action items
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-3.5 w-3.5 text-zinc-500" />
                Key decisions
              </span>
            </div>

            <button
              onClick={() => navigate(`/session/${DEMO_SESSION_ID}`)}
              className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
            >
              or try with a sample →
            </button>
          </div>
        </div>
      )}

      {/* Filtered empty state */}
      {!isLoading && sessions.length > 0 && filteredSessions.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-sm text-zinc-400">No meetings match your filters.</p>
          <button
            onClick={() => {
              setSearchQuery('')
              setSelectedTag(null)
              setTimeFilter('all')
            }}
            className="mt-3 text-xs text-indigo-400 hover:text-indigo-300"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Linear-style Meeting List */}
      {!isLoading && filteredSessions.length > 0 && (
        <div className="space-y-8 pb-8">
          {grouped.map((group) => (
            <section key={group.label}>
              <h2 className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 px-3 mb-1.5">
                {group.label}
              </h2>
              <div className="divide-y divide-zinc-800/40">
                {group.items.map((session) => (
                  <div
                    key={session.id}
                    onClick={() => navigate(`/session/${session.id}`)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setMenuOpenId(menuOpenId === session.id ? null : session.id)
                    }}
                    className="group relative flex items-center gap-3 px-3 py-3 rounded-md hover:bg-[#ffffff08] cursor-pointer transition-colors"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${
                        session.status === 'done'
                          ? 'bg-emerald-500'
                          : session.status === 'processing'
                          ? 'bg-amber-400 animate-pulse'
                          : 'bg-indigo-500'
                      }`}
                    />

                    <span className="text-sm font-medium text-zinc-100 truncate flex-1 min-w-0">
                      {session.title || 'Untitled Meeting'}
                    </span>

                    <div className="hidden lg:flex items-center gap-1.5">
                      {session.tags?.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <span className="hidden sm:inline text-xs font-mono text-zinc-500 w-12 text-right">
                      {formatDuration(session.duration_seconds)}
                    </span>

                    <span className="text-[11px] font-mono text-zinc-400 w-10 text-right">
                      {session.action_item_count > 0
                        ? `${session.action_item_count} act`
                        : '—'}
                    </span>

                    <span className="text-xs text-zinc-500 w-14 text-right">
                      {shortDate(session.created_at)}
                    </span>

                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setMenuOpenId(menuOpenId === session.id ? null : session.id)
                        }}
                        aria-label="Meeting options"
                        className="p-1 rounded text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-zinc-200 hover:bg-zinc-800 transition-all"
                      >
                        <IconDots className="h-3.5 w-3.5" />
                      </button>

                      {menuOpenId === session.id && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={(e) => {
                              e.stopPropagation()
                              setMenuOpenId(null)
                            }}
                          />
                          <div className="absolute right-0 mt-1 w-32 z-30 rounded-lg modal-surface shadow-2xl p-1 text-xs">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleRename(session)
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-zinc-200 hover:bg-zinc-800"
                            >
                              <IconPencil className="h-3.5 w-3.5" />
                              Rename
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setMenuOpenId(null)
                                if (confirm('Delete this meeting?')) {
                                  deleteMutation.mutate(session.id)
                                }
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-rose-400 hover:bg-rose-500/10"
                            >
                              <IconTrash className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    <IconArrowRight className="h-3.5 w-3.5 text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <NewMeetingModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        initialTab={modalTab}
      />
    </Layout>
  )
}
