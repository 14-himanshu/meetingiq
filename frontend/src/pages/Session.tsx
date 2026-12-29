import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import {
  IconArrowLeft,
  IconCheck,
  IconChevronUp,
  IconMail,
  IconMicrophone,
  IconPencil,
  IconPlus,
  IconShare,
  IconUpload,
  IconX,
} from '@tabler/icons-react'
import { Progress } from '../components/ui/progress'
import { TranscriptPanel } from '../components/TranscriptPanel'
import {
  IntelligencePanel,
  type IntelligenceTab,
} from '../components/IntelligencePanel'
import { ExportButton } from '../components/ExportButton'
import { RecordingModal } from '../components/RecordingModal'
import { SpeakerNamingModal } from '../components/SpeakerNamingModal'
import { EmailSummaryModal } from '../components/EmailSummaryModal'
import { SearchModal } from '../components/SearchModal'
import { useSSE } from '../hooks/useSSE'
import {
  uploadAudio,
  getSession,
  updateSession,
  toggleActionItem,
  type ActionItem,
  type TranscriptLine,
} from '../lib/api'
import { formatDuration, formatTime } from '../lib/speakers'
import { DEMO_SESSION, DEMO_SESSION_ID } from '../lib/demoSession'

function ConfettiBurst() {
  const pieces = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2
    const dist = 80 + (i % 4) * 35
    return {
      id: i,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist - 40,
      color: ['#60A5FA', '#34D399', '#F59E0B', '#A78BFA', '#6366F1'][i % 5],
    }
  })

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          animate={{ opacity: 0, x: p.x, y: p.y, scale: 0.4, rotate: 180 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className="absolute h-2 w-2 rounded-sm"
          style={{ backgroundColor: p.color }}
        />
      ))}
    </div>
  )
}

export default function Session() {
  const { id } = useParams<{ id: string }>()
  const isDemo = id === DEMO_SESSION_ID
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [uploadProgress, setUploadProgress] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [hasUploaded, setHasUploaded] = useState(false)
  const [pendingVideoPreview, setPendingVideoPreview] = useState<{
    file: File
    url: string
  } | null>(null)

  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [addingTag, setAddingTag] = useState(false)
  const [tagDraft, setTagDraft] = useState('')
  const [recordOpen, setRecordOpen] = useState(searchParams.get('record') === '1')
  const [speakersOpen, setSpeakersOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [copiedToast, setCopiedToast] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)

  const [activeTab, setActiveTab] = useState<IntelligenceTab>('actions')
  const [activeTranscriptIdx, setActiveTranscriptIdx] = useState<number | null>(null)
  const [highlightedActionId, setHighlightedActionId] = useState<string | null>(null)

  // Local overrides so Demo & optimistic edits feel instant
  const [localTitle, setLocalTitle] = useState<string | null>(null)
  const [localTags, setLocalTags] = useState<string[] | null>(null)
  const [localSpeakers, setLocalSpeakers] = useState<Record<string, string> | null>(null)
  const [localActionItems, setLocalActionItems] = useState<ActionItem[] | null>(null)
  const [localResolvedIds, setLocalResolvedIds] = useState<Record<string, boolean>>({})

  const fileInputRef = useRef<HTMLInputElement>(null)
  const autoUploadStartedRef = useRef(false)

  const sse = useSSE(id && !isDemo ? id : null)

  const { data: fetchedSession, refetch } = useQuery({
    queryKey: ['session', id],
    queryFn: () => getSession(id!),
    enabled: !!id && !isDemo,
    refetchOnWindowFocus: false,
  })
  const sessionData = isDemo ? DEMO_SESSION : fetchedSession

  useEffect(() => {
    if (sse.status === 'done') {
      setShowConfetti(true)
      const t = window.setTimeout(() => setShowConfetti(false), 1000)
      refetch()
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      queryClient.invalidateQueries({ queryKey: ['analytics'] })
      return () => window.clearTimeout(t)
    }
  }, [sse.status, refetch, queryClient])

  const startUpload = useCallback(
    async (file: File) => {
      if (!id || isDemo) return
      setPendingVideoPreview(null)
      setHasUploaded(true)
      setUploadProgress(0)
      try {
        await uploadAudio(id, file, setUploadProgress)
      } catch (err: unknown) {
        const message =
          (err as { response?: { data?: { detail?: string } } })?.response?.data
            ?.detail || 'Upload failed. Please try again.'
        alert(message)
        setHasUploaded(false)
      }
    },
    [id, isDemo]
  )

  useEffect(() => {
    const initialFile = (location.state as { initialFile?: File } | null)?.initialFile
    if (initialFile && id && !isDemo && !autoUploadStartedRef.current) {
      autoUploadStartedRef.current = true
      startUpload(initialFile)
    }
  }, [location.state, id, isDemo, startUpload])

  const handleFile = useCallback(
    async (file: File) => {
      if (!id || isDemo) return
      const isVideo =
        file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name)
      const isAudio =
        file.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(file.name)
      if (!isAudio && !isVideo) {
        alert('Unsupported format. Please upload an audio or video file.')
        return
      }
      if (isVideo) {
        setPendingVideoPreview({ file, url: URL.createObjectURL(file) })
        return
      }
      await startUpload(file)
    },
    [id, isDemo, startUpload]
  )

  const transcript =
    sse.transcript.length > 0 ? sse.transcript : (sessionData?.transcript ?? [])
  const baseActions =
    sse.actionItems.length > 0
      ? sse.actionItems
      : (sessionData?.action_items ?? [])
  const actionItems = localActionItems ?? baseActions
  const decisions =
    sse.decisions.length > 0 ? sse.decisions : (sessionData?.decisions ?? [])
  const questions = (
    sse.questions.length > 0
      ? sse.questions
      : (sessionData?.open_questions ?? [])
  ).map((q) =>
    q.id in localResolvedIds ? { ...q, resolved: localResolvedIds[q.id] } : q
  )
  const summary = sse.summary || sessionData?.summary || ''
  const title = localTitle ?? sse.title ?? sessionData?.title ?? 'Meeting'
  const tags =
    localTags ?? (sse.tags.length > 0 ? sse.tags : (sessionData?.tags ?? []))
  const speakers = localSpeakers ?? sessionData?.speakers ?? {}

  const speakerLabels = useMemo(() => {
    const set = new Set<string>()
    transcript.forEach((l) => set.add(l.speaker))
    return Array.from(set)
  }, [transcript])

  const isProcessing = sse.status === 'processing'
  const isAnalyzing = sse.status === 'analyzing'
  const isBusy = isProcessing || isAnalyzing
  const isAnalyzed =
    sse.status === 'done' || sessionData?.status === 'done' || isDemo
  const hasContent = transcript.length > 0

  // Keyboard shortcuts: Escape -> /dashboard, Cmd+E -> export md, Cmd+K -> search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA'

      if (e.key === 'Escape' && !recordOpen && !speakersOpen && !emailOpen && !searchOpen && !editingTitle) {
        navigate('/dashboard')
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e' && hasContent) {
        e.preventDefault()
        const md = [
          `# ${title}`,
          '',
          '## Summary',
          summary || 'No summary.',
          '',
          '## Action Items',
          ...actionItems.map((a) => `- [${a.completed ? 'x' : ' '}] ${a.task}`),
        ].join('\n')
        const blob = new Blob([md], { type: 'text/markdown' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${title.replace(/\s+/g, '-').toLowerCase()}.md`
        a.click()
        URL.revokeObjectURL(url)
      } else if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'c' &&
        !inInput
      ) {
        const sel = window.getSelection()
        const text = sel?.toString().trim()
        if (text && sel?.anchorNode) {
          const el =
            sel.anchorNode instanceof HTMLElement
              ? sel.anchorNode
              : sel.anchorNode.parentElement
          const block = el?.closest('[data-speaker]') as HTMLElement | null
          if (block) {
            const spk = block.getAttribute('data-speaker')
            const ts = block.getAttribute('data-timestamp')
            e.preventDefault()
            navigator.clipboard.writeText(`[${spk} - ${ts}]: ${text}`)
          }
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    navigate,
    recordOpen,
    speakersOpen,
    emailOpen,
    searchOpen,
    editingTitle,
    hasContent,
    title,
    summary,
    actionItems,
  ])

  const saveTitle = async () => {
    setEditingTitle(false)
    const next = titleDraft.trim()
    if (!next || next === title) return
    setLocalTitle(next)
    if (id && !isDemo) {
      await updateSession(id, { title: next })
      refetch()
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    }
  }

  const handleSaveSpeakers = async (updated: Record<string, string>) => {
    setLocalSpeakers(updated)
    if (id && !isDemo) {
      await updateSession(id, { speakers: updated })
      refetch()
    }
  }

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = tagDraft.trim().toLowerCase().replace(/\s+/g, '-')
    setAddingTag(false)
    setTagDraft('')
    if (!clean || tags.includes(clean)) return
    const next = [...tags, clean]
    setLocalTags(next)
    if (id && !isDemo) {
      await updateSession(id, { tags: next })
      refetch()
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    }
  }

  const handleRemoveTag = async (tagToRemove: string) => {
    const next = tags.filter((t) => t !== tagToRemove)
    setLocalTags(next)
    if (id && !isDemo) {
      await updateSession(id, { tags: next })
      refetch()
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    }
  }

  const handleToggleActionItem = async (itemId: string, completed: boolean) => {
    setLocalActionItems(
      actionItems.map((a) => (a.id === itemId ? { ...a, completed } : a))
    )
    if (id && !isDemo) {
      try {
        await toggleActionItem(id, itemId, completed)
        queryClient.invalidateQueries({ queryKey: ['analytics'] })
      } catch {
        // Keep optimistic UI
      }
    }
  }

  const handleAddActionItem = (task: string) => {
    const created: ActionItem = {
      id: crypto.randomUUID(),
      person: 'Unassigned',
      task,
      deadline: null,
      quote: '',
      completed: false,
    }
    setLocalActionItems([...actionItems, created])
  }

  const handleToggleQuestionResolved = (qid: string, resolved: boolean) => {
    setLocalResolvedIds((prev) => ({ ...prev, [qid]: resolved }))
  }

  const handleSelectLine = (line: TranscriptLine, idx: number) => {
    setActiveTranscriptIdx(idx)
    const match = actionItems.find(
      (a) =>
        a.quote &&
        (line.text.toLowerCase().includes(a.quote.toLowerCase().slice(0, 20)) ||
          a.quote.toLowerCase().includes(line.text.toLowerCase().slice(0, 20)))
    )
    if (match) {
      setActiveTab('actions')
      setHighlightedActionId(match.id)
      setMobileSheetOpen(true)
      window.setTimeout(() => setHighlightedActionId(null), 1800)
    }
  }

  const handleShare = async () => {
    await navigator.clipboard.writeText(window.location.href)
    setCopiedToast(true)
    setTimeout(() => setCopiedToast(false), 1800)
  }

  return (
    <div className="h-screen flex flex-col bg-[#09090B] text-zinc-100 overflow-hidden relative">
      {showConfetti && <ConfettiBurst />}

      {/* Copied toast */}
      <AnimatePresence>
        {copiedToast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-16 right-6 z-50 px-3 py-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300"
          >
            Copied!
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-width Top Bar */}
      <header className="h-14 border-b border-zinc-800/70 bg-zinc-950/90 backdrop-blur-md px-4 flex items-center gap-3 flex-shrink-0">
        <button
          onClick={() => navigate('/dashboard')}
          title="Back to Dashboard (Esc)"
          className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors"
        >
          <IconArrowLeft className="h-4 w-4" stroke={1.6} />
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-2.5 overflow-x-auto">
          {editingTitle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                saveTitle()
              }}
              className="flex items-center gap-1.5"
            >
              <input
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={saveTitle}
                className="bg-zinc-900 border border-indigo-500/60 rounded-md px-2.5 py-1 text-sm font-medium text-white w-56 focus:outline-none"
              />
              <button type="submit" className="p-1 text-emerald-400">
                <IconCheck className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <button
              onClick={() => {
                setTitleDraft(title)
                setEditingTitle(true)
              }}
              className="group inline-flex items-center gap-1.5 min-w-0 flex-shrink-0"
            >
              <h1 className="font-medium truncate text-sm text-white max-w-[260px]">
                {title}
              </h1>
              <IconPencil className="h-3 w-3 text-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          )}

          {/* Status badge */}
          {isBusy ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25 animate-pulse flex-shrink-0">
              Processing...
            </span>
          ) : isAnalyzed ? (
            <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 flex-shrink-0">
              Analyzed
            </span>
          ) : null}

          {/* 3-step progress while processing */}
          {isBusy && (
            <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-zinc-500 flex-shrink-0">
              <span className={isProcessing ? 'text-amber-300' : 'text-zinc-400'}>
                Transcribing
              </span>
              <span>→</span>
              <span className={isAnalyzing ? 'text-indigo-300' : ''}>Analyzing</span>
              <span>→</span>
              <span>Done</span>
            </div>
          )}

          {/* Tags (click to add/remove) */}
          <div className="hidden xl:flex items-center gap-1.5 flex-shrink-0">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400"
              >
                {tag}
                <button
                  onClick={() => handleRemoveTag(tag)}
                  className="text-zinc-600 hover:text-zinc-200"
                >
                  <IconX className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
            {addingTag ? (
              <form onSubmit={handleAddTag}>
                <input
                  autoFocus
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onBlur={handleAddTag}
                  placeholder="tag"
                  className="w-20 bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[11px] text-zinc-200 focus:outline-none"
                />
              </form>
            ) : (
              <button
                onClick={() => setAddingTag(true)}
                title="Add tag"
                className="p-1 rounded text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"
              >
                <IconPlus className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Right metadata & actions */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          {sessionData?.duration_seconds ? (
            <span className="hidden md:inline text-xs font-mono text-zinc-400">
              {formatDuration(sessionData.duration_seconds)}
            </span>
          ) : null}
          {speakerLabels.length > 0 && (
            <span className="hidden md:inline text-xs text-zinc-500">
              {speakerLabels.length} speaker{speakerLabels.length !== 1 ? 's' : ''}
            </span>
          )}
          {isProcessing && uploadProgress > 0 && uploadProgress < 100 && (
            <div className="w-20 hidden sm:block">
              <Progress value={uploadProgress} className="h-1 bg-zinc-800" />
            </div>
          )}
          <button
            onClick={() => setEmailOpen(true)}
            disabled={!hasContent || isDemo}
            title="Email summary"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-800 hover:bg-zinc-900 text-xs text-zinc-300 disabled:opacity-40 transition-colors"
          >
            <IconMail className="h-3.5 w-3.5" stroke={1.6} />
          </button>
          <ExportButton
            session={{
              ...sessionData,
              title,
              tags,
              speakers,
              transcript,
              action_items: actionItems,
              decisions,
              open_questions: questions,
              summary,
            }}
            disabled={!hasContent}
          />
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white transition-colors"
          >
            <IconShare className="h-3.5 w-3.5" stroke={1.6} />
            Share
          </button>
        </div>
      </header>

      {/* Main 60 / 40 split */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT PANEL (60%) */}
        <div
          className={`w-full md:w-[60%] h-full md:border-r border-zinc-800/70 overflow-hidden flex flex-col ${
            isDragging ? 'bg-indigo-500/5' : ''
          }`}
          onDragOver={(e) => {
            if (!hasContent && !hasUploaded) {
              e.preventDefault()
              setIsDragging(true)
            }
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            if (!hasContent && !hasUploaded) {
              e.preventDefault()
              setIsDragging(false)
              const f = e.dataTransfer.files[0]
              if (f) handleFile(f)
            }
          }}
        >
          {!hasUploaded && !hasContent ? (
            <div className="flex-1 flex items-center justify-center p-8">
              {pendingVideoPreview ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 max-w-md w-full space-y-4 text-center">
                  <video
                    src={pendingVideoPreview.url}
                    controls
                    className="w-full max-h-56 rounded-lg bg-black border border-zinc-800"
                  />
                  <p className="text-xs text-zinc-400 truncate">
                    {pendingVideoPreview.file.name}
                  </p>
                  <div className="flex justify-center gap-2">
                    <button
                      onClick={() => {
                        URL.revokeObjectURL(pendingVideoPreview.url)
                        setPendingVideoPreview(null)
                      }}
                      className="px-4 py-2 rounded-md text-xs text-zinc-400 hover:bg-zinc-900"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => startUpload(pendingVideoPreview.file)}
                      className="px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
                    >
                      Start Analysis
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`border border-dashed rounded-xl p-12 text-center max-w-md w-full cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-indigo-500 bg-indigo-500/5'
                      : 'border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  <IconUpload className="h-6 w-6 mx-auto text-zinc-400 mb-3" stroke={1.5} />
                  <p className="text-sm font-medium text-zinc-100">
                    Drop your audio or video file here
                  </p>
                  <p className="text-[11px] font-mono text-zinc-500 mt-2">
                    MP3 · WAV · M4A · OGG · MP4 · MOV · WEBM
                  </p>
                  <p className="text-xs text-zinc-500 mt-4">
                    or{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setRecordOpen(true)
                      }}
                      className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2"
                    >
                      record from microphone
                    </button>
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*,video/mp4,video/quicktime,video/webm"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handleFile(f)
                    }}
                  />
                </div>
              )}
            </div>
          ) : (
            <TranscriptPanel
              lines={transcript}
              speakers={speakers}
              isProcessing={isProcessing}
              activeIndex={activeTranscriptIdx}
              onSelectLine={handleSelectLine}
              onSpeakerClick={() => setSpeakersOpen(true)}
            />
          )}
        </div>

        {/* RIGHT PANEL (40%) — Desktop */}
        {id && (
          <div className="hidden md:block md:w-[40%] h-full overflow-hidden">
            <IntelligencePanel
              sessionId={id}
              isDemo={isDemo}
              actionItems={actionItems}
              decisions={decisions}
              questions={questions}
              summary={summary}
              chatMessages={sessionData?.chat_messages ?? []}
              speakers={speakers}
              isAnalyzing={isAnalyzing}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              highlightedActionId={highlightedActionId}
              onToggleActionItem={handleToggleActionItem}
              onAddActionItem={handleAddActionItem}
              onToggleQuestionResolved={handleToggleQuestionResolved}
            />
          </div>
        )}

        {/* MOBILE (< 768px) Bottom Sheet for Intelligence */}
        {id && (
          <>
            <button
              onClick={() => setMobileSheetOpen(true)}
              className="md:hidden fixed bottom-4 left-4 right-4 z-20 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-medium text-zinc-100 shadow-2xl"
            >
              <IconChevronUp className="h-4 w-4" />
              Intelligence ({actionItems.length} actions)
            </button>

            <AnimatePresence>
              {mobileSheetOpen && (
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                  className="md:hidden fixed inset-x-0 bottom-0 h-[78vh] z-40 rounded-t-2xl border-t border-zinc-800 bg-[#09090B] flex flex-col shadow-2xl"
                >
                  <div className="px-4 py-2 border-b border-zinc-800 flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-400">
                      Intelligence
                    </span>
                    <button
                      onClick={() => setMobileSheetOpen(false)}
                      className="p-1 text-zinc-400 hover:text-white"
                    >
                      <IconX className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <IntelligencePanel
                      sessionId={id}
                      isDemo={isDemo}
                      actionItems={actionItems}
                      decisions={decisions}
                      questions={questions}
                      summary={summary}
                      chatMessages={sessionData?.chat_messages ?? []}
                      speakers={speakers}
                      isAnalyzing={isAnalyzing}
                      activeTab={activeTab}
                      onTabChange={setActiveTab}
                      highlightedActionId={highlightedActionId}
                      onToggleActionItem={handleToggleActionItem}
                      onAddActionItem={handleAddActionItem}
                      onToggleQuestionResolved={handleToggleQuestionResolved}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>

      {/* Floating Record Button (when content exists) */}
      {hasContent && !isDemo && (
        <button
          onClick={() => setRecordOpen(true)}
          className="hidden md:inline-flex fixed bottom-5 left-[30%] -translate-x-1/2 z-20 items-center gap-1.5 px-3.5 py-2 rounded-full bg-zinc-900 border border-zinc-700 hover:border-indigo-500 text-xs font-medium text-zinc-200 shadow-lg transition-colors"
        >
          <IconMicrophone className="h-3.5 w-3.5 text-rose-400" stroke={1.8} />
          Record
        </button>
      )}

      {id && (
        <>
          <RecordingModal
            open={recordOpen}
            onOpenChange={setRecordOpen}
            sessionId={id}
            onFinished={() => {
              refetch()
              queryClient.invalidateQueries({ queryKey: ['sessions'] })
            }}
          />
          <SpeakerNamingModal
            open={speakersOpen}
            onOpenChange={setSpeakersOpen}
            speakerLabels={speakerLabels}
            initialMap={speakers}
            onSave={handleSaveSpeakers}
          />
          <EmailSummaryModal
            open={emailOpen}
            onOpenChange={setEmailOpen}
            sessionId={id}
          />
          <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
        </>
      )}
    </div>
  )
}
