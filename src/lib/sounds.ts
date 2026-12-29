import type { Ply } from './chess/types'
import { getSettings } from './settings'

/** Every sound is synthesised with the Web Audio API; there are no audio files. */

let context: AudioContext | null = null
let gainMultiplier = 0.65
let activeSoundStyle: 'wood' | 'soft' = 'wood'

function audio(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null
  context ??= new AudioContext()
  // Browsers keep audio suspended until the visitor has interacted with the page.
  if (context.state === 'suspended') void context.resume()
  return context
}

type Knock = { at?: number; pitch: number; level: number; bright?: number }

/** A wooden knock: a short filtered click over a falling low tone. */
function knock(
  ctx: AudioContext,
  { at = 0, pitch, level, bright = 1800 }: Knock,
) {
  const start = ctx.currentTime + at

  const length = Math.floor(ctx.sampleRate * 0.05)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < length; i++)
    samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4
  const click = ctx.createBufferSource()
  click.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = bright
  filter.Q.value = 0.9
  const clickGain = ctx.createGain()
  clickGain.gain.value = level * gainMultiplier
  click.connect(filter).connect(clickGain).connect(ctx.destination)
  click.start(start)

  const body = ctx.createOscillator()
  body.type = 'sine'
  body.frequency.setValueAtTime(pitch, start)
  body.frequency.exponentialRampToValueAtTime(pitch * 0.55, start + 0.09)
  const bodyGain = ctx.createGain()
  bodyGain.gain.setValueAtTime(level * 0.7 * gainMultiplier, start)
  bodyGain.gain.exponentialRampToValueAtTime(0.001, start + 0.12)
  body.connect(bodyGain).connect(ctx.destination)
  body.start(start)
  body.stop(start + 0.13)
}

function tone(
  ctx: AudioContext,
  frequency: number,
  at: number,
  duration: number,
  level: number,
) {
  const start = ctx.currentTime + at
  const oscillator = ctx.createOscillator()
  oscillator.type = 'triangle'
  oscillator.frequency.value = frequency
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(level * gainMultiplier, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gain).connect(ctx.destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
}

function play(sound: (ctx: AudioContext) => void) {
  const settings = getSettings()
  if (!settings.sound || settings.soundStyle === 'off' || settings.soundVolume <= 0) return
  activeSoundStyle = settings.soundStyle === 'soft' ? 'soft' : 'wood'
  gainMultiplier = (settings.soundVolume / 100) * (activeSoundStyle === 'soft' ? 0.42 : 0.85)
  const ctx = audio()
  if (ctx) sound(ctx)
}

export function playMoveSound(ply: Ply) {
  play((ctx) => {
    if (activeSoundStyle === 'soft') {
      // A rounded, quiet two-tone cue instead of the wooden impact sample.
      tone(ctx, ply.captured ? 440 : 330, 0, 0.12, 0.075)
      if (ply.castle) tone(ctx, 494, 0.075, 0.15, 0.055)
    } else if (ply.captured) {
      knock(ctx, { pitch: 250, level: 0.6, bright: 2900 })
      knock(ctx, { at: 0.045, pitch: 150, level: 0.4, bright: 1300 })
    } else if (ply.castle) {
      knock(ctx, { pitch: 190, level: 0.4 })
      knock(ctx, { at: 0.11, pitch: 165, level: 0.45 })
    } else {
      knock(ctx, { pitch: 180, level: 0.45 })
    }
    if (ply.san.endsWith('+')) {
      tone(ctx, 740, 0.05, 0.16, 0.12)
      tone(ctx, 988, 0.12, 0.2, 0.1)
    }
  })
}

export function playGameEndSound() {
  play((ctx) => {
    tone(ctx, 392, 0.1, 0.5, 0.12)
    tone(ctx, 494, 0.2, 0.5, 0.1)
    tone(ctx, 587, 0.3, 0.8, 0.1)
  })
}

export function playNoticeSound() {
  play((ctx) => {
    tone(ctx, 523, 0, 0.18, 0.1)
    tone(ctx, 784, 0.1, 0.28, 0.1)
  })
}
