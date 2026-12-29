import { z } from 'zod'
import operaGame from '@/data/opera-game.json'
import type { GameRecord } from './chess/types'
import { timeControlSchema } from './chess/clock'
import { persistentStore } from './store'

const MAX_GAMES = 50

const lineSchema = z.object({ score: z.number(), pv: z.array(z.string()) })

const recordSchema = z.object({
  id: z.string(),
  mode: z.enum(['bot', 'local', 'online', 'sample']),
  white: z.string(),
  black: z.string(),
  userColor: z.enum(['w', 'b']).nullable(),
  result: z.object({
    winner: z.enum(['w', 'b']).nullable(),
    reason: z.enum([
      'checkmate',
      'stalemate',
      'threefold repetition',
      'insufficient material',
      'the fifty-move rule',
      'resignation',
      'agreement',
      'timeout',
    ]),
  }),
  moves: z.array(z.string()),
  evals: z.array(
    z
      .object({
        score: z.number(),
        best: z.string().nullable(),
        pv: z.array(z.string()),
        depth: z.number(),
        alt: lineSchema.optional(),
      })
      .nullable(),
  ),
  playedAt: z.string(),
  timeControl: timeControlSchema.optional(),
  rated: z.boolean().optional(),
  opponentRating: z.number().optional(),
  initialFen: z.string().optional(),
})

const store = persistentStore<GameRecord[]>('gma:games', [], (raw) =>
  z
    .array(z.unknown())
    .parse(raw)
    // One damaged entry shouldn't cost the player the rest of their history.
    .flatMap((entry) => {
      const parsed = recordSchema.safeParse(entry)
      return parsed.success ? [parsed.data] : []
    }),
)

/** Paul Morphy's Opera Game, evaluated ahead of time, so review works from day one. */
export const SAMPLE_GAME: GameRecord = {
  id: 'opera-1858',
  mode: 'sample',
  white: 'Paul Morphy',
  black: 'Duke Karl & Count Isouard',
  userColor: null,
  result: { winner: 'w', reason: 'checkmate' },
  moves: operaGame.moves,
  evals: operaGame.evals,
  playedAt: '1858-11-02T00:00:00.000Z',
}

export const useHistory = store.use

export function findGame(
  games: GameRecord[],
  id: string,
): GameRecord | undefined {
  return id === SAMPLE_GAME.id ? SAMPLE_GAME : games.find((g) => g.id === id)
}

/** Adds the game, or replaces the saved copy once more of it has been evaluated. */
export function saveGame(record: GameRecord): boolean {
  if (record.mode === 'sample' && record.id === SAMPLE_GAME.id) return true
  const games = store.get()
  const exists = games.some((g) => g.id === record.id)
  const next = exists
    ? games.map((g) =>
        g.id === record.id ? { ...record, playedAt: g.playedAt } : g,
      )
    : [record, ...games].slice(0, MAX_GAMES)
  return store.set(next)
}

export function deleteGame(id: string) {
  store.set(store.get().filter((g) => g.id !== id))
}
