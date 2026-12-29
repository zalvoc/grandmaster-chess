import { useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Bot,
  ChevronRight,
  Clock3,
  History,
  Sparkles,
  Users,
} from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { TimeControl } from '@/lib/chess/clock'
import { TIME_CONTROL_OPTIONS } from '@/lib/chess/clock'
import type { GameRecord } from '@/lib/chess/types'
import { botDraft, localDraft } from '@/lib/drafts'
import { useHistory } from '@/lib/history'
import { createRoomCode, createSeat, parseRoomCode, saveSeat } from '@/lib/online/room'

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Grandmaster Analyzer · Play Chess' }] }),
  component: HomePage,
})

function HomePage() {
  const navigate = useNavigate()
  const history = useHistory()
  const [timeControl, setTimeControl] = useState<TimeControl>('blitz')
  const [roomInput, setRoomInput] = useState('')
  const [roomError, setRoomError] = useState('')

  const createOnlineRoom = () => {
    try {
      const code = createRoomCode()
      saveSeat(code, createSeat('host', 'w', timeControl))
      void navigate({ to: '/play/online', search: { room: code } })
    } catch {
      setRoomError('Could not create a room. Please try again.')
    }
  }

  const joinOnlineRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const code = parseRoomCode(roomInput)
    if (!code) {
      setRoomError('Enter a valid six-character room code or invitation link.')
      return
    }
    setRoomError('')
    void navigate({ to: '/play/online', search: { room: code } })
  }

  const startBot = () => {
    botDraft.set(null)
    void navigate({ to: '/play/bot', search: { time: timeControl } })
  }

  const startLocal = () => {
    localDraft.set(null)
    void navigate({ to: '/play/local', search: { time: timeControl } })
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        <section className="mb-9 sm:mb-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground">
            <Sparkles className="size-3.5" />
            CHESS · PLAY · ANALYZE
          </div>
          <h1 className="max-w-3xl text-4xl font-black leading-[1.08] tracking-tight text-balance sm:text-6xl">
            Every great game
            <br />
            starts with <span className="text-primary">one move.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Challenge a friend, play Stockfish, or share a board in person. Then
            review every move and keep improving.
          </p>
        </section>

        <section className="glass mb-6 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="font-bold">Time control</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Applies to new online, bot, and Pass & Play games.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            {TIME_CONTROL_OPTIONS.map((option) => (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={timeControl === option.value ? 'default' : 'secondary'}
                aria-pressed={timeControl === option.value}
                className="h-10"
                onClick={() => setTimeControl(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </section>

        <section aria-labelledby="game-modes-title">
          <div className="mb-5">
            <h2 id="game-modes-title" className="text-xl font-bold tracking-tight sm:text-2xl">
              Choose your game
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Select a game mode to get started.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <article className="glass flex flex-col rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Users className="size-6" />
              </div>
              <h3 className="text-lg font-bold">Play vs Friend Online</h3>
              <p className="mt-2 min-h-12 text-sm leading-relaxed text-muted-foreground">
                Create a private PeerJS room and invite a friend with a code or link.
              </p>
              <Button className="mt-6 h-11 w-full font-bold" onClick={createOnlineRoom}>
                Create online game <ArrowRight />
              </Button>
              <div className="my-5 border-t border-white/10" />
              <p className="mb-2 text-sm font-semibold">Join a friend's game</p>
              <form onSubmit={joinOnlineRoom} className="flex gap-2">
                <Input
                  value={roomInput}
                  onChange={(event) => {
                    setRoomInput(event.target.value)
                    setRoomError('')
                  }}
                  placeholder="Room code or invite link"
                  aria-label="Room code or invitation link"
                  className="h-10 min-w-0"
                />
                <Button type="submit" variant="secondary" className="h-10">
                  Join
                </Button>
              </form>
              {roomError && (
                <p role="alert" className="mt-2 text-xs text-destructive">
                  {roomError}
                </p>
              )}
            </article>

            <article className="glass flex flex-col rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex size-12 items-center justify-center rounded-xl bg-white/5 text-foreground">
                <Bot className="size-6" />
              </div>
              <h3 className="text-lg font-bold">Bot</h3>
              <p className="mt-2 min-h-12 text-sm leading-relaxed text-muted-foreground">
                Play against Stockfish. Pick your level in the game and test your skills.
              </p>
              <Button variant="secondary" className="mt-6 h-11 w-full font-bold" onClick={startBot}>
                Play vs Bot <ArrowRight />
              </Button>
              <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles className="size-3.5" />
                Powered by Stockfish
              </div>
            </article>

            <article className="glass flex flex-col rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex size-12 items-center justify-center rounded-xl bg-white/5 text-foreground">
                <Clock3 className="size-6" />
              </div>
              <h3 className="text-lg font-bold">Pass & Play</h3>
              <p className="mt-2 min-h-12 text-sm leading-relaxed text-muted-foreground">
                Play with another person on the same device, taking turns on one board.
              </p>
              <Button variant="secondary" className="mt-6 h-11 w-full font-bold" onClick={startLocal}>
                Start local game <ArrowRight />
              </Button>
              <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
                <Users className="size-3.5" />
                Two players · One board
              </div>
            </article>
          </div>
        </section>

        <section className="mt-12 sm:mt-16" aria-labelledby="history-title">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 id="history-title" className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
                <History className="size-5 text-muted-foreground" /> Game History
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Completed games saved in this browser.
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs tabular-nums text-muted-foreground">
              {history.length} games
            </span>
          </div>
          {history.length === 0 ? (
            <div className="glass rounded-2xl px-5 py-10 text-center sm:px-8">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-white/5">
                <History className="size-5 text-muted-foreground" />
              </div>
              <h3 className="font-bold">No games yet</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Your completed games will appear here. Start a game to build your history.
              </p>
              <Button className="mt-5" onClick={startBot}>
                Start your first game <ArrowRight />
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
              {history.map((game) => <HistoryItem key={game.id} game={game} />)}
            </div>
          )}
        </section>

        <footer className="mt-14 border-t border-white/10 pt-5 text-center text-xs text-muted-foreground">
          Grandmaster Analyzer · Play smarter. Improve every move.
        </footer>
      </main>
    </div>
  )
}

function HistoryItem({ game }: { game: GameRecord }) {
  const result =
    game.result.winner === null
      ? 'Draw'
      : `${game.result.winner === 'w' ? game.white : game.black} won`
  const mode =
    game.mode === 'online'
      ? 'Online'
      : game.mode === 'bot'
        ? 'Bot'
        : game.mode === 'local'
          ? 'Pass & Play'
          : 'Sample'
  const date = new Date(game.playedAt).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  return (
    <Link
      to="/review/$gameId"
      params={{ gameId: game.id }}
      className="group flex items-center gap-3 border-b border-white/10 px-4 py-4 outline-none transition-colors last:border-b-0 hover:bg-white/[0.045] focus-visible:bg-white/[0.06] sm:px-5"
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/5">
        <History className="size-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {game.white} <span className="text-muted-foreground">vs</span> {game.black}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {mode} · {date} · {game.moves.length} moves
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden text-xs font-semibold text-primary sm:block">{result}</span>
        <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  )
}
