import { UciEngine } from '@/lib/engine/uci'

let enginePromise: Promise<UciEngine> | null = null

async function getEngine(): Promise<UciEngine> {
  enginePromise ??= UciEngine.load().catch((error: unknown) => {
    enginePromise = null
    throw error
  })
  return enginePromise
}

/** Stockfish searches at full playing strength for both hints and defence. */
export async function searchEndgame(fen: string) {
  const engine = await getEngine()
  return engine.search(fen, { depth: 18, movetime: 1_300, skill: 20 })
}
