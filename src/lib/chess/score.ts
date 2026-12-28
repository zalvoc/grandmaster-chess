/**
 * Scores are single integers from White's point of view, in centipawns.
 * A forced mate in N is stored as ±(MATE - N), and a delivered checkmate as ±MATE,
 * so scores compare, serialise and flip sign without a separate mate field.
 */
export const MATE = 100_000
const MATE_THRESHOLD = 90_000

/** Losses are measured on a ±1000 scale: beyond ten pawns, "more winning" is noise. */
const CP_CEILING = 1000

export function mateScore(movesToMate: number): number {
  return movesToMate >= 0 ? MATE - movesToMate : -(MATE + movesToMate)
}

export function isMateScore(score: number): boolean {
  return Math.abs(score) > MATE_THRESHOLD
}

export function clampCp(score: number): number {
  return Math.max(-CP_CEILING, Math.min(CP_CEILING, score))
}

/** Chance of White winning, 0–100, using the logistic curve Lichess publishes. */
export function winPercent(score: number): number {
  const cp = clampCp(score)
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)
}

/** "+2.4", "-0.7", "0.0", "M3", "-M3" */
export function formatScore(score: number): string {
  if (isMateScore(score)) {
    const moves = MATE - Math.abs(score)
    if (moves === 0) return '#'
    return `${score < 0 ? '-' : ''}M${moves}`
  }
  const pawns = (Math.abs(score) / 100).toFixed(1)
  if (pawns === '0.0') return '0.0'
  return `${score > 0 ? '+' : '-'}${pawns}`
}

/** A spoken version of the score for assistive technology. */
export function describeScore(score: number): string {
  const side = score > 0 ? 'White' : 'Black'
  if (isMateScore(score)) {
    const moves = MATE - Math.abs(score)
    return moves === 0 ? `${side} has won` : `${side} mates in ${moves}`
  }
  if (Math.abs(score) < 5) return 'Equal position'
  return `${side} is ahead by ${(Math.abs(score) / 100).toFixed(1)}`
}
