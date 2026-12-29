import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from '@tanstack/react-router'
import { FlipVertical2, Gauge } from 'lucide-react'
import { toast } from 'sonner'
import { MoveClassIcon } from '@/components/chess/move-class'
import { MoveList } from '@/components/chess/move-list'
import { OpeningLabel } from '@/components/chess/opening-label'
import { Transport } from '@/components/chess/transport'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { describeResult, legalMoves, resultScore } from '@/lib/chess/game'
import type { Color, GameMode, GameResult, Square } from '@/lib/chess/types'
import type { ClockSnapshot, GameClock } from '@/lib/chess/clock'
import type { GameSnapshot } from '@/lib/game-model'
import { saveGame } from '@/lib/history'
import { updateSettings, useSettings } from '@/lib/settings'
import { MOVE_CLASS_NAMES, localizeSan, tr } from '@/lib/i18n'
import { playGameEndSound } from '@/lib/sounds'
import { applyRatedResult, getPlayerProfile, recordGameStats } from '@/lib/player-profile'
import { addAchievementProgress, setAchievementProgress } from '@/lib/achievements'
import { showAchievementToasts } from '@/lib/achievement-toast'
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

function resultHeadline(result: GameResult, userColor: Color | null, language: 'ru' | 'en'): string {
  if (!result.winner) return tr(language, 'Draw')
  if (userColor) return tr(language, result.winner === userColor ? 'You won' : 'You lost')
  return tr(language, result.winner === 'w' ? 'White won' : 'Black won')
}

function localizedResult(result: GameResult, language: 'ru' | 'en'): string {
  if (language === 'en') return describeResult(result)
  if (!result.winner) return `Ничья: ${({ stalemate: 'пат', 'threefold repetition': 'троекратное повторение позиции', 'insufficient material': 'недостаточно материала', 'the fifty-move rule': 'правило пятидесяти ходов', agreement: 'соглашение игроков' } as Record<string, string>)[result.reason] ?? result.reason}`
  const side = result.winner === 'w' ? 'Белые' : 'Чёрные'
  if (result.reason === 'timeout') return `${side} победили по времени (Timeout)`
  const reasons: Record<string, string> = { checkmate: 'мат', resignation: 'сдача соперника', agreement: 'соглашение игроков' }
  return `${side} победили: ${reasons[result.reason] ?? result.reason}`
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
  rated = false,
  ratingOpponent,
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
  rated?: boolean
  ratingOpponent?: number | null
  /** Connection trouble, draw offers and the like. */
  notice?: React.ReactNode
  /** Buttons shown while the game is running. */
  actions: React.ReactNode
  /** Buttons shown next to "Review game" when it is over. */
  resultActions: React.ReactNode
}) {
  const { plies, result, id } = game
  const { liveEval, language } = useSettings()
  const text = useCallback((value: string) => tr(language, value), [language])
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
  const [premove, setPremove] = useState<{ gameId: string; uci: string } | null>(null)
  const queuedPremove = !result && premove?.gameId === id ? premove.uci : null
  const onMoveRef = useRef(onMove)
  useEffect(() => {
    onMoveRef.current = onMove
  }, [onMove])
  // Looking back is tied to the current length, so a new move returns to the game.
  const [browse, setBrowse] = useState({ view: 0, length: -1 })
  const view = browse.length === plies.length ? browse.view : plies.length
  const live = view === plies.length

  const showEval = liveEval || result !== null
  const analysis = useGameAnalysis(plies, showEval)
  const { evals, verdicts, accuracy, progress } = analysis

  const moves = useMemo(
    () => (result || !live || !canMove ? undefined : legalMoves(game.fen)),
    [game.fen, result, live, canMove],
  )

  const premovesEnabled = (mode === 'bot' || mode === 'online') && userColor !== null
  useEffect(() => {
    if (!queuedPremove || !canMove || !live || !userColor || game.turn !== userColor) return
    const from = queuedPremove.slice(0, 2) as Square
    const to = queuedPremove.slice(2, 4) as Square
    const candidate = legalMoves(game.fen).get(from)?.find((move) => move.to === to)
    if (!candidate) {
      const timer = setTimeout(() => setPremove(null), 0)
      return () => clearTimeout(timer)
    }
    const uci = from + to + (candidate.promotion ? 'q' : '')
    const timer = setTimeout(() => {
      setPremove(null)
      onMoveRef.current(uci)
    }, 50)
    return () => clearTimeout(timer)
  }, [queuedPremove, canMove, live, game.turn, game.fen, userColor])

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
      timeControl: clockSnapshot.timeControl,
      rated,
      opponentRating: ratingOpponent ?? undefined,
    })
    if (!saved)
      toast.error(text('This browser’s storage is full or blocked.'), {
        id: 'storage',
        description: text('The game stays open here but isn’t in your history.'),
      })
  }, [id, mode, white, black, userColor, result, plies, evals, clockSnapshot.timeControl, rated, ratingOpponent, text])

  useEffect(() => {
    if (!result || !userColor || (mode !== 'bot' && mode !== 'online')) return
    const outcome = result.winner === null ? 'draw' : result.winner === userColor ? 'win' : 'loss'
    const opponentColor = userColor === 'w' ? 'b' : 'w'
    recordGameStats(id, outcome, players[opponentColor].name, ratingOpponent ?? 0)
    const profile = getPlayerProfile()
    const unlocked = [
      ...setAchievementProgress('gamesPlayed', profile.totalGames),
      ...setAchievementProgress('wins', profile.wins),
      ...setAchievementProgress('draws', profile.draws),
      ...setAchievementProgress('streak', profile.dailyStreak),
    ]
    if (mode === 'online') unlocked.push(...addAchievementProgress('onlineGames', id))
    if (mode === 'bot' && outcome === 'win' && (ratingOpponent ?? 0) >= 1600)
      unlocked.push(...addAchievementProgress('strongBotWins', id))
    showAchievementToasts([...new Set(unlocked)], language)
    if (rated && typeof ratingOpponent === 'number') {
      const score: 0 | 0.5 | 1 = outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0
      const change = applyRatedResult(id, clockSnapshot.timeControl, score, ratingOpponent)
      if (change && change.delta !== 0) {
        const sign = change.delta > 0 ? '+' : ''
        toast.success(`${sign}${change.delta} ELO`, {
          description: language === 'ru'
            ? `Рейтинг ${change.before} → ${change.after}`
            : `Rating ${change.before} → ${change.after}`,
        })
      } else if (change) {
        toast(`${language === 'ru' ? 'Рейтинг не изменился' : 'Rating unchanged'} · ${change.after} ELO`)
      }
    }
  }, [id, result, userColor, mode, players, rated, ratingOpponent, clockSnapshot.timeControl, language])

  useEffect(() => {
    if (!result || !userColor || !progress.complete || (mode !== 'bot' && mode !== 'online')) return
    const hasBrilliant = plies.some((ply, index) => ply.color === userColor && verdicts[index]?.label === 'brilliant')
    const ownAccuracy = userColor === 'w' ? accuracy.w : accuracy.b
    const unlocked: string[] = []
    if (hasBrilliant) unlocked.push(...addAchievementProgress('brilliantMoves', id))
    if (ownAccuracy !== null && ownAccuracy > 90)
      unlocked.push(...addAchievementProgress('highAccuracyGames', id))
    showAchievementToasts([...new Set(unlocked)], language)
  }, [id, result, userColor, progress.complete, mode, plies, verdicts, accuracy, language])

  const queuePremove = (uci: string) => {
    setPremove({ gameId: id, uci })
    if (premovesEnabled) {
      showAchievementToasts(addAchievementProgress('premovesUsed', `${id}:${plies.length}:${uci}`), language)
    }
  }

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
          premoveColor={premovesEnabled && !canMove && live ? userColor : null}
          onPremove={queuePremove}
          premoveMove={queuedPremove}
        />

        <aside className="stage-panel glass flex min-h-0 flex-col">
          <div className="space-y-3 border-b p-4">
            {result ? (
              <div className="animate-rise space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl font-extrabold tracking-tight">
                      {resultHeadline(result, userColor, language)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {localizedResult(result, language)}
                    </p>
                  </div>
                  <p className="font-mono text-xl font-bold">
                    {resultScore(result)}
                  </p>
                </div>
                {accuracy.w !== null && accuracy.b !== null && (
                  <p className="text-sm text-muted-foreground">
                    {text('Accuracy')}{' '}
                    <span className="font-semibold text-foreground tabular-nums">
                      {accuracy.w.toFixed(1)}%
                    </span>{' '}
                    {text('White')},{' '}
                    <span className="font-semibold text-foreground tabular-nums">
                      {accuracy.b.toFixed(1)}%
                    </span>{' '}
                    {text('Black')}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {plies.length > 0 && (
                    <Button asChild className="h-11 flex-1 font-bold">
                      <Link to="/review/$gameId" params={{ gameId: id }}>
                        {text('Review game')}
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
                      <strong>{localizeSan(shownPly.san, language)}</strong>{' '}
                      <span className="text-muted-foreground">
                        {MOVE_CLASS_NAMES[language][verdict.label]}
                        {verdict.loss >= 10 ? (language === 'ru' ? `, потеряно ${(verdict.loss / 100).toFixed(1)} пешки` : `, gave up ${(verdict.loss / 100).toFixed(1)} pawns`) : ''}
                      </span>
                    </span>
                  </p>
                ) : (
                  <p className="text-sm font-semibold">{text(title)}</p>
                )}
                <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                  <Gauge className="size-4" aria-hidden />
                  {text('Live eval')}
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

          <OpeningLabel plies={plies} />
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
                aria-label={text('Flip board')}
                title={text('Flip board (F)')}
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
            `${text(last.color === 'w' ? 'White' : 'Black')} ${language === 'ru' ? 'сыграли' : 'played'} ${localizeSan(last.san, language)}. `}
          {result && localizedResult(result, language)}
        </p>
      </main>
    </div>
  )
}
