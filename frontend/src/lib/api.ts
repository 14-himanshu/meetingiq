import axios from 'axios'
import { supabase } from './supabase'

const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

const api = axios.create({ baseURL: BASE_URL })

api.interceptors.request.use(async (config) => {
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`
  }
  return config
})

export const API_BASE = BASE_URL

export interface Session {
  id: string
  title: string
  created_at: string
  status: string
  transcript: TranscriptLine[]
  action_items: ActionItem[]
  decisions: Decision[]
  open_questions: OpenQuestion[]
}

export interface TranscriptLine {
  speaker: string
  text: string
  start: number
}

export interface ActionItem {
  id: string
  person: string
  task: string
  deadline: string | null
  quote: string
}

export interface Decision {
  id: string
  decision_text: string
  made_by: string | null
  quote: string
}

export interface OpenQuestion {
  id: string
  question_text: string
  raised_by: string | null
  resolved: boolean
}

interface RawTranscriptLine {
  speaker?: string
  speaker_label?: string
  text: string
  start?: number
  timestamp_seconds?: number
}

interface RawSession extends Omit<Session, 'transcript'> {
  transcript?: RawTranscriptLine[]
  transcript_lines?: RawTranscriptLine[]
}

function normalizeSession(raw: RawSession): Session {
  const lines = raw.transcript ?? raw.transcript_lines ?? []
  return {
    id: raw.id,
    title: raw.title,
    created_at: raw.created_at,
    status: raw.status,
    transcript: lines.map((l) => ({
      speaker: l.speaker ?? l.speaker_label ?? 'Speaker 1',
      text: l.text,
      start: l.start ?? l.timestamp_seconds ?? 0,
    })),
    action_items: raw.action_items ?? [],
    decisions: raw.decisions ?? [],
    open_questions: raw.open_questions ?? [],
  }
}

export const createSession = (title: string) =>
  api.post<{ id: string }>('/sessions', { title }).then((r) => r.data)

export const getSessions = () =>
  api.get<RawSession[]>('/sessions').then((r) => r.data.map(normalizeSession))

export const getSession = (id: string) =>
  api.get<RawSession>(`/sessions/${id}`).then((r) => normalizeSession(r.data))

export const deleteSession = (id: string) =>
  api.delete(`/sessions/${id}`)

export const uploadAudio = (
  sessionId: string,
  file: File,
  onProgress?: (pct: number) => void
) =>
  api.post(
    `/audio/${sessionId}/upload`,
    (() => {
      const fd = new FormData()
      fd.append('file', file)
      return fd
    })(),
    {
      onUploadProgress: (e) =>
        onProgress?.(Math.round((e.loaded * 100) / (e.total ?? 1))),
    }
  )
