import { useMemo, useRef, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, Lightbulb, RotateCcw, Trophy } from 'lucide-react'
import { Chess } from 'chess.js'
import { toast } from 'sonner'
import type { BoardArrow } from '@/components/chess/board'
import { Board } from '@/components/chess/board'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { boardResult, checkedKing, legalMoves, tryMove } from '@/lib/chess/game'
import type { BoardPiece } from '@/lib/chess/game'
import type { Square } from '@/lib/chess/types'
import { ENDGAME_DRILLS } from '@/lib/endgame-drills'
import { markEndgameCompleted, useEndgameProgress } from '@/lib/endgame-progress'
import { searchEndgame } from '@/lib/endgame-engine'
import { markPracticeDay } from '@/lib/player-profile'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

export const Route = createFileRoute('/training/endgames')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Endgame Drills · Grandmaster Analyzer' }] }),
  component: EndgameDrillsPage,
})

function piecesFromFen(fen: string): BoardPiece[] {
  return new Chess(fen).board().flatMap((rank) => rank.flatMap((piece) => piece ? [{
    id: `${piece.color}${piece.type}${piece.square}`,
    type: piece.type,
    color: piece.color,
    square: piece.square,
  }] : []))
}

function EndgameDrillsPage() {
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  const [drillId, setDrillId] = useState(ENDGAME_DRILLS[0].id)
  const drill = ENDGAME_DRILLS.find((item) => item.id === drillId) ?? ENDGAME_DRILLS[0]
  const [renderedDrillId, setRenderedDrillId] = useState(drill.id)
  const [fen, setFen] = useState(drill.fen)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState(false)
  const [hintMove, setHintMove] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')
  const [outcome, setOutcome] = useState<'won' | 'lost' | 'draw' | null>(null)
  const completed = useEndgameProgress()
  const requestId = useRef(0)
  const [engineError, setEngineError] = useState(false)

  const position = useMemo(() => new Chess(fen), [fen])
  const pieces = useMemo(() => piecesFromFen(fen), [fen])
  const moveMap = useMemo(() => legalMoves(fen), [fen])
  const check = useMemo(() => checkedKing(fen), [fen])
  const arrows = useMemo<BoardArrow[]>(() => hint && hintMove ? [{
    from: hintMove.slice(0, 2) as Square,
    to: hintMove.slice(2, 4) as Square,
    tone: 'better',
  }] : [], [hint, hintMove])

  // Reset the local drill session when its identity changes, before painting the next position.
  if (renderedDrillId !== drill.id) {
    setRenderedDrillId(drill.id)
    setFen(drill.fen)
    setBusy(false)
    setHint(false)
    setHintMove(null)
    setFeedback('')
    setOutcome(null)
    setEngineError(false)
  }

  const selectDrill = (nextId: string) => {
    if (nextId !== drillId) requestId.current += 1
    setDrillId(nextId)
  }

  const reset = () => {
    requestId.current += 1
    setFen(drill.fen)
    setBusy(false)
    setHint(false)
    setHintMove(null)
    setFeedback('')
    setOutcome(null)
    setEngineError(false)
  }

  const finish = (result: ReturnType<typeof boardResult>) => {
    if (!result) return false
    if (result.winner === 'w') {
      setOutcome('won')
      setFeedback(text('You converted the ending!'))
      markEndgameCompleted(drill.id)
      markPracticeDay()
      toast.success(text('You converted the ending!'))
    } else if (result.winner === null) {
      setOutcome('draw')
      setFeedback(text('The position was drawn. Try a more accurate plan.'))
    } else {
      setOutcome('lost')
      setFeedback(text('The engine won the ending. Reset and try again.'))
    }
    return true
  }

  const playMove = async (uci: string) => {
    if (busy || outcome || position.turn() !== 'w') return
    const next = new Chess(fen)
    const played = tryMove(next, uci)
    if (!played) return
    setFen(next.fen())
    setHint(false)
    setHintMove(null)
    if (finish(boardResult(next))) return
    setBusy(true)
    const token = ++requestId.current
    setFeedback(text('Stockfish is thinking…'))
    try {
      const evaluation = await searchEndgame(next.fen())
      if (token !== requestId.current) return
      if (!evaluation.best) {
        finish(boardResult(next))
        return
      }
      const reply = tryMove(next, evaluation.best)
      if (!reply) throw new Error('Stockfish returned an illegal move')
      setFen(next.fen())
      finish(boardResult(next))
      if (!boardResult(next)) setFeedback('')
    } catch (error) {
      if (token !== requestId.current) return
      console.error('Endgame engine error', error)
      setEngineError(true)
      setFeedback(text('Stockfish could not evaluate the position. Try again.'))
    } finally {
      if (token === requestId.current) setBusy(false)
    }
  }

  const showHint = async () => {
    if (busy || outcome || position.turn() !== 'w') return
    setHint(true)
    setBusy(true)
    const token = ++requestId.current
    setFeedback(text('Evaluating…'))
    try {
      const evaluation = await searchEndgame(fen)
      if (token !== requestId.current) return
      if (evaluation.best) {
        setHintMove(evaluation.best)
        setFeedback(text('Best move highlighted. Look for checks, forcing moves, and king activity.'))
      }
    } catch (error) {
      if (token !== requestId.current) return
      console.error('Endgame hint error', error)
      setEngineError(true)
      setFeedback(text('Stockfish could not evaluate the position. Try again.'))
    } finally {
      if (token === requestId.current) setBusy(false)
    }
  }

  const totalProgress = Math.round((completed.length / ENDGAME_DRILLS.length) * 100)
  const playerCanMove = !busy && !outcome && position.turn() === 'w'

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
        <Link to="/training/puzzles" className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {text('Puzzles & Tactics')}</Link>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-primary"><Trophy className="size-5" /><span className="text-xs font-bold uppercase tracking-widest">{text('Training')}</span></div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{text('Endgame drills')}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{text('Practice the essential technical endings against Stockfish’s strongest defence.')}</p>
          </div>
          <div className="min-w-52 rounded-xl border border-primary/25 bg-primary/10 px-4 py-3">
            <div className="mb-2 flex items-center justify-between gap-3 text-xs"><span className="text-muted-foreground">{text('Endgame progress')}</span><strong>{totalProgress}%</strong></div>
            <Progress value={totalProgress} className="h-2" />
          </div>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(19rem,0.8fr)_minmax(0,1.2fr)]">
          <aside className="space-y-4">
            <section className="glass rounded-2xl p-4">
              <label className="block space-y-2">
                <span className="text-sm font-bold">{text('Choose an endgame')}</span>
                <select value={drillId} onChange={(event) => selectDrill(event.target.value)} className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground">
                  {ENDGAME_DRILLS.map((item) => <option key={item.id} value={item.id}>{text(item.title)}</option>)}
                </select>
              </label>
              <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.025] p-3">
                <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-muted-foreground">{text('Endgame idea')}</span><span className="font-mono text-xs text-primary">{drill.eco}</span></div>
                <h2 className="mt-1 font-bold">{text(drill.title)}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text(drill.idea)}</p>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{text('Your task is to convert the advantage into a win. Stockfish defends at full strength.')}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => void showHint()} disabled={busy || Boolean(outcome)}><Lightbulb className="size-4" /> {text('Hint')}</Button>
                <Button variant="ghost" onClick={reset}><RotateCcw className="size-4" /> {text('Restart drill')}</Button>
              </div>
              {feedback && <p role="status" className={`mt-4 rounded-lg border px-3 py-2 text-sm ${outcome === 'won' ? 'border-primary/30 bg-primary/10 text-primary' : 'border-white/10 bg-white/[0.025] text-muted-foreground'}`}>{feedback}</p>}
              {engineError && <p className="mt-2 text-xs text-destructive">{text('Check your connection to load Stockfish.')}</p>}
            </section>
            <section className="glass rounded-2xl p-4">
              <h3 className="mb-3 text-sm font-bold">{text('Endgame catalogue')} · {completed.length}/{ENDGAME_DRILLS.length}</h3>
              <div className="max-h-80 space-y-1 overflow-y-auto pr-1">
                {ENDGAME_DRILLS.map((item, index) => (
                  <button key={item.id} type="button" onClick={() => selectDrill(item.id)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs transition-colors ${item.id === drillId ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'}`}>
                    <span className="font-mono opacity-60">{String(index + 1).padStart(2, '0')}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{text(item.title)}</span>
                    {completed.includes(item.id) && <span aria-label={text('Completed')} className="text-primary">✓</span>}
                  </button>
                ))}
              </div>
            </section>
          </aside>

          <section className="glass flex min-w-0 flex-col items-center gap-4 rounded-2xl p-3 sm:p-5">
            <div className="flex w-full max-w-[520px] items-center justify-between gap-3 px-1 text-sm">
              <div><p className="font-bold">{language === 'ru' ? 'Вы · Белые' : 'You · White'}</p><p className="text-xs text-muted-foreground">{busy ? text('Stockfish is thinking…') : text('Your move')}</p></div>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold">Stockfish · 20/20</span>
            </div>
            <div className="w-full max-w-[520px] aspect-square shrink-0">
              <Board
                pieces={pieces}
                orientation="w"
                positionKey={`${drill.id}:${fen}`}
                check={check}
                arrows={arrows}
                moves={playerCanMove ? moveMap : undefined}
                onMove={playerCanMove ? (uci) => { void playMove(uci) } : undefined}
                label={text('Endgame training chess board')}
              />
            </div>
            <div className="flex w-full max-w-[520px] items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.025] px-3 py-2 text-xs">
              <span className="text-muted-foreground">{text('Position status')}</span>
              <strong>{outcome === 'won' ? text('Won') : outcome === 'draw' ? text('Draw') : outcome === 'lost' ? text('Lost') : busy ? text('Stockfish is thinking…') : text('In progress')}</strong>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
