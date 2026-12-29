import { useState } from 'react'
import { IconSquare, IconSquareCheck } from '@tabler/icons-react'
import { Skeleton } from './ui/skeleton'
import { ChatTab } from './ChatTab'
import type { ActionItem, ChatMessage, Decision, OpenQuestion } from '../lib/api'

interface Props {
  sessionId: string
  actionItems: ActionItem[]
  decisions: Decision[]
  questions: OpenQuestion[]
  summary: string
  chatMessages: ChatMessage[]
  speakers?: Record<string, string>
  isAnalyzing: boolean
  onToggleActionItem?: (itemId: string, completed: boolean) => void
}

type TabKey = 'actions' | 'decisions' | 'questions' | 'summary' | 'chat'

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((p, i) =>
    p.startsWith('**') && p.endsWith('**') ? (
      <strong key={i} className="font-medium text-zinc-100">
        {p.slice(2, -2)}
      </strong>
    ) : (
      p
    )
  )
}

function MarkdownSummary({ content }: { content: string }) {
  const blocks = content.split(/\n+/).map((l) => l.trim()).filter(Boolean)
  const nodes: React.ReactNode[] = []
  let bullets: string[] = []

  const flushBullets = (keyPrefix: string) => {
    if (bullets.length === 0) return
    nodes.push(
      <ul key={keyPrefix} className="list-disc pl-5 space-y-1.5 text-sm text-[#94A3B8]">
        {bullets.map((b, i) => (
          <li key={i}>{renderInline(b)}</li>
        ))}
      </ul>
    )
    bullets = []
  }

  blocks.forEach((line, idx) => {
    if (line.startsWith('### ')) {
      flushBullets(`b-${idx}`)
      nodes.push(
        <h3 key={`h3-${idx}`} className="text-xs font-semibold uppercase tracking-wider text-zinc-200 pt-2">
          {line.slice(4)}
        </h3>
      )
    } else if (line.startsWith('## ')) {
      flushBullets(`b-${idx}`)
      nodes.push(
        <h3 key={`h2-${idx}`} className="text-sm font-semibold text-white pt-2">
          {line.slice(3)}
        </h3>
      )
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      bullets.push(line.slice(2))
    } else {
      flushBullets(`b-${idx}`)
      nodes.push(
        <p key={`p-${idx}`} className="text-sm text-[#94A3B8] leading-relaxed">
          {renderInline(line)}
        </p>
      )
    }
  })
  flushBullets('b-end')

  return <div className="space-y-3">{nodes}</div>
}

export function IntelligencePanel({
  sessionId,
  actionItems,
  decisions,
  questions,
  summary,
  chatMessages,
  speakers = {},
  isAnalyzing,
  onToggleActionItem,
}: Props) {
  const [tab, setTab] = useState<TabKey>('actions')

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: 'actions', label: 'Actions', count: actionItems.length },
    { key: 'decisions', label: 'Decisions', count: decisions.length },
    {
      key: 'questions',
      label: 'Questions',
      count: questions.filter((q) => !q.resolved).length,
    },
    { key: 'summary', label: 'Summary' },
    { key: 'chat', label: 'Chat' },
  ]

  const resolveSpeaker = (label: string | null) =>
    label ? speakers[label] || label : null

  return (
    <div className="flex flex-col h-full bg-[#09090B]">
      {/* Underline tabs */}
      <div className="px-4 border-b border-zinc-800/70 flex items-center gap-5 overflow-x-auto">
        {tabs.map((t) => {
          const active = tab === t.key
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`relative py-3 text-xs font-medium whitespace-nowrap transition-colors border-b-2 -mb-px ${
                active
                  ? 'border-indigo-500 text-white'
                  : 'border-transparent text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {t.label}
              {typeof t.count === 'number' && t.count > 0 && (
                <span className="ml-1.5 text-[10px] font-mono text-zinc-500">
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {tab === 'chat' ? (
        <div className="flex-1 overflow-hidden">
          <ChatTab sessionId={sessionId} initialMessages={chatMessages} />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-5 py-4 pb-24">
          {tab === 'summary' && (
            <div>
              {isAnalyzing && !summary ? (
                <Skeleton className="h-24 w-full bg-zinc-900" />
              ) : summary ? (
                <MarkdownSummary content={summary} />
              ) : (
                <p className="text-xs text-zinc-500 text-center py-12">
                  No summary yet
                </p>
              )}
            </div>
          )}

          {tab === 'actions' && (
            <div className="divide-y divide-zinc-800/60">
              {isAnalyzing && actionItems.length === 0 && (
                <Skeleton className="h-14 w-full bg-zinc-900" />
              )}
              {actionItems.length === 0 && !isAnalyzing && (
                <p className="text-xs text-zinc-500 text-center py-12">
                  No action items yet
                </p>
              )}
              {actionItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onToggleActionItem?.(item.id, !item.completed)}
                  className="py-3 flex items-start gap-3 hover:bg-zinc-900/50 px-2 -mx-2 rounded-md cursor-pointer transition-colors"
                >
                  {item.completed ? (
                    <IconSquareCheck className="h-4 w-4 text-indigo-400 mt-0.5 flex-shrink-0" stroke={1.8} />
                  ) : (
                    <IconSquare className="h-4 w-4 text-zinc-600 mt-0.5 flex-shrink-0" stroke={1.6} />
                  )}
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm ${
                        item.completed
                          ? 'line-through text-zinc-500'
                          : 'text-zinc-200'
                      }`}
                    >
                      {item.task}
                    </p>
                    <div className="flex items-center gap-2.5 mt-1 text-xs text-zinc-500">
                      <span>{resolveSpeaker(item.person) || 'Unassigned'}</span>
                      {item.deadline && (
                        <span className="font-mono text-[11px]">
                          Due {item.deadline}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'decisions' && (
            <div className="divide-y divide-zinc-800/60">
              {isAnalyzing && decisions.length === 0 && (
                <Skeleton className="h-14 w-full bg-zinc-900" />
              )}
              {decisions.length === 0 && !isAnalyzing && (
                <p className="text-xs text-zinc-500 text-center py-12">
                  No decisions yet
                </p>
              )}
              {decisions.map((d) => (
                <div key={d.id} className="py-3 border-l-2 border-emerald-500/60 pl-3.5 my-1">
                  <p className="text-sm text-zinc-200">{d.decision_text}</p>
                  {d.made_by && (
                    <p className="text-xs text-zinc-500 mt-1">
                      {resolveSpeaker(d.made_by)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'questions' && (
            <div className="divide-y divide-zinc-800/60">
              {isAnalyzing && questions.length === 0 && (
                <Skeleton className="h-14 w-full bg-zinc-900" />
              )}
              {questions.length === 0 && !isAnalyzing && (
                <p className="text-xs text-zinc-500 text-center py-12">
                  No open questions yet
                </p>
              )}
              {questions.map((q) => (
                <div
                  key={q.id}
                  className={`py-3 border-l-2 pl-3.5 my-1 ${
                    q.resolved ? 'border-zinc-700 opacity-50' : 'border-amber-500/60'
                  }`}
                >
                  <p
                    className={`text-sm ${
                      q.resolved ? 'line-through text-zinc-500' : 'text-zinc-200'
                    }`}
                  >
                    {q.question_text}
                  </p>
                  {q.raised_by && (
                    <p className="text-xs text-zinc-500 mt-1">
                      {resolveSpeaker(q.raised_by)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
