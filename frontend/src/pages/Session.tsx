import { useState, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Upload } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Progress } from '../components/ui/progress'
import { TranscriptPanel } from '../components/TranscriptPanel'
import { IntelligencePanel } from '../components/IntelligencePanel'
import { ExportButton } from '../components/ExportButton'
import { useSSE } from '../hooks/useSSE'
import { uploadAudio, getSession } from '../lib/api'

export default function Session() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [hasUploaded, setHasUploaded] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const sse = useSSE(id ?? null)

  const { data: sessionData } = useQuery({
    queryKey: ['session', id],
    queryFn: () => getSession(id!),
    enabled: !!id,
    refetchOnWindowFocus: false,
  })

  const handleFile = useCallback(
    async (file: File) => {
      if (!id) return
      const allowed = [
        'audio/mpeg',
        'audio/mp3',
        'audio/wav',
        'audio/x-wav',
        'audio/wave',
        'audio/mp4',
        'audio/m4a',
        'audio/x-m4a',
        'audio/ogg',
        'audio/webm',
        'audio/flac',
        'video/mp4',
        'video/webm',
      ]
      if (!allowed.includes(file.type)) {
        alert('Unsupported format. Please upload an audio or video file.')
        return
      }
      if (file.size > 500 * 1024 * 1024) {
        alert('File too large. Max size is 500MB.')
        return
      }
      setHasUploaded(true)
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
  const summary = sse.summary || ''

  const isProcessing = sse.status === 'processing'
  const isAnalyzing = sse.status === 'analyzing'
  const hasContent = transcript.length > 0

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <header className="border-b px-4 py-3 flex items-center gap-3 flex-shrink-0">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/')}
          className="gap-1 p-1"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="font-semibold truncate text-sm">
            {sessionData?.title || 'Meeting'}
          </h1>
          {(isProcessing || isAnalyzing) && (
            <p className="text-xs text-muted-foreground">
              {isProcessing ? 'Transcribing audio...' : 'Analyzing with AI...'}
            </p>
          )}
        </div>
        {isProcessing && uploadProgress < 100 && (
          <div className="w-32">
            <Progress value={uploadProgress} className="h-1.5" />
          </div>
        )}
        <ExportButton
          session={{
            ...sessionData,
            transcript,
            action_items: actionItems,
            decisions,
            open_questions: questions,
            summary,
          }}
          disabled={!hasContent}
        />
      </header>

      {!hasUploaded && !hasContent && (
        <div
          className={`flex-1 flex items-center justify-center p-8 transition-colors ${
            isDragging ? 'bg-primary/5' : ''
          }`}
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <div
            className={`border-2 border-dashed rounded-xl p-12 text-center max-w-md w-full transition-colors cursor-pointer ${
              isDragging
                ? 'border-primary bg-primary/5'
                : 'border-muted-foreground/25 hover:border-primary/50'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
            <p className="font-medium mb-1">Drop your audio file here</p>
            <p className="text-sm text-muted-foreground mb-4">
              or click to browse
            </p>
            <p className="text-xs text-muted-foreground">
              .mp3 · .mp4 · .wav · .m4a · .ogg · .webm
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/mp4,video/webm"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleFile(f)
              }}
            />
          </div>
        </div>
      )}

      {(hasUploaded || hasContent) && (
        <div className="flex-1 flex overflow-hidden">
          <div className="w-1/2 border-r overflow-hidden flex flex-col">
            <TranscriptPanel lines={transcript} isProcessing={isProcessing} />
          </div>
          <div className="w-1/2 overflow-hidden flex flex-col">
            <IntelligencePanel
              actionItems={actionItems}
              decisions={decisions}
              questions={questions}
              summary={summary}
              isAnalyzing={isAnalyzing}
            />
          </div>
        </div>
      )}
    </div>
  )
}
