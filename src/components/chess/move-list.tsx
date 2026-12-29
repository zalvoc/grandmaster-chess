import { useEffect, useRef } from 'react'
import type { MoveVerdict } from '@/lib/chess/classify'
import type { Ply } from '@/lib/chess/types'
import { cn } from '@/lib/utils'
import { useSettings } from '@/lib/settings'
import { localizeSan, tr } from '@/lib/i18n'
import { MoveClassIcon } from './move-class'

export function MoveList({
  plies,
  verdicts,
  /** Number of moves shown on the board; 0 is the starting position. */
  view,
  onSelect,
  className,
}: {
  plies: Ply[]
  verdicts: (MoveVerdict | undefined)[]
  view: number
  onSelect: (view: number) => void
  className?: string
}) {
  const listRef = useRef<HTMLOListElement>(null)
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)

  // Scroll the list itself; scrollIntoView would drag the whole page on phones.
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const current = list.querySelector<HTMLElement>('[aria-current]')
    if (!current) {
      list.scrollTop = 0
      return
    }
    const top = current.offsetTop
    const above = top < list.scrollTop + 8
    const below =
      top + current.offsetHeight > list.scrollTop + list.clientHeight - 8
    if (above || below) list.scrollTop = top - list.clientHeight / 2
  }, [view, plies.length])

  if (plies.length === 0)
    return (
      <div
        className={cn(
          'grid min-h-24 place-items-center px-6 text-center text-sm text-muted-foreground',
          className,
        )}
      >
        {text('Moves appear here as they’re played, each with its grade.')}
      </div>
    )

  const rows = Array.from({ length: Math.ceil(plies.length / 2) }, (_, i) => i)

  return (
    <ol
      ref={listRef}
      aria-label={text('Moves')}
      className={cn(
        'scroll-slim relative overflow-y-auto overscroll-contain px-2 py-2',
        className,
      )}
    >
      {rows.map((row) => (
        <li
          key={row}
          className="grid grid-cols-[2.25rem_1fr_1fr] items-center gap-1 rounded-md odd:bg-white/[0.03]"
        >
          <span className="pl-2 text-xs text-muted-foreground tabular-nums">
            {row + 1}.
          </span>
          {[row * 2, row * 2 + 1].map((i) => {
            const ply = plies[i]
            if (!ply) return <span key={i} />
            const verdict = verdicts[i]
            const current = view === i + 1
            return (
              <button
                key={i}
                type="button"
                aria-current={current ? 'step' : undefined}
                onClick={() => onSelect(i + 1)}
                className={cn(
                  'flex h-8 min-w-0 items-center gap-2 rounded-md px-2 text-left text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  current
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-white/10',
                )}
              >
                {verdict ? (
                  <MoveClassIcon kind={verdict.label} className="size-4" />
                ) : (
                  <span className="size-4 shrink-0 rounded-full border border-dashed border-current opacity-25" />
                )}
                <span className="truncate">{localizeSan(ply.san, language)}</span>
              </button>
            )
          })}
        </li>
      ))}
    </ol>
  )
}
