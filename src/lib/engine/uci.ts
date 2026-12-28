import { mateScore } from '../chess/score.ts'
import type { EngineLine, PositionEval } from '../chess/types.ts'

type EngineSource = {
  name: string
  script: string
  scriptHash: string
  wasm?: { url: string; hash: string }
}

/**
 * Tried in order. Both are single-threaded, so the site needs no cross-origin
 * isolation headers. The hashes pin the exact files: a CDN that serves anything
 * else is rejected by the browser and the next source is used.
 */
const SOURCES: EngineSource[] = [
  {
    name: 'Stockfish 19 Lite',
    script:
      'https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-lite-single.js',
    scriptHash:
      'sha384-wqfh5aabHNdE3A9Qn1PfZ8ibKwAiR1Fl6PycOpJjJcUSPEsNdI5/XGmbs0HtYgpo',
    wasm: {
      url: 'https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-lite-single.wasm',
      hash: 'sha384-DvvftEPxgCzGbRwiixCoW4FasRWXnos4yh1FKhm4JUE3SPhNfpMEE1lVCBV0wlVf',
    },
  },
  {
    name: 'Stockfish 10',
    script:
      'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js',
    scriptHash:
      'sha384-VtbI9eXlyH0iLETxBo+yJZD0egEZcin9R4ntQlcrrKjRYSTQmdhoiY/jGV9SGw4Q',
  },
]

const BOOT_TIMEOUT = 25_000

export type SearchOptions = {
  depth?: number
  movetime: number
  /** Number of candidate lines to report. */
  lines?: number
  /** Stockfish's own handicap, 0 (weakest) to 20 (full strength). */
  skill?: number
  onProgress?: (partial: PositionEval) => void
}

type InfoLine = EngineLine & { index: number; depth: number }

/** Reads one "info … score … pv …" line; scores come back from White's side. */
export function parseInfo(line: string, whiteToMove: boolean): InfoLine | null {
  if (!line.startsWith('info ') || /\b(lower|upper)bound\b/.test(line))
    return null
  const score = /\bscore (cp|mate) (-?\d+)/.exec(line)
  const pv = / pv (.+)$/.exec(line)
  if (!score || !pv) return null
  const value = Number(score[2])
  const raw = score[1] === 'mate' ? mateScore(value) : value
  return {
    index: Number(/\bmultipv (\d+)/.exec(line)?.[1] ?? 1),
    depth: Number(/\bdepth (\d+)/.exec(line)?.[1] ?? 0),
    score: whiteToMove ? raw : -raw,
    pv: pv[1].trim().split(/\s+/).slice(0, 8),
  }
}

/**
 * A cross-origin script can't be a worker directly, so its source is fetched and
 * started from a blob. Inside a blob the engine can't find its .wasm by relative
 * path either; its only network call is that file, so fetch is pinned to it.
 */
async function startWorker(source: EngineSource): Promise<Worker> {
  const response = await fetch(source.script, {
    integrity: source.scriptHash,
    credentials: 'omit',
  })
  if (!response.ok) throw new Error(`Engine download: ${response.status}`)
  const code = await response.text()
  const pinWasm = source.wasm
    ? `(()=>{const get=self.fetch.bind(self);self.fetch=()=>get(${JSON.stringify(
        source.wasm.url,
      )},{integrity:${JSON.stringify(source.wasm.hash)},credentials:"omit"})})();\n`
    : ''
  const url = URL.createObjectURL(
    new Blob([pinWasm, code], { type: 'text/javascript' }),
  )
  return new Worker(url)
}

/** Resolves on the first line matching `pattern`; rejects on error or timeout. */
function waitFor(worker: Worker, pattern: RegExp, timeout: number) {
  return new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer)
      worker.removeEventListener('message', onMessage)
      worker.removeEventListener('error', onError)
      if (error) reject(error)
      else resolve()
    }
    const onMessage = (event: MessageEvent) => {
      if (typeof event.data === 'string' && pattern.test(event.data)) finish()
    }
    const onError = (event: ErrorEvent) =>
      finish(new Error(event.message || 'The engine crashed'))
    const timer = setTimeout(
      () => finish(new Error('The engine did not respond')),
      timeout,
    )
    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError)
  })
}

export class UciEngine {
  readonly name: string
  private worker: Worker
  private queue: Promise<unknown> = Promise.resolve()
  private skill = 20
  private lines = 1

  private constructor(name: string, worker: Worker) {
    this.name = name
    this.worker = worker
  }

  static async load(): Promise<UciEngine> {
    let lastError: unknown
    for (const source of SOURCES) {
      let worker: Worker | undefined
      try {
        worker = await startWorker(source)
        const ready = waitFor(worker, /^uciok/, BOOT_TIMEOUT)
        worker.postMessage('uci')
        await ready
        return new UciEngine(source.name, worker)
      } catch (error) {
        worker?.terminate()
        lastError = error
      }
    }
    throw lastError
  }

  /** Searches run one at a time, in the order they were requested. */
  search(fen: string, options: SearchOptions): Promise<PositionEval> {
    const run = this.queue.then(() => this.run(fen, options))
    this.queue = run.catch(() => undefined)
    return run
  }

  dispose() {
    this.worker.terminate()
  }

  private async run(
    fen: string,
    { depth, movetime, lines = 1, skill = 20, onProgress }: SearchOptions,
  ): Promise<PositionEval> {
    if (lines !== this.lines) {
      this.worker.postMessage(`setoption name MultiPV value ${lines}`)
      this.lines = lines
    }
    if (skill !== this.skill) {
      this.worker.postMessage(`setoption name Skill Level value ${skill}`)
      this.skill = skill
    }

    const whiteToMove = fen.split(' ')[1] === 'w'
    const found: InfoLine[] = []
    let bestMove: string | null = null

    const current = (): PositionEval | null => {
      const main = found[1]
      if (!main) return null
      const alt = found[2]
      return {
        score: main.score,
        best: main.pv[0],
        pv: main.pv,
        depth: main.depth,
        alt: alt && { score: alt.score, pv: alt.pv },
      }
    }

    const onMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return
      const chosen = /^bestmove (\S+)/.exec(event.data)
      if (chosen && chosen[1] !== '(none)') bestMove = chosen[1]
      const info = parseInfo(event.data, whiteToMove)
      if (!info) return
      found[info.index] = info
      if (info.index !== 1 || info.depth < 8 || !onProgress) return
      const partial = current()
      if (partial) onProgress(partial)
    }

    this.worker.addEventListener('message', onMessage)
    try {
      const done = waitFor(this.worker, /^bestmove/, movetime + 15_000)
      this.worker.postMessage(`position fen ${fen}`)
      this.worker.postMessage(
        `go ${depth ? `depth ${depth} ` : ''}movetime ${movetime}`,
      )
      await done
    } finally {
      this.worker.removeEventListener('message', onMessage)
    }

    const result = current()
    if (!result) throw new Error('The engine returned no evaluation')
    // A handicapped engine deliberately plays something other than its main line.
    return skill < 20 && bestMove ? { ...result, best: bestMove } : result
  }
}
