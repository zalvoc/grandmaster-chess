import { z } from 'zod'
import { persistentStore } from './store'

const settingsSchema = z.object({
  sound: z.boolean().catch(true),
  language: z.enum(['ru', 'en']).catch('ru'),
  coordinates: z.enum(['inside', 'outside', 'hidden']).catch('inside'),
  highlightLastMove: z.boolean().catch(true),
  legalMoveStyle: z.enum(['dots', 'rings']).catch('dots'),
  pieceAnimation: z.enum(['smooth', 'instant']).catch('smooth'),
  autoQueen: z.boolean().catch(true),
  confirmMove: z.boolean().catch(false),
  volume: z.number().min(0).max(100).catch(70),
  soundStyle: z.enum(['wood', 'modern', 'off']).catch('wood'),
  /** Evaluation bar and move badges while a game is still being played. */
  liveEval: z.boolean().catch(true),
  arrows: z.boolean().catch(true),
  autoFlip: z.boolean().catch(false),
  name: z.string().max(20).catch(''),
  botLevel: z.number().int().min(0).max(7).catch(2),
  boardTheme: z.enum(['classic', 'tournament', 'wood', 'marble', 'cyberpunk', 'emerald', 'sand', 'graphite']).catch('classic'),
  pieceStyle: z.enum(['classic', 'wood', 'flat', 'outline', 'alpha']).catch('classic'),
})

export type Settings = z.infer<typeof settingsSchema>

const store = persistentStore<Settings>(
  'gma:settings',
  settingsSchema.parse({}),
  (raw) => settingsSchema.parse(raw),
)

export const useSettings = store.use
export const getSettings = store.get

export function updateSettings(patch: Partial<Settings>) {
  store.set({ ...store.get(), ...patch })
}
