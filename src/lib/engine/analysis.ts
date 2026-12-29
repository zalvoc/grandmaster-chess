import { useEffect, useSyncExternalStore } from 'react'
import { terminalEval } from '@/lib/chess/game'
import type { PositionEval } from '@/lib/chess/types'
import { UciEngine } from './uci'

const ANALYSIS = { depth: 16, movetime: 1200, lines: 2 }

export type AnalysisStatus = 'idle' | 'loading' | 'working' | 'error'

type AnalysisState = {
  /** Finished evaluations by FEN. Replaced whenever one is added. */
  evals: ReadonlyMap<string, PositionEval>
  /** The search in progress, so the evaluation bar can move before it finishes. */
  partial: { fen: string; eval: PositionEval } | null
  status: AnalysisStatus
  engineName: string | null
}

/**
 * One analysis engine for the whole app. Screens say which positions they want,
 * most urgent first; finished evaluations are kept, so opening the review after
 * a game reuses everything computed while it was being played.
 */
class AnalysisService {
  private state: AnalysisState = {
    evals: new Map(),
    partial: null,
    status: 'idle',
    engineName: null,
  }
  private wanted: string[] = []
  private engine: UciEngine | null = null
  private running = false
  private listeners = new Set<() => void>()

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getState = () => this.state

  /** Adds evaluations that were saved with a finished game. */
  seed(fens: string[], evals: (PositionEval | null)[]) {
    const missing = fens.flatMap((fen, i) => {
      const saved = evals[i]
      return saved && !this.state.evals.has(fen) ? [[fen, saved] as const] : []
    })
    if (missing.length > 0)
      this.update({ evals: new Map([...this.state.evals, ...missing]) })
  }

  request(fens: string[]) {
    this.wanted = fens
    if (this.state.status !== 'error') void this.pump()
  }

  retry = () => {
    this.update({ status: 'idle' })
    void this.pump()
  }

  private update(patch: Partial<AnalysisState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }

  private store(fen: string, result: PositionEval) {
    this.update({
      evals: new Map(this.state.evals).set(fen, result),
      partial: null,
    })
  }

  private async pump() {
    if (this.running) return
    this.running = true
    try {
      for (;;) {
        const fen = this.wanted.find((f) => !this.state.evals.has(f))
        if (!fen) break
        const terminal = terminalEval(fen)
        if (terminal) {
          this.store(fen, terminal)
          continue
        }
        if (!this.engine) {
          this.update({ status: 'loading' })
          this.engine = await UciEngine.load()
          this.update({ engineName: this.engine.name })
        }
        if (this.state.status !== 'working') this.update({ status: 'working' })
        const result = await this.engine.search(fen, {
          ...ANALYSIS,
          onProgress: (partial) =>
            this.update({ partial: { fen, eval: partial } }),
        })
        this.store(fen, result)
      }
      this.update({ status: 'idle' })
    } catch (error) {
      console.error('Analysis stopped', error)
      this.engine?.dispose()
      this.engine = null
      this.update({ status: 'error', partial: null })
    } finally {
      this.running = false
    }
  }
}

export const analysis = new AnalysisService()

/**
 * Keeps the given positions evaluated, most recent first, and returns what is
 * known so far. `fens` must be memoised by the caller.
 */
export function useAnalysis(fens: string[], enabled: boolean) {
  const state = useSyncExternalStore(
    analysis.subscribe,
    analysis.getState,
    analysis.getState,
  )

  useEffect(() => {
    analysis.request(enabled ? [...fens].reverse() : [])
    return () => analysis.request([])
  }, [fens, enabled])

  return state
}
