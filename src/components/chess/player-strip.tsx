import { useEffect, useState } from 'react'
import type { Color, PieceSymbol } from '@/lib/chess/types'
import type { ClockSnapshot } from '@/lib/time-control'
import { clockRemaining, formatClock } from '@/lib/time-control'
import { useSettings } from '@/lib/settings'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { pieceImage } from './board'

export function PlayerStrip({
  name,
  note,
  color,
  taken,
  lead,
  active,
  clock,
  canAddTime = false,
  onAddTime,
}: {
  name: string
  note?: string
  color: Color
  /** Pieces this player has captured. */
  taken: PieceSymbol[]
  /** This player's material advantage; hidden unless positive. */
  lead: number
  /** Whether it is this player's turn. */
  active: boolean
  clock?: ClockSnapshot
  canAddTime?: boolean
  onAddTime?: (color: Color) => void
}) {
  const { pieceStyle } = useSettings()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!clock?.activeColor) return
    const timer = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(timer)
  }, [clock?.activeColor])
  const remaining = clock ? clockRemaining(clock, color, now) : null
  const showClock = clock && clock.timeControl !== 'unlimited'

  return (
    <div className="flex h-10 items-center gap-2.5">
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-md border transition-colors',
          active ? 'border-primary bg-white/15' : 'bg-white/5',
        )}
      >
        <img src={pieceImage(color, 'k', pieceStyle)} alt="" className="size-6" />
      </span>
      <div className="min-w-0">
        <p className="flex items-baseline gap-2 text-sm leading-tight font-semibold">
          <span className="truncate">{name}</span>
          {note && (
            <span className="truncate text-xs font-normal text-muted-foreground">
              {note}
            </span>
          )}
        </p>
        <div className="flex h-4 items-center">
          {taken.map((type, i) => (
            <img
              key={i}
              src={pieceImage(color === 'w' ? 'b' : 'w', type, pieceStyle)}
              alt=""
              className={cn(
                'size-4',
                i > 0 && (taken[i - 1] === type ? '-ml-2' : '-ml-0.5'),
              )}
            />
          ))}
          {lead > 0 && (
            <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">
              +{lead}
            </span>
          )}
        </div>
      </div>
      {showClock && (
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <span
            aria-label={`${color === 'w' ? 'White' : 'Black'} time ${formatClock(remaining)}`}
            className={cn(
              'rounded-md px-2 py-1 font-mono text-sm font-bold tabular-nums',
              active ? 'bg-primary text-primary-foreground' : 'bg-white/10 text-foreground',
              active && remaining !== null && remaining <= 10_000 && 'animate-pulse bg-destructive text-destructive-foreground',
            )}
          >
            {formatClock(remaining)}
          </span>
          {canAddTime && onAddTime && (
            <Button
              type="button"
              size="xs"
              variant="secondary"
              className="h-7 px-2 text-[0.65rem]"
              aria-label="Add 15 seconds to opponent"
              title="Add 15 seconds to opponent"
              onClick={() => onAddTime(color)}
            >
              +15s
            </Button>
          )}
        </div>
      )}
      {!showClock && active && (
        <span className="ml-auto text-xs font-medium text-muted-foreground">
          To move
        </span>
      )}
    </div>
  )
}
