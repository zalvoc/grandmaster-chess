import { Chess } from 'chess.js'
import { PIECE_VALUE } from './game.ts'
import { clampCp, winPercent } from './score.ts'
import type { Color, MoveClass, Ply, PositionEval, Square } from './types.ts'

/**
 * Centipawns given up → label, checked worst first. `minSwing` is the drop in
 * winning chances (percentage points) the move must also cause: throwing away
 * 200 centipawns at +9 changes nothing, at 0.0 it loses the game.
 */
const SEVERITY: { label: MoveClass; minLoss: number; minSwing: number }[] = [
  { label: 'blunder', minLoss: 250, minSwing: 14 },
  { label: 'mistake', minLoss: 110, minSwing: 7 },
  { label: 'inaccuracy', minLoss: 50, minSwing: 3 },
]

/** Search noise between two near-identical moves; within this they are both best. */
const BEST_TOLERANCE = 5

/** A sacrifice only counts as brilliant if nothing else was already winning easily. */
const ALREADY_WINNING = 700

export type MoveVerdict = {
  label: MoveClass
  /** Centipawns lost against the engine's best move. */
  loss: number
  accuracy: number
}

/** Material the side to move wins by capturing on a square, assuming best trades. */
function exchangeGain(chess: Chess, square: Square): number {
  const captures = chess
    .moves({ verbose: true })
    .filter((m) => m.to === square && m.captured)
    .sort((a, b) => PIECE_VALUE[a.piece] - PIECE_VALUE[b.piece])
  const capture = captures[0]
  if (!capture?.captured) return 0
  chess.move(capture)
  const gain = PIECE_VALUE[capture.captured] - exchangeGain(chess, square)
  chess.undo()
  return Math.max(0, gain)
}

/** True when the move lets the opponent come out ahead by winning a piece. */
export function isSacrifice(ply: Ply): boolean {
  const chess = new Chess(ply.after)
  const offered = new Set(
    chess
      .moves({ verbose: true })
      .filter((m) => m.captured && m.captured !== 'p')
      .map((m) => m.to),
  )
  let most = 0
  for (const square of offered) {
    const gain = exchangeGain(chess, square)
    // A pawn that has just promoted only ever cost a pawn.
    most = Math.max(most, ply.promotion && square === ply.to ? 1 : gain)
  }
  return most - (ply.captured ? PIECE_VALUE[ply.captured] : 0) >= 1
}

function moveAccuracy(winBefore: number, winAfter: number): number {
  if (winAfter >= winBefore) return 100
  const raw = 103.1668 * Math.exp(-0.04354 * (winBefore - winAfter)) - 3.1669
  return Math.max(0, Math.min(100, raw + 1))
}

export function classifyMove(
  ply: Ply,
  before: PositionEval,
  after: PositionEval,
): MoveVerdict {
  const sign = ply.color === 'w' ? 1 : -1
  const cpBefore = clampCp(before.score * sign)
  const cpAfter = clampCp(after.score * sign)
  const playedBest = ply.uci === before.best || ply.san.endsWith('#')
  const loss = playedBest ? 0 : Math.max(0, cpBefore - cpAfter)

  if (loss <= BEST_TOLERANCE) {
    const brilliant =
      before.alt !== undefined &&
      before.alt.score * sign < ALREADY_WINNING &&
      cpAfter >= -50 &&
      isSacrifice(ply)
    return { label: brilliant ? 'brilliant' : 'best', loss, accuracy: 100 }
  }
  if (loss <= 20) return { label: 'excellent', loss, accuracy: moveAccuracy(winPercent(cpBefore), winPercent(cpAfter)) }

  const winBefore = winPercent(cpBefore)
  const winAfter = winPercent(cpAfter)
  const swing = winBefore - winAfter
  const severity = SEVERITY.find(
    (s) => loss >= s.minLoss && swing >= s.minSwing,
  )
  return {
    label: severity?.label ?? 'good',
    loss,
    accuracy: moveAccuracy(winBefore, winAfter),
  }
}

/** One verdict per ply; undefined until both neighbouring positions are evaluated. */
export function classifyGame(
  plies: Ply[],
  evals: (PositionEval | undefined)[],
): (MoveVerdict | undefined)[] {
  return plies.map((ply, i) => {
    const before = evals[i]
    const after = evals[i + 1]
    return before && after ? classifyMove(ply, before, after) : undefined
  })
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

function deviation(xs: number[]): number {
  const average = mean(xs)
  return Math.sqrt(mean(xs.map((x) => (x - average) ** 2)))
}

/**
 * Game accuracy per side: the average of a harmonic mean (so one disaster hurts)
 * and a mean weighted by how sharp the position was, following Lichess's method.
 */
export function gameAccuracy(
  plies: Ply[],
  evals: (PositionEval | undefined)[],
  verdicts: (MoveVerdict | undefined)[],
): Record<Color, number | null> {
  const wins = evals.map((e) => (e ? winPercent(e.score) : 50))
  const span = Math.max(2, Math.min(8, Math.floor(plies.length / 10)))
  const side = (color: Color): number | null => {
    const samples = plies.flatMap((ply, i) => {
      const verdict = verdicts[i]
      if (ply.color !== color || !verdict) return []
      const start = Math.max(0, i + 1 - span)
      const weight = deviation(wins.slice(start, i + 2))
      return [
        {
          accuracy: verdict.accuracy,
          weight: Math.max(0.5, Math.min(12, weight)),
        },
      ]
    })
    if (samples.length === 0) return null
    const totalWeight = samples.reduce((sum, s) => sum + s.weight, 0)
    const weighted =
      samples.reduce((sum, s) => sum + s.accuracy * s.weight, 0) / totalWeight
    const harmonic =
      samples.length /
      samples.reduce((sum, s) => sum + 1 / Math.max(1, s.accuracy), 0)
    return (weighted + harmonic) / 2
  }
  return { w: side('w'), b: side('b') }
}
