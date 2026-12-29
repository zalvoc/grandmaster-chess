import { useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Lightbulb, Puzzle, Trash2 } from 'lucide-react'
import { Chess } from 'chess.js'
import type { BoardArrow } from '@/components/chess/board'
import { Board } from '@/components/chess/board'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { checkedKing, legalMoves } from '@/lib/chess/game'
import type { BoardPiece } from '@/lib/chess/game'
import type { Color, Square } from '@/lib/chess/types'
import { tr } from '@/lib/i18n'
import { deleteMistakePuzzle, useMistakePuzzles } from '@/lib/mistake-puzzles'
import { markPracticeDay, updatePuzzleRating, usePlayerProfile } from '@/lib/player-profile'
import { addAchievementProgress } from '@/lib/achievements'
import { showAchievementToasts } from '@/lib/achievement-toast'
import { CLASSIC_PUZZLES } from '@/lib/tactical-puzzles'
import type { TacticalPuzzle } from '@/lib/tactical-puzzles'
import { useSettings } from '@/lib/settings'

export const Route = createFileRoute('/training/puzzles')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Puzzles & Tactics · Grandmaster Analyzer' }] }),
  component: PuzzlesPage,
})

type TrainingPuzzle = TacticalPuzzle & { source: 'classic' | 'mistake'; playedMove?: string; playedSan?: string; gameId?: string }

function piecesFromFen(fen: string): BoardPiece[] {
  const board = new Chess(fen).board()
  return board.flatMap((rank) => rank.flatMap((piece) => piece ? [{
    id: `${piece.color}${piece.type}${piece.square}`,
    type: piece.type,
    color: piece.color,
    square: piece.square,
  }] : []))
}

function PuzzlesPage() {
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  const profile = usePlayerProfile()
  const mistakes = useMistakePuzzles()
  const [tab, setTab] = useState<'classic' | 'mistakes'>('classic')
  const mistakeItems = useMemo<TrainingPuzzle[]>(() => mistakes.map((item) => ({
    id: item.id,
    fen: item.fen,
    side: item.color as Color,
    solution: item.bestMove,
    rating: profile.puzzleRating,
    title: language === 'ru' ? `Моя ошибка: ${item.playedSan}` : `My mistake: ${item.playedSan}`,
    motif: 'calculation',
    hint: language === 'ru' ? `В партии вы сыграли ${item.playedSan}. Найдите лучший ход движка.` : `You played ${item.playedSan} in the game. Find the engine's best move.`,
    source: 'mistake',
    playedMove: item.playedMove,
    playedSan: item.playedSan,
    gameId: item.gameId,
  })), [mistakes, profile.puzzleRating, language])
  const classicPuzzles = useMemo<TrainingPuzzle[]>(() => {
    const target = profile.puzzleRating
    const ranked = [...CLASSIC_PUZZLES].sort((a, b) =>
      Math.abs(a.rating - target) - Math.abs(b.rating - target),
    )
    const inRange = ranked.filter((item) => item.rating >= target - 250 && item.rating <= target + 200)
    return (inRange.length ? inRange : ranked.slice(0, Math.min(8, ranked.length))).map((item) => ({
      ...item,
      source: 'classic' as const,
    }))
  }, [profile.puzzleRating])
  const list = tab === 'classic' ? classicPuzzles : mistakeItems
  const [cursor, setCursor] = useState(0)
  const puzzle = list.length ? list[cursor % list.length] : undefined
  const [fen, setFen] = useState(puzzle?.fen ?? '')
  const [solved, setSolved] = useState(false)
  const [hint, setHint] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [wrongCounted, setWrongCounted] = useState(false)

  // Adjust this component's session state when the selected puzzle changes.
  // React retries this render before painting, so the previous puzzle is never shown under the new title.
  const activePuzzleKey = `${tab}:${puzzle?.id ?? 'empty'}:${puzzle?.fen ?? ''}`
  const [renderedPuzzleKey, setRenderedPuzzleKey] = useState(activePuzzleKey)
  if (renderedPuzzleKey !== activePuzzleKey) {
    setRenderedPuzzleKey(activePuzzleKey)
    setFen(puzzle?.fen ?? '')
    setSolved(false)
    setHint(false)
    setFeedback('')
    setWrongCounted(false)
  }

  const position = useMemo(() => fen ? new Chess(fen) : null, [fen])
  const pieces = useMemo(() => position ? piecesFromFen(fen) : [], [position, fen])
  const moveMap = useMemo(() => fen ? legalMoves(fen) : new Map(), [fen])
  const solutionArrow = useMemo<BoardArrow[]>(() => puzzle && hint ? [{
    from: puzzle.solution.slice(0, 2) as Square,
    to: puzzle.solution.slice(2, 4) as Square,
    tone: 'better',
  }] : [], [puzzle, hint])

  const selectTab = (next: 'classic' | 'mistakes') => {
    setTab(next)
    setCursor(0)
  }

  const nextPuzzle = () => {
    if (!list.length) return
    setCursor((index) => (index + 1) % list.length)
    setSolved(false)
    setHint(false)
    setFeedback('')
    setWrongCounted(false)
  }

  const onMove = (uci: string) => {
    if (!puzzle || solved || !position) return
    if (uci !== puzzle.solution) {
      setFeedback(text('Not quite. Look for a forcing move and check the opponent king and loose pieces.'))
      if (!wrongCounted) {
        updatePuzzleRating(false)
        setWrongCounted(true)
      }
      return
    }
    const next = new Chess(fen)
    const move = next.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (!move) return
    setFen(next.fen())
    setSolved(true)
    setFeedback(text('Correct! The tactical idea works.'))
    updatePuzzleRating(true)
    markPracticeDay()
    showAchievementToasts(addAchievementProgress('puzzlesSolved', puzzle.id), language)
  }

  const deleteCurrentMistake = () => {
    if (puzzle?.source === 'mistake') deleteMistakePuzzle(puzzle.id)
    setCursor(0)
    setSolved(false)
    setHint(false)
    setFeedback('')
  }

  const motifLabel = (motif: TacticalPuzzle['motif']) => {
    const labels: Record<TacticalPuzzle['motif'], string> = {
      mate: text('Checkmate'),
      'mate-two': text('Mate in two'),
      'smothered-mate': text('Smothered mate'),
      'double-attack': text('Double attack'),
      fork: text('Fork / winning capture'),
      deflection: text('Deflection'),
      pin: text('Pin'),
      'back-rank': text('Back-rank attack'),
      calculation: text('Calculation'),
    }
    return labels[motif]
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
        <Link to="/" className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {text('Home')}</Link>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-primary"><Puzzle className="size-5" /><span className="text-xs font-bold uppercase tracking-widest">{text('Training')}</span></div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{text('Puzzles & Tactics')}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{text('Improve your tactical vision and turn mistakes from your own games into lessons.')}</p>
          </div>
          <div className="rounded-xl border border-primary/25 bg-primary/10 px-4 py-3 text-right">
            <p className="text-xs text-muted-foreground">{text('Puzzle ELO')}</p>
            <p className="font-mono text-2xl font-black text-primary">{profile.puzzleRating}</p>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/[0.025] p-1">
          <button type="button" onClick={() => selectTab('classic')} aria-pressed={tab === 'classic'} className={`rounded-lg px-3 py-3 text-sm font-bold ${tab === 'classic' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>{text('Tactical trainer')} <span className="ml-1 text-xs opacity-75">{CLASSIC_PUZZLES.length}</span></button>
          <button type="button" onClick={() => selectTab('mistakes')} aria-pressed={tab === 'mistakes'} className={`rounded-lg px-3 py-3 text-sm font-bold ${tab === 'mistakes' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>{text('My mistakes')} <span className="ml-1 text-xs opacity-75">{mistakes.length}</span></button>
          <Link to="/training/endgames" className="flex items-center justify-center rounded-lg px-3 py-3 text-center text-sm font-bold text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground">{text('Endgames')}</Link>
        </div>

        {!puzzle ? (
          <div className="glass rounded-2xl p-8 text-center">
            <Puzzle className="mx-auto mb-3 size-8 text-muted-foreground" />
            <h2 className="font-bold">{text('No mistakes saved yet')}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{text('After a game review, your mistakes and blunders with the engine best move will appear here.')}</p>
            <Button asChild className="mt-5"><Link to="/">{text('Back to lobby')}</Link></Button>
          </div>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
            <section className="glass rounded-2xl p-3 sm:p-5">
              <div className="mb-3 flex items-start justify-between gap-3 px-1">
                <div><p className="text-xs text-muted-foreground">{tab === 'classic' ? `${text('Puzzle')} ${cursor + 1} / ${list.length}` : text('Position from your game')}</p><h2 className="mt-1 font-bold">{puzzle.source === 'classic' && language === 'ru' ? puzzle.titleRu ?? puzzle.title : puzzle.title}</h2></div>
                <span className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-muted-foreground">{motifLabel(puzzle.motif)}</span>
              </div>
              <div className="mx-auto w-full max-w-[520px] aspect-square shrink-0">
                <Board
                  pieces={pieces}
                  orientation={puzzle.side}
                  positionKey={`${puzzle.id}:${fen}`}
                  check={position ? checkedKing(fen) : null}
                  hintSquare={hint ? puzzle.solution.slice(0, 2) as Square : null}
                  arrows={solutionArrow}
                  moves={solved ? new Map() : moveMap}
                  onMove={onMove}
                  label={text('Solve the chess puzzle')}
                />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => { setHint(true); setFeedback(puzzle.source === 'classic' && language === 'ru' ? puzzle.hintRu ?? puzzle.hint : puzzle.hint) }} disabled={hint || solved}><Lightbulb className="size-4" /> {text('Hint')}</Button>
                <Button onClick={nextPuzzle} disabled={!solved} className="ml-auto"><ArrowRight className="size-4" /> {text('Next puzzle')}</Button>
                {puzzle.source === 'mistake' && <Button variant="ghost" onClick={deleteCurrentMistake} aria-label={text('Remove from mistakes')}><Trash2 className="size-4" /></Button>}
              </div>
            </section>

            <aside className="space-y-4">
              <div className="glass rounded-2xl p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{text('Your task')}</p>
                <h3 className="mt-2 text-xl font-bold">{text('Find the best move')}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text('Play the strongest move for the side to move. The trainer checks your choice and updates your Puzzle ELO.')}</p>
                <div className="mt-4 flex items-center justify-between text-xs"><span className="text-muted-foreground">{text('Puzzle difficulty')}</span><strong>{puzzle.rating} ELO</strong></div>
                <Progress value={Math.max(4, Math.min(100, (profile.puzzleRating / 2000) * 100))} className="mt-2 h-2" />
                <p className="mt-2 text-xs text-muted-foreground">{text('Rating is adjusted by +10 for a solve and −5 for a wrong attempt.')}</p>
              </div>
              <div className={`rounded-2xl border p-5 ${solved ? 'border-primary/40 bg-primary/10' : 'border-white/10 bg-white/[0.025]'}`} role="status" aria-live="polite">
                <p className="font-bold">{solved ? text('Solved!') : text('Coach')}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feedback || (language === 'ru' ? 'Сначала оцени шахи, взятия и угрозы королю.' : 'Start by checking checks, captures, and threats against the king.')}</p>
                {solved && <p className="mt-3 font-mono text-sm font-bold text-primary">+10 Puzzle ELO</p>}
              </div>
              {puzzle.source === 'mistake' && puzzle.playedSan && (
                <div className="rounded-xl border border-blunder/30 bg-blunder/5 p-4 text-sm"><p className="font-semibold">{text('Your original move')}</p><p className="mt-1 font-mono">{puzzle.playedSan}</p></div>
              )}
              <Button asChild variant="ghost" className="w-full"><Link to="/">{text('Back to lobby')}</Link></Button>
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}
