import { z } from 'zod'
import { persistentStore } from './store'

const settingsSchema = z.object({
  language: z.enum(['ru', 'en']).catch('ru'),
  sound: z.boolean().catch(true),
  /** Evaluation bar and move badges while a game is still being played. */
  liveEval: z.boolean().catch(true),
  arrows: z.boolean().catch(true),
  autoFlip: z.boolean().catch(false),
  name: z.string().max(20).catch(''),
  botLevel: z.number().int().min(0).max(7).catch(2),
  boardTheme: z.enum(['classic', 'wood', 'ice', 'neon']).catch('classic'),
  pieceStyle: z.enum(['standard', 'flat', 'outline']).catch('standard'),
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
