import { z } from 'zod'
import type { Color, MoveClass, Square } from '@/lib/chess/types'
import { persistentStore } from './store'

const mistakeSchema = z.object({
  id: z.string(),
  gameId: z.string(),
  fen: z.string(),
  bestMove: z.string(),
  playedMove: z.string(),
  playedSan: z.string(),
  color: z.enum(['w', 'b']),
  label: z.enum(['mistake', 'blunder']),
  createdAt: z.string(),
})
export type MistakePuzzle = z.infer<typeof mistakeSchema>

const store = persistentStore<MistakePuzzle[]>('gma:mistake-puzzles', [], (raw) => z.array(mistakeSchema).parse(raw))
export const useMistakePuzzles = store.use
export const getMistakePuzzles = store.get

export function saveMistakePuzzles(puzzles: MistakePuzzle[]): void {
  if (!puzzles.length) return
  const existing = new Set(store.get().map((p) => p.id))
  const added = puzzles.filter((p) => !existing.has(p.id))
  if (added.length) store.set([...added, ...store.get()].slice(0, 100))
}

export function deleteMistakePuzzle(id: string): void {
  store.set(store.get().filter((p) => p.id !== id))
}

export type { Color, MoveClass, Square }
