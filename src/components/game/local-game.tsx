import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Undo2 } from 'lucide-react'
import { ConfirmButton } from '@/components/game/confirm-button'
import { GameScreen } from '@/components/game/game-screen'
import { Button } from '@/components/ui/button'
import { localDraft, newLocalDraft } from '@/lib/drafts'
import { GameModel, useGame } from '@/lib/game-model'
import { updateSettings, useSettings } from '@/lib/settings'

const PLAYERS = { w: { name: 'White' }, b: { name: 'Black' } }

/** A local two-player game, shared by the home page and the dedicated route. */
export function LocalGame() {
  const [model] = useState(() => {
    const draft = localDraft.get() ?? newLocalDraft()
    return new GameModel(draft.moves, draft.id)
  })
  const game = useGame(model)
  const { autoFlip } = useSettings()

  useEffect(() => {
    localDraft.set(
      game.result
        ? null
        : { id: game.id, moves: game.plies.map((p) => p.uci) },
    )
  }, [game])

  return (
    <GameScreen
      game={game}
      mode="local"
      title="Pass & play"
      players={PLAYERS}
      userColor={null}
      canMove
      autoFlip={autoFlip}
      onMove={(uci) => model.play(uci)}
      actions={
        <>
          <Button
            variant="secondary"
            className="h-10 flex-1"
            disabled={game.plies.length === 0}
            onClick={() => model.undo(1)}
          >
            <Undo2 /> Undo
          </Button>
          <Button
            variant="secondary"
            aria-pressed={autoFlip}
            className="h-10 flex-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            onClick={() => updateSettings({ autoFlip: !autoFlip })}
          >
            Auto-flip
          </Button>
          <ConfirmButton
            variant="secondary"
            className="h-10 flex-1"
            confirmLabel="Sure?"
            onConfirm={() => model.agreeDraw()}
          >
            Draw
          </ConfirmButton>
          <ConfirmButton
            variant="secondary"
            className="h-10 flex-1"
            confirmLabel="Sure?"
            onConfirm={() => model.resign(game.turn)}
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
            onClick={() => model.reset()}
          >
            New game
          </Button>
          <Button asChild variant="ghost" className="h-11">
            <Link to="/">Home</Link>
          </Button>
        </>
      }
    />
  )
}

