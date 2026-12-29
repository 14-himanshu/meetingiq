import { useState } from 'react'
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconFileCode,
  IconFileText,
  IconFileTypePdf,
} from '@tabler/icons-react'
import { jsPDF } from 'jspdf'
import type { Session } from '../lib/api'
import { formatTime } from '../lib/speakers'

interface Props {
  session: Partial<Session> & { summary?: string }
  disabled?: boolean
}

export function ExportButton({ session, disabled }: Props) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const speakerName = (label: string) => session.speakers?.[label] || label
  const baseFilename = (session.title || 'meeting').replace(/\s+/g, '-').toLowerCase()
  const dateLabel = new Date(session.created_at || Date.now()).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const buildMarkdown = () =>
    [
      `# ${session.title || 'Meeting Notes'}`,
      `Date: ${dateLabel}`,
      ...(session.tags?.length ? [`Tags: ${session.tags.join(', ')}`] : []),
      '',
      '## Summary',
      session.summary || 'No summary available.',
      '',
      '## Action Items',
      ...(session.action_items?.length
        ? session.action_items.map(
            (a) =>
              `- [${a.completed ? 'x' : ' '}] **${a.person}** — ${a.task}${
                a.deadline ? ` *(Due: ${a.deadline})*` : ''
              }`
          )
        : ['- None']),
      '',
      '## Decisions',
      ...(session.decisions?.length
        ? session.decisions.map(
            (d) => `- ${d.decision_text}${d.made_by ? ` *(${speakerName(d.made_by)})*` : ''}`
          )
        : ['- None']),
      '',
      '## Open Questions',
      ...(session.open_questions?.length
        ? session.open_questions.map(
            (q) => `- ${q.question_text} *(${q.resolved ? 'resolved' : 'open'})*`
          )
        : ['- None']),
      '',
      '## Full Transcript',
      ...(session.transcript?.map(
        (l) => `**[${speakerName(l.speaker)} — ${formatTime(l.start)}]:** ${l.text}`
      ) || []),
    ].join('\n')

  const downloadFile = (content: string, ext: string, mime: string) => {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${baseFilename}.${ext}`
    a.click()
    URL.revokeObjectURL(url)
    setOpen(false)
  }

  const exportPDF = () => {
    const doc = new jsPDF()
    let y = 18
    const writeLines = (text: string, size = 10, bold = false) => {
      doc.setFontSize(size)
      doc.setFont('helvetica', bold ? 'bold' : 'normal')
      const wrapped = doc.splitTextToSize(text, 180)
      for (const line of wrapped) {
        if (y > 280) {
          doc.addPage()
          y = 18
        }
        doc.text(line, 15, y)
        y += size * 0.52
      }
      y += 2
    }

    writeLines(session.title || 'Meeting Notes', 16, true)
    writeLines(dateLabel, 10)
    y += 4
    writeLines('Summary', 12, true)
    writeLines(session.summary || 'No summary available.', 10)
    y += 2
    writeLines('Action Items', 12, true)
    if (session.action_items?.length) {
      session.action_items.forEach((a) =>
        writeLines(
          `[${a.completed ? 'x' : ' '}] ${a.person}: ${a.task}${a.deadline ? ` (Due: ${a.deadline})` : ''}`,
          10
        )
      )
    } else {
      writeLines('None', 10)
    }
    y += 2
    writeLines('Decisions', 12, true)
    if (session.decisions?.length) {
      session.decisions.forEach((d) => writeLines(`- ${d.decision_text}`, 10))
    } else {
      writeLines('None', 10)
    }
    doc.save(`${baseFilename}.pdf`)
    setOpen(false)
  }

  const copyClipboard = async () => {
    await navigator.clipboard.writeText(buildMarkdown())
    setCopied(true)
    setTimeout(() => {
      setCopied(false)
      setOpen(false)
    }, 900)
  }

  return (
    <div className="relative">
      <button
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-800 hover:bg-zinc-900 text-xs text-zinc-300 disabled:opacity-40 transition-colors"
      >
        <IconDownload className="h-3.5 w-3.5" stroke={1.6} />
        Export
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-1.5 w-44 z-40 rounded-lg modal-surface shadow-2xl p-1 space-y-0.5">
            <button
              onClick={() => downloadFile(buildMarkdown(), 'md', 'text/markdown')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-zinc-200 hover:bg-zinc-800/80 transition-colors"
            >
              <IconFileText className="h-3.5 w-3.5 text-zinc-400" stroke={1.6} />
              Markdown
            </button>
            <button
              onClick={exportPDF}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-zinc-200 hover:bg-zinc-800/80 transition-colors"
            >
              <IconFileTypePdf className="h-3.5 w-3.5 text-zinc-400" stroke={1.6} />
              PDF
            </button>
            <button
              onClick={() =>
                downloadFile(JSON.stringify(session, null, 2), 'json', 'application/json')
              }
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-zinc-200 hover:bg-zinc-800/80 transition-colors"
            >
              <IconFileCode className="h-3.5 w-3.5 text-zinc-400" stroke={1.6} />
              JSON
            </button>
            <button
              onClick={copyClipboard}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-zinc-200 hover:bg-zinc-800/80 transition-colors"
            >
              {copied ? (
                <IconCheck className="h-3.5 w-3.5 text-emerald-400" stroke={1.8} />
              ) : (
                <IconCopy className="h-3.5 w-3.5 text-zinc-400" stroke={1.6} />
              )}
              {copied ? 'Copied' : 'Copy formatted'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
