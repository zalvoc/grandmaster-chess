import type { MoveVerdict } from '@/lib/chess/classify'
import { winPercent } from '@/lib/chess/score'
import type { PositionEval } from '@/lib/chess/types'
import { MOVE_CLASSES } from './move-class'

const NOTABLE = new Set(['brilliant', 'inaccuracy', 'mistake', 'blunder'])

/** White's winning chances over the game. Click or drag to jump to a move. */
export function EvalGraph({
  evals,
  verdicts,
  view,
  onSelect,
}: {
  evals: (PositionEval | undefined)[]
  verdicts: (MoveVerdict | undefined)[]
  view: number
  onSelect: (view: number) => void
}) {
  const last = Math.max(1, evals.length - 1)
  // A position still waiting for its evaluation continues the line before it.
  const heights: number[] = []
  for (const e of evals)
    heights.push(e ? 100 - winPercent(e.score) : (heights.at(-1) ?? 50))
  const x = (i: number) => (i / last) * 100
  const line = heights.map((y, i) => `${x(i)},${y}`).join(' ')

  const seek = (event: React.PointerEvent) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - rect.left) / rect.width
    onSelect(Math.max(0, Math.min(last, Math.round(ratio * last))))
  }

  return (
    <div
      aria-hidden
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        seek(event)
      }}
      onPointerMove={(event) => {
        if (event.buttons === 1) seek(event)
      }}
      className="relative h-20 cursor-pointer touch-none rounded-lg bg-eval-black ring-1 ring-white/10"
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full rounded-lg"
      >
        <polygon
          points={`0,100 ${line} 100,100`}
          fill="var(--eval-white)"
          opacity="0.88"
        />
        <line
          x1="0"
          x2="100"
          y1="50"
          y2="50"
          stroke="var(--mistake)"
          strokeWidth="1"
          strokeOpacity="0.7"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={x(view)}
          x2={x(view)}
          y1="0"
          y2="100"
          stroke="var(--brilliant)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {verdicts.map((verdict, i) =>
        verdict && NOTABLE.has(verdict.label) ? (
          <span
            key={i}
            className="absolute size-2 -translate-1/2 rounded-full ring-2 ring-eval-black"
            style={{
              left: `${x(i + 1)}%`,
              top: `${Math.max(6, Math.min(94, heights[i + 1]))}%`,
              background: MOVE_CLASSES[verdict.label].color,
            }}
          />
        ) : null,
      )}
    </div>
  )
}
