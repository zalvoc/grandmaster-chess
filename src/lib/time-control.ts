import { z } from 'zod'
import type { Color } from '@/lib/chess/types'

export const TIME_CONTROLS = [
  { id: 'bullet', label: 'Bullet · 1 min', seconds: 60 },
  { id: 'blitz', label: 'Blitz · 5 min', seconds: 300 },
  { id: 'rapid', label: 'Rapid · 10 min', seconds: 600 },
  { id: 'unlimited', label: 'Unlimited', seconds: null },
] as const

export const timeControlSchema = z.enum([
  'bullet',
  'blitz',
  'rapid',
  'unlimited',
])

export type TimeControl = z.infer<typeof timeControlSchema>

export const clockSnapshotSchema = z.object({
  timeControl: timeControlSchema,
  whiteMs: z.number().nullable(),
  blackMs: z.number().nullable(),
  activeColor: z.enum(['w', 'b']).nullable(),
  updatedAt: z.number(),
})

export type ClockSnapshot = z.infer<typeof clockSnapshotSchema>

export function initialClock(
  timeControl: TimeControl,
  activeColor: Color | null = 'w',
  now = Date.now(),
): ClockSnapshot {
  const seconds = TIME_CONTROLS.find((item) => item.id === timeControl)?.seconds
  const remaining = seconds === null || seconds === undefined ? null : seconds * 1000
  return {
    timeControl,
    whiteMs: remaining,
    blackMs: remaining,
    activeColor: timeControl === 'unlimited' ? null : activeColor,
    updatedAt: now,
  }
}

export function clockRemaining(
  clock: ClockSnapshot,
  color: Color,
  now = Date.now(),
): number | null {
  const stored = color === 'w' ? clock.whiteMs : clock.blackMs
  if (stored === null || clock.activeColor !== color) return stored
  return Math.max(0, stored - Math.max(0, now - clock.updatedAt))
}

/** Materializes the currently running side's clock at a given timestamp. */
export function settleClock(
  clock: ClockSnapshot,
  now = Date.now(),
): ClockSnapshot {
  if (!clock.activeColor) return { ...clock, updatedAt: now }
  const remaining = clockRemaining(clock, clock.activeColor, now)
  return {
    ...clock,
    ...(clock.activeColor === 'w'
      ? { whiteMs: remaining }
      : { blackMs: remaining }),
    updatedAt: now,
  }
}

export function switchClock(
  clock: ClockSnapshot,
  nextColor: Color | null,
  now = Date.now(),
): ClockSnapshot {
  const settled = settleClock(clock, now)
  return {
    ...settled,
    activeColor: settled.timeControl === 'unlimited' ? null : nextColor,
    updatedAt: now,
  }
}

export function addClockTime(
  clock: ClockSnapshot,
  color: Color,
  seconds = 15,
  now = Date.now(),
): ClockSnapshot {
  const settled = settleClock(clock, now)
  const key = color === 'w' ? 'whiteMs' : 'blackMs'
  const current = settled[key]
  return current === null
    ? settled
    : { ...settled, [key]: current + seconds * 1000, updatedAt: now }
}

export function formatClock(milliseconds: number | null): string {
  if (milliseconds === null) return '∞'
  const totalSeconds = Math.ceil(Math.max(0, milliseconds) / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}
