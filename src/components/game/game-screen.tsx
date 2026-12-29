import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from '@tanstack/react-router'
import { FlipVertical2, Gauge } from 'lucide-react'
import { toast } from 'sonner'
import { MOVE_CLASSES, MoveClassIcon } from '@/components/chess/move-class'
import { MoveList } from '@/components/chess/move-list'
import { Transport } from '@/components/chess/transport'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { describeResult, legalMoves, resultScore } from '@/lib/chess/game'
import type { Color, GameMode, GameResult } from '@/lib/chess/types'
import type { ClockSnapshot, GameClock } from '@/lib/chess/clock'
import type { GameSnapshot } from '@/lib/game-model'
import { saveGame } from '@/lib/history'
import { updateSettings, useSettings } from '@/lib/settings'
import { playGameEndSound } from '@/lib/sounds'
import { BoardStage } from './board-stage'
import type { PlayerInfo } from './board-stage'
import { EngineNotice } from './engine-notice'
import { useGameAnalysis } from './use-game-analysis'

const noClockSubscribe = () => () => {}
const EMPTY_CLOCK: ClockSnapshot = {
  timeControl: 'unlimited',
  whiteMs: null,
  blackMs: null,
  active: null,
  flagged: null,
}
const noClockSnapshot = () => EMPTY_CLOCK

function resultHeadline(result: GameResult, userColor: Color | null): string {
  if (!result.winner) return 'Draw'
  if (userColor) return result.winner === userColor ? 'You won' : 'You lost'
  return result.winner === 'w' ? 'White won' : 'Black won'
}

/** A game being played, in any mode. The mode decides who may move and when. */
export function GameScreen({
  game,
  mode,
  title,
  players,
  userColor,
  canMove,
  onMove,
  autoFlip = false,
  clock,
  onTimeout,
  onAddTime,
  clockManagedExternally = false,
  notice,
  actions,
  resultActions,
}: {
  game: GameSnapshot
  mode: GameMode
  title: string
  players: Record<Color, PlayerInfo>
  /** The side played on this device, or null when both are. */
  userColor: Color | null
  canMove: boolean
  onMove: (uci: string) => void
  autoFlip?: boolean
  clock?: GameClock
  onTimeout?: (color: Color) => void
  onAddTime?: (color: Color) => void
  clockManagedExternally?: boolean
  /** Connection trouble, draw offers and the like. */
  notice?: React.ReactNode
  /** Buttons shown while the game is running. */
  actions: React.ReactNode
  /** Buttons shown next to "Review game" when it is over. */
  resultActions: React.ReactNode
}) {
  const { plies, result, id } = game
  const { liveEval } = useSettings()
  const clockSnapshot = useSyncExternalStore(
    clock?.subscribe ?? noClockSubscribe,
    clock?.get ?? noClockSnapshot,
    clock?.get ?? noClockSnapshot,
  )

  useEffect(() => {
    if (!clock || result || clockManagedExternally) return
    const timer = setInterval(() => {
      const flagged = clock.tick()
      if (flagged) onTimeout?.(flagged)
    }, 100)
    return () => clearInterval(timer)
  }, [clock, result, onTimeout, clockManagedExternally])

  useEffect(() => {
    if (!clock || result) return
    const active = clock.get().active
    if (active && active !== game.turn) clock.switchTurn(game.turn)
  }, [clock, game.turn, plies.length, result])

  useEffect(() => {
    if (result) clock?.pause()
  }, [clock, result])
  const [flipped, setFlipped] = useState(false)
  // Looking back is tied to the current length, so a new move returns to the game.
  const [browse, setBrowse] = useState({ view: 0, length: -1 })
  const view = browse.length === plies.length ? browse.view : plies.length
  const live = view === plies.length

  const showEval = liveEval || result !== null
  const analysis = useGameAnalysis(plies, showEval)
  const { evals, verdicts, accuracy } = analysis

  const moves = useMemo(
    () => (result || !live || !canMove ? undefined : legalMoves(game.fen)),
    [game.fen, result, live, canMove],
  )

  const base = userColor ?? (autoFlip && !result ? game.turn : 'w')
  const orientation = flipped ? (base === 'w' ? 'b' : 'w') : base

  const white = players.w.name
  const black = players.b.name
  useEffect(() => {
    if (!result || plies.length === 0) return
    const saved = saveGame({
      id,
      mode,
      white,
      black,
      userColor,
      result,
      moves: plies.map((p) => p.uci),
      evals: evals.map((e) => e ?? null),
      playedAt: new Date().toISOString(),
    })
    if (!saved)
      toast.error('This browser’s storage is full or blocked.', {
        id: 'storage',
        description: 'The game stays open here but isn’t in your history.',
      })
  }, [id, mode, white, black, userColor, result, plies, evals])

  const endedGame = useRef(result ? id : null)
  useEffect(() => {
    if (!result) endedGame.current = null
    else if (endedGame.current !== id) {
      endedGame.current = id
      playGameEndSound()
    }
  }, [result, id])

  const last = plies.at(-1)
  const verdict = showEval ? verdicts[view - 1] : undefined
  const shownPly = plies[view - 1]

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="stage">
        <h1 className="sr-only">{title}</h1>
        <BoardStage
          plies={plies}
          view={view}
          score={analysis.scoreAt(view)}
          showEval={showEval}
          verdict={verdict}
          result={result}
          orientation={orientation}
          players={players}
          clock={clock ? clockSnapshot : undefined}
          userColor={userColor}
          liveTurn={game.turn}
          allowAddTime={mode === 'local' || mode === 'online'}
          onAddTime={onAddTime}
          moves={moves}
          onMove={onMove}
        />

        <aside className="stage-panel glass flex min-h-0 flex-col">
          <div className="space-y-3 border-b p-4">
            {result ? (
              <div className="animate-rise space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl font-extrabold tracking-tight">
                      {resultHeadline(result, userColor)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {describeResult(result)}
                    </p>
                  </div>
                  <p className="font-mono text-xl font-bold">
                    {resultScore(result)}
                  </p>
                </div>
                {accuracy.w !== null && accuracy.b !== null && (
                  <p className="text-sm text-muted-foreground">
                    Accuracy{' '}
                    <span className="font-semibold text-foreground tabular-nums">
                      {accuracy.w.toFixed(1)}%
                    </span>{' '}
                    White,{' '}
                    <span className="font-semibold text-foreground tabular-nums">
                      {accuracy.b.toFixed(1)}%
                    </span>{' '}
                    Black
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {plies.length > 0 && (
                    <Button asChild className="h-11 flex-1 font-bold">
                      <Link to="/review/$gameId" params={{ gameId: id }}>
                        Review game
                      </Link>
                    </Button>
                  )}
                  {resultActions}
                </div>
              </div>
            ) : (
              <div className="flex min-h-8 items-center justify-between gap-3">
                {verdict && shownPly ? (
                  <p className="flex min-w-0 items-center gap-2.5 text-sm">
                    <MoveClassIcon kind={verdict.label} className="size-6" />
                    <span className="truncate">
                      <strong>{shownPly.san}</strong>{' '}
                      <span className="text-muted-foreground">
                        {MOVE_CLASSES[verdict.label].name}
                        {verdict.loss >= 10 &&
                          `, gave up ${(verdict.loss / 100).toFixed(1)}`}
                      </span>
                    </span>
                  </p>
                ) : (
                  <p className="text-sm font-semibold">{title}</p>
                )}
                <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                  <Gauge className="size-4" aria-hidden />
                  Live eval
                  <Switch
                    checked={liveEval}
                    onCheckedChange={(checked) =>
                      updateSettings({ liveEval: checked })
                    }
                  />
                </label>
              </div>
            )}
            {notice}
            {showEval && <EngineNotice status={analysis.status} />}
          </div>

          <MoveList
            plies={plies}
            verdicts={showEval ? verdicts : []}
            view={view}
            onSelect={(next) =>
              setBrowse({ view: next, length: plies.length })
            }
            className="max-h-56 flex-1 lg:max-h-none"
          />

          <div className="space-y-2 border-t p-3">
            {!result && <div className="flex gap-1.5">{actions}</div>}
            <Transport
              view={view}
              last={plies.length}
              onSelect={(next) =>
                setBrowse({ view: next, length: plies.length })
              }
              onFlip={() => setFlipped(!flipped)}
            >
              <Button
                variant="secondary"
                aria-label="Flip board"
                title="Flip board (F)"
                onClick={() => setFlipped(!flipped)}
                className="h-10 flex-1 px-0"
              >
                <FlipVertical2 className="size-5" />
              </Button>
            </Transport>
          </div>
        </aside>

        <p className="sr-only" aria-live="polite">
          {last &&
            `${last.color === 'w' ? 'White' : 'Black'} played ${last.san}. `}
          {result && describeResult(result)}
        </p>
      </main>
    </div>
  )
}
