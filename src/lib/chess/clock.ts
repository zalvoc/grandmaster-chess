import { z } from 'zod'
import type { Color } from './types'

export const timeControlSchema = z.enum(['bullet', 'blitz', 'rapid', 'unlimited'])
export type TimeControl = z.infer<typeof timeControlSchema>

export const TIME_CONTROL_OPTIONS: { value: TimeControl; label: string; seconds: number | null }[] = [
  { value: 'bullet', label: 'Bullet · 1 min', seconds: 60 },
  { value: 'blitz', label: 'Blitz · 5 min', seconds: 300 },
  { value: 'rapid', label: 'Rapid · 10 min', seconds: 600 },
  { value: 'unlimited', label: 'Unlimited · Без времени', seconds: null },
]

export function parseTimeControl(value: unknown): TimeControl {
  const parsed = timeControlSchema.safeParse(value)
  return parsed.success ? parsed.data : 'unlimited'
}

export const clockSnapshotSchema = z.object({
  timeControl: timeControlSchema,
  whiteMs: z.number().finite().nonnegative().nullable(),
  blackMs: z.number().finite().nonnegative().nullable(),
  active: z.enum(['w', 'b']).nullable(),
  flagged: z.enum(['w', 'b']).nullable().default(null),
})

export type ClockSnapshot = z.infer<typeof clockSnapshotSchema>

const initialTime = (timeControl: TimeControl) =>
  TIME_CONTROL_OPTIONS.find((option) => option.value === timeControl)?.seconds === null
    ? null
    : (TIME_CONTROL_OPTIONS.find((option) => option.value === timeControl)?.seconds ?? 0) * 1000

/** A small observable chess clock. The host owns the authoritative online copy. */
export class GameClock {
  private timeControl: TimeControl
  private remaining: Record<Color, number | null>
  private active: Color | null
  private flagged: Color | null = null
  private lastTickAt = Date.now()
  private snapshot: ClockSnapshot
  private listeners = new Set<() => void>()

  constructor(
    timeControl: TimeControl,
    startingColor: Color | null = null,
    initial?: ClockSnapshot | null,
  ) {
    this.timeControl = timeControl
    const full = initialTime(timeControl)
    this.remaining = { w: full, b: full }
    this.active = startingColor
    if (initial) this.apply(initial, false)
    this.snapshot = this.buildSnapshot()
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  get = () => this.snapshot

  getTime(color: Color): number | null {
    return this.remaining[color]
  }

  /** Subtract elapsed wall time and return the side that has flagged, if any. */
  tick(now = Date.now()): Color | null {
    if (this.flagged) return this.flagged
    if (!this.active || this.timeControl === 'unlimited') return null

    const elapsed = Math.max(0, now - this.lastTickAt)
    this.lastTickAt = now
    const next = Math.max(0, (this.remaining[this.active] ?? 0) - elapsed)
    this.remaining[this.active] = next
    if (next === 0) {
      this.flagged = this.active
      this.active = null
    }
    this.publish()
    return this.flagged
  }

  start(color: Color) {
    if (this.flagged || this.timeControl === 'unlimited') {
      this.active = this.timeControl === 'unlimited' ? color : this.active
      this.lastTickAt = Date.now()
      this.publish()
      return
    }
    this.tick()
    if (this.flagged) return
    this.active = color
    this.lastTickAt = Date.now()
    this.publish()
  }

  switchTurn(color: Color) {
    this.tick()
    if (this.flagged) return
    this.active = color
    this.lastTickAt = Date.now()
    this.publish()
  }

  addTime(color: Color, milliseconds: number) {
    this.tick()
    if (this.timeControl === 'unlimited' || this.flagged) return
    const current = this.remaining[color]
    if (current === null) return
    this.remaining[color] = current + Math.max(0, milliseconds)
    this.publish()
  }

  pause() {
    this.tick()
    this.active = null
    this.lastTickAt = Date.now()
    this.publish()
  }

  reset(startingColor: Color | null = null) {
    const full = initialTime(this.timeControl)
    this.remaining = { w: full, b: full }
    this.active = startingColor
    this.flagged = null
    this.lastTickAt = Date.now()
    this.publish()
  }

  /** Apply a host snapshot on the guest without carrying over clock skew. */
  apply(snapshot: ClockSnapshot, notify = true) {
    this.timeControl = snapshot.timeControl
    this.remaining = { w: snapshot.whiteMs, b: snapshot.blackMs }
    this.active = snapshot.active
    this.flagged = snapshot.flagged ?? null
    this.lastTickAt = Date.now()
    if (notify) this.publish()
  }

  private buildSnapshot(): ClockSnapshot {
    return {
      timeControl: this.timeControl,
      whiteMs: this.remaining.w,
      blackMs: this.remaining.b,
      active: this.active,
      flagged: this.flagged,
    }
  }

  private publish() {
    this.snapshot = this.buildSnapshot()
    this.listeners.forEach((listener) => listener())
  }
}

export function formatClock(milliseconds: number | null): string {
  if (milliseconds === null) return '∞'
  const seconds = Math.ceil(milliseconds / 1000)
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
