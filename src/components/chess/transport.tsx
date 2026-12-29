import { useEffect, useEffectEvent } from 'react'
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

const TYPING = 'input, textarea, select, [contenteditable], [role="slider"]'

/** First / back / forward / last, plus the matching keyboard shortcuts. */
export function Transport({
  view,
  last,
  onSelect,
  onFlip,
  children,
}: {
  view: number
  last: number
  onSelect: (view: number) => void
  onFlip: () => void
  children?: React.ReactNode
}) {
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  const go = (next: number) => onSelect(Math.max(0, Math.min(last, next)))

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.target instanceof Element && event.target.closest(TYPING)) return
    if (event.key === 'ArrowLeft') go(view - 1)
    else if (event.key === 'ArrowRight') go(view + 1)
    else if (event.key === 'ArrowUp' || event.key === 'Home') go(0)
    else if (event.key === 'ArrowDown' || event.key === 'End') go(last)
    else if (event.key.toLowerCase() === 'f') return onFlip()
    else return
    event.preventDefault()
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const steps = [
    { label: 'First position', icon: ChevronFirst, to: 0, off: view === 0 },
    { label: 'Previous move', icon: ChevronLeft, to: view - 1, off: view === 0 },
    {
      label: 'Next move',
      icon: ChevronRight,
      to: view + 1,
      off: view === last,
    },
    { label: 'Last position', icon: ChevronLast, to: last, off: view === last },
  ]

  return (
    <div className="flex items-center gap-1.5">
      {steps.map(({ label, icon: Icon, to, off }) => (
        <Button
          key={label}
          variant="secondary"
          aria-label={text(label)}
          title={text(label)}
          disabled={off}
          onClick={() => go(to)}
          className="h-10 flex-1 px-0"
        >
          <Icon className="size-5" />
        </Button>
      ))}
      {children}
    </div>
  )
}
