import { useEffect, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { BoardSkeleton } from '@/components/game/board-skeleton'
import { ConfirmButton } from '@/components/game/confirm-button'
import { GameScreen } from '@/components/game/game-screen'
import { Button } from '@/components/ui/button'
import { botDraft, newBotDraft } from '@/lib/drafts'
import { BOT_LEVELS, chooseBotMove, shouldBotAcceptDraw } from '@/lib/engine/bot'
import { GameClock, parseTimeControl } from '@/lib/chess/clock'
import { GameModel, useGame } from '@/lib/game-model'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'
import { ratingForBotLevel } from '@/lib/engine/bot-difficulty'

export const Route = createFileRoute('/play/bot')({
  validateSearch: (search: Record<string, unknown>) => ({
    time: parseTimeControl(search.time),
    level: parseBotLevel(search.level),
    rated: search.rated === true || search.rated === 'true',
  }),
  ssr: false,
  head: () => ({
    meta: [{ title: 'Play Stockfish · Grandmaster Analyzer' }],
  }),
  pendingComponent: BoardSkeleton,
  component: BotGame,
})

/** Replies quicker than this feel like a glitch rather than an opponent. */
const MIN_THINKING_TIME = 550
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function parseBotLevel(value: unknown): number {
  if (typeof value !== 'number' && typeof value !== 'string') return 2
  const level = Number(value)
  return Number.isInteger(level) && level >= 0 && level < BOT_LEVELS.length
    ? level
    : 2
}

function BotGame() {
  const { time, level: requestedLevel, rated } = Route.useSearch()
  const [draft, setDraft] = useState(
    () => botDraft.get() ?? newBotDraft(requestedLevel, 'w', time),
  )
  const [model] = useState(() => new GameModel(draft.moves, draft.id))
  const [clock] = useState(
    () => new GameClock(draft.timeControl, model.get().turn),
  )
  const [failure, setFailure] = useState<string | null>(null)
  const [offeringDraw, setOfferingDraw] = useState(false)
  const game = useGame(model)
  const { name, language } = useSettings()
  const text = (value: string) => tr(language, value)

  const { userColor, level } = draft
  const botColor = userColor === 'w' ? 'b' : 'w'
  const botToMove = !game.result && game.turn === botColor
  const failed = botToMove && failure === game.fen

  useEffect(() => {
    botDraft.set(
      game.result
        ? null
        : { ...draft, id: game.id, moves: game.plies.map((p) => p.uci) },
    )
  }, [game, draft])

  useEffect(() => {
    if (!botToMove || failed) return
    let cancelled = false
    void Promise.all([chooseBotMove(game.fen, level), wait(MIN_THINKING_TIME)])
      .then(([uci]) => {
        if (!cancelled) model.play(uci)
      })
      .catch((error: unknown) => {
        console.error('The bot could not move', error)
        if (!cancelled) setFailure(game.fen)
      })
    return () => {
      cancelled = true
    }
  }, [botToMove, failed, game.fen, level, model])

  const offerDraw = async () => {
    if (offeringDraw || botToMove || game.result) return
    setOfferingDraw(true)
    try {
      const accepted = await shouldBotAcceptDraw(game.fen, botColor)
      if (model.get().result) return
      if (accepted) {
        model.agreeDraw()
        toast.success(text('Stockfish accepts the draw.'))
      } else {
        toast(text('Stockfish declines the draw offer.'))
      }
    } catch (error) {
      console.error('Stockfish could not evaluate the draw offer', error)
      toast.error(text('Stockfish could not evaluate the position. Try again.'))
    } finally {
      setOfferingDraw(false)
    }
  }

  const bot = { name: 'Stockfish', note: text(BOT_LEVELS[level].name) }
  const user = { name: name || 'You' }
  const hasMoved = game.plies.some((p) => p.color === userColor)

  return (
    <GameScreen
      game={game}
      mode="bot"
      title={language === 'ru' ? `Против ${text(BOT_LEVELS[level].name)}` : `Against ${BOT_LEVELS[level].name}`}
      players={{
        w: userColor === 'w' ? user : bot,
        b: userColor === 'b' ? user : bot,
      }}
      userColor={userColor}
      rated={rated}
      ratingOpponent={ratingForBotLevel(level)}
      canMove={!botToMove}
      clock={clock}
      onTimeout={(color) => model.timeout(color)}
      onMove={(uci) => model.play(uci)}
      notice={
        failed && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-blunder/50 bg-blunder/10 px-3 py-2 text-xs"
          >
            {text('Stockfish couldn’t load, so it can’t reply. Check your connection.')}
            <Button
              size="xs"
              variant="secondary"
              onClick={() => setFailure(null)}
            >
              {text('Try again')}
            </Button>
          </div>
        )
      }
      actions={
        <>
          <Button
            variant="secondary"
            className="h-10 flex-1"
            disabled={!hasMoved}
            // Back to the player's own turn, whether or not the bot has replied.
            onClick={() => model.undo(botToMove ? 1 : 2)}
          >
            <Undo2 /> {text('Take back')}
          </Button>
          <Button
            variant="secondary"
            className="h-10 flex-1"
            disabled={botToMove || offeringDraw}
            onClick={() => void offerDraw()}
          >
            {offeringDraw ? text('Evaluating…') : text('Offer draw')}
          </Button>
          <ConfirmButton
            variant="secondary"
            className="h-10 flex-1"
            confirmLabel={text('Resign?')}
            onConfirm={() => model.resign(userColor)}
          >
            {text('Resign')}
          </ConfirmButton>
        </>
      }
      resultActions={
        <>
          <Button
            variant="secondary"
            className="h-11"
            onClick={() => {
              model.reset()
              clock.reset('w')
              setDraft({ ...draft, userColor: botColor })
            }}
          >
            {text('Rematch')}
          </Button>
          <Button asChild variant="ghost" className="h-11">
            <Link to="/">{text('Change level')}</Link>
          </Button>
        </>
      }
    />
  )
}
