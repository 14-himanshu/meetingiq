import { useState, useEffect, useRef } from 'react'
import type { TranscriptLine, ActionItem, Decision, OpenQuestion } from '../lib/api'
import { API_BASE } from '../lib/api'

interface SSEState {
  transcript: TranscriptLine[]
  actionItems: ActionItem[]
  decisions: Decision[]
  questions: OpenQuestion[]
  summary: string
  title: string | null
  tags: string[]
  status: 'idle' | 'processing' | 'analyzing' | 'done' | 'error'
  error: string | null
  isConnected: boolean
}

export function useSSE(sessionId: string | null) {
  const [state, setState] = useState<SSEState>({
    transcript: [],
    actionItems: [],
    decisions: [],
    questions: [],
    summary: '',
    title: null,
    tags: [],
    status: 'idle',
    error: null,
    isConnected: false,
  })
  const retryCount = useRef(0)
  const esRef = useRef<EventSource | null>(null)
  const closedByClient = useRef(false)
  const retryTimer = useRef<number | null>(null)

  useEffect(() => {
    if (!sessionId) return
    closedByClient.current = false
    retryCount.current = 0

    function connect() {
      if (closedByClient.current) return
      const es = new EventSource(`${API_BASE}/stream/${sessionId}`)
      esRef.current = es

      es.onopen = () => {
        setState((s) => ({ ...s, isConnected: true }))
        retryCount.current = 0
      }

      es.addEventListener('processing_started', () =>
        setState((s) => ({ ...s, status: 'processing', error: null }))
      )

      es.addEventListener('transcript', (e) => {
        const d = JSON.parse((e as MessageEvent).data)
        setState((s) => ({ ...s, transcript: [...s.transcript, d] }))
      })

      es.addEventListener('analyzing', () =>
        setState((s) => ({ ...s, status: 'analyzing' }))
      )

      es.addEventListener('action_item', (e) => {
        const d = JSON.parse((e as MessageEvent).data)
        setState((s) => ({ ...s, actionItems: [...s.actionItems, d] }))
      })

      es.addEventListener('decision', (e) => {
        const d = JSON.parse((e as MessageEvent).data)
        setState((s) => ({ ...s, decisions: [...s.decisions, d] }))
      })

      es.addEventListener('question', (e) => {
        const d = JSON.parse((e as MessageEvent).data)
        setState((s) => ({ ...s, questions: [...s.questions, d] }))
      })

      es.addEventListener('question_resolved', (e) => {
        const d = JSON.parse((e as MessageEvent).data)
        setState((s) => ({
          ...s,
          questions: s.questions.map((q) =>
            q.id === d.id ? { ...q, resolved: true } : q
          ),
        }))
      })

      es.addEventListener('summary', (e) => {
        const d = JSON.parse((e as MessageEvent).data)
        setState((s) => ({ ...s, summary: d.text }))
      })

      es.addEventListener('title_updated', (e) => {
        const d = JSON.parse((e as MessageEvent).data)
        setState((s) => ({ ...s, title: d.title }))
      })

      es.addEventListener('tags_updated', (e) => {
        const d = JSON.parse((e as MessageEvent).data)
        setState((s) => ({ ...s, tags: d.tags || [] }))
      })

      es.addEventListener('error', (e) => {
        if (e instanceof MessageEvent && e.data) {
          const d = JSON.parse(e.data)
          setState((s) => ({ ...s, status: 'error', error: d.message }))
        }
      })

      es.addEventListener('done', () => {
        closedByClient.current = true
        setState((s) => ({ ...s, status: 'done', isConnected: false }))
        es.close()
      })

      es.onerror = () => {
        es.close()
        setState((s) => ({ ...s, isConnected: false }))
        if (closedByClient.current) return
        if (retryCount.current < 5) {
          retryCount.current++
          retryTimer.current = window.setTimeout(
            connect,
            Math.min(1000 * 2 ** retryCount.current, 30000)
          )
        } else {
          setState((s) => ({
            ...s,
            status: 'error',
            error: 'Connection lost. Please refresh.',
          }))
        }
      }
    }

    connect()
    return () => {
      closedByClient.current = true
      if (retryTimer.current) window.clearTimeout(retryTimer.current)
      esRef.current?.close()
    }
  }, [sessionId])

  return state
}
