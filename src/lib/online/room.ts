import { z } from 'zod'
import type { Color } from '@/lib/chess/types'
import { clockSnapshotSchema, parseTimeControl, timeControlSchema } from '@/lib/chess/clock'
import type { ClockSnapshot, TimeControl } from '@/lib/chess/clock'
import { newId } from '@/lib/game-model'

/** No 0/O or 1/I/L, so a code survives being read aloud. */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'
const SYMBOLS = `${LETTERS}23456789`
const CODE_LENGTH = 6

export function createRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
  return Array.from(bytes, (byte, i) => {
    const alphabet = i === 0 ? LETTERS : SYMBOLS
    return alphabet[byte % alphabet.length]
  }).join('')
}

export function parseRoomCode(input: string): string | null {
  const fromLink = /[?&]room=([^&#\s]+)/i.exec(input)?.[1]
  const code = (fromLink ?? input).replace(/[\s-]/g, '').toUpperCase()
  const valid =
    code.length === CODE_LENGTH &&
    LETTERS.includes(code[0]) &&
    [...code].every((c) => SYMBOLS.includes(c))
  return valid ? code : null
}

export const roomLink = (code: string) =>
  `${window.location.origin}/play/online?room=${code}`

export const hostPeerId = (code: string) => `gmanalyzer-${code}`

/** Terminal results that need to travel over PeerJS. */
export const agreedResultSchema = z.object({
  winner: z.enum(['w', 'b']).nullable(),
  reason: z.enum(['resignation', 'agreement', 'timeout']),
})

export type AgreedResult = z.infer<typeof agreedResultSchema>

const seatSchema = z.object({
  role: z.enum(['host', 'guest']),
  clientId: z.string(),
  hostColor: z.enum(['w', 'b']),
  gameId: z.string(),
  moves: z.array(z.string()),
  result: agreedResultSchema.nullable(),
  timeControl: timeControlSchema.default('unlimited'),
  clock: clockSnapshotSchema.nullable().default(null),
  rated: z.boolean().default(false),
})

export type Seat = z.infer<typeof seatSchema>

const seatKey = (code: string) => `gma:room:${code}`

export function loadSeat(code: string): Seat | null {
  try {
    const saved = sessionStorage.getItem(seatKey(code))
    return saved ? seatSchema.parse(JSON.parse(saved)) : null
  } catch {
    return null
  }
}

export function saveSeat(code: string, seat: Seat) {
  try {
    sessionStorage.setItem(seatKey(code), JSON.stringify(seat))
  } catch {
    // Without storage the game still works; it just can't survive a refresh.
  }
}

export function createSeat(
  role: Seat['role'],
  hostColor: Color,
  timeControl: TimeControl = 'unlimited',
  rated = false,
): Seat {
  return {
    role,
    hostColor,
    clientId: newId(),
    gameId: newId(),
    moves: [],
    result: null,
    timeControl: parseTimeControl(timeControl),
    clock: null,
    rated,
  }
}

export type { ClockSnapshot }
