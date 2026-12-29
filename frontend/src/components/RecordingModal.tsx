import { useEffect, useRef, useState } from 'react'
import {
  IconMicrophone,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
} from '@tabler/icons-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { uploadChunk, finalizeSession } from '../lib/api'
import { formatTime } from '../lib/speakers'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  sessionId: string
  onFinished?: () => void
}

function getSupportedMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ]
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type
    }
  }
  return ''
}

export function RecordingModal({ open, onOpenChange, sessionId, onFinished }: Props) {
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [isStopping, setIsStopping] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [speaker, setSpeaker] = useState('Speaker 1')
  const [error, setError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number | null>(null)
  const timerRef = useRef<number | null>(null)
  const chunkOffsetRef = useRef(0)
  const pendingUploadsRef = useRef<Promise<unknown>[]>([])
  const speakerRef = useRef(speaker)

  useEffect(() => {
    speakerRef.current = speaker
  }, [speaker])

  const stopVisualization = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    audioCtxRef.current?.close().catch(() => {})
    audioCtxRef.current = null
    analyserRef.current = null
  }

  const cleanupStream = () => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    stopVisualization()
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    mediaRecorderRef.current = null
  }

  const drawWaveform = () => {
    const canvas = canvasRef.current
    const analyser = analyserRef.current
    if (!canvas || !analyser) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const bufferLength = analyser.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)

    const render = () => {
      rafRef.current = requestAnimationFrame(render)
      analyser.getByteFrequencyData(dataArray)
      const { width, height } = canvas
      ctx.clearRect(0, 0, width, height)

      const bars = 40
      const gap = 4
      const barWidth = (width - gap * (bars - 1)) / bars
      const step = Math.max(1, Math.floor(bufferLength / bars))

      for (let i = 0; i < bars; i++) {
        const value = dataArray[i * step] / 255
        const barHeight = Math.max(4, value * (height - 12))
        const x = i * (barWidth + gap)
        const y = (height - barHeight) / 2
        ctx.fillStyle = '#6366f1'
        ctx.beginPath()
        ctx.roundRect(x, y, barWidth, barHeight, 2)
        ctx.fill()
      }
    }
    render()
  }

  const startRecording = async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext
      const audioCtx = new AudioCtx()
      audioCtxRef.current = audioCtx
      const source = audioCtx.createMediaStreamSource(stream)
      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 128
      source.connect(analyser)
      analyserRef.current = analyser

      const mimeType = getSupportedMimeType()
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream)
      mediaRecorderRef.current = recorder

      chunkOffsetRef.current = 0
      pendingUploadsRef.current = []

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          const offset = chunkOffsetRef.current
          chunkOffsetRef.current += 10
          pendingUploadsRef.current.push(
            uploadChunk(sessionId, e.data, speakerRef.current, offset).catch(() => {})
          )
        }
      }

      recorder.start(10000)
      setIsRecording(true)
      setIsPaused(false)
      setElapsed(0)
      timerRef.current = window.setInterval(() => setElapsed((p) => p + 1), 1000)
      drawWaveform()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Microphone access denied. Check browser permissions.'
      )
    }
  }

  const togglePause = () => {
    const recorder = mediaRecorderRef.current
    if (!recorder) return
    if (isPaused) {
      recorder.resume()
      timerRef.current = window.setInterval(() => setElapsed((p) => p + 1), 1000)
      setIsPaused(false)
    } else {
      recorder.pause()
      if (timerRef.current) window.clearInterval(timerRef.current)
      setIsPaused(true)
    }
  }

  const stopRecording = async () => {
    const recorder = mediaRecorderRef.current
    if (!recorder) return
    setIsStopping(true)

    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve()
      if (recorder.state !== 'inactive') recorder.stop()
      else resolve()
    })

    cleanupStream()
    setIsRecording(false)
    setIsPaused(false)

    await Promise.allSettled(pendingUploadsRef.current)
    try {
      await finalizeSession(sessionId)
    } catch {
      // Non-fatal
    }
    setIsStopping(false)
    onOpenChange(false)
    onFinished?.()
  }

  useEffect(() => {
    if (!open) {
      cleanupStream()
      setIsRecording(false)
      setIsPaused(false)
      setElapsed(0)
      setError(null)
    }
    return () => cleanupStream()
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md modal-surface text-zinc-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            {isRecording && !isPaused ? (
              <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
            ) : (
              <IconMicrophone className="h-4 w-4 text-zinc-300" stroke={1.6} />
            )}
            <span>{isRecording ? 'Recording' : 'Live recording'}</span>
            {isRecording && (
              <span className="ml-auto font-mono text-xs text-rose-400">
                {formatTime(elapsed)}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-4 h-24 flex items-center justify-center">
            <canvas ref={canvasRef} width={360} height={72} className="w-full h-full" />
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Active speaker</span>
            <select
              value={speaker}
              onChange={(e) => setSpeaker(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 rounded-md px-2.5 py-1 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
            >
              {['Speaker 1', 'Speaker 2', 'Speaker 3', 'Speaker 4'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-center gap-2.5 pt-1">
            {!isRecording ? (
              <button
                onClick={startRecording}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white transition-colors"
              >
                <IconMicrophone className="h-3.5 w-3.5" stroke={1.8} />
                Start recording
              </button>
            ) : (
              <>
                <button
                  onClick={togglePause}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-zinc-800 hover:bg-zinc-900 text-xs text-zinc-200 transition-colors"
                >
                  {isPaused ? (
                    <>
                      <IconPlayerPlay className="h-3.5 w-3.5" />
                      Resume
                    </>
                  ) : (
                    <>
                      <IconPlayerPause className="h-3.5 w-3.5" />
                      Pause
                    </>
                  )}
                </button>
                <button
                  onClick={stopRecording}
                  disabled={isStopping}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-medium text-white transition-colors"
                >
                  <IconPlayerStop className="h-3.5 w-3.5" />
                  {isStopping ? 'Finalizing...' : 'Stop'}
                </button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
