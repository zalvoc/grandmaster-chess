import { useCallback, useEffect, useRef, useState } from 'react'
import type { Color } from '@/lib/chess/types'
import type { GameSnapshot, GameModel } from '@/lib/game-model'
import {
  addClockTime,
  clockRemaining,
  initialClock,
  settleClock,
  switchClock,
} from '@/lib/time-control'
import type { ClockSnapshot, TimeControl } from '@/lib/time-control'

/** A device-authoritative clock for local and bot games. */
export function useGameClock(
  game: GameSnapshot,
  model: GameModel,
  timeControl: TimeControl,
) {
  const [clock, setClock] = useState(() => initialClock(timeControl, 'w'))
  const clockRef = useRef(clock)

  const commit = useCallback((next: ClockSnapshot) => {
    clockRef.current = next
    setClock(next)
  }, [])

  useEffect(() => {
    const now = Date.now()
    const settled = settleClock(clockRef.current, now)
    if (
      !game.result &&
      settled.activeColor &&
      clockRemaining(settled, settled.activeColor, now) === 0
    ) {
      commit({ ...settled, activeColor: null })
      model.timeout(settled.activeColor)
      return
    }
    commit(
      switchClock(
        settled,
        game.result || timeControl === 'unlimited' ? null : game.turn,
        now,
      ),
    )
  }, [game.turn, game.plies.length, game.result, model, timeControl, commit])

  useEffect(() => {
    if (timeControl === 'unlimited' || game.result) return
    const timer = window.setInterval(() => {
      const now = Date.now()
      const current = clockRef.current
      const settled = settleClock(current, now)
      if (
        settled.activeColor &&
        clockRemaining(settled, settled.activeColor, now) === 0
      ) {
        const loser = settled.activeColor
        commit({ ...settled, activeColor: null })
        model.timeout(loser)
        return
      }
      commit(settled)
    }, 100)
    return () => window.clearInterval(timer)
  }, [timeControl, game.result, model, commit])

  const reset = useCallback(() => {
    commit(initialClock(timeControl, 'w'))
  }, [timeControl, commit])

  const addTime = useCallback(
    (color: Color, seconds = 15) => {
      if (timeControl === 'unlimited' || game.result) return
      const now = Date.now()
      const current = settleClock(clockRef.current, now)
      if (
        current.activeColor &&
        clockRemaining(current, current.activeColor, now) === 0
      ) {
        const loser = current.activeColor
        commit({ ...current, activeColor: null })
        model.timeout(loser)
        return
      }
      commit(addClockTime(current, color, seconds, now))
    },
    [timeControl, game.result, model, commit],
  )

  return { clock, addTime, reset }
}
