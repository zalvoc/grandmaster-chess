import { getSettings } from './settings'

const messages = {
  ru: {
    home: 'Главная', settings: 'Настройки', board: 'Доска и фигуры',
    gameplay: 'Игровой процесс', soundUi: 'Звук и интерфейс',
    language: 'Язык интерфейса', theme: 'Тема доски', pieces: 'Стиль фигур',
    classicGreen: 'Классическая зелёная', tournament: 'Турнирная синяя',
    wood: 'Ореховое дерево', marble: 'Мрамор', cyberpunk: 'Киберпанк-неон',
    emerald: 'Изумрудная', sand: 'Песочная', graphite: 'Тёмный графит',
    classicPieces: 'Классика Neo', woodPieces: 'Деревянные / объёмные',
    flat: 'Минимализм', outline: 'Контурные Neon', alpha: 'Альфа / турнирные',
    coordinates: 'Координаты', inside: 'Внутри', outside: 'Снаружи',
    lastMove: 'Подсветка последнего хода', legalMoves: 'Легальные ходы',
    dots: 'Точки', rings: 'Кружки', animation: 'Анимация фигур',
    smooth: 'Плавная', instant: 'Мгновенная', autoQueen: 'Автоферзь',
    confirmMove: 'Подтверждение хода', volume: 'Громкость',
    soundStyle: 'Стиль звука', wooden: 'Классический стук дерева',
    modern: 'Мягкий современный', off: 'Выкл.',
    choose: 'Выберите режим игры', online: 'Игра с другом онлайн',
    bot: 'Игра против бота', local: 'Игра на одном устройстве',
    history: 'История партий', create: 'Создать комнату', join: 'Войти',
    time: 'Контроль времени', review: 'Разбор партии',
    brilliant: 'Бриллиантовый!!', best: 'Лучший★', good: 'Хороший',
    inaccuracy: 'Неточность?!', mistake: 'Ошибка?', blunder: 'Зевок??',
    excellent: 'Отличный!',
  },
  en: {
    home: 'Home', settings: 'Settings', board: 'Board & Pieces',
    gameplay: 'Gameplay', soundUi: 'Sound & Interface',
    language: 'Interface language', theme: 'Board theme', pieces: 'Piece style',
    classicGreen: 'Classic green', tournament: 'Tournament blue',
    wood: 'Walnut wood', marble: 'Marble', cyberpunk: 'Cyberpunk neon',
    emerald: 'Emerald', sand: 'Sand', graphite: 'Dark graphite',
    classicPieces: 'Neo classic', woodPieces: 'Wood / 3D',
    flat: 'Minimal', outline: 'Neon outline', alpha: 'Alpha / tournament',
    coordinates: 'Coordinates', inside: 'Inside', outside: 'Outside',
    lastMove: 'Highlight last move', legalMoves: 'Legal moves',
    dots: 'Dots', rings: 'Rings', animation: 'Piece animation',
    smooth: 'Smooth', instant: 'Instant', autoQueen: 'Auto-queen',
    confirmMove: 'Confirm move', volume: 'Volume',
    soundStyle: 'Sound style', wooden: 'Classic wooden', modern: 'Soft modern',
    off: 'Off', choose: 'Choose your game', online: 'Play a friend online',
    bot: 'Play vs bot', local: 'Pass & Play', history: 'Game history',
    create: 'Create room', join: 'Join', time: 'Time control',
    review: 'Review game', brilliant: 'Brilliant!!', best: 'Best★',
    good: 'Good', inaccuracy: 'Inaccuracy?!', mistake: 'Mistake?',
    blunder: 'Blunder??', excellent: 'Excellent!',
  },
} as const

export type MessageKey = keyof typeof messages.en
export function t(key: MessageKey): string {
  return messages[getSettings().language][key]
}
