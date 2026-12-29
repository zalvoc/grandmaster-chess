import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import { ClipboardCopy, FlipVertical2, Pause, Play, RotateCcw, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import type { BoardArrow } from '@/components/chess/board'
import { EvalGraph } from '@/components/chess/eval-graph'
import { OpeningLabel } from '@/components/chess/opening-label'
import {
  MOVE_CLASSES,
  MOVE_CLASS_ORDER,
  MoveClassIcon,
} from '@/components/chess/move-class'
import { MoveList } from '@/components/chess/move-list'
import { Transport } from '@/components/chess/transport'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Switch } from '@/components/ui/switch'
import type { MoveVerdict } from '@/lib/chess/classify'
import {
  START_FEN,
  boardResult,
  describeResult,
  replay,
  resultScore,
  legalMoves,
  tryMove,
  toPgn,
  uciToSan,
} from '@/lib/chess/game'
import { formatScore, isMateScore } from '@/lib/chess/score'
import type {
  Color,
  GameRecord,
  Ply,
  PositionEval,
  Square,
} from '@/lib/chess/types'
import { Chess } from 'chess.js'
import { analysis as analysisService } from '@/lib/engine/analysis'
import { saveGame } from '@/lib/history'
import { saveMistakePuzzles } from '@/lib/mistake-puzzles'
import { addAchievementProgress } from '@/lib/achievements'
import { showAchievementToasts } from '@/lib/achievement-toast'
import { updateSettings, useSettings } from '@/lib/settings'
import { MOVE_CLASS_NAMES, localizeSan, tr } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { BoardStage } from './board-stage'
import { EngineNotice } from './engine-notice'
import { useGameAnalysis } from './use-game-analysis'

/** The engine's move, when it was clearly better than the one played. */
function missedMove(
  verdict: MoveVerdict | undefined,
  before: PositionEval | undefined,
): string | null {
  if (!verdict || !before?.best) return null
  return verdict.label === 'best' || verdict.label === 'brilliant'
    ? null
    : before.best
}

const AUTOPLAY_DELAY = 1400

const toArrow = (uci: string, tone: BoardArrow['tone']): BoardArrow => ({
  from: uci.slice(0, 2) as Square,
  to: uci.slice(2, 4) as Square,
  tone,
})

export function ReviewScreen({ record }: { record: GameRecord }) {
  const initialFen = record.initialFen ?? START_FEN
  const plies = useMemo(() => replay(record.moves, initialFen).plies, [record.moves, initialFen])
  // Declared before useGameAnalysis: saved evaluations must be in place before
  // that hook asks the engine for whatever is missing.
  useLayoutEffect(() => {
    analysisService.seed(
      [initialFen, ...plies.map((p) => p.after)],
      record.evals,
    )
  }, [plies, record.evals, initialFen])
  const { arrows: showArrows, language } = useSettings()
  const text = (value: string) => tr(language, value)
  const [view, setView] = useState(0)
  const [flipped, setFlipped] = useState(record.userColor === 'b')
  const [playing, setPlaying] = useState(false)
  const [variation, setVariation] = useState<{ baseView: number; moves: string[] } | null>(null)
  const mainFens = useMemo(() => [initialFen, ...plies.map((ply) => ply.after)], [initialFen, plies])
  const variationBaseFen = variation
    ? (variation.baseView === 0 ? initialFen : plies[variation.baseView - 1]?.after ?? initialFen)
    : initialFen
  const variationTail = useMemo(
    () => variation ? replay(variation.moves, variationBaseFen).plies : [],
    [variation, variationBaseFen],
  )
  const activePlies = useMemo(
    () => variation ? [...plies.slice(0, variation.baseView), ...variationTail] : plies,
    [variation, plies, variationTail],
  )
  const activeView = variation ? activePlies.length : view
  const activeFen = activeView === 0 ? initialFen : activePlies[activeView - 1]?.after ?? initialFen
  const { evals, verdicts, accuracy, scoreAt, status, engineName, progress } =
    useGameAnalysis(activePlies, true, initialFen, mainFens)

  useEffect(() => {
    if (!variation && progress.complete && record.evals.some((e) => !e))
      saveGame({ ...record, evals: evals.map((e) => e ?? null) })
  }, [variation, progress.complete, record, evals])

  useEffect(() => {
    if (!variation && progress.complete && plies.length > 0)
      showAchievementToasts(addAchievementProgress('analysedGames', record.id), language)
  }, [variation, progress.complete, plies.length, record.id, language])

  useEffect(() => {
    if (variation || !progress.complete || !record.userColor) return
    const mistakes = plies.flatMap((ply, index) => {
      const verdict = verdicts[index]
      const bestMove = evals[index]?.best
      if (ply.color !== record.userColor || !bestMove || !verdict || (verdict.label !== 'mistake' && verdict.label !== 'blunder')) return []
      return [{
        id: `${record.id}:${index}`,
        gameId: record.id,
        fen: index === 0 ? initialFen : plies[index - 1].after,
        bestMove,
        playedMove: ply.uci,
        playedSan: ply.san,
        color: ply.color,
        label: verdict.label,
        createdAt: record.playedAt,
      }]
    })
    saveMistakePuzzles(mistakes)
  }, [variation, progress.complete, record.id, record.userColor, record.playedAt, plies, verdicts, evals, initialFen])

  const last = plies.length
  const advance = useEffectEvent(() => {
    if (view >= last - 1) setPlaying(false)
    setView(Math.min(last, view + 1))
  })
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => advance(), AUTOPLAY_DELAY)
    return () => clearInterval(timer)
  }, [playing])

  const select = (next: number) => {
    setPlaying(false)
    setVariation(null)
    setView(Math.min(next, plies.length))
  }

  const ply = activePlies[activeView - 1]
  const verdict = verdicts[activeView - 1]
  const before = evals[activeView - 1]
  const current = evals[activeView]

  const exploreMove = (uci: string) => {
    const baseView = variation?.baseView ?? view
    const baseFen = baseView === 0 ? initialFen : plies[baseView - 1]?.after ?? initialFen
    const candidateMoves = variation?.moves ?? []
    const chess = new Chess(baseFen)
    for (const move of candidateMoves) {
      if (!tryMove(chess, move)) return
    }
    if (!tryMove(chess, uci)) return
    setPlaying(false)
    setVariation({ baseView, moves: [...candidateMoves, uci] })
  }

  const arrows = useMemo(() => {
    if (!showArrows) return []
    const list: BoardArrow[] = []
    if (current?.best) list.push(toArrow(current.best, 'next'))
    const missed = missedMove(verdict, before)
    if (missed) list.push(toArrow(missed, 'better'))
    return list
  }, [showArrows, current, before, verdict])

  const copyPgn = async () => {
    try {
      await navigator.clipboard.writeText(toPgn(record))
      toast.success(text('PGN copied'))
    } catch {
      toast.error(text('Your browser blocked copying. Allow clipboard access and try again.'))
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader>
        <Button
          variant="ghost"
          size="sm"
          className="h-9"
          onClick={() => void copyPgn()}
        >
          <ClipboardCopy />
          <span className="max-sm:sr-only">{text('Copy PGN')}</span>
        </Button>
      </SiteHeader>
      <main className="stage">
        <h1 className="sr-only">
          Review: {record.white} against {record.black}
        </h1>
        <BoardStage
          plies={activePlies}
          view={activeView}
          score={scoreAt(activeView)}
          showEval
          verdict={verdict}
          result={variation ? boardResult(new Chess(activeFen)) : record.result}
          orientation={flipped ? 'b' : 'w'}
          players={{
            w: { name: record.white, note: 'White' },
            b: { name: record.black, note: 'Black' },
          }}
          arrows={arrows}
          moves={legalMoves(activeFen)}
          onMove={exploreMove}
          initialFen={initialFen}
        />

        <aside className="stage-panel glass scroll-slim flex min-h-0 flex-col lg:overflow-y-auto">
          {/* On phones the controls sit right under the board, within thumb reach. */}
          <div className="order-first space-y-3 border-b p-3 lg:sticky lg:bottom-0 lg:order-last lg:rounded-b-[1.125rem] lg:border-t lg:border-b-0 lg:bg-card">
            <Transport
              view={activeView}
              last={activePlies.length}
              onSelect={select}
              onFlip={() => setFlipped(!flipped)}
            >
              <Button
                variant="secondary"
                aria-label={playing ? text('Pause') : text('Play through the game')}
                title={playing ? text('Pause') : text('Play through the game')}
                onClick={() => {
                  if (!playing && activeView === activePlies.length) { setVariation(null); setView(0) }
                  setPlaying(!playing)
                }}
                className="h-10 flex-1 px-0"
              >
                {playing ? (
                  <Pause className="size-5" />
                ) : (
                  <Play className="size-5" />
                )}
              </Button>
              <Button
                variant="secondary"
                aria-label={text('Flip board')}
                title={text('Flip board (F)')}
                onClick={() => setFlipped(!flipped)}
                className="h-10 flex-1 px-0"
              >
                <FlipVertical2 className="size-5" />
              </Button>
            </Transport>
          </div>

          <div className="space-y-3 border-b p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/[0.06] px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <Sparkles className="size-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="text-xs font-bold">{text('Variation Explorer')}</p>
                  <p className="text-[0.68rem] text-muted-foreground">{text('Make an alternative move on the board to explore a new line. Stockfish will evaluate the variation live.')}</p>
                </div>
              </div>
              {variation && (
                <Button type="button" size="sm" variant="secondary" onClick={() => setVariation(null)}>
                  <RotateCcw className="size-3.5" /> {text('Return to game')}
                </Button>
              )}
            </div>
            <Coach
              ply={ply}
              verdict={verdict}
              before={before}
              current={current}
              fen={ply?.after ?? initialFen}
              summary={`${resultScore(record.result)} · ${language === 'ru' ? (record.result.reason === 'timeout' ? 'Поражение по времени' : record.result.winner === null ? 'Ничья' : record.result.reason === 'checkmate' ? 'Мат' : 'Партия завершена') : describeResult(record.result)}`}
              language={language}
            />
            <label className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>
                {text('Arrows:')} <span className="font-semibold text-best">{text('green')}</span>{' '}
                {text('is the stronger move,')}{' '}
                <span className="font-semibold text-foreground">{text('white')}</span> {text('the best reply')}
              </span>
              <Switch
                checked={showArrows}
                aria-label={text('Show best-move arrows')}
                onCheckedChange={(checked) =>
                  updateSettings({ arrows: checked })
                }
              />
            </label>
            <EngineNotice status={status} />
            {!progress.complete && status !== 'error' && (
              <div className="space-y-1.5" role="status">
                <p className="text-xs text-muted-foreground tabular-nums">
                  {text('Analysed')} {progress.done} / {progress.total} {text('positions')}
                </p>
                <Progress
                  value={(progress.done / progress.total) * 100}
                  className="h-1"
                />
              </div>
            )}
          </div>

          <Summary plies={activePlies} verdicts={verdicts} accuracy={accuracy} />

          <div className="border-b p-4">
            <EvalGraph
              evals={evals}
              verdicts={verdicts}
              view={activeView}
              onSelect={select}
            />
          </div>

          <OpeningLabel plies={activePlies} />
          <MoveList
            plies={activePlies}
            verdicts={verdicts}
            view={activeView}
            onSelect={select}
            className="max-h-72 min-h-36 flex-1 lg:max-h-none"
          />
          {engineName && (
            <p className="px-4 py-2 text-xs text-muted-foreground">
              Analysed in your browser by {engineName}
            </p>
          )}
        </aside>
      </main>
    </div>
  )
}

/** A grandmaster-style coach with explanations grounded in the engine verdict. */
function Coach({
  ply,
  verdict,
  before,
  current,
  fen,
  summary,
  language,
}: {
  ply?: Ply
  verdict: MoveVerdict | undefined
  before: PositionEval | undefined
  current: PositionEval | undefined
  fen: string
  summary: string
  language: 'ru' | 'en'
}) {
  const missed = missedMove(verdict, before)
  const better = ply && missed ? uciToSan(ply.before, [missed])[0] : undefined
  const line = useMemo(
    () => (current ? uciToSan(fen, current.pv.slice(0, 6)) : []),
    [fen, current],
  )
  const text = (value: string) => tr(language, value)
  const explanation = ply
    ? explainCoach(ply, verdict, before, current, better, language)
    : language === 'ru'
      ? `Результат партии: ${summary}. Я прослежу за планами обеих сторон. Выберите ход в списке, чтобы увидеть подробный разбор, оценку движка и сильнейшее продолжение.`
      : `Game result: ${summary}. I will track both sides’ plans. Select a move to see a detailed explanation, the engine evaluation, and the strongest continuation.`

  return (
    <section className="coach-card rounded-xl border border-primary/20 bg-gradient-to-br from-primary/[0.10] via-card to-card p-3.5 shadow-sm" aria-label={text('Coach Review')}>
      <div className="mb-2 flex items-center gap-2.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-amber-300/30 bg-[radial-gradient(circle_at_35%_25%,#f6d69a,#8e5e36_68%,#422d22)] text-lg shadow-inner" aria-hidden="true">♟</span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-primary">{text('Coach Review')}</p>
          <p className="text-sm font-bold">{text('GM Coach')}</p>
        </div>
        {verdict && ply && (
          <span className="flex items-center gap-1.5 rounded-full bg-background/70 px-2.5 py-1 text-[0.68rem] font-semibold" style={{ color: MOVE_CLASSES[verdict.label].color }}>
            <MoveClassIcon kind={verdict.label} className="size-4" />
            {MOVE_CLASS_NAMES[language][verdict.label]}
          </span>
        )}
      </div>
      <div className="rounded-lg border border-white/10 bg-background/60 p-3">
        {ply ? (
          <div className="flex items-start gap-2">
            <span className="mt-0.5 font-mono text-sm font-bold text-primary">{localizeSan(ply.san, language)}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-relaxed text-foreground/90">{explanation}</p>
              {current && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {language === 'ru' ? 'Оценка после хода:' : 'Evaluation after the move:'}{' '}
                  <strong className="font-mono text-foreground">{formatScore(current.score)}</strong>
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-foreground/90">{explanation}</p>
        )}
      </div>
      {line.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {language === 'ru' ? 'Продолжение по движку:' : 'Engine continuation:'}{' '}
          <span className="font-mono font-semibold text-foreground">{line.map((move) => localizeSan(move, language)).join(' ')}</span>
        </p>
      )}
    </section>
  )
}

function explainCoach(
  ply: Ply,
  verdict: MoveVerdict | undefined,
  before: PositionEval | undefined,
  after: PositionEval | undefined,
  better: string | undefined,
  language: 'ru' | 'en',
): string {
  if (!verdict || !before) {
    return language === 'ru'
      ? 'Движок ещё анализирует эту позицию. Как только расчёт завершится, здесь появится объяснение и лучший ход.'
      : 'The engine is still analysing this position. The explanation and best move will appear when the calculation finishes.'
  }
  if (ply.san.endsWith('#')) {
    return language === 'ru'
      ? 'Матовая атака! Король соперника не может избежать шаха. Ход завершает партию и является решающим тактическим финалом.'
      : 'A mating attack! The opposing king cannot escape check. This move ends the game with a decisive tactical finish.'
  }

  const move = better ? localizeSan(better, language) : null
  const moveHint = move
    ? language === 'ru'
      ? ` Сильнее было сыграть ${move}: этот ход сохранял лучший баланс фигур и инициативу.`
      : ` The stronger choice was ${move}, preserving the best balance of material and initiative.`
    : ''
  const event = ply.captured
    ? language === 'ru'
      ? ' Вы забрали фигуру соперника — важно было проверить, не возникает ли ответная тактика.'
      : ' You captured an opponent’s piece; it was important to check for a tactical reply.'
    : ply.san.endsWith('+')
      ? language === 'ru'
        ? ' Ход с шахом заставляет соперника отвечать и ограничивает его выбор.'
        : ' The check forces a response and narrows the opponent’s choices.'
      : ''

  const sign = ply.color === 'w' ? 1 : -1
  const beforeForMover = before.score * sign
  const afterForMover = after ? after.score * sign : beforeForMover
  const missedWin = beforeForMover >= 600 && afterForMover <= 250
  const missedMate = isMateScore(before.score * sign) && (!after || !isMateScore(after.score * sign))
  const lossNote = verdict.loss >= 50
    ? language === 'ru'
      ? ` Потеря оценки относительно лучшего хода — около ${(verdict.loss / 100).toFixed(1)} пешки.`
      : ` The move gives up about ${(verdict.loss / 100).toFixed(1)} pawns of engine evaluation compared with the best move.`
    : ''
  if ((missedWin || missedMate) && move) {
    return language === 'ru'
      ? `${missedMate ? 'Вы упустили форсированный мат.' : 'Вы упустили практически выигранную позицию.'} Stockfish показывал продолжение ${move}. После сыгранного хода преимущество резко уменьшилось. Пересмотрите форсированные варианты и безопасность короля.${lossNote}`
      : `${missedMate ? 'A forced mate was missed.' : 'A near-winning position slipped away.'} Stockfish indicated ${move}. The played move sharply reduced the advantage. Recheck forcing lines and king safety.${lossNote}`
  }

  switch (verdict.label) {
    case 'brilliant':
      return language === 'ru'
        ? `Бриллиантовое решение: движок подтверждает точность этого тактического замысла. Жертва материала оправдана конкретной активностью и форсированным продолжением — здесь важны расчёт вариантов и безопасность короля.${event}`
        : `A brilliant decision: the engine confirms the precision of this tactical idea. The material investment is justified by activity and a forcing continuation — accurate calculation and king safety are the key points.${event}`
    case 'excellent':
      return language === 'ru'
        ? `Отличный ход, практически не уступающий первому выбору движка. Вы сохраняете инициативу и не даёте сопернику получить удобную контригру.${event}`
        : `An excellent move, very close to the engine’s top choice. You keep the initiative and deny your opponent comfortable counterplay.${event}`
    case 'best':
      return language === 'ru'
        ? `Лучший ход по оценке Stockfish. Он точно соответствует требованиям позиции: улучшает взаимодействие фигур и сохраняет найденное преимущество.${event}`
        : `The engine’s best move. It meets the position’s demands precisely, improves piece coordination, and preserves the available advantage.${event}`
    case 'good':
      return language === 'ru'
        ? `Хорошее практическое решение. Оно сохраняет устойчивую позицию, хотя у движка есть более точный способ усилить давление.${moveHint}${event}`
        : `A sound practical choice. It keeps the position stable, although the engine sees a more precise way to increase the pressure.${moveHint}${event}`
    case 'inaccuracy':
      return language === 'ru'
        ? `Небольшая неточность: вы упустили часть преимущества или позволили сопернику упростить игру. Проверьте безопасность фигур и контроль над центром.${lossNote}${moveHint}${event}`
        : `A small inaccuracy: some of the advantage has slipped away, or the opponent has been allowed to simplify. Recheck piece safety and central control.${lossNote}${moveHint}${event}`
    case 'mistake':
      return language === 'ru'
        ? `Серьёзная ошибка. Ход ухудшил оценку и ослабил вашу позицию. Ищите форсированные ответы соперника: угрозы фигурам, связки и тактические удары по королю.${lossNote}${moveHint}${event}`
        : `A serious mistake. The move worsens the evaluation and weakens your position. Look for forcing replies: attacks on loose pieces, pins, and tactical threats against the king.${lossNote}${moveHint}${event}`
    case 'blunder':
      return language === 'ru'
        ? `Зевок: после этого решения соперник получает сильную тактическую возможность, а ваше преимущество резко сокращается. Проверьте висящие фигуры, вилки, связки и открытые линии к королю.${lossNote}${moveHint}${event}`
        : `A blunder: this decision gives the opponent a strong tactical opportunity and sharply reduces your advantage. Check for loose pieces, forks, pins, and open lines toward your king.${lossNote}${moveHint}${event}`
  }
  return language === 'ru' ? 'Перепроверьте угрозы соперника и безопасность фигур.' : 'Recheck the opponent’s threats and the safety of your pieces.'
}

function Summary({
  plies,
  verdicts,
  accuracy,
}: {
  plies: Ply[]
  verdicts: (MoveVerdict | undefined)[]
  accuracy: Record<Color, number | null>
}) {
  const { language } = useSettings()
  const count = (color: Color, kind: string) =>
    verdicts.filter((v, i) => v?.label === kind && plies[i].color === color)
      .length

  const figure = (color: Color) => (
    <div
      className={cn(
        'rounded-lg px-3 py-2',
        color === 'w'
          ? 'bg-eval-white text-eval-black'
          : 'bg-eval-black text-right text-eval-white ring-1 ring-white/10',
      )}
    >
      <p className="text-xs font-medium opacity-75">
        {language === 'ru' ? (color === 'w' ? 'Точность белых' : 'Точность чёрных') : (color === 'w' ? 'White accuracy' : 'Black accuracy')}
      </p>
      <p className="text-2xl font-extrabold tracking-tight tabular-nums">
        {accuracy[color] === null ? '–' : `${accuracy[color].toFixed(1)}%`}
      </p>
    </div>
  )

  return (
    <section aria-label={language === 'ru' ? 'Точность' : 'Accuracy'} className="space-y-3 border-b p-4">
      <div className="grid grid-cols-2 gap-2">
        {figure('w')}
        {figure('b')}
      </div>
      <ul>
        {MOVE_CLASS_ORDER.map((kind) => (
          <li
            key={kind}
            className="grid h-6 grid-cols-[2rem_1fr_2rem] items-center text-sm tabular-nums"
          >
            <span className="font-semibold" style={{ color: MOVE_CLASSES[kind].color }}>
              {count('w', kind)}
            </span>
            <span className="flex items-center justify-center gap-2 text-muted-foreground">
              <MoveClassIcon kind={kind} className="size-4" />
              {MOVE_CLASS_NAMES[language][kind]}
            </span>
            <span
              className="text-right font-semibold"
              style={{ color: MOVE_CLASSES[kind].color }}
            >
              {count('b', kind)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
