/** Five player-facing presets mapped onto the existing Stockfish skill profiles. */
export const BOT_DIFFICULTY_OPTIONS = [
  {
    name: 'Novice',
    description: 'Best for learning the rules and basic moves.',
    rating: { ru: '≈400 ЭЛО', en: '≈400 ELO' },
    level: 0,
  },
  {
    name: 'Amateur',
    description: 'For casual games and simple tactical ideas.',
    rating: { ru: '≈800 ЭЛО', en: '≈800 ELO' },
    level: 2,
  },
  {
    name: 'Advanced',
    description: 'Challenges your development and tactical awareness.',
    rating: { ru: '≈1200 ЭЛО', en: '≈1200 ELO' },
    level: 3,
  },
  {
    name: 'Master',
    description: 'A strong club opponent with deeper calculation.',
    rating: { ru: '≈1600 ЭЛО', en: '≈1600 ELO' },
    level: 4,
  },
  {
    name: 'Grandmaster',
    description: 'A very strong opponent that punishes most mistakes.',
    rating: { ru: '2200+ ЭЛО', en: '2200+ ELO' },
    level: 6,
  },
] as const

export type BotDifficultyOption = (typeof BOT_DIFFICULTY_OPTIONS)[number]

export function nearestBotDifficultyLevel(level: number): number {
  return BOT_DIFFICULTY_OPTIONS.reduce<number>((closest, option) =>
    Math.abs(option.level - level) < Math.abs(closest - level)
      ? option.level
      : closest,
  BOT_DIFFICULTY_OPTIONS[0].level)
}


/** Fixed opponent ratings used for the optional rated bot mode. */
export function ratingForBotLevel(level: number): number {
  const match = BOT_DIFFICULTY_OPTIONS.find((option) => option.level === level)
  if (!match) return 800
  if (match.level === 0) return 400
  if (match.level === 2) return 800
  if (match.level === 3) return 1200
  if (match.level === 4) return 1600
  return 2200
}
