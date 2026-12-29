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
  completed?: boolean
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

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface Session {
  id: string
  title: string
  created_at: string
  duration_seconds: number | null
  status: string
  summary: string | null
  tags: string[]
  speakers: Record<string, string>
  action_item_count: number
  completed_action_item_count: number
  decision_count: number
  open_question_count: number
  speaker_count: number
  transcript: TranscriptLine[]
  action_items: ActionItem[]
  decisions: Decision[]
  open_questions: OpenQuestion[]
  chat_messages: ChatMessage[]
}

export interface SearchResult {
  id: string
  title: string
  created_at: string
  excerpt: string
  match_type: string
  tags: string[]
}

export interface AnalyticsData {
  total_meetings: number
  meetings_this_month: number
  action_items_this_week: number
  total_hours_recorded: number
  avg_duration_seconds: number
  meetings_by_week: { week: string; meetings: number }[]
  action_items: { total: number; completed: number; pending: number }
  heatmap: { date: string; count: number }[]
  top_speakers: { speaker: string; lines: number }[]
  topic_words: { word: string; count: number }[]
}

interface RawTranscriptLine {
  speaker?: string
  speaker_label?: string
  text: string
  start?: number
  timestamp_seconds?: number
}

interface RawSession extends Partial<Omit<Session, 'transcript'>> {
  id: string
  title: string
  created_at: string
  status: string
  transcript?: RawTranscriptLine[]
  transcript_lines?: RawTranscriptLine[]
}

function normalizeSession(raw: RawSession): Session {
  const lines = raw.transcript ?? raw.transcript_lines ?? []
  return {
    id: raw.id,
    title: raw.title,
    created_at: raw.created_at,
    duration_seconds: raw.duration_seconds ?? null,
    status: raw.status,
    summary: raw.summary ?? null,
    tags: raw.tags ?? [],
    speakers: raw.speakers ?? {},
    action_item_count: raw.action_item_count ?? raw.action_items?.length ?? 0,
    completed_action_item_count:
      raw.completed_action_item_count ??
      raw.action_items?.filter((a) => a.completed).length ??
      0,
    decision_count: raw.decision_count ?? raw.decisions?.length ?? 0,
    open_question_count:
      raw.open_question_count ??
      raw.open_questions?.filter((q) => !q.resolved).length ??
      0,
    speaker_count: raw.speaker_count ?? 0,
    transcript: lines.map((l) => ({
      speaker: l.speaker ?? l.speaker_label ?? 'Speaker 1',
      text: l.text,
      start: l.start ?? l.timestamp_seconds ?? 0,
    })),
    action_items: raw.action_items ?? [],
    decisions: raw.decisions ?? [],
    open_questions: raw.open_questions ?? [],
    chat_messages: raw.chat_messages ?? [],
  }
}

export const createSession = (title: string, status: 'live' | 'processing' | 'done' = 'live') =>
  api.post<{ id: string }>('/sessions', { title, status }).then((r) => r.data)

export const getSessions = (tag?: string) =>
  api
    .get<RawSession[]>('/sessions', { params: tag ? { tag } : undefined })
    .then((r) => r.data.map(normalizeSession))

export const getSession = (id: string) =>
  api.get<RawSession>(`/sessions/${id}`).then((r) => normalizeSession(r.data))

export const updateSession = (
  id: string,
  payload: Partial<Pick<Session, 'title' | 'status' | 'duration_seconds' | 'tags' | 'speakers'>>
) => api.patch<RawSession>(`/sessions/${id}`, payload).then((r) => normalizeSession(r.data))

export const deleteSession = (id: string) => api.delete(`/sessions/${id}`)

export const toggleActionItem = (sessionId: string, itemId: string, completed: boolean) =>
  api
    .patch<ActionItem>(`/sessions/${sessionId}/action-items/${itemId}`, { completed })
    .then((r) => r.data)

export const finalizeSession = (sessionId: string) =>
  api.post<{ status: string; title: string; tags: string[] }>(`/sessions/${sessionId}/finalize`).then((r) => r.data)

export const searchSessions = (q: string) =>
  api.get<SearchResult[]>('/sessions/search', { params: { q } }).then((r) => r.data)

export const getAnalytics = () =>
  api.get<AnalyticsData>('/analytics').then((r) => r.data)

export const sendSummaryEmail = (sessionId: string, recipients: string[]) =>
  api.post(`/sessions/${sessionId}/send-email`, { recipients }).then((r) => r.data)

export const uploadAudio = (
  sessionId: string,
  file: File,
  onProgress?: (pct: number) => void
) => {
  const fd = new FormData()
  fd.append('file', file)
  return api.post(`/audio/${sessionId}/upload`, fd, {
    onUploadProgress: (e) =>
      onProgress?.(Math.round((e.loaded * 100) / (e.total ?? 1))),
  })
}

export const uploadChunk = (
  sessionId: string,
  blob: Blob,
  speaker = 'Speaker 1',
  offsetSeconds = 0
) => {
  const fd = new FormData()
  const ext = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm'
  fd.append('file', blob, `chunk.${ext}`)
  fd.append('speaker', speaker)
  fd.append('offset_seconds', String(offsetSeconds))
  return api.post(`/audio/${sessionId}/chunk`, fd).then((r) => r.data)
}

export async function streamChat(
  sessionId: string,
  message: string,
  onToken: (token: string) => void
): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`
  }

  const res = await fetch(`${API_BASE}/sessions/${sessionId}/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ message }),
  })
  if (!res.ok || !res.body) {
    throw new Error(`Chat request failed (${res.status})`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split('\n\n')
    buffer = parts.pop() ?? ''
    for (const part of parts) {
      const line = part.trim()
      if (!line.startsWith('data:')) continue
      const jsonStr = line.slice(5).trim()
      if (!jsonStr) continue
      const event = JSON.parse(jsonStr)
      if (event.type === 'token' && event.content) {
        onToken(event.content)
      }
    }
  }
}
