import { useSyncExternalStore } from 'react'
import { Chess } from 'chess.js'
import { boardResult, replay, tryMove } from './chess/game'
import type { Color, GameResult, Ply } from './chess/types'

export type GameSnapshot = {
  id: string
  plies: Ply[]
  fen: string
  turn: Color
  result: GameResult | null
}

export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('')
}

/**
 * The rules and state of one game. It lives outside React because the peer
 * connection and the bot both have to read and change it between renders.
 */
export class GameModel {
  private chess = new Chess()
  private snapshot: GameSnapshot
  private listeners = new Set<() => void>()

  constructor(
    moves: string[] = [],
    id = newId(),
    result: GameResult | null = null,
  ) {
    this.snapshot = this.load(moves, id, result)
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  get = () => this.snapshot

  get moves(): string[] {
    return this.snapshot.plies.map((p) => p.uci)
  }

  /** Returns false when the move is illegal or the game is over. */
  play(uci: string): boolean {
    if (this.snapshot.result) return false
    const ply = tryMove(this.chess, uci)
    if (!ply) return false
    this.commit({
      ...this.snapshot,
      plies: [...this.snapshot.plies, ply],
      fen: ply.after,
      turn: this.chess.turn(),
      result: boardResult(this.chess),
    })
    return true
  }

  undo(count: number) {
    if (this.snapshot.result) return
    this.reset(this.moves.slice(0, -count), this.snapshot.id)
  }

  resign(color: Color) {
    this.finish({ winner: color === 'w' ? 'b' : 'w', reason: 'resignation' })
  }

  agreeDraw() {
    this.finish({ winner: null, reason: 'agreement' })
  }

  timeout(color: Color) {
    this.finish({
      winner: color === 'w' ? 'b' : 'w',
      reason: 'timeout',
    })
  }

  reset(moves: string[] = [], id = newId(), result: GameResult | null = null) {
    this.commit(this.load(moves, id, result))
  }

  private finish(result: GameResult) {
    if (!this.snapshot.result) this.commit({ ...this.snapshot, result })
  }

  private load(
    moves: string[],
    id: string,
    result: GameResult | null,
  ): GameSnapshot {
    const { chess, plies } = replay(moves)
    this.chess = chess
    return {
      id,
      plies,
      fen: plies.at(-1)?.after ?? chess.fen(),
      turn: chess.turn(),
      result: result ?? boardResult(chess),
    }
  }

  private commit(snapshot: GameSnapshot) {
    this.snapshot = snapshot
    this.listeners.forEach((listener) => listener())
  }
}

export function useGame(model: GameModel): GameSnapshot {
  return useSyncExternalStore(model.subscribe, model.get, model.get)
}
