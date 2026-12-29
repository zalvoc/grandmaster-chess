import { useMemo } from 'react'
import { classifyGame, gameAccuracy } from '@/lib/chess/classify'
import { START_FEN } from '@/lib/chess/game'
import type { Ply } from '@/lib/chess/types'
import { useAnalysis } from '@/lib/engine/analysis'

const NO_EXTRA_FENS: string[] = []

/** Everything the engine knows about a game: scores, grades and accuracy. */
export function useGameAnalysis(
  plies: Ply[],
  enabled: boolean,
  startFen = START_FEN,
  extraFens: string[] = NO_EXTRA_FENS,
) {
  const fens = useMemo(() => [startFen, ...plies.map((p) => p.after)], [plies, startFen])
  const requestedFens = useMemo(
    () => [...new Set([...fens, ...extraFens])],
    [fens, extraFens],
  )
  const { evals: known, partial, status, engineName } = useAnalysis(
    requestedFens,
    enabled,
  )
  const evals = useMemo(() => fens.map((fen) => known.get(fen)), [fens, known])
  const verdicts = useMemo(() => classifyGame(plies, evals), [plies, evals])
  const accuracy = useMemo(
    () => gameAccuracy(plies, evals, verdicts),
    [plies, evals, verdicts],
  )

  /** Falls back to the search in progress, then to the position before. */
  const scoreAt = (view: number) =>
    evals[view]?.score ??
    (partial?.fen === fens[view] ? partial.eval.score : undefined) ??
    evals[view - 1]?.score

  const done = evals.filter(Boolean).length
  return {
    fens,
    evals,
    verdicts,
    accuracy,
    scoreAt,
    status,
    engineName,
    progress: { done, total: fens.length, complete: done === fens.length },
  }
}
