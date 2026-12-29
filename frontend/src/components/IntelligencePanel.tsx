import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import {
  IconCheck,
  IconHelp,
  IconPlus,
  IconSquare,
  IconSquareCheck,
} from '@tabler/icons-react'
import { Skeleton } from './ui/skeleton'
import { ChatTab } from './ChatTab'
import type { ActionItem, ChatMessage, Decision, OpenQuestion } from '../lib/api'

export type IntelligenceTab = 'actions' | 'decisions' | 'questions' | 'summary' | 'chat'

interface Props {
  sessionId: string
  isDemo?: boolean
  actionItems: ActionItem[]
  decisions: Decision[]
  questions: OpenQuestion[]
  summary: string
  chatMessages: ChatMessage[]
  speakers?: Record<string, string>
  isAnalyzing: boolean
  activeTab?: IntelligenceTab
  onTabChange?: (tab: IntelligenceTab) => void
  highlightedActionId?: string | null
  onToggleActionItem?: (itemId: string, completed: boolean) => void
  onAddActionItem?: (task: string) => void
  onToggleQuestionResolved?: (questionId: string, resolved: boolean) => void
}

export function IntelligencePanel({
  sessionId,
  isDemo = false,
  actionItems,
  decisions,
  questions,
  summary,
  chatMessages,
  speakers = {},
  isAnalyzing,
  activeTab,
  onTabChange,
  highlightedActionId = null,
  onToggleActionItem,
  onAddActionItem,
  onToggleQuestionResolved,
}: Props) {
  const [internalTab, setInternalTab] = useState<IntelligenceTab>('actions')
  const tab = activeTab ?? internalTab
  const setTab = (next: IntelligenceTab) => {
    setInternalTab(next)
    onTabChange?.(next)
  }

  const [addingAction, setAddingAction] = useState(false)
  const [newTask, setNewTask] = useState('')

  useEffect(() => {
    if (highlightedActionId) {
      const el = document.getElementById(`action-${highlightedActionId}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [highlightedActionId, tab])

  const tabs: { key: IntelligenceTab; label: string; count?: number }[] = [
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

  const openActions = actionItems.filter((a) => !a.completed)
  const completedActions = actionItems.filter((a) => a.completed)
  const sortedActions = [...openActions, ...completedActions]

  const submitNewAction = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTask.trim()) return
    onAddActionItem?.(newTask.trim())
    setNewTask('')
    setAddingAction(false)
  }

  return (
    <div className="flex flex-col h-full bg-[#09090B]">
      {/* Underline tabs */}
      <div className="px-5 border-b border-zinc-800/70 flex items-center gap-5 overflow-x-auto flex-shrink-0">
        {tabs.map((t) => {
          const active = tab === t.key
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`py-3 text-xs font-medium whitespace-nowrap transition-colors border-b-2 -mb-px ${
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
          <ChatTab
            sessionId={sessionId}
            initialMessages={chatMessages}
            isDemo={isDemo}
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-5 py-5 pb-24">
          {/* ACTIONS TAB */}
          {tab === 'actions' && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Action Items
                </h2>
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                  {actionItems.length}
                </span>
              </div>

              {isAnalyzing && actionItems.length === 0 && (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-14 w-full bg-zinc-900" />
                  ))}
                </div>
              )}

              {actionItems.length === 0 && !isAnalyzing && (
                <p className="text-sm text-zinc-500 py-8 text-center">
                  No action items found
                </p>
              )}

              <div className="divide-y divide-zinc-800/60">
                {sortedActions.map((item) => {
                  const highlighted = highlightedActionId === item.id
                  return (
                    <div
                      key={item.id}
                      id={`action-${item.id}`}
                      className={`py-3.5 px-2 -mx-2 rounded-md flex items-start gap-3 transition-colors ${
                        highlighted ? 'bg-indigo-500/10 ring-1 ring-indigo-500/40' : ''
                      } ${item.completed ? 'opacity-50' : ''}`}
                    >
                      <button
                        onClick={() => onToggleActionItem?.(item.id, !item.completed)}
                        className="mt-0.5 flex-shrink-0 text-zinc-500 hover:text-indigo-400 transition-colors"
                      >
                        {item.completed ? (
                          <IconSquareCheck
                            className="h-4 w-4 text-emerald-400"
                            stroke={1.8}
                          />
                        ) : (
                          <IconSquare className="h-4 w-4" stroke={1.6} />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm font-medium leading-snug ${
                            item.completed
                              ? 'line-through text-zinc-500'
                              : 'text-zinc-100'
                          }`}
                        >
                          {item.task}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                            Assigned to: {resolveSpeaker(item.person) || 'Unassigned'}
                          </span>
                          {item.deadline && (
                            <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                              Due: {item.deadline}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Manual add action item */}
              <div className="mt-4 pt-3 border-t border-zinc-800/50">
                {addingAction ? (
                  <form onSubmit={submitNewAction} className="flex gap-2">
                    <input
                      autoFocus
                      value={newTask}
                      onChange={(e) => setNewTask(e.target.value)}
                      placeholder="Describe the action item..."
                      className="flex-1 bg-zinc-950 border border-zinc-800 rounded-md px-3 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingAction(false)
                        setNewTask('')
                      }}
                      className="px-2 py-1.5 text-xs text-zinc-500 hover:text-zinc-300"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <button
                    onClick={() => setAddingAction(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
                  >
                    <IconPlus className="h-3.5 w-3.5" />
                    Add action item
                  </button>
                )}
              </div>
            </div>
          )}

          {/* DECISIONS TAB */}
          {tab === 'decisions' && (
            <div>
              {isAnalyzing && decisions.length === 0 && (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full bg-zinc-900" />
                  ))}
                </div>
              )}
              {decisions.length === 0 && !isAnalyzing && (
                <p className="text-sm text-zinc-500 py-8 text-center">
                  No decisions recorded
                </p>
              )}
              <div className="divide-y divide-zinc-800/60">
                {decisions.map((d) => (
                  <div key={d.id} className="py-3.5 flex items-start gap-3">
                    <IconCheck
                      className="h-4 w-4 text-emerald-400 mt-0.5 flex-shrink-0"
                      stroke={2}
                    />
                    <p className="text-sm text-zinc-200 leading-relaxed">
                      {d.decision_text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* QUESTIONS TAB */}
          {tab === 'questions' && (
            <div>
              {isAnalyzing && questions.length === 0 && (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full bg-zinc-900" />
                  ))}
                </div>
              )}
              {questions.length === 0 && !isAnalyzing && (
                <p className="text-sm text-zinc-500 py-8 text-center">
                  No open questions
                </p>
              )}
              <div className="divide-y divide-zinc-800/60">
                {questions.map((q) => (
                  <div
                    key={q.id}
                    className={`py-3.5 flex items-start gap-3 ${
                      q.resolved ? 'opacity-50' : ''
                    }`}
                  >
                    <IconHelp
                      className="h-4 w-4 text-amber-400 mt-0.5 flex-shrink-0"
                      stroke={1.8}
                    />
                    <p
                      className={`flex-1 text-sm leading-relaxed ${
                        q.resolved
                          ? 'line-through text-zinc-500'
                          : 'text-zinc-200'
                      }`}
                    >
                      {q.question_text}
                    </p>
                    <button
                      onClick={() =>
                        onToggleQuestionResolved?.(q.id, !q.resolved)
                      }
                      className={`text-[11px] px-2 py-0.5 rounded border flex-shrink-0 transition-colors ${
                        q.resolved
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                      }`}
                    >
                      {q.resolved ? 'Answered' : 'Mark answered'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SUMMARY TAB — react-markdown */}
          {tab === 'summary' && (
            <div>
              {isAnalyzing && !summary ? (
                <div className="space-y-3">
                  <Skeleton className="h-4 w-1/3 bg-zinc-900" />
                  <Skeleton className="h-4 w-full bg-zinc-900" />
                  <Skeleton className="h-4 w-5/6 bg-zinc-900" />
                </div>
              ) : summary ? (
                <div className="text-[16px] leading-[1.7] text-zinc-200 space-y-4">
                  <ReactMarkdown
                    components={{
                      h1: ({ children }) => (
                        <h3 className="text-base font-semibold text-white pt-2">
                          {children}
                        </h3>
                      ),
                      h2: ({ children }) => (
                        <h3 className="text-base font-semibold text-white pt-2">
                          {children}
                        </h3>
                      ),
                      h3: ({ children }) => (
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300 pt-3">
                          {children}
                        </h3>
                      ),
                      p: ({ children }) => (
                        <p className="text-[16px] leading-[1.7] text-zinc-300">
                          {children}
                        </p>
                      ),
                      ul: ({ children }) => (
                        <ul className="list-disc pl-5 space-y-2 text-[15px] leading-[1.65] text-zinc-300">
                          {children}
                        </ul>
                      ),
                      li: ({ children }) => <li>{children}</li>,
                      strong: ({ children }) => (
                        <strong className="font-semibold text-white">
                          {children}
                        </strong>
                      ),
                    }}
                  >
                    {summary}
                  </ReactMarkdown>
                </div>
              ) : (
                <p className="text-sm text-zinc-500 py-8 text-center">
                  No summary generated yet
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
