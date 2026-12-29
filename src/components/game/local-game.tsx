import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Undo2 } from 'lucide-react'
import type { Color } from '@/lib/chess/types'
import { GameClock } from '@/lib/chess/clock'
import { ConfirmButton } from '@/components/game/confirm-button'
import { GameScreen } from '@/components/game/game-screen'
import { Button } from '@/components/ui/button'
import { localDraft, newLocalDraft } from '@/lib/drafts'
import { GameModel, useGame } from '@/lib/game-model'
import { updateSettings, useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

const PLAYERS = { w: { name: 'White' }, b: { name: 'Black' } }

/** A local two-player game, shared by the home page and the dedicated route. */
export function LocalGame() {
  const [draft] = useState(() => localDraft.get() ?? newLocalDraft())
  const [model] = useState(() => new GameModel(draft.moves, draft.id))
  const [clock] = useState(() => new GameClock(draft.timeControl, model.get().turn))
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
      onTimeout={(color: Color) => model.timeout(color)}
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
