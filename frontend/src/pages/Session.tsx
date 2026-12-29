import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  IconArrowLeft,
  IconCheck,
  IconMail,
  IconMicrophone,
  IconPencil,
  IconUpload,
  IconUsers,
} from '@tabler/icons-react'
import { Progress } from '../components/ui/progress'
import { ShimmerButton } from '../components/ui/shimmer-button'
import { TranscriptPanel } from '../components/TranscriptPanel'
import { IntelligencePanel } from '../components/IntelligencePanel'
import { ExportButton } from '../components/ExportButton'
import { RecordingModal } from '../components/RecordingModal'
import { SpeakerNamingModal } from '../components/SpeakerNamingModal'
import { EmailSummaryModal } from '../components/EmailSummaryModal'
import { useSSE } from '../hooks/useSSE'
import {
  uploadAudio,
  getSession,
  updateSession,
  toggleActionItem,
} from '../lib/api'
import { formatDuration } from '../lib/speakers'
import { DEMO_SESSION, DEMO_SESSION_ID } from '../lib/demoSession'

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
  const [recordOpen, setRecordOpen] = useState(searchParams.get('record') === '1')
  const [speakersOpen, setSpeakersOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const sse = useSSE(id && !isDemo ? id : null)

  const { data: fetchedSession, refetch } = useQuery({
    queryKey: ['session', id],
    queryFn: () => getSession(id!),
    enabled: !!id && !isDemo,
    refetchOnWindowFocus: false,
  })
  const sessionData = isDemo ? DEMO_SESSION : fetchedSession
  const autoUploadStartedRef = useRef(false)

  useEffect(() => {
    if (sse.status === 'done') {
      refetch()
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      queryClient.invalidateQueries({ queryKey: ['analytics'] })
    }
  }, [sse.status, refetch, queryClient])

  const startUpload = useCallback(
    async (file: File) => {
      if (!id) return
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
    [id]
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
      if (!id) return
      const isVideo =
        file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name)
      const isAudio =
        file.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(file.name)
      if (!isAudio && !isVideo) {
        alert('Unsupported format. Please upload an audio or video file.')
        return
      }
      if (file.size > 500 * 1024 * 1024) {
        alert('File too large. Max size is 500MB.')
        return
      }
      if (isVideo) {
        setPendingVideoPreview({ file, url: URL.createObjectURL(file) })
        return
      }
      await startUpload(file)
    },
    [id, startUpload]
  )

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const transcript =
    sse.transcript.length > 0 ? sse.transcript : (sessionData?.transcript ?? [])
  const actionItems =
    sse.actionItems.length > 0
      ? sse.actionItems
      : (sessionData?.action_items ?? [])
  const decisions =
    sse.decisions.length > 0 ? sse.decisions : (sessionData?.decisions ?? [])
  const questions =
    sse.questions.length > 0
      ? sse.questions
      : (sessionData?.open_questions ?? [])
  const summary = sse.summary || sessionData?.summary || ''
  const title = sse.title || sessionData?.title || 'Meeting'
  const tags = sse.tags.length > 0 ? sse.tags : (sessionData?.tags ?? [])
  const speakers = sessionData?.speakers ?? {}

  const speakerLabels = useMemo(() => {
    const set = new Set<string>()
    transcript.forEach((l) => set.add(l.speaker))
    return Array.from(set)
  }, [transcript])

  const saveTitle = async () => {
    setEditingTitle(false)
    if (!id || !titleDraft.trim() || titleDraft.trim() === title) return
    await updateSession(id, { title: titleDraft.trim() })
    refetch()
    queryClient.invalidateQueries({ queryKey: ['sessions'] })
  }

  const handleSaveSpeakers = async (updated: Record<string, string>) => {
    if (!id) return
    await updateSession(id, { speakers: updated })
    refetch()
  }

  const handleToggleActionItem = async (itemId: string, completed: boolean) => {
    if (!id) return
    try {
      await toggleActionItem(id, itemId, completed)
      refetch()
      queryClient.invalidateQueries({ queryKey: ['analytics'] })
    } catch {
      // Non-fatal
    }
  }

  const isProcessing = sse.status === 'processing'
  const isAnalyzing = sse.status === 'analyzing'
  const hasContent = transcript.length > 0

  return (
    <div className="h-screen flex flex-col bg-[#09090B] text-zinc-100 overflow-hidden relative">
      {/* Minimal top bar */}
      <header className="h-14 border-b border-zinc-800/70 bg-zinc-950/90 backdrop-blur-md px-4 flex items-center gap-3 flex-shrink-0">
        <button
          onClick={() => navigate('/')}
          className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors"
        >
          <IconArrowLeft className="h-4 w-4" stroke={1.6} />
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-3">
          {editingTitle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                saveTitle()
              }}
              className="flex items-center gap-1.5 flex-1 max-w-md"
            >
              <input
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={saveTitle}
                className="bg-zinc-900 border border-indigo-500/60 rounded-md px-2.5 py-1 text-sm font-medium text-white flex-1 focus:outline-none"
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
              className="group inline-flex items-center gap-1.5 min-w-0"
            >
              <h1 className="font-medium truncate text-sm text-white">
                {title}
              </h1>
              <IconPencil className="h-3 w-3 text-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
            </button>
          )}

          <div className="hidden lg:flex items-center gap-2 text-xs text-zinc-500">
            {sessionData?.duration_seconds ? (
              <span className="font-mono">
                {formatDuration(sessionData.duration_seconds)}
              </span>
            ) : null}
            {(isProcessing || isAnalyzing) && (
              <span className="text-indigo-400">
                {isProcessing ? 'Transcribing...' : 'Analyzing...'}
              </span>
            )}
            {tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {isProcessing && uploadProgress > 0 && uploadProgress < 100 && (
          <div className="w-24 hidden sm:block">
            <Progress value={uploadProgress} className="h-1 bg-zinc-800" />
          </div>
        )}

        <div className="flex items-center gap-2">
          {speakerLabels.length > 0 && (
            <button
              onClick={() => setSpeakersOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-800 hover:bg-zinc-900 text-xs text-zinc-300 transition-colors"
            >
              <IconUsers className="h-3.5 w-3.5" stroke={1.6} />
              Speakers
            </button>
          )}
          <button
            onClick={() => setEmailOpen(true)}
            disabled={!hasContent}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-800 hover:bg-zinc-900 text-xs text-zinc-300 disabled:opacity-40 transition-colors"
          >
            <IconMail className="h-3.5 w-3.5" stroke={1.6} />
            Share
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
        </div>
      </header>

      {/* Upload zone */}
      {!hasUploaded && !hasContent && (
        <div
          className={`flex-1 flex items-center justify-center p-8 transition-colors ${
            isDragging ? 'bg-indigo-500/5' : ''
          }`}
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {pendingVideoPreview ? (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 max-w-lg w-full space-y-4 text-center">
              <video
                src={pendingVideoPreview.url}
                controls
                className="w-full max-h-64 rounded-lg bg-black border border-zinc-800"
              />
              <p className="text-xs text-zinc-400 truncate">
                {pendingVideoPreview.file.name}
              </p>
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => {
                    URL.revokeObjectURL(pendingVideoPreview.url)
                    setPendingVideoPreview(null)
                  }}
                  className="px-4 py-2 rounded-md text-xs text-zinc-400 hover:bg-zinc-900 transition-colors"
                >
                  Cancel
                </button>
                <ShimmerButton onClick={() => startUpload(pendingVideoPreview.file)}>
                  Extract & analyze
                </ShimmerButton>
              </div>
            </div>
          ) : (
            <div
              className={`border border-dashed rounded-xl p-12 text-center max-w-md w-full transition-colors cursor-pointer ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-500/5'
                  : 'border-zinc-800 hover:border-zinc-600'
              }`}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload className="h-6 w-6 mx-auto text-zinc-400 mb-3" stroke={1.5} />
              <p className="text-sm font-medium text-zinc-100">
                Drop an audio or video file
              </p>
              <p className="text-xs text-zinc-500 mt-1 mb-4">
                or click to browse
              </p>
              <p className="text-[11px] text-zinc-600 font-mono">
                mp3 · wav · m4a · ogg · mp4 · mov · webm
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,video/mp4,video/quicktime,video/webm,video/x-matroska"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleFile(f)
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* 60 / 40 split */}
      {(hasUploaded || hasContent) && id && (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          <div className="w-full md:w-[60%] h-1/2 md:h-full border-b md:border-b-0 md:border-r border-zinc-800/70 overflow-hidden">
            <TranscriptPanel
              lines={transcript}
              speakers={speakers}
              isProcessing={isProcessing}
            />
          </div>
          <div className="w-full md:w-[40%] h-1/2 md:h-full overflow-hidden">
            <IntelligencePanel
              sessionId={id}
              actionItems={actionItems}
              decisions={decisions}
              questions={questions}
              summary={summary}
              chatMessages={sessionData?.chat_messages ?? []}
              speakers={speakers}
              isAnalyzing={isAnalyzing}
              onToggleActionItem={handleToggleActionItem}
            />
          </div>
        </div>
      )}

      {/* Floating record button */}
      <ShimmerButton
        onClick={() => setRecordOpen(true)}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 rounded-full px-4 py-2 text-xs"
      >
        <IconMicrophone className="h-3.5 w-3.5" stroke={1.8} />
        Record
      </ShimmerButton>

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
        </>
      )}
    </div>
  )
}
