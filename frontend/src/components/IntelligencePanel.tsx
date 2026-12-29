import { motion, AnimatePresence } from 'framer-motion'
import { CheckSquare, Circle, HelpCircle, FileText } from 'lucide-react'
import { Skeleton } from './ui/skeleton'
import type { ActionItem, Decision, OpenQuestion } from '../lib/api'

interface Props {
  actionItems: ActionItem[]
  decisions: Decision[]
  questions: OpenQuestion[]
  summary: string
  isAnalyzing: boolean
}

function CardWrapper({
  children,
  delay = 0,
}: {
  children: React.ReactNode
  delay?: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay }}
    >
      {children}
    </motion.div>
  )
}

export function IntelligencePanel({
  actionItems,
  decisions,
  questions,
  summary,
  isAnalyzing,
}: Props) {
  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Intelligence
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {(summary || isAnalyzing) && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Summary
              </span>
            </div>
            {isAnalyzing && !summary ? (
              <Skeleton className="h-16 w-full" />
            ) : (
              <p className="text-sm text-muted-foreground leading-relaxed">
                {summary}
              </p>
            )}
          </div>
        )}

        <div>
          <div className="flex items-center gap-2 mb-3">
            <CheckSquare className="h-4 w-4 text-blue-500" />
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Action Items
            </span>
            {actionItems.length > 0 && (
              <span className="ml-auto text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                {actionItems.length}
              </span>
            )}
          </div>
          <div className="space-y-2">
            {isAnalyzing && actionItems.length === 0 && (
              <Skeleton className="h-14 w-full" />
            )}
            {actionItems.length === 0 && !isAnalyzing && (
              <p className="text-xs text-muted-foreground">No action items yet</p>
            )}
            <AnimatePresence>
              {actionItems.map((item, i) => (
                <CardWrapper key={item.id} delay={i * 0.05}>
                  <div className="border-l-2 border-blue-400 pl-3 py-2 rounded-r bg-blue-50/50">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{item.person}</span>
                      {item.deadline && (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                          {item.deadline}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {item.task}
                    </p>
                  </div>
                </CardWrapper>
              ))}
            </AnimatePresence>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2 mb-3">
            <Circle className="h-4 w-4 text-green-500" />
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Decisions
            </span>
            {decisions.length > 0 && (
              <span className="ml-auto text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
                {decisions.length}
              </span>
            )}
          </div>
          <div className="space-y-2">
            {isAnalyzing && decisions.length === 0 && (
              <Skeleton className="h-12 w-full" />
            )}
            {decisions.length === 0 && !isAnalyzing && (
              <p className="text-xs text-muted-foreground">No decisions yet</p>
            )}
            <AnimatePresence>
              {decisions.map((d, i) => (
                <CardWrapper key={d.id} delay={i * 0.05}>
                  <div className="border-l-2 border-green-400 pl-3 py-2 rounded-r bg-green-50/50">
                    <p className="text-sm">{d.decision_text}</p>
                    {d.made_by && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        by {d.made_by}
                      </p>
                    )}
                  </div>
                </CardWrapper>
              ))}
            </AnimatePresence>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2 mb-3">
            <HelpCircle className="h-4 w-4 text-amber-500" />
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Open Questions
            </span>
            {questions.filter((q) => !q.resolved).length > 0 && (
              <span className="ml-auto text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">
                {questions.filter((q) => !q.resolved).length}
              </span>
            )}
          </div>
          <div className="space-y-2">
            {isAnalyzing && questions.length === 0 && (
              <Skeleton className="h-12 w-full" />
            )}
            {questions.length === 0 && !isAnalyzing && (
              <p className="text-xs text-muted-foreground">No open questions yet</p>
            )}
            <AnimatePresence>
              {questions.map((q, i) => (
                <CardWrapper key={q.id} delay={i * 0.05}>
                  <div
                    className={`border-l-2 pl-3 py-2 rounded-r transition-all ${
                      q.resolved
                        ? 'border-gray-300 bg-gray-50/50 opacity-50'
                        : 'border-amber-400 bg-amber-50/50'
                    }`}
                  >
                    <p
                      className={`text-sm ${
                        q.resolved ? 'line-through text-muted-foreground' : ''
                      }`}
                    >
                      {q.question_text}
                    </p>
                    {q.raised_by && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        raised by {q.raised_by}
                      </p>
                    )}
                  </div>
                </CardWrapper>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  )
}
