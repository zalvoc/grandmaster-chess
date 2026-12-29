import type { Color, PieceSymbol, Square } from 'chess.js'
import type { TimeControl } from './clock'

export type { Color, PieceSymbol, Square }

/** One half-move, as plain data so it can live in React state. */
export type Ply = {
  color: Color
  from: Square
  to: Square
  piece: PieceSymbol
  captured?: PieceSymbol
  promotion?: PieceSymbol
  castle?: 'k' | 'q'
  enPassant?: boolean
  san: string
  uci: string
  before: string
  after: string
}

export type EngineLine = { score: number; pv: string[] }

/** The engine's verdict on one position. */
export type PositionEval = {
  score: number
  /** Best move in UCI form; null when the game is already over. */
  best: string | null
  pv: string[]
  depth: number
  /** Second-best line, used to tell a brilliant move from one of many winning ones. */
  alt?: EngineLine
}

export type MoveClass =
  'brilliant' | 'excellent' | 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

export type GameMode = 'bot' | 'local' | 'online' | 'sample'

export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'threefold repetition'
  | 'insufficient material'
  | 'the fifty-move rule'
  | 'resignation'
  | 'agreement'
  | 'timeout'

export type GameResult = {
  /** null means a draw. */
  winner: Color | null
  reason: EndReason
}

export type GameRecord = {
  id: string
  mode: GameMode
  white: string
  black: string
  /** The side the person at this device played, or null when they played both. */
  userColor: Color | null
  result: GameResult
  moves: string[]
  /** One entry per position, starting position included. */
  evals: (PositionEval | null)[]
  playedAt: string
  /** Optional for old saved games. */
  timeControl?: TimeControl
  rated?: boolean
  opponentRating?: number
  /** Optional initial position from a PGN SetUp/FEN header. */
  initialFen?: string
}
