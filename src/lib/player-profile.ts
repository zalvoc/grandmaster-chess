import { z } from 'zod'
import type { TimeControl } from '@/lib/chess/clock'
import { persistentStore } from './store'

export type RatingCategory = 'bullet' | 'blitz' | 'rapid' | 'classical'
export type RatingMap = Record<RatingCategory, number>
export type RatingPoint = { rating: number; delta: number; at: string; gameId: string }

const ratingMapSchema = z.object({
  bullet: z.number().int().min(100).max(4000).catch(800),
  blitz: z.number().int().min(100).max(4000).catch(800),
  rapid: z.number().int().min(100).max(4000).catch(800),
  classical: z.number().int().min(100).max(4000).catch(800),
})
const categoryCountsSchema = z.object({
  bullet: z.number().int().nonnegative().catch(0),
  blitz: z.number().int().nonnegative().catch(0),
  rapid: z.number().int().nonnegative().catch(0),
  classical: z.number().int().nonnegative().catch(0),
})
const historySchema = z.object({
  bullet: z.array(z.object({ rating: z.number(), delta: z.number(), at: z.string(), gameId: z.string() })).catch([]),
  blitz: z.array(z.object({ rating: z.number(), delta: z.number(), at: z.string(), gameId: z.string() })).catch([]),
  rapid: z.array(z.object({ rating: z.number(), delta: z.number(), at: z.string(), gameId: z.string() })).catch([]),
  classical: z.array(z.object({ rating: z.number(), delta: z.number(), at: z.string(), gameId: z.string() })).catch([]),
})
const profileSchema = z.object({
  nickname: z.string().max(20).catch(''),
  ratings: ratingMapSchema.catch({ bullet: 800, blitz: 800, rapid: 800, classical: 800 }),
  gamesByCategory: categoryCountsSchema.catch({ bullet: 0, blitz: 0, rapid: 0, classical: 0 }),
  ratingHistory: historySchema.catch({ bullet: [], blitz: [], rapid: [], classical: [] }),
  puzzleRating: z.number().int().min(100).max(4000).catch(800),
  totalGames: z.number().int().nonnegative().catch(0),
  wins: z.number().int().nonnegative().catch(0),
  draws: z.number().int().nonnegative().catch(0),
  losses: z.number().int().nonnegative().catch(0),
  bestWin: z.string().catch(''),
  bestWinRating: z.number().int().nonnegative().catch(0),
  maxRating: z.number().int().min(100).max(4000).catch(800),
  dailyStreak: z.number().int().nonnegative().catch(0),
  lastPracticeDate: z.string().catch(''),
  ratedGameIds: z.array(z.string()).catch([]),
  recordedGameIds: z.array(z.string()).catch([]),
})

export type PlayerProfile = z.infer<typeof profileSchema>

const EMPTY_PROFILE: PlayerProfile = {
  nickname: '',
  ratings: { bullet: 800, blitz: 800, rapid: 800, classical: 800 },
  gamesByCategory: { bullet: 0, blitz: 0, rapid: 0, classical: 0 },
  ratingHistory: { bullet: [], blitz: [], rapid: [], classical: [] },
  puzzleRating: 800,
  totalGames: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  bestWin: '',
  bestWinRating: 0,
  maxRating: 800,
  dailyStreak: 0,
  lastPracticeDate: '',
  ratedGameIds: [],
  recordedGameIds: [],
}

const store = persistentStore<PlayerProfile>('gma:player-profile', EMPTY_PROFILE, (raw) => profileSchema.parse(raw))

export const usePlayerProfile = store.use
export const getPlayerProfile = store.get
export const updatePlayerProfile = (patch: Partial<PlayerProfile>) => store.set({ ...store.get(), ...patch })

export function ratingCategory(timeControl: TimeControl): RatingCategory {
  switch (timeControl) {
    case 'bullet': return 'bullet'
    case 'blitz': return 'blitz'
    case 'rapid': return 'rapid'
    case 'unlimited': return 'classical'
  }
}

export function getRatingForTimeControl(timeControl: TimeControl): number {
  return store.get().ratings[ratingCategory(timeControl)]
}

export function getPeerRatings(): RatingMap {
  return { ...store.get().ratings }
}

export function getPlayerTitle(rating: number, language: 'ru' | 'en'): string {
  if (rating >= 2100) return language === 'ru' ? 'Гроссмейстер' : 'Grandmaster'
  if (rating >= 1800) return language === 'ru' ? 'Мастер' : 'Master'
  if (rating >= 1400) return language === 'ru' ? 'Разрядник' : 'Club Player'
  if (rating >= 1000) return language === 'ru' ? 'Любитель' : 'Amateur'
  return language === 'ru' ? 'Новичок' : 'Beginner'
}

export function markPracticeDay(now = new Date()): void {
  const profile = store.get()
  const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const today = localDate(now)
  if (profile.lastPracticeDate === today) return
  const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  const yesterday = localDate(yesterdayDate)
  const dailyStreak = profile.lastPracticeDate === yesterday ? profile.dailyStreak + 1 : 1
  store.set({ ...profile, lastPracticeDate: today, dailyStreak })
}

export function recordGameStats(
  gameId: string,
  outcome: 'win' | 'draw' | 'loss',
  opponentName = '',
  opponentRating = 0,
): void {
  const profile = store.get()
  if (profile.recordedGameIds.includes(gameId)) return
  const next = {
    ...profile,
    totalGames: profile.totalGames + 1,
    wins: profile.wins + Number(outcome === 'win'),
    draws: profile.draws + Number(outcome === 'draw'),
    losses: profile.losses + Number(outcome === 'loss'),
    bestWin: outcome === 'win' && opponentRating >= profile.bestWinRating ? (opponentRating > 0 ? `${opponentName} · ${opponentRating} ELO` : opponentName) : profile.bestWin,
    bestWinRating: outcome === 'win' ? Math.max(profile.bestWinRating, opponentRating) : profile.bestWinRating,
    recordedGameIds: [...profile.recordedGameIds, gameId].slice(-300),
  }
  store.set(next)
  markPracticeDay()
}

export type RatingChange = { before: number; after: number; delta: number; category: RatingCategory } | null

/** Classic Elo: K=32 for the first 30 rated games in a time-control pool, then K=24. */
export function applyRatedResult(
  gameId: string,
  timeControl: TimeControl,
  score: 0 | 0.5 | 1,
  opponentRating: number,
): RatingChange {
  const profile = store.get()
  if (profile.ratedGameIds.includes(gameId)) return null
  const category = ratingCategory(timeControl)
  const before = profile.ratings[category]
  const gamesPlayed = profile.gamesByCategory[category]
  const k = gamesPlayed < 30 ? 32 : 24
  const expected = 1 / (1 + 10 ** ((opponentRating - before) / 400))
  const delta = Math.round(k * (score - expected))
  const after = Math.max(100, before + delta)
  const history = [...profile.ratingHistory[category], { rating: after, delta, at: new Date().toISOString(), gameId }].slice(-20)
  store.set({
    ...profile,
    ratings: { ...profile.ratings, [category]: after },
    gamesByCategory: { ...profile.gamesByCategory, [category]: gamesPlayed + 1 },
    ratingHistory: { ...profile.ratingHistory, [category]: history },
    maxRating: Math.max(profile.maxRating, after),
    ratedGameIds: [...profile.ratedGameIds, gameId].slice(-300),
  })
  markPracticeDay()
  return { before, after, delta: after - before, category }
}

export function updatePuzzleRating(solved: boolean): number {
  const profile = store.get()
  const delta = solved ? 10 : -5
  const puzzleRating = Math.max(100, profile.puzzleRating + delta)
  store.set({ ...profile, puzzleRating })
  markPracticeDay()
  return puzzleRating
}
