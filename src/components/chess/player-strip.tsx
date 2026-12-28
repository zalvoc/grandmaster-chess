import type { Color, PieceSymbol } from '@/lib/chess/types'
import { cn } from '@/lib/utils'
import { pieceImage } from './board'

export function PlayerStrip({
  name,
  note,
  color,
  taken,
  lead,
  active,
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
}) {
  return (
    <div className="flex h-10 items-center gap-2.5">
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-md border transition-colors',
          active ? 'border-primary bg-white/15' : 'bg-white/5',
        )}
      >
        <img src={pieceImage(color, 'k')} alt="" className="size-6" />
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
              src={pieceImage(color === 'w' ? 'b' : 'w', type)}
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
      {active && (
        <span className="ml-auto text-xs font-medium text-muted-foreground">
          To move
        </span>
      )}
    </div>
  )
}
