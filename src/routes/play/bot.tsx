import { useEffect, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Handshake, Undo2 } from 'lucide-react'
import { BoardSkeleton } from '@/components/game/board-skeleton'
import { ConfirmButton } from '@/components/game/confirm-button'
import { GameScreen } from '@/components/game/game-screen'
import { Button } from '@/components/ui/button'
import { botDraft, newBotDraft } from '@/lib/drafts'
import { BOT_LEVELS, chooseBotMove, evaluateBotPosition } from '@/lib/engine/bot'
import { GameModel, useGame } from '@/lib/game-model'
import { getSettings, useSettings } from '@/lib/settings'
import { useGameClock } from '@/lib/use-game-clock'

export const Route = createFileRoute('/play/bot')({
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

function BotGame() {
  const [draft, setDraft] = useState(
    () => botDraft.get() ?? newBotDraft(getSettings().botLevel, 'w'),
  )
  const [model] = useState(() => new GameModel(draft.moves, draft.id))
  const [failure, setFailure] = useState<string | null>(null)
  const [drawMessage, setDrawMessage] = useState<string | null>(null)
  const [evaluatingDraw, setEvaluatingDraw] = useState(false)
  const game = useGame(model)
  const { name } = useSettings()
  const clock = useGameClock(game, model, draft.timeControl)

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

  const bot = { name: 'Stockfish', note: BOT_LEVELS[level].name }
  const user = { name: name || 'You' }
  const hasMoved = game.plies.some((p) => p.color === userColor)

  async function offerDrawToBot() {
    if (evaluatingDraw || game.result || botToMove) return
    setEvaluatingDraw(true)
    setDrawMessage(null)
    try {
      const offeredFen = game.fen
      const evaluation = await evaluateBotPosition(offeredFen, level)
      if (model.get().result || model.get().fen !== offeredFen) return
      const botScore = botColor === 'w' ? evaluation.score : -evaluation.score
      if (botScore <= 25) model.agreeDraw()
      else setDrawMessage('Stockfish declines the draw and believes it has an advantage.')
    } catch (error) {
      console.error('Stockfish could not evaluate the draw offer', error)
      setDrawMessage('Stockfish could not evaluate the position. Try again.')
    } finally {
      setEvaluatingDraw(false)
    }
  }

  return (
    <GameScreen
      game={game}
      mode="bot"
      title={`Against ${BOT_LEVELS[level].name}`}
      players={{
        w: userColor === 'w' ? user : bot,
        b: userColor === 'b' ? user : bot,
      }}
      userColor={userColor}
      canMove={!botToMove}
      clock={clock.clock}
      addTimeColor={botColor}
      onAddTime={clock.addTime}
      onMove={(uci) => model.play(uci)}
      notice={
        <>
        {drawMessage && (
          <p role="status" className="rounded-lg border bg-white/5 px-3 py-2 text-xs text-muted-foreground">
            {drawMessage}
          </p>
        )}
        {failed && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-blunder/50 bg-blunder/10 px-3 py-2 text-xs"
          >
            Stockfish couldn’t load, so it can’t reply. Check your connection.
            <Button
              size="xs"
              variant="secondary"
              onClick={() => setFailure(null)}
            >
              Try again
            </Button>
          </div>
        )}
        </>
      }
      actions={
        <>
          <Button
            variant="secondary"
            className="h-10 flex-1"
            disabled={botToMove || game.plies.length < 2 || evaluatingDraw}
            onClick={() => void offerDrawToBot()}
          >
            <Handshake /> {evaluatingDraw ? 'Evaluating…' : 'Offer draw'}
          </Button>
          <Button
            variant="secondary"
            className="h-10 flex-1"
            disabled={!hasMoved}
            // Back to the player's own turn, whether or not the bot has replied.
            onClick={() => model.undo(botToMove ? 1 : 2)}
          >
            <Undo2 /> Take back
          </Button>
          <ConfirmButton
            variant="secondary"
            className="h-10 flex-1"
            confirmLabel="Resign?"
            onConfirm={() => model.resign(userColor)}
          >
            Resign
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
              clock.reset()
              setDraft({ ...draft, userColor: botColor })
            }}
          >
            Rematch
          </Button>
          <Button asChild variant="ghost" className="h-11">
            <Link to="/">Change level</Link>
          </Button>
        </>
      }
    />
  )
}
