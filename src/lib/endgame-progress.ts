import { z } from 'zod'
import { persistentStore } from './store'

const progressStore = persistentStore<string[]>(
  'gma:endgame-progress',
  [],
  (raw) => z.array(z.string()).catch([]).parse(raw).slice(-100),
)

export const useEndgameProgress = progressStore.use

export function markEndgameCompleted(id: string): void {
  const completed = progressStore.get()
  if (!completed.includes(id)) progressStore.set([...completed, id])
}
