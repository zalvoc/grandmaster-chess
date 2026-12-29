import { describeScore, formatScore, winPercent } from '@/lib/chess/score'
import { resultScore } from '@/lib/chess/game'
import type { Color, GameResult } from '@/lib/chess/types'
import { cn } from '@/lib/utils'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

/** Vertical evaluation bar. White's share grows from White's side of the board. */
export function EvalBar({
  score,
  result,
  orientation,
}: {
  score: number | undefined
  /** Pass once the board shows the final position of a finished game. */
  result?: GameResult | null
  orientation: Color
}) {
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  const known = result
    ? result.winner === 'w'
      ? 100
      : result.winner === 'b'
        ? 0
        : 50
    : score === undefined
      ? 50
      : winPercent(score)
  // Keep a sliver of the losing side visible until the game is really over.
  const share = result ? known : Math.max(3, Math.min(97, known))
  const label = result
    ? resultScore(result)
    : score === undefined
      ? ''
      : formatScore(score).replace(/^-(?=M)/, '')
  const whiteLeads = known >= 50
  const labelAtBottom = whiteLeads === (orientation === 'w')

  return (
    <div
      role="meter"
      aria-label={text('Evaluation')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share)}
      aria-valuetext={
        result
          ? `${text('Final result')} ${resultScore(result)}`
          : score === undefined
            ? text('Not evaluated yet')
            : language === 'ru' ? describeScore(score).replace('White has won', 'Белые выиграли').replace('Black has won', 'Чёрные выиграли').replace('White mates in', 'Белые ставят мат через').replace('Black mates in', 'Чёрные ставят мат через').replace('White is ahead by', 'Белые впереди на').replace('Black is ahead by', 'Чёрные впереди на').replace('Equal position', 'Равная позиция') : describeScore(score)
      }
      className="relative h-(--board) w-(--eval-width) shrink-0 overflow-hidden rounded-md bg-eval-black ring-1 ring-white/15"
    >
      <div
        className={cn(
          'eval-fill absolute inset-0 bg-eval-white',
          orientation === 'w' ? 'origin-bottom' : 'origin-top',
        )}
        style={{ transform: `scaleY(${share / 100})` }}
      />
      <div className="absolute inset-x-0 top-1/2 h-px bg-mistake/70" />
      <span
        className={cn(
          'absolute inset-x-0 text-center font-mono text-[0.5625rem] font-bold tracking-tighter sm:text-[0.625rem]',
          labelAtBottom ? 'bottom-1.5' : 'top-1.5',
          whiteLeads ? 'text-eval-black' : 'text-eval-white',
        )}
      >
        {label}
      </span>
    </div>
  )
}
