import { Chess } from 'chess.js'
import operaGame from '@/data/opera-game.json'
import type { Color } from '@/lib/chess/types'

export type TacticalPuzzle = {
  id: string
  fen: string
  side: Color
  solution: string
  rating: number
  title: string
  motif: 'mate' | 'mate-two' | 'smothered-mate' | 'double-attack' | 'fork' | 'deflection' | 'pin' | 'back-rank' | 'calculation'
  titleRu?: string
  hint: string
  hintRu?: string
  source: 'classic' | 'mistake'
}

const sourceGame = operaGame as { moves: string[]; evals: { best: string | null; score: number; pv: string[] }[] }

function uciMove(chess: Chess, uci: string) {
  return chess.moves({ verbose: true }).find((move) =>
    move.from + move.to + (move.promotion ?? '') === uci,
  )
}

/**
 * A small classic set built from analysed positions in Morphy's historic Opera
 * Game, plus three familiar mating patterns. The move key is the saved engine
 * best move for each exact position, rather than a guessed SAN string.
 */
function buildClassicPuzzles(): TacticalPuzzle[] {
  const puzzles: TacticalPuzzle[] = []
  for (let index = 0; index < sourceGame.moves.length; index += 1) {
    const chess = new Chess()
    let valid = true
    for (const move of sourceGame.moves.slice(0, index)) {
      if (!uciMove(chess, move)) { valid = false; break }
      chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
    }
    const evaluation = sourceGame.evals[index]
    const solution = evaluation?.best
    if (!valid || !evaluation || !solution) continue
    const found = uciMove(chess, solution)
    if (!found) continue
    const copy = new Chess(chess.fen())
    copy.move({ from: solution.slice(0, 2), to: solution.slice(2, 4), promotion: solution[4] })
    const mateInTwo = Math.abs(evaluation.score) >= 90_000 && evaluation.pv.length >= 3
    const motif: TacticalPuzzle['motif'] = copy.isCheckmate()
      ? 'mate'
      : mateInTwo
        ? 'mate-two'
        : index === 18
        ? 'double-attack'
        : index === 24
          ? 'deflection'
          : index === 30
            ? 'back-rank'
            : found.isCapture()
              ? 'fork'
              : 'calculation'
    puzzles.push({
      id: `opera-${index + 1}`,
      fen: chess.fen(),
      side: chess.turn(),
      solution,
      rating: Math.min(1750, 650 + Math.floor(index / 2) * 55),
      title: `Morphy's Opera Game · ${index + 1}`,
      titleRu: `Партия Морфи в опере · ${index + 1}`,
      motif,
      hint: motif === 'mate' || motif === 'mate-two' ? 'Look for the forcing finish against the king.' : 'Calculate checks, captures, and threats before choosing a quiet move.',
      hintRu: motif === 'mate' || motif === 'mate-two' ? 'Найдите форсированное завершение атаки на короля.' : 'Проверьте шахи, взятия и угрозы, прежде чем выбирать спокойный ход.',
      source: 'classic',
    })
  }

  const extra: { id: string; moves: string[]; solution: string; title: string; titleRu: string }[] = [
    { id: 'scholars-mate', moves: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6'], solution: 'h5f7', title: "Scholar's Mate · Mate in one", titleRu: 'Детский мат · Мат в 1 ход' },
    { id: 'fools-mate', moves: ['f2f3', 'e7e5', 'g2g4'], solution: 'd8h4', title: "Fool's Mate · Mate in one", titleRu: 'Дурацкий мат · Мат в 1 ход' },
    { id: 'opera-finish', moves: sourceGame.moves.slice(0, 32), solution: 'd1d8', title: "Opera Game · Final mate", titleRu: 'Партия Морфи · Заключительный мат' },
  ]
  for (const item of extra) {
    const chess = new Chess()
    let valid = true
    for (const uci of item.moves) {
      if (!uciMove(chess, uci)) { valid = false; break }
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    }
    const expected = valid ? uciMove(chess, item.solution) : undefined
    if (!valid || !expected) continue
    puzzles.push({
      id: item.id,
      fen: chess.fen(),
      side: chess.turn(),
      solution: item.solution,
      rating: 700,
      title: item.title,
      titleRu: item.titleRu,
      motif: 'mate',
      hint: 'Look for a forcing check that leaves the king with no escape.',
      hintRu: 'Найдите форсированный шах, после которого королю некуда уйти.',
      source: 'classic',
    })
  }
  const curated: {
    id: string
    fen: string
    solution: string
    rating: number
    title: string
    titleRu: string
    motif: TacticalPuzzle['motif']
    hint: string
    hintRu: string
  }[] = [
    {
      id: 'smothered-mate',
      fen: 'k7/8/8/8/8/7n/6PP/6RK b - - 0 1',
      solution: 'h3f2',
      rating: 1150,
      title: 'Smothered mate · Mate in one',
      titleRu: 'Спёртый мат · Мат в 1 ход',
      motif: 'smothered-mate',
      hint: 'The king is boxed in by its own pieces. Find the knight check.',
      hintRu: 'Король заперт собственными фигурами. Найдите решающий шах конём.',
    },
    {
      id: 'absolute-pin',
      fen: '4k3/8/2n5/8/4P3/8/8/4KB2 w - - 0 1',
      solution: 'f1b5',
      rating: 900,
      title: 'Absolute pin',
      titleRu: 'Абсолютная связка',
      motif: 'pin',
      hint: 'Line up the bishop with the enemy king through the knight.',
      hintRu: 'Поставьте слона на одну диагональ с королём соперника через коня.',
    },
    {
      id: 'knight-fork',
      fen: '4k3/8/8/7q/6N1/8/8/6K1 w - - 0 1',
      solution: 'g4f6',
      rating: 1050,
      title: 'Knight fork: check and attack the queen',
      titleRu: 'Вилка конём: шах с нападением на ферзя',
      motif: 'fork',
      hint: 'Find a knight check that attacks the queen at the same time.',
      hintRu: 'Найдите шах конём, который одновременно нападает на ферзя.',
    },
  ]
  for (const item of curated) {
    const chess = new Chess(item.fen)
    if (!uciMove(chess, item.solution)) continue
    puzzles.push({
      id: item.id,
      fen: item.fen,
      side: chess.turn(),
      solution: item.solution,
      rating: item.rating,
      title: item.title,
      titleRu: item.titleRu,
      motif: item.motif,
      hint: item.hint,
      hintRu: item.hintRu,
      source: 'classic',
    })
  }

  return puzzles.slice(0, 40)
}

export const CLASSIC_PUZZLES = buildClassicPuzzles()
