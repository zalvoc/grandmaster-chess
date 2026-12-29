import { useEffect, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Undo2 } from 'lucide-react'
import { BoardSkeleton } from '@/components/game/board-skeleton'
import { ConfirmButton } from '@/components/game/confirm-button'
import { GameScreen } from '@/components/game/game-screen'
import { Button } from '@/components/ui/button'
import { localDraft, newLocalDraft } from '@/lib/drafts'
import { GameModel, useGame } from '@/lib/game-model'
import { GameClock, parseTimeControl } from '@/lib/chess/clock'
import type { Color } from '@/lib/chess/types'
import { updateSettings, useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

export const Route = createFileRoute('/play/local')({
  validateSearch: (search: Record<string, unknown>) => ({
    time: parseTimeControl(search.time),
  }),
  ssr: false,
  head: () => ({ meta: [{ title: 'Pass & play · Grandmaster Analyzer' }] }),
  pendingComponent: BoardSkeleton,
  component: LocalGame,
})

const PLAYERS = { w: { name: 'White' }, b: { name: 'Black' } }

export function LocalGame() {
  const { time } = Route.useSearch()
  const [draft] = useState(() => localDraft.get() ?? newLocalDraft(time))
  const [model] = useState(() => new GameModel(draft.moves, draft.id))
  const [clock] = useState(
    () => new GameClock(draft.timeControl, model.get().turn),
  )
  const game = useGame(model)
  const { autoFlip, language } = useSettings()
  const text = (value: string) => tr(language, value)

  useEffect(() => {
    localDraft.set(
      game.result
        ? null
        : {
            id: game.id,
            moves: game.plies.map((p) => p.uci),
            timeControl: draft.timeControl,
          },
    )
  }, [game, draft.timeControl])

  return (
    <GameScreen
      game={game}
      mode="local"
      title={text('Pass & Play')}
      players={PLAYERS}
      userColor={null}
      canMove
      autoFlip={autoFlip}
      clock={clock}
      onTimeout={(color) => model.timeout(color)}
      onAddTime={(color: Color) => clock.addTime(color, 15_000)}
      onMove={(uci) => model.play(uci)}
      actions={
        <>
          <Button
            variant="secondary"
            className="h-10 flex-1"
            disabled={game.plies.length === 0}
            onClick={() => model.undo(1)}
          >
            <Undo2 /> {text('Undo')}
          </Button>
          <Button
            variant="secondary"
            aria-pressed={autoFlip}
            className="h-10 flex-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            onClick={() => updateSettings({ autoFlip: !autoFlip })}
          >
            {text('Auto-flip')}
          </Button>
          <ConfirmButton
            variant="secondary"
            className="h-10 flex-1"
            confirmLabel={text('Sure?')}
            onConfirm={() => model.agreeDraw()}
          >
            {text('Draw')}
          </ConfirmButton>
          <ConfirmButton
            variant="secondary"
            className="h-10 flex-1"
            confirmLabel={text('Sure?')}
            onConfirm={() => model.resign(game.turn)}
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
            }}
          >
            {text('New game')}
          </Button>
          <Button asChild variant="ghost" className="h-11">
            <Link to="/">{text('Home')}</Link>
          </Button>
        </>
      }
    />
  )
}
