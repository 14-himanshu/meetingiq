import { useEffect, useRef, useState } from 'react'
import { IconCheck, IconCopy, IconSend } from '@tabler/icons-react'
import { streamChat, type ChatMessage } from '../lib/api'

interface Props {
  sessionId: string
  initialMessages: ChatMessage[]
  isDemo?: boolean
}

const SUGGESTIONS = [
  'Who owns the most tasks?',
  'What was decided?',
  'Give me a 3-line summary',
  'What questions are unresolved?',
]

const DEMO_REPLIES: Record<string, string> = {
  'Who owns the most tasks?':
    'Marcus Cole owns 2 action items (cross-browser QA and Resend config), while Alice Chen and Priya Nair each own 1.',
  'What was decided?':
    '1. Launch the redesigned dashboard by end of month.\n2. Use PostgreSQL full-text search with Alembic migrations.\n3. Enable Resend email summaries in v1 with graceful fallback.',
  'Give me a 3-line summary':
    'The team aligned on shipping the MeetingIQ dashboard by month-end.\nPostgreSQL full-text search and live browser recording are ready for launch.\nResend email summaries will ship in v1 while onboarding doc ownership remains open.',
  'What questions are unresolved?':
    'Two questions remain open: who owns onboarding documentation before launch, and whether custom webhooks should wait for v1.1.',
}

export function ChatTab({ sessionId, initialMessages, isDemo = false }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMessages(initialMessages)
  }, [initialMessages])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const copyMessage = async (id: string, content: string) => {
    await navigator.clipboard.writeText(content)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 1200)
  }

  const sendMessage = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || streaming) return

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    }
    const assistantId = crypto.randomUUID()
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMsg, assistantMsg])
    setInput('')
    setStreaming(true)

    if (isDemo) {
      const reply =
        DEMO_REPLIES[trimmed] ||
        'In this sample meeting, the team locked the Q4 dashboard launch, PostgreSQL full-text search, and v1 Resend email summaries.'
      const words = reply.split(' ')
      for (let i = 0; i < words.length; i++) {
        await new Promise((r) => setTimeout(r, 28))
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: (m.content ? m.content + ' ' : '') + words[i] }
              : m
          )
        )
      }
      setStreaming(false)
      return
    }

    try {
      await streamChat(sessionId, trimmed, (token) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: m.content + token } : m
          )
        )
      })
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: 'Failed to respond. Please try again.' }
            : m
        )
      )
    } finally {
      setStreaming(false)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`group flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className="relative max-w-[85%]">
              <div
                className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-900 border border-zinc-800 text-zinc-200'
                }`}
              >
                {m.content || (streaming ? '...' : '')}
              </div>
              {m.role === 'assistant' && m.content && (
                <button
                  onClick={() => copyMessage(m.id, m.content)}
                  title="Copy message"
                  className="absolute -right-7 top-1.5 p-1 rounded text-zinc-600 opacity-0 group-hover:opacity-100 hover:text-zinc-200 transition-all"
                >
                  {copiedId === m.id ? (
                    <IconCheck className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <IconCopy className="h-3.5 w-3.5" stroke={1.6} />
                  )}
                </button>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Suggestion chips (shown first time only) */}
      {messages.length === 0 && (
        <div className="px-4 pb-2 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => sendMessage(q)}
              className="text-xs px-2.5 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 hover:bg-zinc-900 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          sendMessage(input)
        }}
        className="p-3 border-t border-zinc-800/70 flex items-center gap-2 flex-shrink-0"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything about this meeting..."
          className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="h-9 w-9 rounded-lg bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center text-white disabled:opacity-40 flex-shrink-0 transition-colors"
        >
          <IconSend className="h-4 w-4" stroke={1.8} />
        </button>
      </form>
    </div>
  )
}
