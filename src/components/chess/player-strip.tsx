import type { Color, PieceSymbol } from '@/lib/chess/types'
import { useSettings } from '@/lib/settings'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { tr } from '@/lib/i18n'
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
  reaction,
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
  reaction?: string
}) {
  const { pieceStyle, language } = useSettings()
  const text = (value: string) => tr(language, value)
  const displayName = name === 'White' || name === 'Black' || name === 'You' ? text(name) : name
  const displayNote = note === 'White' || note === 'Black' ? text(note) : note
  return (
    <div className="flex h-10 items-center gap-2.5">
      <span className="relative grid size-8 shrink-0 place-items-center">
        <span
          className={cn(
            'grid size-8 place-items-center rounded-md border transition-colors',
            active ? 'border-primary bg-white/15' : 'bg-white/5',
          )}
        >
          <img src={pieceImage(color, 'k', pieceStyle)} alt="" className="size-6" />
        </span>
        {reaction && (
          <span className="pointer-events-none absolute bottom-9 left-0 z-30 max-w-48 animate-rise whitespace-nowrap rounded-xl border border-primary/25 bg-popover px-3 py-1.5 text-xs font-semibold text-popover-foreground shadow-xl" role="status">
            {reaction}
          </span>
        )}
      </span>
      <div className="min-w-0">
        <p className="flex items-baseline gap-2 text-sm leading-tight font-semibold">
          <span className="truncate">{displayName}</span>
          {displayNote && (
            <span className="truncate text-xs font-normal text-muted-foreground">
              {displayNote}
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
            aria-label={`${language === 'ru' ? `Часы ${text(color === 'w' ? 'White' : 'Black')} ${clock}` : `${text(color === 'w' ? 'White' : 'Black')} clock ${clock}`}`}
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
              title={text("Add 15 seconds to the opponent's clock")}
              aria-label={text('Add 15 seconds to opponent')}
              onClick={onAddTime}
            >
              +15s
            </Button>
          )}
        </div>
      )}
      {active && clock === undefined && (
        <span className="ml-auto text-xs font-medium text-muted-foreground">
          {text('To move')}
        </span>
      )}
    </div>
  )
}
