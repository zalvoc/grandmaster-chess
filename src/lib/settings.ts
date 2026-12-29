import { z } from 'zod'
import { persistentStore } from './store'

const settingsSchema = z.object({
  sound: z.boolean().catch(true),
  liveEval: z.boolean().catch(true),
  arrows: z.boolean().catch(true),
  autoFlip: z.boolean().catch(false),
  name: z.string().max(20).catch(''),
  botLevel: z.number().int().min(0).max(7).catch(2),
  language: z.enum(['ru', 'en']).catch('ru'),
  boardTheme: z.preprocess((value) => value === 'ice' ? 'tournament' : value === 'neon' ? 'cyberpunk' : value, z.enum(['classic', 'tournament', 'wood', 'marble', 'cyberpunk', 'emerald', 'sand', 'graphite']).catch('classic')),
  pieceStyle: z.preprocess((value) => value === 'standard' ? 'neo' : value === 'flat' ? 'minimal' : value === 'outline' ? 'neon' : value, z.enum(['neo', 'wood', 'minimal', 'neon', 'tournament']).catch('neo')),
  coordinates: z.enum(['inside', 'outside', 'off']).catch('inside'),
  highlightLastMove: z.boolean().catch(true),
  legalMoveStyle: z.enum(['dots', 'rings', 'off']).catch('dots'),
  moveAnimation: z.enum(['smooth', 'instant']).catch('smooth'),
  autoQueen: z.boolean().catch(false),
  confirmMove: z.boolean().catch(false),
  soundVolume: z.number().int().min(0).max(100).catch(65),
  soundStyle: z.enum(['wood', 'soft', 'off']).catch('wood'),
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
