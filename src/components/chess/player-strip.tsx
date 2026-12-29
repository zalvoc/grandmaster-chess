import type { Color, PieceSymbol } from '@/lib/chess/types'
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
  clockRunning = false,
  showAddTime = false,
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
  clock?: string
  clockRunning?: boolean
  showAddTime?: boolean
  onAddTime?: () => void
}) {
  const { pieceStyle } = useSettings()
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
      {clock !== undefined && (
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <span
            aria-label={`${color === 'w' ? 'White' : 'Black'} clock ${clock}`}
            className={cn(
              'rounded-md px-2 py-1 font-mono text-sm font-bold tabular-nums',
              clockRunning
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-white/10 text-foreground',
            )}
          >
            {clock}
          </span>
          {showAddTime && onAddTime && (
            <Button
              type="button"
              size="xs"
              variant="secondary"
              className="h-7 px-2 text-[0.65rem]"
              title="Add 15 seconds to the opponent's clock"
              aria-label="Add 15 seconds to opponent"
              onClick={onAddTime}
            >
              +15s
            </Button>
          )}
        </div>
      )}
      {active && clock === undefined && (
        <span className="ml-auto text-xs font-medium text-muted-foreground">
          To move
        </span>
      )}
    </div>
  )
}
