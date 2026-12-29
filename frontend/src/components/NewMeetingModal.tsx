import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  IconMicrophone,
  IconPlayerStop,
  IconUpload,
} from '@tabler/icons-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { createSession } from '../lib/api'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: 'upload' | 'record'
}

const FORMAT_PILLS = ['MP3', 'MP4', 'WAV', 'MOV', 'WEBM']

export function NewMeetingModal({
  open,
  onOpenChange,
  initialTab = 'upload',
}: Props) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [tab, setTab] = useState<'upload' | 'record'>(initialTab)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Recording tab state
  const [micPermission, setMicPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown')
  const [mics, setMics] = useState<MediaDeviceInfo[]>([])
  const [selectedMic, setSelectedMic] = useState('')
  const [isRecording, setIsRecording] = useState(false)

  useEffect(() => {
    if (open) {
      setTab(initialTab)
      setFile(null)
      setTitle('')
      setSubmitting(false)
      setIsRecording(false)
    }
  }, [open, initialTab])

  const loadDevices = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((t) => t.stop())
      setMicPermission('granted')
      const devices = await navigator.mediaDevices.enumerateDevices()
      const audioInputs = devices.filter((d) => d.kind === 'audioinput')
      setMics(audioInputs)
      if (audioInputs.length > 0 && !selectedMic) {
        setSelectedMic(audioInputs[0].deviceId)
      }
    } catch {
      setMicPermission('denied')
    }
  }

  useEffect(() => {
    if (open && tab === 'record' && micPermission === 'unknown') {
      navigator.mediaDevices
        ?.enumerateDevices()
        .then((devices) => {
          const audioInputs = devices.filter((d) => d.kind === 'audioinput')
          if (audioInputs.some((d) => d.label)) {
            setMicPermission('granted')
            setMics(audioInputs)
            if (audioInputs[0] && !selectedMic) setSelectedMic(audioInputs[0].deviceId)
          }
        })
        .catch(() => {})
    }
  }, [open, tab, micPermission, selectedMic])

  const handleFilePick = (f: File) => {
    const valid =
      f.type.startsWith('audio/') ||
      f.type.startsWith('video/') ||
      /\.(mp3|mp4|wav|mov|webm|m4a|ogg)$/i.test(f.name)
    if (!valid) {
      alert('Unsupported format. Upload MP3, MP4, WAV, MOV, or WEBM.')
      return
    }
    setFile(f)
    if (!title.trim()) {
      setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '))
    }
  }

  const handleStartAnalysis = async () => {
    if (!file) return
    setSubmitting(true)
    try {
      const { id } = await createSession(
        title.trim() || 'Uploaded Recording',
        'live'
      )
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      onOpenChange(false)
      navigate(`/session/${id}`, { state: { initialFile: file } })
    } catch {
      alert('Failed to create meeting session.')
      setSubmitting(false)
    }
  }

  const handleStartLiveRecording = async () => {
    if (micPermission !== 'granted') {
      await loadDevices()
    }
    setSubmitting(true)
    try {
      const { id } = await createSession(title.trim() || 'Live Meeting', 'live')
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      setIsRecording(true)
      onOpenChange(false)
      navigate(`/session/${id}?record=1`)
    } catch {
      alert('Failed to start recording session.')
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg modal-surface text-zinc-100 p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-5 pb-0">
          <DialogTitle className="text-base font-semibold">
            New meeting
          </DialogTitle>
        </DialogHeader>

        {/* Underline Tabs */}
        <div className="px-6 mt-4 border-b border-zinc-800 flex gap-6 text-xs font-medium">
          <button
            onClick={() => setTab('upload')}
            className={`pb-2.5 border-b-2 -mb-px transition-colors ${
              tab === 'upload'
                ? 'border-indigo-500 text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Upload File
          </button>
          <button
            onClick={() => setTab('record')}
            className={`pb-2.5 border-b-2 -mb-px transition-colors ${
              tab === 'record'
                ? 'border-indigo-500 text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Record Live
          </button>
        </div>

        <div className="p-6">
          {tab === 'upload' ? (
            <div className="space-y-4">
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
                  if (f) handleFilePick(f)
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-500/5'
                    : file
                    ? 'border-emerald-500/50 bg-emerald-500/5'
                    : 'border-zinc-700 hover:border-zinc-500 bg-zinc-950/60'
                }`}
              >
                <IconUpload
                  className="h-6 w-6 mx-auto text-zinc-400 mb-2.5"
                  stroke={1.5}
                />
                {file ? (
                  <>
                    <p className="text-sm font-medium text-white truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-zinc-400 mt-1">
                      {(file.size / (1024 * 1024)).toFixed(1)} MB · Click to change
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-zinc-200">
                      Drop your recording here, or click to browse
                    </p>
                    <div className="flex flex-wrap justify-center gap-1.5 mt-3">
                      {FORMAT_PILLS.map((fmt) => (
                        <span
                          key={fmt}
                          className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400"
                        >
                          {fmt}
                        </span>
                      ))}
                    </div>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,video/mp4,video/quicktime,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleFilePick(f)
                  }}
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  Session title{' '}
                  <span className="text-zinc-600">(optional — auto-generated if empty)</span>
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Q4 Product Sync"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                disabled={!file || submitting}
                onClick={handleStartAnalysis}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-sm font-medium text-white transition-colors"
              >
                {submitting ? 'Starting...' : 'Start Analysis'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {micPermission !== 'granted' ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-6 text-center space-y-3">
                  <IconMicrophone
                    className="h-7 w-7 text-zinc-300 mx-auto"
                    stroke={1.5}
                  />
                  <div>
                    <p className="text-sm font-medium text-zinc-100">
                      {micPermission === 'denied'
                        ? 'Microphone access blocked'
                        : 'Allow microphone access'}
                    </p>
                    <p className="text-xs text-zinc-400 mt-1">
                      {micPermission === 'denied'
                        ? 'Enable microphone permission in your browser settings and try again.'
                        : 'Grant permission so MeetingIQ can transcribe live from your mic.'}
                    </p>
                  </div>
                  <button
                    onClick={loadDevices}
                    className="px-4 py-2 rounded-lg border border-zinc-700 hover:bg-zinc-900 text-xs font-medium text-zinc-200 transition-colors"
                  >
                    Request microphone access
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      Microphone
                    </label>
                    <select
                      value={selectedMic}
                      onChange={(e) => setSelectedMic(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:border-indigo-500"
                    >
                      {mics.map((m, idx) => (
                        <option key={m.deviceId || idx} value={m.deviceId}>
                          {m.label || `Microphone ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      Session title <span className="text-zinc-600">(optional)</span>
                    </label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Daily Standup"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 flex flex-col items-center gap-3">
                <button
                  onClick={handleStartLiveRecording}
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-medium text-white transition-colors"
                >
                  {isRecording ? (
                    <>
                      <IconPlayerStop className="h-4 w-4" />
                      Stop & Analyze
                    </>
                  ) : (
                    <>
                      <IconMicrophone className="h-4 w-4" stroke={1.8} />
                      {submitting ? 'Opening studio...' : 'Start Recording'}
                    </>
                  )}
                </button>
                <p className="text-[11px] text-zinc-500">
                  Works in Chrome, Firefox, and Safari
                </p>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
