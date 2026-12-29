import { z } from 'zod'
import { newId } from './game-model'
import { parseTimeControl, timeControlSchema } from './chess/clock'
import type { TimeControl } from './chess/clock'
import { persistentStore } from './store'

/** Unfinished games on this device, so a refresh or a visit home doesn't lose them. */
const draftSchema = z.object({
  id: z.string(),
  moves: z.array(z.string()),
  timeControl: timeControlSchema.catch('unlimited'),
})

const botDraftSchema = draftSchema.extend({
  level: z.number().int().min(0).max(7),
  userColor: z.enum(['w', 'b']),
})

export type LocalDraft = z.infer<typeof draftSchema>
export type BotDraft = z.infer<typeof botDraftSchema>

export const localDraft = persistentStore<LocalDraft | null>(
  'gma:draft:local',
  null,
  (raw) => draftSchema.nullable().parse(raw),
)

export const botDraft = persistentStore<BotDraft | null>(
  'gma:draft:bot',
  null,
  (raw) => botDraftSchema.nullable().parse(raw),
)

export const newLocalDraft = (timeControl: TimeControl = 'unlimited'): LocalDraft => ({
  id: newId(),
  moves: [],
  timeControl: parseTimeControl(timeControl),
})

export const newBotDraft = (
  level: number,
  userColor: 'w' | 'b',
  timeControl: TimeControl = 'unlimited',
): BotDraft => ({
  id: newId(),
  moves: [],
  level,
  userColor,
  timeControl: parseTimeControl(timeControl),
})
