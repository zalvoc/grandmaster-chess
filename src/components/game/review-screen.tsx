import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import { ClipboardCopy, FlipVertical2, Pause, Play } from 'lucide-react'
import { toast } from 'sonner'
import type { BoardArrow } from '@/components/chess/board'
import { EvalGraph } from '@/components/chess/eval-graph'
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
  describeResult,
  replay,
  resultScore,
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
import { analysis as analysisService } from '@/lib/engine/analysis'
import { saveGame } from '@/lib/history'
import { updateSettings, useSettings } from '@/lib/settings'
import { detectOpening } from '@/lib/openings'
import { t } from '@/lib/i18n'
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
  const plies = useMemo(() => replay(record.moves).plies, [record.moves])
  // Declared before useGameAnalysis: saved evaluations must be in place before
  // that hook asks the engine for whatever is missing.
  useLayoutEffect(() => {
    analysisService.seed(
      [START_FEN, ...plies.map((p) => p.after)],
      record.evals,
    )
  }, [plies, record.evals])
  const { arrows: showArrows, language } = useSettings()
  const [view, setView] = useState(0)
  const [flipped, setFlipped] = useState(record.userColor === 'b')
  const [playing, setPlaying] = useState(false)

  const { evals, verdicts, accuracy, scoreAt, status, engineName, progress } =
    useGameAnalysis(plies, true)

  useEffect(() => {
    if (progress.complete && record.evals.some((e) => !e))
      saveGame({ ...record, evals: evals.map((e) => e ?? null) })
  }, [progress.complete, record, evals])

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
    setView(next)
  }

  const ply = plies[view - 1]
  const verdict = verdicts[view - 1]
  const before = evals[view - 1]
  const current = evals[view]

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
      toast.success('PGN copied')
    } catch {
      toast.error('Your browser blocked copying. Allow clipboard access and try again.')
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
          <span className="max-sm:sr-only">Copy PGN</span>
        </Button>
      </SiteHeader>
      <main className="stage">
        <h1 className="sr-only">
          Review: {record.white} against {record.black}
        </h1>
        <BoardStage
          plies={plies}
          view={view}
          score={scoreAt(view)}
          showEval
          verdict={verdict}
          result={record.result}
          orientation={flipped ? 'b' : 'w'}
          players={{
            w: { name: record.white, note: 'White' },
            b: { name: record.black, note: 'Black' },
          }}
          arrows={arrows}
        />

        <aside className="stage-panel glass scroll-slim flex min-h-0 flex-col lg:overflow-y-auto">
          {/* On phones the controls sit right under the board, within thumb reach. */}
          <div className="order-first space-y-3 border-b p-3 lg:sticky lg:bottom-0 lg:order-last lg:rounded-b-[1.125rem] lg:border-t lg:border-b-0 lg:bg-card">
            <Transport
              view={view}
              last={last}
              onSelect={select}
              onFlip={() => setFlipped(!flipped)}
            >
              <Button
                variant="secondary"
                aria-label={playing ? 'Pause' : 'Play through the game'}
                title={playing ? 'Pause' : 'Play through the game'}
                onClick={() => {
                  if (!playing && view === last) setView(0)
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
                aria-label="Flip board"
                title="Flip board (F)"
                onClick={() => setFlipped(!flipped)}
                className="h-10 flex-1 px-0"
              >
                <FlipVertical2 className="size-5" />
              </Button>
            </Transport>
          </div>

          <div className="space-y-4 border-b p-4">
            <div className="space-y-1">
              <p className="text-[0.68rem] font-semibold tracking-wide text-muted-foreground uppercase">{language === 'ru' ? 'Дебют' : 'Opening'}</p>
              <p className="text-sm font-semibold">{detectOpening(plies.slice(0, view).map((item) => item.san), language)}</p>
            </div>
            <Coach
              language={language}
              ply={ply}
              verdict={verdict}
              before={before}
              current={current}
              fen={ply?.after ?? START_FEN}
              summary={`${resultScore(record.result)} · ${describeResult(record.result)}`}
            />
            <label className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>
                Arrows: <span className="font-semibold text-best">green</span>{' '}
                is the stronger move,{' '}
                <span className="font-semibold text-foreground">white</span> the
                best reply
              </span>
              <Switch
                checked={showArrows}
                aria-label="Show best-move arrows"
                onCheckedChange={(checked) =>
                  updateSettings({ arrows: checked })
                }
              />
            </label>
            <EngineNotice status={status} />
            {!progress.complete && status !== 'error' && (
              <div className="space-y-1.5" role="status">
                <p className="text-xs text-muted-foreground tabular-nums">
                  Analysed {progress.done} of {progress.total} positions
                </p>
                <Progress
                  value={(progress.done / progress.total) * 100}
                  className="h-1"
                />
              </div>
            )}
          </div>

          <Summary plies={plies} verdicts={verdicts} accuracy={accuracy} />

          <div className="border-b p-4">
            <EvalGraph
              evals={evals}
              verdicts={verdicts}
              view={view}
              onSelect={select}
            />
          </div>

          <MoveList
            plies={plies}
            verdicts={verdicts}
            view={view}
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

/** Explains the move on the board in a sentence, with the engine's line. */
function Coach({
  ply,
  verdict,
  before,
  current,
  fen,
  summary,
  language,
}: {
  language: 'ru' | 'en'
  ply?: Ply
  verdict?: MoveVerdict
  before?: PositionEval
  current?: PositionEval
  fen: string
  summary: string
}) {
  const missed = missedMove(verdict, before)
  const better = ply && missed ? uciToSan(ply.before, [missed])[0] : undefined
  const line = useMemo(
    () => (current ? uciToSan(fen, current.pv.slice(0, 6)) : []),
    [fen, current],
  )

  return (
    <div className="min-h-[5.5rem] space-y-2 rounded-xl bg-muted/35 p-3">
      <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground"><span className="grid size-7 place-items-center rounded-full bg-primary/15 text-base">♟</span>{language === 'ru' ? 'Тренер-гроссмейстер' : 'Grandmaster coach'}</div>
      {ply ? (
        <div className="flex items-center gap-3">
          {verdict ? (
            <MoveClassIcon kind={verdict.label} className="size-9" />
          ) : (
            <span className="size-9 shrink-0 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-lg leading-tight font-bold">
              {ply.san}
              {verdict && (
                <span
                  className="ml-2"
                  style={{ color: MOVE_CLASSES[verdict.label].color }}
                >
                  {t(verdict.label)}
                </span>
              )}
            </p>
            <p className="text-sm text-muted-foreground">
              {explain(ply, verdict, before, better, language)}
            </p>
          </div>
          {current && (
            <span className="self-start rounded-md bg-white/10 px-2 py-1 font-mono text-xs font-bold">
              {formatScore(current.score)}
            </span>
          )}
        </div>
      ) : (
        <div>
          <p className="text-lg leading-tight font-bold">{summary}</p>
          <p className="text-sm text-muted-foreground">
            {language === 'ru' ? 'Переключайте ходы стрелками или кнопками.' : 'Step through with the arrow keys or the buttons.'}
          </p>
        </div>
      )}
      {line.length > 0 && (
        <p className="truncate text-xs text-muted-foreground">
          {language === 'ru' ? 'Лучшее продолжение:' : 'Best line:'} <span className="text-foreground">{line.join(' ')}</span>
        </p>
      )}
    </div>
  )
}

function explain(
  ply: Ply,
  verdict: MoveVerdict | undefined,
  before: PositionEval | undefined,
  better: string | undefined,
  language: 'ru' | 'en',
): string {
  if (!verdict || !before) return language === 'ru' ? 'Ожидание анализа движка.' : 'Waiting for the engine.'
  if (ply.san.endsWith('#')) return language === 'ru' ? 'Мат! Отличное завершение атаки.' : 'Checkmate.'
  if (verdict.label === 'brilliant')
    return language === 'ru' ? 'Блестящая жертва материала: расчёт подтверждает, что это сильнейшее продолжение.' : 'A brilliant material sacrifice: the engine confirms this is the strongest continuation.'
  if (!better)
    return ply.uci === before.best
      ? (language === 'ru' ? 'Лучший ход по оценке движка.' : 'The engine’s first choice.')
      : (language === 'ru' ? 'Практически не уступает лучшему ходу.' : 'As strong as the engine’s first choice.')
  const sign = ply.color === 'w' ? 1 : -1
  if (isMateScore(before.score) && before.score * sign > 0)
    return language === 'ru' ? `${better} форсировал мат. Это упущенная возможность.` : `${better} would have forced checkmate.`
  if (language === 'ru') return `Сильнее было ${better}: сыгранный ход уступает примерно ${(verdict.loss / 100).toFixed(1)} пешки по оценке движка. Проверьте тактические угрозы и безопасность короля.`
  return `${better} was stronger by ${(verdict.loss / 100).toFixed(1)} pawns. Check the tactical threats and king safety.`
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
        {color === 'w' ? 'White' : 'Black'} accuracy
      </p>
      <p className="text-2xl font-extrabold tracking-tight tabular-nums">
        {accuracy[color] === null ? '–' : `${accuracy[color].toFixed(1)}%`}
      </p>
    </div>
  )

  return (
    <section aria-label="Accuracy" className="space-y-3 border-b p-4">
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
              {t(kind)}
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
