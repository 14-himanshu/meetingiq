import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  speakerLabels: string[]
  initialMap: Record<string, string>
  onSave: (speakers: Record<string, string>) => Promise<void> | void
}

export function SpeakerNamingModal({
  open,
  onOpenChange,
  speakerLabels,
  initialMap,
  onSave,
}: Props) {
  const [map, setMap] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      const next: Record<string, string> = {}
      speakerLabels.forEach((label) => {
        next[label] = initialMap[label] || ''
      })
      setMap(next)
    }
  }, [open, speakerLabels, initialMap])

  const handleSave = async () => {
    setSaving(true)
    const cleaned: Record<string, string> = {}
    Object.entries(map).forEach(([k, v]) => {
      if (v.trim()) cleaned[k] = v.trim()
    })
    await onSave(cleaned)
    setSaving(false)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md modal-surface text-zinc-100">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            Name speakers
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-2.5 mt-2">
          {speakerLabels.length === 0 ? (
            <p className="text-xs text-zinc-400">
              No speakers detected in this meeting yet.
            </p>
          ) : (
            speakerLabels.map((label) => (
              <div key={label} className="flex items-center gap-3">
                <span className="text-xs text-zinc-400 w-24 flex-shrink-0">
                  {label}
                </span>
                <input
                  value={map[label] ?? ''}
                  onChange={(e) =>
                    setMap((prev) => ({ ...prev, [label]: e.target.value }))
                  }
                  placeholder="Full name"
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                />
              </div>
            ))
          )}
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={() => onOpenChange(false)}
            className="px-3 py-1.5 rounded-md text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || speakerLabels.length === 0}
            className="px-4 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
