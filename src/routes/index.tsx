import { useState, type FormEvent } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Bot,
  Clock3,
  Crown,
  Gamepad2,
  History,
  Plus,
  Swords,
  Users,
} from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { BOT_LEVELS } from '@/lib/engine/bot'
import { SAMPLE_GAME, useHistory } from '@/lib/history'
import { botDraft, localDraft, newBotDraft, newLocalDraft } from '@/lib/drafts'
import { createRoomCode, createSeat, parseRoomCode, saveSeat } from '@/lib/online/room'
import { updateSettings, useSettings } from '@/lib/settings'
import { TIME_CONTROLS } from '@/lib/time-control'
import type { TimeControl } from '@/lib/time-control'
import type { GameRecord } from '@/lib/chess/types'
import { t } from '@/lib/i18n'

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Play chess · Grandmaster Analyzer' }] }),
  component: HomePage,
})

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

function modeName(mode: GameRecord['mode']) {
  switch (mode) {
    case 'online': return 'Online'
    case 'bot': return 'Bot'
    case 'local': return 'Pass & Play'
    default: return 'Classic game'
  }
}

function resultName(game: GameRecord) {
  if (game.result.winner === null) return 'Draw'
  return game.result.winner === 'w' ? `${game.white} won` : `${game.black} won`
}

function HomePage() {
  const navigate = useNavigate()
  const games = useHistory()
  const settings = useSettings()
  const [timeControl, setTimeControl] = useState<TimeControl>('blitz')
  const [roomInput, setRoomInput] = useState('')
  const [roomError, setRoomError] = useState('')

  function createOnlineRoom() {
    const code = createRoomCode()
    saveSeat(code, createSeat('host', 'w', timeControl))
    void navigate({ to: '/play/online', search: { room: code } })
  }

  function joinOnlineRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = parseRoomCode(roomInput)
    if (!code) {
      setRoomError('Enter a valid six-character room code or invitation link.')
      return
    }
    setRoomError('')
    void navigate({ to: '/play/online', search: { room: code } })
  }

  function startBot() {
    botDraft.set(newBotDraft(settings.botLevel, 'w', timeControl))
    void navigate({ to: '/play/bot' })
  }

  function startLocal() {
    localDraft.set(newLocalDraft(timeControl))
    void navigate({ to: '/play/local' })
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader>
        <label className="sr-only" htmlFor="interface-language">Interface language</label>
        <select
          id="interface-language"
          aria-label="Interface language"
          value={settings.language}
          onChange={(event) => updateSettings({ language: event.target.value as 'ru' | 'en' })}
          className="h-9 rounded-md border border-input bg-background px-2 text-xs"
        >
          <option value="ru">RU</option>
          <option value="en">EN</option>
        </select>
      </SiteHeader>
      <main className="mx-auto w-full max-w-[80rem] flex-1 space-y-10 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        <section className="animate-rise space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-muted-foreground uppercase">
            <Crown className="size-4" /> Grandmaster Analyzer
          </div>
          <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-balance sm:text-6xl">
            Play a game.<br />
            <span className="text-muted-foreground">Understand every move.</span>
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Play against a friend, challenge Stockfish or enjoy a game together.
            Every move is analyzed and every game can be reviewed.
          </p>
        </section>

        <section className="glass flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <Clock3 className="size-5 text-muted-foreground" />
            <div>
              <h2 className="text-sm font-bold">{t('time')}</h2>
              <p className="text-xs text-muted-foreground">Used for your next game in any mode</p>
            </div>
          </div>
          <select
            aria-label="Choose time control"
            value={timeControl}
            onChange={(event) => setTimeControl(event.target.value as TimeControl)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-64"
          >
            {TIME_CONTROLS.map((control) => (
              <option key={control.id} value={control.id}>{control.label}</option>
            ))}
          </select>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">{t('choose')}</h2>
            <span className="text-xs text-muted-foreground">Select a mode to begin</span>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <article className="glass flex flex-col gap-5 p-5 sm:p-6 lg:col-span-2">
              <div className="flex items-start gap-4">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                  <Users className="size-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xl font-extrabold">{t('online')}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Create a private PeerJS room and invite your friend with a link or six-character room code.
                  </p>
                </div>
              </div>
              <Button className="h-11 w-full font-bold" onClick={createOnlineRoom}>
                <Plus /> Create a room
              </Button>
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs text-muted-foreground">OR JOIN AN EXISTING ROOM</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={joinOnlineRoom} className="space-y-2">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={roomInput}
                    onChange={(event) => {
                      setRoomInput(event.target.value)
                      setRoomError('')
                    }}
                    placeholder="Enter room code or invitation link"
                    aria-label="Room code or invitation link"
                    autoComplete="off"
                    className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background/60 px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                  <Button type="submit" variant="secondary" className="h-11 sm:w-32">
                    Join room <ArrowRight />
                  </Button>
                </div>
                {roomError && <p role="alert" className="text-xs text-destructive">{roomError}</p>}
              </form>
            </article>

            <article className="glass flex flex-col gap-5 p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/10">
                  <Bot className="size-6" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold">{t('bot')}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Challenge Stockfish and choose your opponent's strength.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <label htmlFor="bot-level" className="text-xs font-semibold text-muted-foreground">Bot difficulty</label>
                <select
                  id="bot-level"
                  value={settings.botLevel}
                  onChange={(event) => updateSettings({ botLevel: Number(event.target.value) })}
                  className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {BOT_LEVELS.map((level, index) => <option key={level.name} value={index}>{level.name}</option>)}
                </select>
              </div>
              <Button className="mt-auto h-11 w-full font-bold" onClick={startBot}>
                Play against Stockfish <ArrowRight />
              </Button>
            </article>

            <article className="glass flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-3">
              <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/10">
                <Gamepad2 className="size-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-extrabold">{t('local')}</h3>
                <p className="text-sm text-muted-foreground">
                  Play with a friend on the same device. Take turns using one chessboard.
                </p>
              </div>
              <Button variant="secondary" className="h-11 lg:w-52" onClick={startLocal}>
                Local game <ArrowRight />
              </Button>
            </article>
          </div>
        </section>

        <section id="history" className="space-y-4 scroll-mt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="size-5 text-muted-foreground" />
              <h2 className="text-lg font-bold tracking-tight">{t('history')}</h2>
            </div>
            <span className="text-xs tabular-nums text-muted-foreground">
              {games.length} {games.length === 1 ? 'game' : 'games'}
            </span>
          </div>
          <div className="glass overflow-hidden">
            {games.length === 0 ? (
              <div className="px-5 py-9 text-center">
                <Clock3 className="mx-auto mb-3 size-8 text-muted-foreground" />
                <h3 className="font-bold">No completed games yet</h3>
                <p className="mt-1 text-sm text-muted-foreground">Finished games will automatically appear here.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {games.map((game) => (
                  <Link
                    key={game.id}
                    to="/review/$gameId"
                    params={{ gameId: game.id }}
                    className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:flex-row sm:items-center sm:px-5"
                  >
                    <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/5">
                      <Swords className="size-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{game.white} vs {game.black}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {modeName(game.mode)} · {game.moves.length} moves · {formatDate(game.playedAt)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span className="text-sm font-semibold">{resultName(game)}</span>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="glass flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10">
            <Crown className="size-5" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Featured game</p>
            <h3 className="mt-1 font-bold">Morphy's Opera Game · Paris, 1858</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Study one of the most celebrated chess games and see how every move was played.
            </p>
          </div>
          <Button asChild variant="secondary" className="h-11 shrink-0">
            <Link to="/review/$gameId" params={{ gameId: SAMPLE_GAME.id }}>
              Review classic game <ArrowRight />
            </Link>
          </Button>
        </section>

        <footer className="pb-4 text-center text-xs text-muted-foreground">
          Grandmaster Analyzer · Play, learn and improve.
        </footer>
      </main>
    </div>
  )
}
