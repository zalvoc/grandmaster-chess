import { useEffect, useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, BookOpen, GraduationCap, RotateCcw } from 'lucide-react'
import { Chess } from 'chess.js'
import type { BoardArrow } from '@/components/chess/board'
import { Board } from '@/components/chess/board'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { checkedKing, legalMoves } from '@/lib/chess/game'
import type { BoardPiece } from '@/lib/chess/game'
import type { Color } from '@/lib/chess/types'
import { OPENING_TRAINING_LINES } from '@/lib/opening-trainer-data'
import { useOpeningProgress, setOpeningProgress } from '@/lib/opening-progress'
import { markPracticeDay } from '@/lib/player-profile'
import { addAchievementProgress } from '@/lib/achievements'
import { showAchievementToasts } from '@/lib/achievement-toast'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

export const Route = createFileRoute('/training/openings')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Opening Trainer · Grandmaster Analyzer' }] }),
  component: OpeningTrainerPage,
})

const normalizeSan = (value: string) => value.replace(/[+#?!]+$/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O')

function piecesFromFen(fen: string): BoardPiece[] {
  return new Chess(fen).board().flatMap((rank) => rank.flatMap((piece) => piece ? [{
    id: `${piece.color}${piece.type}${piece.square}`,
    type: piece.type,
    color: piece.color,
    square: piece.square,
  }] : []))
}

function OpeningTrainerPage() {
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  const progress = useOpeningProgress()
  const [openingId, setOpeningId] = useState(OPENING_TRAINING_LINES[0].id)
  const [userColor, setUserColor] = useState<Color>('w')
  const [fen, setFen] = useState(() => new Chess().fen())
  const [plyIndex, setPlyIndex] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [wrongMove, setWrongMove] = useState(false)
  const [finished, setFinished] = useState(false)

  const opening = OPENING_TRAINING_LINES.find((item) => item.id === openingId) ?? OPENING_TRAINING_LINES[0]
  const progressKey = `${opening.id}:${userColor}`
  const savedProgress = progress[progressKey] ?? 0
  const position = useMemo(() => new Chess(fen), [fen])
  const pieces = useMemo(() => piecesFromFen(fen), [fen])
  const moves = useMemo(() => legalMoves(fen), [fen])
  const nextSan = opening.sans[plyIndex]
  const nextSide: Color = plyIndex % 2 === 0 ? 'w' : 'b'
  const userToMove = nextSide === userColor

  const expectedMove = useMemo(() => {
    if (!nextSan) return undefined
    return position.moves({ verbose: true }).find((move) => normalizeSan(move.san) === normalizeSan(nextSan))
  }, [position, nextSan])

  const arrows = useMemo<BoardArrow[]>(() => wrongMove && expectedMove ? [{
    from: expectedMove.from,
    to: expectedMove.to,
    tone: 'better',
  }] : [], [wrongMove, expectedMove])

  const resetLine = (id = openingId, color = userColor) => {
    setOpeningId(id)
    setUserColor(color)
    setFen(new Chess().fen())
    setPlyIndex(0)
    setFeedback('')
    setWrongMove(false)
    setFinished(false)
  }

  // Play the theory move for the non-selected side after the user responds.
  useEffect(() => {
    if (finished || !nextSan || userToMove) return
    const timer = setTimeout(() => {
      const chess = new Chess(fen)
      const expected = chess.moves({ verbose: true }).find((move) => normalizeSan(move.san) === normalizeSan(nextSan))
      if (!expected) {
        setFeedback(language === 'ru' ? 'Линия теории закончилась или позиция не совпала. Начните тренировку заново.' : 'The theory line ended or the position no longer matches. Restart this line.')
        setFinished(true)
        return
      }
      chess.move({ from: expected.from, to: expected.to, promotion: expected.promotion })
      const nextIndex = plyIndex + 1
      setFen(chess.fen())
      setPlyIndex(nextIndex)
      setWrongMove(false)
      const percent = Math.round((nextIndex / opening.sans.length) * 100)
      setOpeningProgress(progressKey, Math.max(savedProgress, percent))
      if (nextIndex >= opening.sans.length) {
        setFinished(true)
        markPracticeDay()
        showAchievementToasts(addAchievementProgress('masteredOpenings', progressKey), language)
      }
    }, 550)
    return () => clearTimeout(timer)
  }, [fen, plyIndex, nextSan, userToMove, finished, opening.sans.length, opening.id, progressKey, savedProgress, language])

  const playUserMove = (uci: string) => {
    if (!userToMove || finished) return
    const chess = new Chess(fen)
    const played = chess.moves({ verbose: true }).find((move) => move.from + move.to + (move.promotion ?? '') === uci)
    if (!played) return
    if (!expectedMove || normalizeSan(played.san) !== normalizeSan(expectedMove.san)) {
      setWrongMove(true)
      setFeedback(language === 'ru'
        ? `Этот ход не входит в выбранную линию. По теории сильнее ${nextSan}. Обрати внимание на стрелку.`
        : `That move is outside this training line. Theory continues with ${nextSan}. Follow the arrow.`)
      return
    }
    chess.move({ from: played.from, to: played.to, promotion: played.promotion })
    const nextIndex = plyIndex + 1
    setFen(chess.fen())
    setPlyIndex(nextIndex)
    setFeedback('')
    setWrongMove(false)
    const percent = Math.round((nextIndex / opening.sans.length) * 100)
    setOpeningProgress(progressKey, Math.max(savedProgress, percent))
    if (nextIndex >= opening.sans.length) {
      setFinished(true)
      markPracticeDay()
      showAchievementToasts(addAchievementProgress('masteredOpenings', progressKey), language)
    }
  }

  const overallProgress = OPENING_TRAINING_LINES.reduce((sum, item) => {
    return sum + Math.max(progress[`${item.id}:w`] ?? 0, progress[`${item.id}:b`] ?? 0)
  }, 0) / OPENING_TRAINING_LINES.length

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
        <Link to="/" className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {text('Home')}</Link>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-primary"><GraduationCap className="size-5" /><span className="text-xs font-bold uppercase tracking-widest">{text('Training')}</span></div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{text('Opening Trainer')}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{text('Play the moves yourself. Your opponent follows opening theory and the coach explains deviations.')}</p>
          </div>
          <div className="min-w-52 rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3">
            <div className="mb-2 flex justify-between text-xs"><span className="text-muted-foreground">{text('Overall opening progress')}</span><strong>{Math.round(overallProgress)}%</strong></div>
            <Progress value={overallProgress} className="h-2" />
          </div>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(19rem,0.8fr)_minmax(0,1.2fr)]">
          <aside className="space-y-4">
            <section className="glass rounded-2xl p-4">
              <label className="block space-y-2"><span className="text-sm font-bold">{text('Choose an opening')}</span>
                <select value={openingId} onChange={(event) => resetLine(event.target.value)} className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground">
                  {OPENING_TRAINING_LINES.map((item) => <option key={item.id} value={item.id}>{language === 'ru' ? item.name.ru : item.name.en} · {item.eco}</option>)}
                </select>
              </label>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button variant={userColor === 'w' ? 'default' : 'secondary'} onClick={() => resetLine(openingId, 'w')}>{text('Play as White')}</Button>
                <Button variant={userColor === 'b' ? 'default' : 'secondary'} onClick={() => resetLine(openingId, 'b')}>{text('Play as Black')}</Button>
              </div>
              <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.025] p-3">
                <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-muted-foreground">{text('Opening idea')}</span><span className="text-xs font-mono text-primary">{opening.eco}</span></div>
                <h2 className="mt-1 font-bold">{language === 'ru' ? opening.name.ru : opening.name.en}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{language === 'ru' ? opening.idea.ru : opening.idea.en}</p>
              </div>
              <div className="mt-4 space-y-1.5"><div className="flex justify-between text-xs"><span className="text-muted-foreground">{text('Your progress')}</span><strong>{savedProgress}%</strong></div><Progress value={savedProgress} className="h-2" /></div>
            </section>
            <section className="glass rounded-2xl p-4">
              <h3 className="mb-3 flex items-center gap-2 font-bold"><BookOpen className="size-4 text-primary" /> {text('Opening catalogue')}</h3>
              <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
                {OPENING_TRAINING_LINES.map((item) => {
                  const value = Math.max(progress[`${item.id}:w`] ?? 0, progress[`${item.id}:b`] ?? 0)
                  return <button key={item.id} type="button" onClick={() => resetLine(item.id)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${openingId === item.id ? 'bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'}`}><span className="truncate">{language === 'ru' ? item.name.ru : item.name.en}</span><span className="font-mono text-xs">{value}%</span></button>
                })}
              </div>
            </section>
          </aside>

          <section className="glass rounded-2xl p-3 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2 px-1"><div><p className="text-xs text-muted-foreground">{text('Theory training')}</p><h2 className="font-bold">{userColor === 'w' ? text('Play as White') : text('Play as Black')}</h2></div><span className="rounded-full border border-white/10 px-2.5 py-1 text-xs tabular-nums text-muted-foreground">{Math.min(plyIndex, opening.sans.length)} / {opening.sans.length}</span></div>
            <div className="mx-auto w-full max-w-[520px] aspect-square shrink-0">
              <Board pieces={pieces} orientation={userColor} positionKey={`${opening.id}:${userColor}:${fen}`} check={checkedKing(fen)} hintSquare={wrongMove && expectedMove ? expectedMove.from : null} arrows={arrows} moves={userToMove && !finished ? moves : new Map()} onMove={playUserMove} label={text('Opening training board')} />
            </div>
            <div className={`mt-4 rounded-xl border p-4 ${wrongMove ? 'border-inaccuracy/40 bg-inaccuracy/5' : finished ? 'border-primary/40 bg-primary/10' : 'border-white/10 bg-white/[0.025]'}`} role="status" aria-live="polite">
              <div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-full bg-primary/10 text-primary">♟</span><strong>{text('Opening coach')}</strong></div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feedback || (finished ? text('Opening line completed. Great work!') : userToMove ? text('Your turn. Play the next theoretical move on the board.') : text('The opponent is making the theoretical reply…'))}</p>
              {wrongMove && expectedMove && <p className="mt-2 text-sm font-bold text-primary">{language === 'ru' ? 'Правильный ход:' : 'Theory move:'} {expectedMove.san}</p>}
            </div>
            <div className="mt-3 flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => resetLine()}><RotateCcw className="size-4" /> {text('Restart line')}</Button><Button className="flex-1" disabled={!finished} onClick={() => resetLine(OPENING_TRAINING_LINES[(OPENING_TRAINING_LINES.findIndex((item) => item.id === openingId) + 1) % OPENING_TRAINING_LINES.length].id)}>{text('Next opening')} <ArrowRight className="size-4" /></Button></div>
          </section>
        </div>
      </main>
    </div>
  )
}
