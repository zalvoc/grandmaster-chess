import { z } from 'zod'
import { clockSnapshotSchema, timeControlSchema } from '@/lib/chess/clock'
import { agreedResultSchema } from './room'

const color = z.enum(['w', 'b'])
const name = z.string().max(20)
const reactionId = z.enum(['good-move', 'blunder', 'respect', 'clock'])
const ratings = z.object({ bullet: z.number().int().min(100).max(4000), blitz: z.number().int().min(100).max(4000), rapid: z.number().int().min(100).max(4000), classical: z.number().int().min(100).max(4000) })

const messageSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('hello'), clientId: z.string().max(64), name, ratings: ratings.optional() }),
  z.object({
    t: z.literal('sync'),
    gameId: z.string().max(64),
    hostColor: color,
    hostName: name,
    hostRating: z.number().int().min(100).max(4000).default(800),
    rated: z.boolean().default(false),
    moves: z.array(z.string().max(5)).max(1200),
    result: agreedResultSchema.nullable(),
    timeControl: timeControlSchema,
    clock: clockSnapshotSchema,
  }),
  z.object({
    t: z.literal('move'),
    ply: z.number().int().min(0),
    uci: z.string().max(5),
  }),
  z.object({ t: z.literal('clock'), snapshot: clockSnapshotSchema }),
  z.object({ t: z.literal('add-time'), by: color }),
  z.object({ t: z.literal('resign') }),
  z.object({ t: z.literal('draw-offer') }),
  z.object({ t: z.literal('draw-accept') }),
  z.object({ t: z.literal('draw-decline') }),
  z.object({ t: z.literal('rematch') }),
  z.object({ t: z.literal('reaction'), id: reactionId }),
  z.object({ t: z.literal('full') }),
  z.object({ t: z.literal('ping') }),
])

export type PeerMessage = z.infer<typeof messageSchema>

/** The other browser is untrusted input like any other; drop what doesn't fit. */
export function parseMessage(data: unknown): PeerMessage | null {
  const parsed = messageSchema.safeParse(data)
  return parsed.success ? parsed.data : null
}
