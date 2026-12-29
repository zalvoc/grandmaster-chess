import { z } from 'zod'
import { persistentStore } from './store'

export type AchievementMetric =
  | 'brilliantMoves'
  | 'highAccuracyGames'
  | 'strongBotWins'
  | 'gamesPlayed'
  | 'masteredOpenings'
  | 'puzzlesSolved'
  | 'onlineGames'
  | 'draws'
  | 'streak'
  | 'analysedGames'
  | 'importedGames'
  | 'premovesUsed'
  | 'wins'

export type AchievementDefinition = {
  id: string
  metric: AchievementMetric
  goal: number
  icon: string
  title: string
  description: string
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  { id: 'diamond', metric: 'brilliantMoves', goal: 1, icon: '💎', title: 'First Brilliant Move', description: 'Play a brilliant move in an analysed game.' },
  { id: 'sniper', metric: 'highAccuracyGames', goal: 1, icon: '🎯', title: 'Sniper', description: 'Finish a game with more than 90% accuracy.' },
  { id: 'bot-hunter', metric: 'strongBotWins', goal: 1, icon: '🤖', title: 'Bot Hunter', description: 'Beat a bot rated 1600 ELO or higher.' },
  { id: 'marathoner', metric: 'gamesPlayed', goal: 10, icon: '🏃', title: 'Marathoner', description: 'Complete ten games.' },
  { id: 'theorist', metric: 'masteredOpenings', goal: 1, icon: '📚', title: 'Theorist', description: 'Complete an opening line at 100%.' },
  { id: 'solver', metric: 'puzzlesSolved', goal: 20, icon: '🧩', title: 'Solver', description: 'Solve twenty tactical puzzles.' },
  { id: 'tactician', metric: 'puzzlesSolved', goal: 5, icon: '⚔️', title: 'Tactician', description: 'Solve five tactical puzzles.' },
  { id: 'online-debut', metric: 'onlineGames', goal: 1, icon: '🌐', title: 'Online Debut', description: 'Finish your first online game.' },
  { id: 'peacekeeper', metric: 'draws', goal: 3, icon: '🤝', title: 'Peacekeeper', description: 'Agree to or finish three drawn games.' },
  { id: 'streak-3', metric: 'streak', goal: 3, icon: '🔥', title: 'Three-Day Streak', description: 'Study chess on three consecutive days.' },
  { id: 'streak-7', metric: 'streak', goal: 7, icon: '🌟', title: 'Weekly Dedication', description: 'Study chess on seven consecutive days.' },
  { id: 'analyst', metric: 'analysedGames', goal: 5, icon: '🔬', title: 'Analyst', description: 'Complete five Stockfish game reviews.' },
  { id: 'pgn-explorer', metric: 'importedGames', goal: 1, icon: '📥', title: 'Game Explorer', description: 'Import and analyse a PGN game.' },
  { id: 'premover', metric: 'premovesUsed', goal: 10, icon: '⚡', title: 'Premove Expert', description: 'Queue ten premoves in live games.' },
  { id: 'winner', metric: 'wins', goal: 10, icon: '🏆', title: 'Winning Habit', description: 'Win ten games.' },
]

const metricNames = ACHIEVEMENTS.reduce<Record<AchievementMetric, true>>((all, item) => {
  all[item.metric] = true
  return all
}, {} as Record<AchievementMetric, true>)

const metrics = Object.keys(metricNames) as AchievementMetric[]
const metricSchema = z.record(z.string(), z.number().int().nonnegative()).catch({})
const stateSchema = z.object({
  progress: metricSchema,
  unlocked: z.array(z.string()).catch([]),
  processed: z.record(z.string(), z.array(z.string())).catch({}),
})

export type AchievementState = {
  progress: Partial<Record<AchievementMetric, number>>
  unlocked: string[]
  processed: Partial<Record<AchievementMetric, string[]>>
}

const EMPTY: AchievementState = { progress: {}, unlocked: [], processed: {} }
const store = persistentStore<AchievementState>('gma:achievements', EMPTY, (raw) => {
  const parsed = stateSchema.parse(raw)
  const progress: Partial<Record<AchievementMetric, number>> = {}
  for (const metric of metrics) progress[metric] = parsed.progress[metric] ?? 0
  return { progress, unlocked: parsed.unlocked, processed: parsed.processed as AchievementState['processed'] }
})

export const useAchievements = store.use
export const getAchievements = store.get

function commit(next: AchievementState): string[] {
  const unlocked = [...next.unlocked]
  const earned = ACHIEVEMENTS.filter((achievement) =>
    (next.progress[achievement.metric] ?? 0) >= achievement.goal && !unlocked.includes(achievement.id),
  )
  for (const achievement of earned) unlocked.push(achievement.id)
  store.set({ ...next, unlocked })
  return earned.map((achievement) => achievement.id)
}

export function setAchievementProgress(metric: AchievementMetric, value: number): string[] {
  const current = store.get()
  const progress = { ...current.progress, [metric]: Math.max(current.progress[metric] ?? 0, Math.max(0, Math.floor(value))) }
  return commit({ ...current, progress })
}

/** Adds a one-time event. Supplying an event id prevents double-awards after rerenders/reloads. */
export function addAchievementProgress(metric: AchievementMetric, eventId: string): string[] {
  const current = store.get()
  const done = current.processed[metric] ?? []
  if (done.includes(eventId)) return []
  const progress = { ...current.progress, [metric]: (current.progress[metric] ?? 0) + 1 }
  const processed = { ...current.processed, [metric]: [...done, eventId].slice(-500) }
  return commit({ ...current, progress, processed })
}

export function achievementProgress(achievement: AchievementDefinition, state: AchievementState): number {
  return Math.min(achievement.goal, state.progress[achievement.metric] ?? 0)
}


/** Replace local achievement progress with the authenticated player's cloud snapshot. */
export function replaceAchievementState(raw: unknown): void {
  const parsed = stateSchema.parse(raw)
  const progress: Partial<Record<AchievementMetric, number>> = {}
  for (const metric of metrics) progress[metric] = parsed.progress[metric] ?? 0
  store.set({ progress, unlocked: parsed.unlocked, processed: parsed.processed as AchievementState['processed'] })
}
