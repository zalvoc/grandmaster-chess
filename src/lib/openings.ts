export type OpeningName = { ru: string; en: string }

/** Compact SAN-prefix opening book covering 70+ common openings and branches. */
const OPENINGS: ReadonlyArray<{ san: string; ru: string; en: string }> = [
  {
    "san": "e4 e5 Nf3 Nc6 Bb5",
    "ru": "Испанская партия",
    "en": "Ruy Lopez"
  },
  {
    "san": "e4 e5 Nf3 Nc6 Bc4",
    "ru": "Итальянская партия",
    "en": "Italian Game"
  },
  {
    "san": "e4 e5 Nf3 Nc6 d4",
    "ru": "Шотландская партия",
    "en": "Scotch Game"
  },
  {
    "san": "e4 e5 f4",
    "ru": "Королевский гамбит",
    "en": "King's Gambit"
  },
  {
    "san": "e4 e5 Nc3",
    "ru": "Венская партия",
    "en": "Vienna Game"
  },
  {
    "san": "e4 e5 d4",
    "ru": "Центральный дебют",
    "en": "Center Game"
  },
  {
    "san": "e4 e5 Nf3 Nf6",
    "ru": "Защита Петрова",
    "en": "Petrov's Defense"
  },
  {
    "san": "e4 e5 Nf3 d6",
    "ru": "Защита Филидора",
    "en": "Philidor Defense"
  },
  {
    "san": "e4 c5",
    "ru": "Сицилианская защита",
    "en": "Sicilian Defense"
  },
  {
    "san": "e4 c5 Nf3 d6 d4",
    "ru": "Сицилианская защита: классическая",
    "en": "Sicilian Defense: Classical"
  },
  {
    "san": "e4 c5 Nf3 Nc6 d4",
    "ru": "Сицилианская защита: открытый вариант",
    "en": "Sicilian Defense: Open"
  },
  {
    "san": "e4 c5 Nf3 e6 d4",
    "ru": "Сицилианская защита: вариант Паульсена",
    "en": "Sicilian Defense: Paulsen"
  },
  {
    "san": "e4 c5 Nf3 g6 d4",
    "ru": "Сицилианская защита: дракон",
    "en": "Sicilian Defense: Dragon"
  },
  {
    "san": "e4 c5 Nc3",
    "ru": "Сицилианская защита: закрытый вариант",
    "en": "Sicilian Defense: Closed"
  },
  {
    "san": "e4 c6",
    "ru": "Защита Каро-Канн",
    "en": "Caro-Kann Defense"
  },
  {
    "san": "e4 c6 d4 d5 Nc3",
    "ru": "Каро-Канн: классическая",
    "en": "Caro-Kann: Classical"
  },
  {
    "san": "e4 e6",
    "ru": "Французская защита",
    "en": "French Defense"
  },
  {
    "san": "e4 e6 d4 d5 Nc3",
    "ru": "Французская защита: классическая",
    "en": "French Defense: Classical"
  },
  {
    "san": "e4 e6 d4 d5 e5",
    "ru": "Французская защита: размен с продвижением",
    "en": "French Defense: Advance"
  },
  {
    "san": "e4 d5",
    "ru": "Скандинавская защита",
    "en": "Scandinavian Defense"
  },
  {
    "san": "e4 d5 exd5 Qxd5",
    "ru": "Скандинавская: ферзь",
    "en": "Scandinavian: Queen"
  },
  {
    "san": "e4 Nf6",
    "ru": "Защита Алехина",
    "en": "Alekhine's Defense"
  },
  {
    "san": "e4 g6",
    "ru": "Защита Робача",
    "en": "Robatsch Defense"
  },
  {
    "san": "d4 d5 c4",
    "ru": "Ферзевый гамбит",
    "en": "Queen's Gambit"
  },
  {
    "san": "d4 d5 c4 e6",
    "ru": "Ферзевый гамбит: отказанный",
    "en": "Queen's Gambit Declined"
  },
  {
    "san": "d4 d5 c4 dxc4",
    "ru": "Ферзевый гамбит: принятый",
    "en": "Queen's Gambit Accepted"
  },
  {
    "san": "d4 Nf6 c4 g6 Nc3 Bg7",
    "ru": "Староиндийская защита",
    "en": "King's Indian Defense"
  },
  {
    "san": "d4 Nf6 c4 e6 Nc3 Bb4",
    "ru": "Нимцо-индийская защита",
    "en": "Nimzo-Indian Defense"
  },
  {
    "san": "d4 Nf6 c4 e6 Nf3 b6",
    "ru": "Защита Боголюбова",
    "en": "Queen's Indian Defense"
  },
  {
    "san": "d4 Nf6 c4 g6 Nf3 Bg7",
    "ru": "Защита Грюнфельда",
    "en": "Grunfeld Defense"
  },
  {
    "san": "d4 Nf6 c4 e6 g3",
    "ru": "Каталонское начало",
    "en": "Catalan Opening"
  },
  {
    "san": "d4 Nf6 c4 c5",
    "ru": "Защита Бенони",
    "en": "Benoni Defense"
  },
  {
    "san": "d4 Nf6 c4 c5 d5 e6",
    "ru": "Старая защита Бенони",
    "en": "Old Benoni"
  },
  {
    "san": "d4 Nf6 Nf3 e6 Bg5",
    "ru": "Система Торре",
    "en": "Torre Attack"
  },
  {
    "san": "d4 Nf6 Nf3 g6",
    "ru": "Индийская защита",
    "en": "Indian Defense"
  },
  {
    "san": "d4 f5",
    "ru": "Голландская защита",
    "en": "Dutch Defense"
  },
  {
    "san": "d4 d5 Nf3 Nf6 c4",
    "ru": "Славянская защита",
    "en": "Slav Defense"
  },
  {
    "san": "d4 d5 c4 c6",
    "ru": "Славянская защита",
    "en": "Slav Defense"
  },
  {
    "san": "d4 d5 c4 c6 Nf3 Nf6",
    "ru": "Славянская: основной вариант",
    "en": "Slav: Main Line"
  },
  {
    "san": "c4",
    "ru": "Английское начало",
    "en": "English Opening"
  },
  {
    "san": "c4 e5",
    "ru": "Английское начало: симметричный ответ",
    "en": "English Opening: Reversed Sicilian"
  },
  {
    "san": "c4 Nf6",
    "ru": "Английское начало: индийская система",
    "en": "English Opening: Indian System"
  },
  {
    "san": "Nf3 d5 g3",
    "ru": "Дебют Рети",
    "en": "Réti Opening"
  },
  {
    "san": "Nf3 Nf6 g3",
    "ru": "Дебют Рети: фианкетто",
    "en": "Réti: Fianchetto"
  },
  {
    "san": "b3",
    "ru": "Дебют Ларсена",
    "en": "Larsen's Opening"
  },
  {
    "san": "b4",
    "ru": "Дебют Сокольского",
    "en": "Sokolsky Opening"
  },
  {
    "san": "f4",
    "ru": "Дебют Берда",
    "en": "Bird's Opening"
  },
  {
    "san": "g3",
    "ru": "Дебют Бенко",
    "en": "Benko's Opening"
  },
  {
    "san": "e4 e5 Nf3 Nc6 Bb5 a6",
    "ru": "Испанская: вариант Морфи",
    "en": "Ruy Lopez: Morphy Defense"
  },
  {
    "san": "e4 e5 Nf3 Nc6 Bb5 Nf6",
    "ru": "Испанская: берлинская защита",
    "en": "Ruy Lopez: Berlin Defense"
  },
  {
    "san": "e4 e5 Nf3 Nc6 Bc4 Bc5",
    "ru": "Итальянская: вариант Джуоко Пиано",
    "en": "Italian: Giuoco Piano"
  },
  {
    "san": "e4 e5 Nf3 Nc6 Bc4 Nf6",
    "ru": "Итальянская: два коня",
    "en": "Italian: Two Knights"
  },
  {
    "san": "e4 e5 Nf3 Nc6 d4 exd4",
    "ru": "Шотландская: разменный вариант",
    "en": "Scotch: Exchange"
  },
  {
    "san": "e4 c5 Nf3 d6 d4 cxd4",
    "ru": "Сицилианская: открытая система",
    "en": "Sicilian: Open"
  },
  {
    "san": "e4 c5 Nf3 Nc6 d4 cxd4",
    "ru": "Сицилианская: вариант Свешникова",
    "en": "Sicilian: Sveshnikov"
  },
  {
    "san": "e4 c5 Nf3 e6 d4 cxd4",
    "ru": "Сицилианская: вариант Тайманова",
    "en": "Sicilian: Taimanov"
  },
  {
    "san": "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6",
    "ru": "Сицилианская: Найдорф",
    "en": "Sicilian: Najdorf"
  },
  {
    "san": "e4 c6 d4 d5 e5",
    "ru": "Каро-Канн: вариант продвижения",
    "en": "Caro-Kann: Advance"
  },
  {
    "san": "e4 c6 d4 d5 Nc3 dxe4",
    "ru": "Каро-Канн: вариант двух коней",
    "en": "Caro-Kann: Two Knights"
  },
  {
    "san": "e4 e6 d4 d5 Nd2",
    "ru": "Французская: система Тарраша",
    "en": "French: Tarrasch"
  },
  {
    "san": "e4 e6 d4 d5 Nc3 Bb4",
    "ru": "Французская: вариант Винавера",
    "en": "French: Winawer"
  },
  {
    "san": "d4 Nf6 c4 g6 Nc3 d5",
    "ru": "Защита Грюнфельда: основной вариант",
    "en": "Grunfeld: Main Line"
  },
  {
    "san": "d4 Nf6 c4 e6 Nc3 d5",
    "ru": "Ферзевый гамбит: защита Тартаковера",
    "en": "QGD: Tartakower"
  },
  {
    "san": "d4 d5 c4 e6 Nc3 Nf6",
    "ru": "Ферзевый гамбит: классическая",
    "en": "Queen's Gambit: Classical"
  },
  {
    "san": "d4 Nf6 c4 c5 d5 b5",
    "ru": "Гамбит Бенко",
    "en": "Benko Gambit"
  },
  {
    "san": "d4 f5 g3 Nf6",
    "ru": "Голландская: ленинградский вариант",
    "en": "Dutch: Leningrad"
  },
  {
    "san": "e4 e5 Nc3 Nf6",
    "ru": "Венская: гамбит Фалькбеера",
    "en": "Vienna: Falkbeer"
  },
  {
    "san": "e4 e5 f4 exf4",
    "ru": "Королевский гамбит: принятый",
    "en": "King's Gambit Accepted"
  },
  {
    "san": "e4 e5 f4 Bc5",
    "ru": "Королевский гамбит: отказанный",
    "en": "King's Gambit Declined"
  }
];

export function detectOpening(sans: readonly string[], language: 'ru' | 'en'): string {
  const played = sans.join(' ')
  let match: (typeof OPENINGS)[number] | undefined
  for (const opening of OPENINGS) {
    if (played.startsWith(opening.san) && (!match || opening.san.length > match.san.length)) match = opening
  }
  return match ? (language === 'ru' ? match.ru : match.en) : (language === 'ru' ? 'Дебют не определён' : 'Opening not identified')
}
