import type { Language } from '@/lib/i18n'
import type { Ply } from './types'

type Opening = {
  eco: string
  moves: string[]
  en: string
  ru: string
}

/** A compact, embedded repertoire of common opening families and named lines. */
export const OPENINGS: Opening[] = [
  { eco: 'B20', moves: ['e4', 'c5'], en: 'Sicilian Defense', ru: 'Сицилианская защита' },
  { eco: 'B21', moves: ['e4', 'c5', 'd4', 'cxd4', 'c3'], en: 'Sicilian Smith–Morra Gambit', ru: 'Сицилианская защита, гамбит Смита — Морры' },
  { eco: 'B22', moves: ['e4', 'c5', 'c3'], en: 'Sicilian Alapin Variation', ru: 'Сицилианская защита, вариант Алапина' },
  { eco: 'B23', moves: ['e4', 'c5', 'Nc3'], en: 'Sicilian Closed Variation', ru: 'Закрытая сицилианская защита' },
  { eco: 'B30', moves: ['e4', 'c5', 'Nf3', 'Nc6'], en: 'Sicilian Defense, Classical Setup', ru: 'Сицилианская защита, классическая схема' },
  { eco: 'B32', moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'e5'], en: 'Sicilian Kalashnikov Variation', ru: 'Сицилианская защита, вариант Калашникова' },
  { eco: 'B33', moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'], en: 'Sicilian Sveshnikov Variation', ru: 'Сицилианская защита, вариант Свешникова' },
  { eco: 'B40', moves: ['e4', 'c5', 'Nf3', 'e6'], en: 'Sicilian Defense, Kan Setup', ru: 'Сицилианская защита, схема Кана' },
  { eco: 'B50', moves: ['e4', 'c5', 'Nf3', 'd6'], en: 'Sicilian Defense, Modern Setup', ru: 'Сицилианская защита, современная схема' },
  { eco: 'B70', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'], en: 'Sicilian Dragon', ru: 'Сицилианская защита, дракон' },
  { eco: 'B90', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], en: 'Sicilian Najdorf Variation', ru: 'Сицилианская защита, вариант Найдорфа' },
  { eco: 'C00', moves: ['e4', 'e6'], en: 'French Defense', ru: 'Французская защита' },
  { eco: 'C01', moves: ['e4', 'e6', 'd4', 'd5', 'exd5'], en: 'French Exchange Variation', ru: 'Французская защита, разменный вариант' },
  { eco: 'C02', moves: ['e4', 'e6', 'd4', 'd5', 'e5'], en: 'French Advance Variation', ru: 'Французская защита, вариант продвижения' },
  { eco: 'C03', moves: ['e4', 'e6', 'd4', 'd5', 'Nd2'], en: 'French Tarrasch Variation', ru: 'Французская защита, вариант Тарраша' },
  { eco: 'C05', moves: ['e4', 'e6', 'd4', 'd5', 'Nd2', 'Nf6', 'e5'], en: 'French Tarrasch, Closed System', ru: 'Французская защита, закрытая система Тарраша' },
  { eco: 'C10', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3'], en: 'French Winawer / Classical Branch', ru: 'Французская защита, классическая ветвь' },
  { eco: 'C15', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4'], en: 'French Winawer Variation', ru: 'Французская защита, вариант Винавера' },
  { eco: 'B10', moves: ['e4', 'c6'], en: 'Caro–Kann Defense', ru: 'Защита Каро — Канн' },
  { eco: 'B12', moves: ['e4', 'c6', 'd4', 'd5', 'e5'], en: 'Caro–Kann Advance Variation', ru: 'Защита Каро — Канн, вариант продвижения' },
  { eco: 'B13', moves: ['e4', 'c6', 'd4', 'd5', 'exd5', 'cxd5'], en: 'Caro–Kann Exchange Variation', ru: 'Защита Каро — Канн, разменный вариант' },
  { eco: 'B15', moves: ['e4', 'c6', 'd4', 'd5', 'Nc3'], en: 'Caro–Kann Classical Variation', ru: 'Защита Каро — Канн, классический вариант' },
  { eco: 'B17', moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Nd7'], en: 'Caro–Kann, Steinitz Variation', ru: 'Защита Каро — Канн, вариант Стейница' },
  { eco: 'B01', moves: ['e4', 'd5'], en: 'Scandinavian Defense', ru: 'Скандинавская защита' },
  { eco: 'B02', moves: ['e4', 'Nf6'], en: 'Alekhine Defense', ru: 'Защита Алехина' },
  { eco: 'B06', moves: ['e4', 'g6'], en: 'Modern Defense', ru: 'Современная защита' },
  { eco: 'B07', moves: ['e4', 'd6'], en: 'Pirc / Modern Defense Setup', ru: 'Защита Пирца / современная схема' },
  { eco: 'B08', moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6', 'Nf3', 'Bg7'], en: 'Pirc Defense, Classical System', ru: 'Защита Пирца, классическая система' },
  { eco: 'C40', moves: ['e4', 'e5', 'Nf3', 'Nf6'], en: 'Petroff Defense', ru: 'Русская партия (защита Петрова)' },
  { eco: 'C41', moves: ['e4', 'e5', 'Nf3', 'd6'], en: 'Philidor Defense', ru: 'Защита Филидора' },
  { eco: 'C44', moves: ['e4', 'e5', 'Nc3'], en: 'Vienna Game', ru: 'Венская партия' },
  { eco: 'C45', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'], en: 'Scotch Game', ru: 'Шотландская партия' },
  { eco: 'C46', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3'], en: 'Three Knights Opening', ru: 'Дебют трёх коней' },
  { eco: 'C50', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], en: 'Italian Game', ru: 'Итальянская партия' },
  { eco: 'C51', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'], en: 'Italian Evans Gambit', ru: 'Итальянская партия, гамбит Эванса' },
  { eco: 'C53', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], en: 'Italian Game, Giuoco Piano', ru: 'Итальянская партия, Джуоко Пиано' },
  { eco: 'C54', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4'], en: 'Italian Game, Giuoco Piano Main Line', ru: 'Итальянская партия, основная линия Джуоко Пиано' },
  { eco: 'C60', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], en: 'Ruy Lopez (Spanish Game)', ru: 'Испанская партия' },
  { eco: 'C65', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'], en: 'Ruy Lopez, Berlin Defense', ru: 'Испанская партия, Берлинская защита' },
  { eco: 'C68', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6'], en: 'Ruy Lopez, Exchange Variation', ru: 'Испанская партия, разменный вариант' },
  { eco: 'C78', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O'], en: 'Ruy Lopez, Morphy Defense', ru: 'Испанская партия, защита Морфи' },
  { eco: 'C80', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Nxe4'], en: 'Ruy Lopez, Open Variation', ru: 'Испанская партия, открытый вариант' },
  { eco: 'C30', moves: ['e4', 'e5', 'f4'], en: "King's Gambit", ru: 'Королевский гамбит' },
  { eco: 'C33', moves: ['e4', 'e5', 'f4', 'exf4'], en: "King's Gambit Accepted", ru: 'Принятый королевский гамбит' },
  { eco: 'C34', moves: ['e4', 'e5', 'f4', 'exf4', 'Nf3'], en: "King's Gambit, King's Knight Gambit", ru: 'Королевский гамбит, гамбит коня короля' },
  { eco: 'A02', moves: ['f4'], en: "Bird's Opening", ru: 'Дебют Берда' },
  { eco: 'A04', moves: ['Nf3'], en: "Réti Opening", ru: 'Дебют Рети' },
  { eco: 'A05', moves: ['Nf3', 'Nf6', 'g3'], en: 'Réti, King’s Indian Attack Setup', ru: 'Дебют Рети, схема атаки королевского фланга' },
  { eco: 'A10', moves: ['c4'], en: 'English Opening', ru: 'Английское начало' },
  { eco: 'A11', moves: ['c4', 'c6'], en: 'English Opening, Caro–Kann Defensive System', ru: 'Английское начало, система Каро — Канн' },
  { eco: 'A20', moves: ['c4', 'e5'], en: 'English Opening, King’s English', ru: 'Английское начало, королевская система' },
  { eco: 'A25', moves: ['c4', 'e5', 'Nc3', 'Nc6', 'g3'], en: 'English Opening, Closed System', ru: 'Английское начало, закрытая система' },
  { eco: 'A30', moves: ['c4', 'c5'], en: 'English Opening, Symmetrical Variation', ru: 'Английское начало, симметричный вариант' },
  { eco: 'D06', moves: ['d4', 'd5', 'c4'], en: "Queen's Gambit", ru: 'Ферзевый гамбит' },
  { eco: 'D20', moves: ['d4', 'd5', 'c4', 'dxc4'], en: "Queen's Gambit Accepted", ru: 'Принятый ферзевый гамбит' },
  { eco: 'D30', moves: ['d4', 'd5', 'c4', 'e6'], en: "Queen's Gambit Declined", ru: 'Отказанный ферзевый гамбит' },
  { eco: 'D31', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3'], en: "Queen's Gambit Declined, Semi-Slav/Orthodox Setup", ru: 'Отказанный ферзевый гамбит, классическая схема' },
  { eco: 'D43', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'e6'], en: 'Semi-Slav Defense', ru: 'Полуславянская защита' },
  { eco: 'D10', moves: ['d4', 'd5', 'c4', 'c6'], en: 'Slav Defense', ru: 'Славянская защита' },
  { eco: 'D15', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6'], en: 'Slav Defense, Modern Line', ru: 'Славянская защита, современная линия' },
  { eco: 'E20', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3'], en: 'Nimzo-Indian Defense', ru: 'Защита Нимцовича' },
  { eco: 'E32', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'], en: 'Nimzo-Indian, Classical Variation', ru: 'Защита Нимцовича, классический вариант' },
  { eco: 'E12', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'], en: 'Queen’s Indian Defense', ru: 'Защита индийского ферзя' },
  { eco: 'E11', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'Bb4+'], en: 'Bogo-Indian Defense', ru: 'Защита Боголюбова' },
  { eco: 'E60', moves: ['d4', 'Nf6', 'c4', 'g6'], en: "King's Indian Defense", ru: 'Староиндийская защита' },
  { eco: 'E70', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6'], en: "King's Indian, Normal Variation", ru: 'Староиндийская защита, классическая схема' },
  { eco: 'E90', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O'], en: "King's Indian, Classical Main Line", ru: 'Староиндийская защита, главная линия' },
  { eco: 'D70', moves: ['d4', 'Nf6', 'c4', 'g6', 'g3'], en: 'Neo-Grünfeld Defense', ru: 'Нео-гринфельдская защита' },
  { eco: 'D80', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'], en: 'Grünfeld Defense', ru: 'Защита Грюнфельда' },
  { eco: 'A56', moves: ['d4', 'Nf6', 'c4', 'c5'], en: 'Benoni Defense', ru: 'Защита Бенони' },
  { eco: 'A60', moves: ['d4', 'Nf6', 'c4', 'c5', 'd5'], en: 'Modern Benoni', ru: 'Современная защита Бенони' },
  { eco: 'A80', moves: ['d4', 'f5'], en: 'Dutch Defense', ru: 'Голландская защита' },
  { eco: 'A84', moves: ['d4', 'f5', 'c4'], en: 'Dutch Defense, Queen’s Pawn Setup', ru: 'Голландская защита, ферзевый вариант' },
  { eco: 'E00', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3'], en: 'Catalan Opening', ru: 'Каталонское начало' },
  { eco: 'E06', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5'], en: 'Catalan, Closed Variation', ru: 'Каталонское начало, закрытый вариант' },
  { eco: 'D02', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'], en: 'London System', ru: 'Лондонская система' },
  { eco: 'D04', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'e3'], en: 'Colle System', ru: 'Система Колле' },
  { eco: 'A45', moves: ['d4', 'Nf6', 'Bg5'], en: 'Trompowsky Attack', ru: 'Атака Тромповского' },
  { eco: 'A46', moves: ['d4', 'Nf6', 'Nf3', 'e6', 'e3'], en: 'Queen’s Pawn Game, Torre/Colle Setup', ru: 'Ферзевый пешечный дебют, схема Торре / Колле' },
  { eco: 'A07', moves: ['Nf3', 'd5', 'g3'], en: 'King’s Indian Attack', ru: 'Атака королевского индийского типа' },
  { eco: 'A12', moves: ['c4', 'c6', 'Nf3', 'Nf6', 'g3'], en: 'English Opening, Réti System', ru: 'Английское начало, система Рети' },
  { eco: 'A01', moves: ['b3'], en: 'Nimzowitsch–Larsen Attack', ru: 'Дебют Нимцовича — Ларсена' },
]

function normalizeSan(san: string): string {
  return san.replace(/[+#?!]+$/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O')
}

export function identifyOpening(plies: Ply[], language: Language): { eco: string; name: string } | null {
  const sans = plies.map((ply) => normalizeSan(ply.san))
  let best: Opening | undefined
  for (const opening of OPENINGS) {
    if (opening.moves.length > sans.length || opening.moves.length <= (best?.moves.length ?? 0)) continue
    if (opening.moves.every((move, index) => normalizeSan(move) === sans[index])) best = opening
  }
  return best ? { eco: best.eco, name: language === 'ru' ? best.ru : best.en } : null
}
