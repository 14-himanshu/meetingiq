import { Download } from 'lucide-react'
import { Button } from './ui/button'
import type { Session } from '../lib/api'
import { formatTime } from '../lib/speakers'

interface Props {
  session: Partial<Session> & { summary?: string }
  disabled?: boolean
}

export function ExportButton({ session, disabled }: Props) {
  const handleExport = () => {
    const lines = [
      `# ${session.title || 'Meeting Notes'}`,
      `Date: ${new Date(session.created_at || Date.now()).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })}`,
      '',
      '## Summary',
      session.summary || 'No summary available.',
      '',
      '## Decisions',
      ...(session.decisions?.length
        ? session.decisions.map((d) => `- ${d.decision_text}`)
        : ['- None']),
      '',
      '## Action Items',
      ...(session.action_items?.length
        ? session.action_items.map(
            (a) =>
              `- [ ] **${a.person}** — ${a.task}${a.deadline ? ` (Due: ${a.deadline})` : ''}`
          )
        : ['- None']),
      '',
      '## Open Questions',
      ...(session.open_questions?.length
        ? session.open_questions.map(
            (q) =>
              `- ${q.question_text} *(${q.resolved ? 'resolved' : 'open'})*`
          )
        : ['- None']),
      '',
      '## Full Transcript',
      ...(session.transcript?.map(
        (l) => `[${l.speaker} — ${formatTime(l.start)}]: ${l.text}`
      ) || []),
    ].join('\n')

    const blob = new Blob([lines], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(session.title || 'meeting').replace(/\s+/g, '-').toLowerCase()}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleExport}
      disabled={disabled}
      className="gap-2"
    >
      <Download className="h-4 w-4" />
      Export
    </Button>
  )
}
