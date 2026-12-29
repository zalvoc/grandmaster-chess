export type EndgameDrill = {
  id: string
  title: string
  eco: string
  fen: string
  idea: string
}

/** White is the trainee in every drill; Stockfish plays Black at full strength. */
export const ENDGAME_DRILLS: EndgameDrill[] = [
  {
    id: 'queen-mate',
    title: 'Queen checkmate',
    eco: 'KQ vs K',
    fen: '7k/8/5KQ1/8/8/8/8/8 w - - 0 1',
    idea: 'Use the queen to cut off the enemy king, then bring your king closer to deliver mate.',
  },
  {
    id: 'rook-mate',
    title: 'Rook checkmate',
    eco: 'KR vs K',
    fen: 'k7/1R6/2K5/8/8/8/8/8 w - - 0 1',
    idea: 'Drive the king to the edge with rook checks while your king takes away escape squares.',
  },
  {
    id: 'two-bishops',
    title: 'Mate with two bishops',
    eco: 'KBB vs K',
    fen: 'k7/8/2K5/2BB4/8/8/8/8 w - - 0 1',
    idea: 'Coordinate both bishops to build a diagonal barrier and guide the king into a corner.',
  },
  {
    id: 'king-pawn',
    title: 'King and pawn endgame',
    eco: 'K+P vs K',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    idea: 'Use king opposition and escort the passed pawn. The king must support the promotion square.',
  },
  {
    id: 'square-rule',
    title: 'The square of the pawn',
    eco: 'Pawn race',
    fen: '8/8/8/P7/7k/8/K7/8 w - - 0 1',
    idea: 'Calculate the square of the pawn: can the defending king enter it before promotion?',
  },
  {
    id: 'queen-v-pawn',
    title: 'Queen against a seventh-rank pawn',
    eco: 'Q vs P',
    fen: '8/8/8/8/4Q3/8/1p6/k5K1 w - - 0 1',
    idea: 'Stop the pawn from promoting while avoiding stalemate. Coordinate queen checks with king safety.',
  },
  {
    id: 'rook-v-pawn',
    title: 'Rook against a pawn',
    eco: 'R vs P',
    fen: '8/6k1/6p1/8/8/8/1K6/R7 w - - 0 1',
    idea: 'Use rook activity and your king to restrain the pawn. Active pieces matter more than passive defence.',
  },
  {
    id: 'rook-pawn',
    title: 'Rook and passed pawn',
    eco: 'R+P vs R',
    fen: '8/7r/4k3/2P5/R3K3/8/8/8 w - - 0 1',
    idea: 'Keep your rook active, support the passer with your king, and avoid allowing perpetual checks.',
  },
  {
    id: 'two-passed',
    title: 'Two connected passed pawns',
    eco: 'K+PP vs K',
    fen: '8/4k3/8/3PP3/4K3/8/8/8 w - - 0 1',
    idea: 'Advance connected passers together. The king must protect their advance and block the enemy king.',
  },
  {
    id: 'bishop-pawn',
    title: 'Bishop and passed pawn',
    eco: 'K+B+P vs K',
    fen: '7k/8/4P3/3B4/5K2/8/8/8 w - - 0 1',
    idea: 'Use the bishop to control the promotion square and the king to escort the pawn.',
  },
  {
    id: 'rook-conversion',
    title: 'Active rook technique',
    eco: 'Rook ending',
    fen: '8/4k3/4P3/8/4K3/8/8/R6r w - - 0 1',
    idea: 'Place your rook behind the passed pawn, activate the king, and keep the opposing rook busy.',
  },
  {
    id: 'king-pawn-majority',
    title: 'King activity and pawn majority',
    eco: 'K+2P vs K',
    fen: '8/8/6k1/2PP4/4K3/8/8/8 w - - 0 1',
    idea: 'Create a protected passed pawn and use your king to shoulder the defending king away.',
  },
]
