import { Chess } from 'chess.js'
import type { Move } from 'chess.js'
import { MATE } from './score.ts'
import type {
  Color,
  GameResult,
  PieceSymbol,
  Ply,
  PositionEval,
  Square,
} from './types.ts'

export const START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export function toPly(move: Move): Ply {
  return {
    color: move.color,
    from: move.from,
    to: move.to,
    piece: move.piece,
    captured: move.captured,
    promotion: move.promotion,
    castle: move.isKingsideCastle()
      ? 'k'
      : move.isQueensideCastle()
        ? 'q'
        : undefined,
    enPassant: move.isEnPassant() || undefined,
    san: move.san,
    uci: move.from + move.to + (move.promotion ?? ''),
    before: move.before,
    after: move.after,
  }
}

/** Plays a UCI move, returning null instead of throwing when it is illegal. */
export function tryMove(chess: Chess, uci: string): Ply | null {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null
  try {
    return toPly(
      chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      }),
    )
  } catch {
    return null
  }
}

/** Replays moves from the starting position, stopping at the first illegal one. */
export function replay(moves: string[], startFen = START_FEN): { chess: Chess; plies: Ply[] } {
  const chess = new Chess(startFen)
  const plies: Ply[] = []
  for (const uci of moves) {
    const ply = tryMove(chess, uci)
    if (!ply) break
    plies.push(ply)
  }
  return { chess, plies }
}

export function boardResult(chess: Chess): GameResult | null {
  if (chess.isCheckmate())
    return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' }
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' }
  if (chess.isInsufficientMaterial())
    return { winner: null, reason: 'insufficient material' }
  if (chess.isThreefoldRepetition())
    return { winner: null, reason: 'threefold repetition' }
  if (chess.isDrawByFiftyMoves())
    return { winner: null, reason: 'the fifty-move rule' }
  return null
}

/** A checkmate or stalemate needs no search, and some engines hang if given one. */
export function terminalEval(fen: string): PositionEval | null {
  const chess = new Chess(fen)
  if (chess.isCheckmate())
    return {
      score: chess.turn() === 'w' ? -MATE : MATE,
      best: null,
      pv: [],
      depth: 0,
    }
  if (chess.isStalemate() || chess.isInsufficientMaterial())
    return { score: 0, best: null, pv: [], depth: 0 }
  return null
}

export type LegalMove = { to: Square; capture: boolean; promotion: boolean }

export function legalMoves(fen: string): Map<Square, LegalMove[]> {
  const map = new Map<Square, LegalMove[]>()
  for (const move of new Chess(fen).moves({ verbose: true })) {
    const list = map.get(move.from) ?? []
    if (!list.some((m) => m.to === move.to))
      list.push({
        to: move.to,
        capture: move.isCapture() || move.isEnPassant(),
        promotion: move.isPromotion(),
      })
    map.set(move.from, list)
  }
  return map
}

export function checkedKing(fen: string): Square | null {
  const chess = new Chess(fen)
  if (!chess.inCheck()) return null
  return chess.findPiece({ type: 'k', color: chess.turn() })[0] ?? null
}

export type BoardPiece = {
  /** Stable for the life of the piece, so the board can animate it between squares. */
  id: string
  type: PieceSymbol
  color: Color
  square: Square
}

function startingPieces(startFen = START_FEN): BoardPiece[] {
  return new Chess(startFen)
    .board()
    .flat()
    .filter((p) => p !== null)
    .map((p) => ({ id: p.square, ...p }))
}

function applyPly(pieces: BoardPiece[], ply: Ply): BoardPiece[] {
  const capturedOn = ply.enPassant ? ply.to[0] + ply.from[1] : ply.to
  const rank = ply.from[1]
  const rookFrom = ply.castle && (ply.castle === 'k' ? 'h' : 'a') + rank
  const rookTo = ply.castle && (ply.castle === 'k' ? 'f' : 'd') + rank
  return pieces
    .filter((p) => !(p.square === capturedOn && p.color !== ply.color))
    .map((p) => {
      if (p.square === ply.from)
        return { ...p, square: ply.to, type: ply.promotion ?? p.type }
      if (rookFrom && p.square === rookFrom)
        return { ...p, square: rookTo as Square }
      return p
    })
}

/** Piece placement after every ply; index 0 is the starting position. */
export function boardSnapshots(plies: Ply[], startFen = START_FEN): BoardPiece[][] {
  const snapshots = [startingPieces(startFen)]
  for (const ply of plies)
    snapshots.push(applyPly(snapshots[snapshots.length - 1], ply))
  return snapshots
}

export const PIECE_VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
}

/** What each side has taken, and White's material lead, after the given plies. */
export function materialSummary(plies: Ply[]) {
  const taken: Record<Color, PieceSymbol[]> = { w: [], b: [] }
  let lead = 0
  for (const ply of plies) {
    const sign = ply.color === 'w' ? 1 : -1
    if (ply.captured) {
      taken[ply.color].push(ply.captured)
      lead += sign * PIECE_VALUE[ply.captured]
    }
    if (ply.promotion) lead += sign * (PIECE_VALUE[ply.promotion] - 1)
  }
  const order = (a: PieceSymbol, b: PieceSymbol) =>
    PIECE_VALUE[a] - PIECE_VALUE[b] || a.localeCompare(b)
  taken.w.sort(order)
  taken.b.sort(order)
  return { taken, lead }
}

/** Turns engine UCI moves into readable notation, e.g. ["Nf3", "Nc6"]. */
export function uciToSan(fen: string, moves: string[]): string[] {
  const chess = new Chess(fen)
  const sans: string[] = []
  for (const uci of moves) {
    const ply = tryMove(chess, uci)
    if (!ply) break
    sans.push(ply.san)
  }
  return sans
}

export function resultScore(result: GameResult): '1-0' | '0-1' | '½-½' {
  if (!result.winner) return '½-½'
  return result.winner === 'w' ? '1-0' : '0-1'
}

export function describeResult(result: GameResult): string {
  if (!result.winner) return `Draw by ${result.reason}`
  if (result.reason === 'timeout')
    return `${result.winner === 'w' ? 'White' : 'Black'} won on time (Timeout)`
  return `${result.winner === 'w' ? 'White' : 'Black'} won by ${result.reason}`
}

export function toPgn(game: {
  white: string
  black: string
  playedAt: string
  result: GameResult
  moves: string[]
  initialFen?: string
}): string {
  const { chess } = replay(game.moves, game.initialFen ?? START_FEN)
  if (game.initialFen && game.initialFen !== START_FEN) {
    chess.setHeader('SetUp', '1')
    chess.setHeader('FEN', game.initialFen)
  }
  chess.setHeader('Event', 'Grandmaster Analyzer game')
  chess.setHeader('Date', game.playedAt.slice(0, 10).replaceAll('-', '.'))
  chess.setHeader('White', game.white)
  chess.setHeader('Black', game.black)
  chess.setHeader('Result', resultScore(game.result).replace('½-½', '1/2-1/2'))
  return chess.pgn()
}
