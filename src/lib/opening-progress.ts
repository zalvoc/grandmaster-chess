import { z } from 'zod'
import { persistentStore } from './store'

const progressSchema = z.record(z.string(), z.number().int().min(0).max(100))
const store = persistentStore<Record<string, number>>('gma:opening-progress', {}, (raw) => progressSchema.parse(raw))
export const useOpeningProgress = store.use
export const getOpeningProgress = store.get
export function setOpeningProgress(key: string, value: number): void {
  store.set({ ...store.get(), [key]: Math.max(0, Math.min(100, Math.round(value))) })
}
