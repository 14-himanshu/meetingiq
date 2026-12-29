import { cn } from '@/lib/utils'

interface BorderBeamProps {
  className?: string
}

export function BorderBeam({ className }: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden rounded-xl p-[1px]',
        className
      )}
      style={{
        WebkitMask:
          'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
        WebkitMaskComposite: 'xor',
        maskComposite: 'exclude',
      }}
    >
      <div className="border-beam-conic absolute -inset-[100%]" />
    </div>
  )
}
