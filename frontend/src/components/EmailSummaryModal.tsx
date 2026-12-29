import { useState } from 'react'
import { IconCheck } from '@tabler/icons-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { sendSummaryEmail } from '../lib/api'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  sessionId: string
}

export function EmailSummaryModal({ open, onOpenChange, sessionId }: Props) {
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSend = async () => {
    const recipients = input
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter((s) => s.includes('@'))

    if (recipients.length === 0) {
      setError('Enter at least one valid email address.')
      return
    }

    setSending(true)
    setError(null)
    try {
      await sendSummaryEmail(sessionId, recipients)
      setSent(true)
      setTimeout(() => {
        setSent(false)
        setInput('')
        onOpenChange(false)
      }, 1400)
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || 'Failed to send summary email.'
      setError(msg)
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md modal-surface text-zinc-100">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            Send summary
          </DialogTitle>
        </DialogHeader>

        {sent ? (
          <div className="py-8 text-center space-y-2">
            <IconCheck className="h-7 w-7 text-emerald-400 mx-auto" />
            <p className="text-sm text-zinc-200">Summary sent</p>
          </div>
        ) : (
          <div className="space-y-4 mt-2">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                Recipient emails
              </label>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="alice@company.com, bob@company.com"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {error && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => onOpenChange(false)}
                className="px-3 py-1.5 rounded-md text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSend}
                disabled={sending}
                className="px-4 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white disabled:opacity-50 transition-colors"
              >
                {sending ? 'Sending...' : 'Send'}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
