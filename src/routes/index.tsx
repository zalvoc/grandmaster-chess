import { useState, type FormEvent } from 'react'
import { Chess } from 'chess.js'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Bot,
  ChevronRight,
  Clock3,
  History,
  Sparkles,
  Puzzle,
  BookOpen,
  Users,
  FileText,
} from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from 'sonner'
import type { TimeControl } from '@/lib/chess/clock'
import { TIME_CONTROL_OPTIONS } from '@/lib/chess/clock'
import type { GameRecord, GameResult } from '@/lib/chess/types'
import { boardResult } from '@/lib/chess/game'
import { saveGame } from '@/lib/history'
import { addAchievementProgress } from '@/lib/achievements'
import { showAchievementToasts } from '@/lib/achievement-toast'
import { botDraft, localDraft } from '@/lib/drafts'
import { useHistory } from '@/lib/history'
import { getSettings, updateSettings, useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'
import { BOT_DIFFICULTY_OPTIONS, nearestBotDifficultyLevel } from '@/lib/engine/bot-difficulty'
import { createRoomCode, createSeat, parseRoomCode, saveSeat } from '@/lib/online/room'

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Grandmaster Analyzer · Play Chess' }] }),
  component: HomePage,
})

function HomePage() {
  const navigate = useNavigate()
  const history = useHistory()
  const { language } = useSettings()
  const [ratedOnline, setRatedOnline] = useState(false)
  const [ratedBot, setRatedBot] = useState(false)
  const text = (value: string) => tr(language, value)
  const [timeControl, setTimeControl] = useState<TimeControl>('blitz')
  const [selectedBotLevel, setSelectedBotLevel] = useState<number>(
    () => nearestBotDifficultyLevel(getSettings().botLevel),
  )
  const [roomInput, setRoomInput] = useState('')
  const [roomError, setRoomError] = useState('')
  const [pgnOpen, setPgnOpen] = useState(false)
  const [pgnText, setPgnText] = useState('')
  const [pgnError, setPgnError] = useState('')

  const createOnlineRoom = () => {
    try {
      const code = createRoomCode()
      saveSeat(code, createSeat('host', 'w', timeControl, ratedOnline))
      void navigate({ to: '/play/online', search: { room: code } })
    } catch {
      setRoomError(text('Could not create a room. Please try again.'))
    }
  }

  const joinOnlineRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const code = parseRoomCode(roomInput)
    if (!code) {
      setRoomError(text('Enter a valid six-character room code or invitation link.'))
      return
    }
    setRoomError('')
    void navigate({ to: '/play/online', search: { room: code } })
  }

  const startBot = () => {
    // The chosen difficulty is sent in the URL and saved as the next default.
    // Clearing the previous draft ensures a fresh game uses this selection.
    botDraft.set(null)
    updateSettings({ botLevel: selectedBotLevel })
    void navigate({
      to: '/play/bot',
      search: { time: timeControl, level: selectedBotLevel, rated: ratedBot },
    })
  }

  const startLocal = () => {
    localDraft.set(null)
    void navigate({ to: '/play/local', search: { time: timeControl } })
  }

  const importPgn = () => {
    const source = pgnText.trim()
    if (!source) {
      setPgnError(text('Paste a PGN game first.'))
      return
    }
    if (source.length > 200_000) {
      setPgnError(text('PGN is too large. Please keep it under 200 KB.'))
      return
    }
    try {
      const chess = new Chess()
      chess.loadPgn(source)
      const moves = chess.history({ verbose: true })
      if (moves.length === 0) throw new Error('No moves found')
      const headers = chess.header()
      const pgnResult = headers.Result ?? '*'
      const terminal = boardResult(chess)
      const result: GameResult = pgnResult === '1-0'
        ? { winner: 'w', reason: terminal?.reason ?? 'agreement' }
        : pgnResult === '0-1'
          ? { winner: 'b', reason: terminal?.reason ?? 'agreement' }
          : pgnResult === '1/2-1/2' || pgnResult === '½-½'
            ? { winner: null, reason: terminal?.reason ?? 'agreement' }
            : terminal ?? { winner: null, reason: 'agreement' }
      const dateHeader = headers.Date ?? ''
      const dateMatch = /^(\d{4})[./-](\d{2})[./-](\d{2})$/.exec(dateHeader)
      const playedAt = dateMatch
        ? new Date(`${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T12:00:00.000Z`).toISOString()
        : new Date().toISOString()
      const record: GameRecord = {
        id: `pgn-${crypto.randomUUID()}`,
        mode: 'sample',
        white: (headers.White || 'White').slice(0, 60),
        black: (headers.Black || 'Black').slice(0, 60),
        userColor: null,
        result,
        moves: moves.map((move) => move.from + move.to + (move.promotion ?? '')),
        evals: [],
        playedAt,
        initialFen: headers.FEN || undefined,
      }
      if (!saveGame(record)) throw new Error('Storage unavailable')
      setPgnOpen(false)
      setPgnText('')
      setPgnError('')
      toast.success(text('PGN imported. Stockfish analysis will start in review.'))
      showAchievementToasts(addAchievementProgress('importedGames', record.id), language)
      void navigate({ to: '/review/$gameId', params: { gameId: record.id } })
    } catch (error) {
      console.error('PGN import failed', error)
      setPgnError(text('This PGN could not be read. Check the headers and move notation.'))
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        <section className="mb-9 sm:mb-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground">
            <Sparkles className="size-3.5" />
            {text('CHESS · PLAY · ANALYZE')}
          </div>
          <h1 className="max-w-3xl text-4xl font-black leading-[1.08] tracking-tight text-balance sm:text-6xl">
            {language === 'ru' ? <>Каждая партия<br />начинается с <span className="text-primary">одного хода.</span></> : <>Every great game<br />starts with <span className="text-primary">one move.</span></>}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {text('Challenge a friend, play Stockfish, or share a board in person. Then review every move and keep improving.')}
          </p>
          <Button variant="secondary" className="mt-5 h-11" onClick={() => setPgnOpen(true)}>
            <FileText className="size-4" /> {text('Analyse PGN / another game')}
          </Button>
        </section>

        <section className="glass mb-6 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="font-bold">{text('Time control')}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {text('Applies to new online, bot, and Pass & Play games.')}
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
                {text(option.label)}
              </Button>
            ))}
          </div>
        </section>

        <section aria-labelledby="game-modes-title">
          <div className="mb-5">
            <h2 id="game-modes-title" className="text-xl font-bold tracking-tight sm:text-2xl">
              {text('Choose your game')}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {text('Select a game mode to get started.')}
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <article className="glass flex flex-col rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Users className="size-6" />
              </div>
              <h3 className="text-lg font-bold">{text('Play vs Friend Online')}</h3>
              <p className="mt-2 min-h-12 text-sm leading-relaxed text-muted-foreground">
                {text('Create a private PeerJS room and invite a friend with a code or link.')}
              </p>
              <label className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 text-sm">
                <span><span className="block font-semibold">{text('Rated game')}</span><span className="text-xs text-muted-foreground">{text('Rating changes after the game')}</span></span>
                <input type="checkbox" checked={ratedOnline} onChange={(event) => setRatedOnline(event.target.checked)} className="size-4 accent-primary" />
              </label>
              <Button className="mt-4 h-11 w-full font-bold" onClick={createOnlineRoom}>
                {text('Create online game')} <ArrowRight />
              </Button>
              <div className="my-5 border-t border-white/10" />
              <p className="mb-2 text-sm font-semibold">{text("Join a friend's game")}</p>
              <form onSubmit={joinOnlineRoom} className="flex gap-2">
                <Input
                  value={roomInput}
                  onChange={(event) => {
                    setRoomInput(event.target.value)
                    setRoomError('')
                  }}
                  placeholder={text('Room code or invite link')}
                  aria-label={text('Room code or invite link')}
                  className="h-10 min-w-0"
                />
                <Button type="submit" variant="secondary" className="h-10">
                  {text('Join')}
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
              <h3 className="text-lg font-bold">{text('Bot')}</h3>
              <p className="mt-2 min-h-12 text-sm leading-relaxed text-muted-foreground">
                {text('Play against Stockfish. Choose the strength before the game starts.')}
              </p>
              <div className="mt-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{text('Bot difficulty')}</p>
                  <span className="text-[0.7rem] text-muted-foreground">{text('Approximate rating')}</span>
                </div>
                <div role="group" aria-label={text('Bot difficulty')} className="grid grid-cols-2 gap-2">
                  {BOT_DIFFICULTY_OPTIONS.map((option, index) => {
                    const selected = selectedBotLevel === option.level
                    const rating = language === 'ru' ? option.rating.ru : option.rating.en
                    return (
                      <button
                        key={option.name}
                        type="button"
                        aria-label={`${text(option.name)} · ${rating}`}
                        aria-pressed={selected}
                        onClick={() => {
                          setSelectedBotLevel(option.level)
                          updateSettings({ botLevel: option.level })
                        }}
                        className={`flex min-h-[3.55rem] flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${index === BOT_DIFFICULTY_OPTIONS.length - 1 ? 'col-span-2' : ''} ${selected ? 'border-primary bg-primary/10 ring-1 ring-primary/40' : 'border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]'}`}
                      >
                        <span className="text-sm font-semibold">{text(option.name)}</span>
                        <span className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                          {rating}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <p className="min-h-9 text-xs leading-relaxed text-muted-foreground">
                  {text(BOT_DIFFICULTY_OPTIONS.find((option) => option.level === selectedBotLevel)?.description ?? BOT_DIFFICULTY_OPTIONS[1].description)}
                </p>
              </div>
              <label className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 text-sm">
                <span><span className="block font-semibold">{text('Rated game')}</span><span className="text-xs text-muted-foreground">{text('Rating changes after the game')}</span></span>
                <input type="checkbox" checked={ratedBot} onChange={(event) => setRatedBot(event.target.checked)} className="size-4 accent-primary" />
              </label>
              <Button variant="secondary" className="mt-3 h-11 w-full font-bold" onClick={startBot}>
                {text('Play vs Bot')} <ArrowRight />
              </Button>
              <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles className="size-3.5" />
                {text('Powered by Stockfish')}
              </div>
            </article>

            <article className="glass flex flex-col rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex size-12 items-center justify-center rounded-xl bg-white/5 text-foreground">
                <Clock3 className="size-6" />
              </div>
              <h3 className="text-lg font-bold">{text('Pass & Play')}</h3>
              <p className="mt-2 min-h-12 text-sm leading-relaxed text-muted-foreground">
                {text('Play with another person on the same device, taking turns on one board.')}
              </p>
              <Button variant="secondary" className="mt-6 h-11 w-full font-bold" onClick={startLocal}>
                {text('Start local game')} <ArrowRight />
              </Button>
              <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
                <Users className="size-3.5" />
                {text('Two players · One board')}
              </div>
            </article>
          </div>
        </section>

        <section className="mt-10 grid gap-4 md:grid-cols-2" aria-label={text('Training')}>
          <Link to="/training/puzzles" className="glass group flex items-center gap-4 rounded-2xl p-5 transition-colors hover:bg-white/[0.055]">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Puzzle className="size-6" /></span>
            <span className="min-w-0 flex-1"><span className="block font-bold">{text('Puzzles & Tactics')}</span><span className="mt-1 block text-sm text-muted-foreground">{text('Train your puzzle rating and revisit mistakes from your games.')}</span></span>
            <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
          </Link>
          <Link to="/training/openings" className="glass group flex items-center gap-4 rounded-2xl p-5 transition-colors hover:bg-white/[0.055]">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><BookOpen className="size-6" /></span>
            <span className="min-w-0 flex-1"><span className="block font-bold">{text('Opening Trainer')}</span><span className="mt-1 block text-sm text-muted-foreground">{text('Learn the main plans and practice the theory on the board.')}</span></span>
            <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
          </Link>
        </section>

        <section className="mt-12 sm:mt-16" aria-labelledby="history-title">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 id="history-title" className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
                <History className="size-5 text-muted-foreground" /> {text('Game History')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {text('Your completed games saved in this browser.')}
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs tabular-nums text-muted-foreground">
              {history.length} {language === 'ru' ? pluralRu(history.length) : 'games'}
            </span>
          </div>
          {history.length === 0 ? (
            <div className="glass rounded-2xl px-5 py-10 text-center sm:px-8">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-white/5">
                <History className="size-5 text-muted-foreground" />
              </div>
              <h3 className="font-bold">{text('No games yet')}</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {text('Your completed games will appear here. Start a game to build your history.')}
              </p>
              <Button className="mt-5" onClick={startBot}>
                {text('Start your first game')} <ArrowRight />
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
              {history.map((game) => <HistoryItem key={game.id} game={game} />)}
            </div>
          )}
        </section>

        <Dialog open={pgnOpen} onOpenChange={(open) => { setPgnOpen(open); if (!open) setPgnError('') }}>
          <DialogContent className="max-h-[88dvh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{text('Analyse PGN / another game')}</DialogTitle>
              <DialogDescription>{text('Paste a PGN exported from Chess.com, Lichess, or another chess platform. Stockfish will analyse every move in the review.')}</DialogDescription>
            </DialogHeader>
            <Textarea
              value={pgnText}
              onChange={(event) => { setPgnText(event.target.value); setPgnError('') }}
              placeholder={'[Event "Casual Game"]\n[White "Player 1"]\n[Black "Player 2"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6'}
              rows={10}
              className="font-mono text-xs"
              aria-label={text('PGN notation')}
            />
            {pgnError && <p role="alert" className="text-sm text-destructive">{pgnError}</p>}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setPgnOpen(false)}>{text('Cancel')}</Button>
              <Button onClick={importPgn}>{text('Import and analyse')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <footer className="mt-14 border-t border-white/10 pt-5 text-center text-xs text-muted-foreground">
          {text('Grandmaster Analyzer')} · {text('Play smarter. Improve every move.')}
        </footer>
      </main>
    </div>
  )
}

function pluralRu(value: number): string {
  const n = Math.abs(value) % 100
  const last = n % 10
  if (n > 10 && n < 20) return 'партий'
  if (last > 1 && last < 5) return 'партии'
  if (last === 1) return 'партия'
  return 'партий'
}

function pluralMoves(value: number): string {
  const n = Math.abs(value) % 100
  const last = n % 10
  if (n > 10 && n < 20) return 'ходов'
  if (last > 1 && last < 5) return 'хода'
  if (last === 1) return 'ход'
  return 'ходов'
}

function HistoryItem({ game }: { game: GameRecord }) {
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  const whiteName = game.white === 'White' ? text('White') : game.white
  const blackName = game.black === 'Black' ? text('Black') : game.black
  const result =
    game.result.winner === null
      ? text('Draw')
      : language === 'ru'
        ? `Победитель: ${game.result.winner === 'w' ? whiteName : blackName}`
        : `Winner: ${game.result.winner === 'w' ? whiteName : blackName}`
  const mode =
    game.mode === 'online'
      ? (language === 'ru' ? 'Онлайн' : 'Online')
      : game.mode === 'bot'
        ? text('Bot')
        : game.mode === 'local'
          ? text('Pass & Play')
          : text('Sample')
  const date = new Date(game.playedAt).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    localeMatcher: 'best fit',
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
          {whiteName} <span className="text-muted-foreground">{language === 'ru' ? 'против' : 'vs'}</span> {blackName}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {mode} · {date} · {game.moves.length} {language === 'ru' ? pluralMoves(game.moves.length) : 'moves'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden text-xs font-semibold text-primary sm:block">{result}</span>
        <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  )
}
