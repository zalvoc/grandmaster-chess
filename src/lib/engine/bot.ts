import { Chess } from 'chess.js'
import { UciEngine } from './uci'

export type BotLevel = {
  name: string
  blurb: string
  skill: number
  movetime: number
  depth?: number
  /** Chance of ignoring the engine and playing any legal move. */
  slip: number
}

export const BOT_LEVELS: BotLevel[] = [
  {
    name: 'First Steps',
    blurb: 'Knows how the pieces move. Often leaves them hanging.',
    skill: 0,
    depth: 1,
    movetime: 100,
    slip: 0.5,
  },
  {
    name: 'Kitchen Table',
    blurb: 'Sees one move ahead and gets distracted.',
    skill: 0,
    depth: 2,
    movetime: 150,
    slip: 0.28,
  },
  {
    name: 'Park Bench',
    blurb: 'Takes what you leave en prise. Misses plans.',
    skill: 1,
    depth: 4,
    movetime: 200,
    slip: 0.12,
  },
  {
    name: 'Club Night',
    blurb: 'Solid basics with a mistake or two per game.',
    skill: 4,
    depth: 6,
    movetime: 250,
    slip: 0.03,
  },
  {
    name: 'Weekend Open',
    blurb: 'Punishes loose pieces and knows its endgames.',
    skill: 8,
    depth: 9,
    movetime: 400,
    slip: 0,
  },
  {
    name: 'Title Norm',
    blurb: 'Calculates deeply. Small errors add up against it.',
    skill: 13,
    depth: 12,
    movetime: 600,
    slip: 0,
  },
  {
    name: 'Candidate',
    blurb: 'Rarely gives you a second chance.',
    skill: 17,
    movetime: 900,
    slip: 0,
  },
  {
    name: 'Full Stockfish',
    blurb: 'No handicap. Stronger than any human player.',
    skill: 20,
    movetime: 1500,
    slip: 0,
  },
]

let engine: Promise<UciEngine> | null = null

function loadBotEngine(): Promise<UciEngine> {
  engine ??= UciEngine.load().catch((error: unknown) => {
    engine = null
    throw error
  })
  return engine
}

/** Picks the bot's move. It has its own engine, so analysis never slows it down. */
export async function chooseBotMove(
  fen: string,
  levelIndex: number,
): Promise<string> {
  const level = BOT_LEVELS[levelIndex] ?? BOT_LEVELS[2]
  if (Math.random() < level.slip) {
    const moves = new Chess(fen).moves({ verbose: true })
    const move = moves[Math.floor(Math.random() * moves.length)]
    return move.from + move.to + (move.promotion ?? '')
  }
  const bot = await loadBotEngine()
  try {
    const { best } = await bot.search(fen, level)
    if (!best) throw new Error('The bot found no move')
    return best
  } catch (error) {
    bot.dispose()
    engine = null
    throw error
  }
}


/** Stockfish accepts a draw when its side is not meaningfully better than equal. */
export async function shouldBotAcceptDraw(
  fen: string,
  botColor: 'w' | 'b',
): Promise<boolean> {
  const bot = await loadBotEngine()
  const evaluation = await bot.search(fen, {
    depth: 12,
    movetime: 850,
    skill: 20,
  })
  const scoreForBot = botColor === 'w' ? evaluation.score : -evaluation.score
  // 30 centipawns allows a genuinely balanced position, but not a clear advantage.
  return scoreForBot <= 30
}
