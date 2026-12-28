import { z } from 'zod'
import { agreedResultSchema } from './room'
import { clockSnapshotSchema } from '@/lib/time-control'

const color = z.enum(['w', 'b'])
const name = z.string().max(20)

/**
 * Everything the two browsers say to each other. The host's copy of the game is
 * the authority: when the sides disagree, the host sends `sync` and the guest
 * adopts it.
 */
const messageSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('hello'), clientId: z.string().max(64), name }),
  z.object({
    t: z.literal('sync'),
    gameId: z.string().max(64),
    hostColor: color,
    hostName: name,
    moves: z.array(z.string().max(5)).max(1200),
    result: agreedResultSchema.nullable(),
    clock: clockSnapshotSchema,
  }),
  z.object({
    t: z.literal('move'),
    ply: z.number().int().min(0),
    uci: z.string().max(5),
  }),
  z.object({ t: z.literal('resign') }),
  z.object({ t: z.literal('draw-offer') }),
  z.object({ t: z.literal('draw-accept') }),
  z.object({ t: z.literal('draw-decline') }),
  z.object({ t: z.literal('rematch') }),
  z.object({ t: z.literal('full') }),
  z.object({ t: z.literal('clock'), clock: clockSnapshotSchema }),
  z.object({ t: z.literal('bonus') }),
  z.object({ t: z.literal('ping') }),
])

export type PeerMessage = z.infer<typeof messageSchema>

/** The other browser is untrusted input like any other; drop what doesn't fit. */
export function parseMessage(data: unknown): PeerMessage | null {
  const parsed = messageSchema.safeParse(data)
  return parsed.success ? parsed.data : null
}
