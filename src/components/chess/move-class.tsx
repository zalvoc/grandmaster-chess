import type { MoveClass } from '@/lib/chess/types'
import { cn } from '@/lib/utils'
import { MOVE_CLASS_NAMES } from '@/lib/i18n'
import { useSettings } from '@/lib/settings'

export const MOVE_CLASSES: Record<
  MoveClass,
  { name: string; symbol: string; color: string }
> = {
  brilliant: { name: 'Brilliant', symbol: '!!', color: 'var(--brilliant)' },
  excellent: { name: 'Excellent', symbol: '!', color: 'var(--excellent)' },
  best: { name: 'Best', symbol: '★', color: 'var(--best)' },
  good: { name: 'Good', symbol: '✓', color: 'var(--good)' },
  inaccuracy: { name: 'Inaccuracy', symbol: '?!', color: 'var(--inaccuracy)' },
  mistake: { name: 'Mistake', symbol: '?', color: 'var(--mistake)' },
  blunder: { name: 'Blunder', symbol: '??', color: 'var(--blunder)' },
}

export const MOVE_CLASS_ORDER = Object.keys(MOVE_CLASSES) as MoveClass[]

/** The round badge for a move's grade. Star and tick are drawn, not typeset. */
export function MoveClassIcon({
  kind,
  className,
}: {
  kind: MoveClass
  className?: string
}) {
  const { symbol, color } = MOVE_CLASSES[kind]
  const { language } = useSettings()
  const name = MOVE_CLASS_NAMES[language][kind]
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={name}
      className={cn('size-5 shrink-0', className)}
    >
      <circle cx="12" cy="12" r="12" fill={color} />
      {kind === 'best' ? (
        <path
          d="m12 4.6 2.2 4.7 5.1.6-3.8 3.5 1 5.1L12 16l-4.5 2.5 1-5.1-3.8-3.5 5.1-.6z"
          fill="#10191c"
        />
      ) : kind === 'good' ? (
        <path
          d="m6.8 12.4 3.5 3.5 7-7.4"
          fill="none"
          stroke="#10191c"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <text
          x="12"
          y="17"
          textAnchor="middle"
          fontSize="14.5"
          fontWeight="850"
          letterSpacing="-0.8"
          fill="#10191c"
        >
          {symbol}
        </text>
      )}
    </svg>
  )
}
