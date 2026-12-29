import { useEffect, useMemo, useRef } from 'react'
import { Board } from '@/components/chess/board'
import type { BoardArrow } from '@/components/chess/board'
import { EvalBar } from '@/components/chess/eval-bar'
import { PlayerStrip } from '@/components/chess/player-strip'
import type { MoveVerdict } from '@/lib/chess/classify'
import type { LegalMove } from '@/lib/chess/game'
import {
  START_FEN,
  boardSnapshots,
  checkedKing,
  materialSummary,
} from '@/lib/chess/game'
import type { Color, GameResult, Ply, Square } from '@/lib/chess/types'
import { formatClock } from '@/lib/chess/clock'
import type { ClockSnapshot } from '@/lib/chess/clock'
import { playMoveSound } from '@/lib/sounds'
import { useSettings } from '@/lib/settings'
import { localizeSan, tr } from '@/lib/i18n'

export type PlayerInfo = { name: string; note?: string; reaction?: string }

/** The board with its evaluation bar and both players, showing one position. */
export function BoardStage({
  plies,
  view,
  score,
  showEval,
  verdict,
  result,
  orientation,
  players,
  clock,
  userColor = null,
  liveTurn,
  allowAddTime = false,
  onAddTime,
  arrows,
  moves,
  onMove,
  premoveColor,
  onPremove,
  premoveMove,
  initialFen,
}: {
  plies: Ply[]
  view: number
  score: number | undefined
  showEval: boolean
  /** Grade of the move that led to the shown position. */
  verdict?: MoveVerdict
  result: GameResult | null
  orientation: Color
  players: Record<Color, PlayerInfo>
  clock?: ClockSnapshot
  userColor?: Color | null
  liveTurn?: Color
  allowAddTime?: boolean
  onAddTime?: (color: Color) => void
  arrows?: BoardArrow[]
  moves?: Map<Square, LegalMove[]>
  onMove?: (uci: string) => void
  premoveColor?: Color | null
  onPremove?: (uci: string) => void
  premoveMove?: string | null
  initialFen?: string
}) {
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  const snapshots = useMemo(() => boardSnapshots(plies, initialFen), [plies, initialFen])
  const ply = plies[view - 1]
  const fen = ply?.after ?? initialFen ?? START_FEN
  const check = useMemo(() => checkedKing(fen), [fen])
  const material = useMemo(
    () => materialSummary(plies.slice(0, view)),
    [plies, view],
  )
  const finished = view === plies.length ? result : null
  const turn = view % 2 === 0 ? 'w' : 'b'

  // One step forward is a move being made, whether live or in review.
  const previousView = useRef(view)
  useEffect(() => {
    const steppedForward = view === previousView.current + 1
    previousView.current = view
    if (steppedForward && plies[view - 1]) playMoveSound(plies[view - 1])
  }, [view, plies])

  const opponentColor: Color =
    userColor !== null
      ? userColor === 'w' ? 'b' : 'w'
      : (liveTurn ?? turn) === 'w' ? 'b' : 'w'

  const strip = (color: Color) => (
    <PlayerStrip
      {...players[color]}
      color={color}
      taken={material.taken[color]}
      lead={color === 'w' ? material.lead : -material.lead}
      active={!finished && turn === color}
      clock={clock ? formatClock(color === 'w' ? clock.whiteMs : clock.blackMs) : undefined}
      clockRunning={clock?.active === color && !finished}
      showAddTime={Boolean(
        clock &&
          clock.timeControl !== 'unlimited' &&
          allowAddTime &&
          !result &&
          color === opponentColor
      )}
      onAddTime={() => onAddTime?.(color)}
    />
  )

  return (
    <div className="flex w-fit flex-col gap-2">
      {strip(orientation === 'w' ? 'b' : 'w')}
      <div className="flex gap-2">
        {showEval ? (
          <EvalBar
            score={score}
            result={finished}
            orientation={orientation}
          />
        ) : (
          <div
            title={text('Live evaluation is off')}
            className="h-(--board) w-(--eval-width) shrink-0 rounded-md border border-dashed"
          />
        )}
        <Board
          pieces={snapshots[view]}
          orientation={orientation}
          positionKey={`${view}:${fen}`}
          lastMove={ply}
          check={check}
          badge={
            ply && verdict
              ? { square: ply.to, kind: verdict.label }
              : undefined
          }
          arrows={arrows}
          moves={moves}
          onMove={onMove}
          premoveColor={premoveColor}
          onPremove={onPremove}
          premoveMove={premoveMove}
          label={language === 'ru' ? `Шахматная доска, ${ply ? `после хода ${text(ply.color === 'w' ? 'White' : 'Black')} ${localizeSan(ply.san, language)}` : text('Starting position')}` : `Chess board, ${ply ? `after ${ply.color === 'w' ? 'White' : 'Black'} played ${ply.san}` : 'starting position'}`}
        />
      </div>
      {strip(orientation)}
    </div>
  )
}
