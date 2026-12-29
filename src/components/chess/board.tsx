import { useMemo, useRef, useState } from 'react'
import type { BoardPiece, LegalMove } from '@/lib/chess/game'
import type { Color, MoveClass, PieceSymbol, Square } from '@/lib/chess/types'
import { cn } from '@/lib/utils'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'
import { MoveClassIcon } from './move-class'

const FILES = 'abcdefgh'
const INDEXES = [0, 1, 2, 3, 4, 5, 6, 7]
const PROMOTIONS: PieceSymbol[] = ['q', 'n', 'r', 'b']
const DRAG_THRESHOLD = 5

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

export type PieceStyle = 'neo' | 'wood' | 'minimal' | 'neon' | 'tournament' | 'standard' | 'flat' | 'outline'

export const pieceImage = (
  color: Color,
  type: PieceSymbol,
  style: PieceStyle = 'standard',
) =>
  style === 'standard' || style === 'neo'
    ? `/pieces/${color}${type.toUpperCase()}.svg`
    : style === 'flat' || style === 'minimal'
      ? `/pieces/flat/${color}${type.toUpperCase()}.svg`
      : style === 'outline' || style === 'neon'
        ? `/pieces/outline/${color}${type.toUpperCase()}.svg`
        : `/pieces/${style}/${color}${type.toUpperCase()}.svg`

export type AnnotationColor = 'green' | 'yellow' | 'red' | 'blue'

export type BoardArrow = {
  from: Square
  to: Square
  tone: 'better' | 'next' | 'user'
  color?: AnnotationColor
}

type Position = { col: number; row: number }

function toPosition(square: Square, orientation: Color): Position {
  const file = FILES.indexOf(square[0])
  const rank = Number(square[1]) - 1
  return orientation === 'w'
    ? { col: file, row: 7 - rank }
    : { col: 7 - file, row: rank }
}

function toSquare({ col, row }: Position, orientation: Color): Square {
  const file = orientation === 'w' ? col : 7 - col
  const rank = orientation === 'w' ? 7 - row : row
  return `${FILES[file]}${rank + 1}` as Square
}

const place = ({ col, row }: Position) =>
  `translate(${col * 100}%, ${row * 100}%)`

type BoardProps = {
  pieces: BoardPiece[]
  orientation: Color
  /** Identifies the position; a half-made selection is dropped when it changes. */
  positionKey: string
  lastMove?: { from: Square; to: Square }
  hintSquare?: Square | null
  check?: Square | null
  badge?: { square: Square; kind: MoveClass }
  arrows?: BoardArrow[]
  /** Legal moves by origin square. Leave out for a board that is only displayed. */
  moves?: Map<Square, LegalMove[]>
  onMove?: (uci: string) => void
  /** Side allowed to queue a premove while the opponent is thinking. */
  premoveColor?: Color | null
  onPremove?: (uci: string) => void
  premoveMove?: string | null
  label: string
}

type Drag = { from: Square; x: number; y: number; active: boolean }
type AnnotationGesture = { from: Square; color: AnnotationColor; active: boolean }
type BoardAnnotations = { arrows: BoardArrow[]; squares: Partial<Record<Square, AnnotationColor>> }

const ANNOTATION_COLORS: Record<AnnotationColor, string> = {
  green: '#20a35a',
  yellow: '#f0bd32',
  red: '#e65353',
  blue: '#4299e8',
}

export function Board({
  pieces,
  orientation,
  positionKey,
  lastMove,
  hintSquare,
  check,
  badge,
  arrows = [],
  moves,
  onMove,
  premoveColor = null,
  onPremove,
  premoveMove = null,
  label,
}: BoardProps) {
  const settings = useSettings()
  const { boardTheme, pieceStyle, language } = settings
  const text = (value: string) => tr(language, value)
  const boardRef = useRef<HTMLDivElement>(null)
  const pressStart = useRef({ x: 0, y: 0, wasSelected: false })
  const [selection, setSelection] = useState<{
    key: string
    square: Square
  } | null>(null)
  const [promotion, setPromotion] = useState<{
    key: string
    from: Square
    to: Square
  } | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [cursor, setCursor] = useState<Square>('e2')
  const [keyboard, setKeyboard] = useState(false)
  const [pendingMove, setPendingMove] = useState<string | null>(null)
  const [annotations, setAnnotations] = useState<BoardAnnotations>({ arrows: [], squares: {} })
  const [annotationGesture, setAnnotationGesture] = useState<AnnotationGesture | null>(null)

  const interactive = moves !== undefined && onMove !== undefined
  const premoveInteractive = !interactive && premoveColor !== null && onPremove !== undefined
  const keyboardInteractive = interactive || premoveInteractive
  const selected =
    keyboardInteractive && selection?.key === positionKey ? selection.square : null
  const promoting =
    interactive && promotion?.key === positionKey ? promotion : null
  const targets = (selected && moves?.get(selected)) || []

  const bySquare = useMemo(
    () => new Map(pieces.map((piece) => [piece.square, piece])),
    [pieces],
  )

  const select = (square: Square | null) =>
    setSelection(square && { key: positionKey, square })

  const commitMove = (uci: string) => {
    if (settings.confirmMove) setPendingMove(uci)
    else onMove?.(uci)
  }

  /** Plays from → to if legal, asking for the piece first when promoting. */
  const attempt = (from: Square, to: Square): boolean => {
    if (premoveInteractive) {
      if (from === to) return false
      const suffix = (from[1] === '7' && to[1] === '8') || (from[1] === '2' && to[1] === '1') ? 'q' : ''
      onPremove?.(from + to + suffix)
      select(null)
      return true
    }
    const move = moves?.get(from)?.find((m) => m.to === to)
    if (!move) return false
    select(null)
    if (move.promotion && settings.autoQueen) commitMove(from + to + 'q')
    else if (move.promotion) setPromotion({ key: positionKey, from, to })
    else commitMove(from + to)
    return true
  }

  /** Click or Enter on a square: move there, pick up a piece, or let go. */
  const activate = (square: Square) => {
    if (selected && attempt(selected, square)) return
    if (premoveInteractive) {
      select(bySquare.get(square)?.color === premoveColor ? square : null)
      return
    }
    select(moves?.has(square) && square !== selected ? square : null)
  }

  const locate = (event: React.PointerEvent) => {
    const rect = boardRef.current!.getBoundingClientRect()
    const size = rect.width / 8
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    const col = Math.floor(x / size)
    const row = Math.floor(y / size)
    const inside = col >= 0 && col < 8 && row >= 0 && row < 8
    return {
      x: x - size / 2,
      y: y - size / 2,
      square: inside ? toSquare({ col, row }, orientation) : null,
    }
  }

  const annotationColorFromEvent = (event: React.PointerEvent): AnnotationColor => {
    if (event.shiftKey) return 'yellow'
    if (event.ctrlKey) return 'red'
    if (event.altKey) return 'blue'
    return 'green'
  }

  const queuePremove = (from: Square, to: Square) => {
    if (from !== to && premoveInteractive) onPremove?.(from + to + ((from[1] === '7' && to[1] === '8') || (from[1] === '2' && to[1] === '1') ? 'q' : ''))
    select(null)
    setDrag(null)
  }

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button === 2) {
      const { square } = locate(event)
      if (!square) return
      event.preventDefault()
      pressStart.current = { x: event.clientX, y: event.clientY, wasSelected: false }
      setAnnotationGesture({ from: square, color: annotationColorFromEvent(event), active: false })
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }
    if (event.button !== 0) return
    setAnnotations({ arrows: [], squares: {} })
    if (!keyboardInteractive || promoting) return
    setKeyboard(false)
    const { x, y, square } = locate(event)
    if (!square) return

    if (premoveInteractive) {
      if (selected && selected !== square) {
        queuePremove(selected, square)
        return
      }
      const piece = bySquare.get(square)
      if (piece?.color !== premoveColor) {
        if (selected) select(null)
        return
      }
      pressStart.current = { x: event.clientX, y: event.clientY, wasSelected: selected === square }
      select(square)
      setDrag({ from: square, x, y, active: false })
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }

    if (selected && selected !== square && attempt(selected, square)) return
    if (!moves?.has(square)) {
      select(null)
      return
    }
    pressStart.current = {
      x: event.clientX,
      y: event.clientY,
      wasSelected: selected === square,
    }
    select(square)
    setDrag({ from: square, x, y, active: false })
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: React.PointerEvent) => {
    if (annotationGesture) {
      const travelled = Math.hypot(event.clientX - pressStart.current.x, event.clientY - pressStart.current.y)
      if (!annotationGesture.active && travelled < DRAG_THRESHOLD) return
      setAnnotationGesture({ ...annotationGesture, active: true })
      return
    }
    if (!drag) return
    const travelled = Math.hypot(
      event.clientX - pressStart.current.x,
      event.clientY - pressStart.current.y,
    )
    if (!drag.active && travelled < DRAG_THRESHOLD) return
    const { x, y } = locate(event)
    setDrag({ ...drag, x, y, active: true })
  }

  const onPointerUp = (event: React.PointerEvent) => {
    if (annotationGesture) {
      const { square } = locate(event)
      if (square) {
        if (annotationGesture.active && square !== annotationGesture.from) {
          setAnnotations((current) => ({
            ...current,
            arrows: [...current.arrows.filter((arrow) => !(arrow.from === annotationGesture.from && arrow.to === square)), {
              from: annotationGesture.from,
              to: square,
              tone: 'user',
              color: annotationGesture.color,
            }],
          }))
        } else {
          setAnnotations((current) => ({
            ...current,
            squares: { ...current.squares, [square]: annotationGesture.color },
          }))
        }
      }
      setAnnotationGesture(null)
      return
    }
    if (!drag) return
    setDrag(null)
    const { square } = locate(event)
    if (drag.active) {
      if (square && square !== drag.from) {
        if (premoveInteractive) queuePremove(drag.from, square)
        else attempt(drag.from, square)
      }
    } else if (premoveInteractive) {
      if (pressStart.current.wasSelected) select(null)
    } else if (pressStart.current.wasSelected) {
      select(null)
    }
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!keyboardInteractive) return
    if (event.key === 'Escape') {
      setPromotion(null)
      select(null)
      return
    }
    if (promoting) return
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    if (step[event.key]) {
      const { col, row } = toPosition(cursor, orientation)
      const [dc, dr] = step[event.key]
      const clamp = (n: number) => Math.max(0, Math.min(7, n))
      setCursor(
        toSquare({ col: clamp(col + dc), row: clamp(row + dr) }, orientation),
      )
    } else if (event.key === 'Enter' || event.key === ' ') {
      activate(cursor)
    } else {
      return
    }
    // Otherwise the page would also step through the game history.
    event.preventDefault()
    event.stopPropagation()
    setKeyboard(true)
  }

  const cursorPiece = bySquare.get(cursor)
  const cursorText = `${cursor}, ${
    cursorPiece
      ? `${text(cursorPiece.color === 'w' ? 'White' : 'Black')} ${text(PIECE_NAMES[cursorPiece.type])}`
      : text('empty')
  }${selected === cursor ? `, ${text('selected')}` : ''}${
    targets.some((t) => t.to === cursor) ? `, ${text('legal move')}` : ''
  }`

  return (
    <div
      ref={boardRef}
      data-board-theme={boardTheme}
      data-piece-style={pieceStyle}
      data-coordinates={settings.coordinates}
      data-animation={settings.moveAnimation}
      style={{ width: 'var(--board, 100%)' }}
      role={keyboardInteractive ? 'application' : 'img'}
      aria-label={
        keyboardInteractive
          ? language === 'ru' ? `${label}. Используйте стрелки для выбора клетки и Enter для выбора фигуры.` : `${label}. Use the arrow keys to move between squares and Enter to select.`
          : label
      }
      tabIndex={keyboardInteractive ? 0 : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { setDrag(null); setAnnotationGesture(null) }}
      onContextMenu={(event) => event.preventDefault()}
      // Focus stays put on mouse use, so the arrow keys keep stepping through moves.
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={onKeyDown}
      onFocus={() => setKeyboard(true)}
      onBlur={() => setKeyboard(false)}
      className={cn(
        'chess-board relative w-full aspect-square shrink-0 rounded-md shadow-[0_1.5rem_3rem_-1.25rem_rgb(0_0_0/0.65)] outline-none select-none',
        keyboardInteractive && 'touch-none',
      )}
    >
      <div className="absolute inset-0 grid grid-cols-8 grid-rows-8 rounded-md">
        {INDEXES.flatMap((row) =>
          INDEXES.map((col) => {
            const square = toSquare({ col, row }, orientation)
            const light = (col + row) % 2 === 0
            const target = targets.find((t) => t.to === square)
            const moved = settings.highlightLastMove && (lastMove?.from === square || lastMove?.to === square)
            const hinted = hintSquare === square
            return (
              <div
                key={square}
                className={cn(
                  'relative',
                  light ? 'bg-square-light' : 'bg-square-dark',
                  target
                    ? 'cursor-pointer'
                    : interactive && moves?.has(square) && 'cursor-grab',
                )}
              >
                {(moved || selected === square) && (
                  <span
                    className={cn(
                      'absolute inset-0 bg-(--square-moved)',
                      selected === square ? 'opacity-75' : 'opacity-50',
                    )}
                  />
                )}
                {hinted && (
                  <span className="absolute inset-0 z-[1] bg-amber-300/20 ring-4 ring-inset ring-amber-400/80" />
                )}
                {check === square && (
                  <span className="absolute inset-0 bg-[radial-gradient(circle,var(--blunder)_20%,transparent_78%)]" />
                )}
                {settings.coordinates !== 'off' && col === 0 && (
                  <span
                    aria-hidden
                    className={cn(
                      'coordinate-rank absolute top-0.5 left-1 text-[max(0.5rem,calc(var(--board)*0.019))] leading-tight font-bold',
                      light ? 'text-square-dark' : 'text-square-light',
                    )}
                  >
                    {square[1]}
                  </span>
                )}
                {settings.coordinates !== 'off' && row === 7 && (
                  <span
                    aria-hidden
                    className={cn(
                      'coordinate-file absolute right-1 bottom-0.5 text-[max(0.5rem,calc(var(--board)*0.019))] leading-tight font-bold',
                      light ? 'text-square-dark' : 'text-square-light',
                    )}
                  >
                    {square[0]}
                  </span>
                )}
                {target && settings.legalMoveStyle !== 'off' &&
                  (settings.legalMoveStyle === 'rings' || target.capture ? (
                    <span className="absolute inset-[4%] rounded-full border-[calc(var(--board)*0.011)] border-[#122024]/35" />
                  ) : (
                    <span className="absolute inset-[34%] rounded-full bg-[#122024]/35" />
                  ))}
                {keyboard && keyboardInteractive && cursor === square && (
                  <span className="absolute inset-0 border-[3px] border-[#122024] outline-2 -outline-offset-4 outline-white" />
                )}
              </div>
            )
          }),
        )}
      </div>

      {Object.entries(annotations.squares).map(([square, color]) => color ? (
        <span
          key={`annotation-square-${square}`}
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 z-[6] size-[12.5%] ring-4 ring-inset"
          style={{ transform: place(toPosition(square as Square, orientation)), backgroundColor: `${ANNOTATION_COLORS[color]}55`, '--tw-ring-color': ANNOTATION_COLORS[color] } as React.CSSProperties}
        />
      ) : null)}

      {pieces.map((piece) => {
        const dragged = drag?.active && drag.from === piece.square ? drag : null
        return (
          <img
            key={piece.id}
            src={pieceImage(piece.color, piece.type, pieceStyle)}
            alt=""
            draggable={false}
            className={cn(
              'piece pointer-events-none absolute top-0 left-0 size-[12.5%] p-[0.6%]',
              dragged && 'z-20 drop-shadow-lg',
            )}
            style={
              dragged
                ? {
                    transform: `translate(${dragged.x}px, ${dragged.y}px) scale(1.12)`,
                    transition: 'none',
                  }
                : { transform: place(toPosition(piece.square, orientation)) }
            }
          />
        )
      })}

      {(arrows.length > 0 || annotations.arrows.length > 0) && <Arrows arrows={[...arrows, ...annotations.arrows]} orientation={orientation} />}

      {premoveMove && (
        <>
          {([premoveMove.slice(0, 2), premoveMove.slice(2, 4)] as Square[]).map((square) => (
            <span key={`premove-${square}`} aria-hidden className="pointer-events-none absolute top-0 left-0 z-[7] size-[12.5%] bg-[#ef8b34]/35 ring-4 ring-inset ring-[#ef8b34]/90" style={{ transform: place(toPosition(square, orientation)) }} />
          ))}
        </>
      )}

      {badge && (
        <SquareBadge
          key={`${positionKey}-${badge.kind}`}
          kind={badge.kind}
          position={toPosition(badge.square, orientation)}
        />
      )}

      {promoting && (
        <PromotionPicker
          color={promoting.to[1] === '8' ? 'w' : 'b'}
          position={toPosition(promoting.to, orientation)}
          onPick={(type) => {
            setPromotion(null)
            commitMove(promoting.from + promoting.to + type)
          }}
          onCancel={() => setPromotion(null)}
          pieceStyle={pieceStyle}
          language={settings.language}
        />
      )}

      {pendingMove && (
        <div className="absolute inset-x-3 bottom-3 z-40 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-background/95 p-3 shadow-2xl backdrop-blur">
          <span className="text-xs font-semibold">{settings.language === 'ru' ? 'Подтвердить ход?' : 'Confirm move?'}</span>
          <div className="flex gap-2">
            <button type="button" className="rounded-md px-3 py-1.5 text-xs text-muted-foreground hover:bg-white/10" onClick={() => setPendingMove(null)}>
              {settings.language === 'ru' ? 'Отмена' : 'Cancel'}
            </button>
            <button type="button" className="rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground" onClick={() => { onMove?.(pendingMove); setPendingMove(null) }}>
              {settings.language === 'ru' ? 'Играть' : 'Play'}
            </button>
          </div>
        </div>
      )}

      {keyboardInteractive && (
        <span className="sr-only" aria-live="polite">
          {keyboard ? cursorText : ''}
        </span>
      )}
    </div>
  )
}

function SquareBadge({
  kind,
  position,
}: {
  kind: MoveClass
  position: Position
}) {
  return (
    <div
      className="pointer-events-none absolute top-0 left-0 z-10 size-[12.5%]"
      style={{ transform: place(position) }}
    >
      <MoveClassIcon
        kind={kind}
        className={cn(
          'badge-pop absolute size-[44%] drop-shadow-md',
          // Overhangs the corner, except where that would leave the board.
          position.col === 7 ? 'right-[2%]' : '-right-[16%]',
          position.row === 0 ? 'top-[2%]' : '-top-[16%]',
        )}
      />
    </div>
  )
}

function colorForArrow(tone: BoardArrow['tone'], color?: AnnotationColor): string {
  if (color) return ANNOTATION_COLORS[color]
  if (tone === 'user') return ANNOTATION_COLORS.green
  return tone === 'better' ? 'var(--best)' : '#f4f8f5'
}

function Arrows({
  arrows,
  orientation,
}: {
  arrows: BoardArrow[]
  orientation: Color
}) {
  return (
    <svg
      viewBox="0 0 8 8"
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10 size-full"
    >
      {arrows.map(({ from, to, tone, color }) => {
        const a = toPosition(from, orientation)
        const b = toPosition(to, orientation)
        const dx = b.col - a.col
        const dy = b.row - a.row
        const length = Math.hypot(dx, dy)
        const better = tone === 'better'
        const shaft = better ? 0.1 : 0.065
        const head = better ? 0.26 : 0.2
        const start = 0.3
        const neck = length - 0.12 - head * 1.35
        // Drawn pointing right from the origin square, then rotated into place.
        const points = [
          [start, -shaft],
          [neck, -shaft],
          [neck, -head],
          [length - 0.12, 0],
          [neck, head],
          [neck, shaft],
          [start, shaft],
        ]
        return (
          <polygon
            key={`${tone}${from}${to}`}
            points={points.map((p) => p.join(',')).join(' ')}
            transform={`translate(${a.col + 0.5} ${a.row + 0.5}) rotate(${
              (Math.atan2(dy, dx) * 180) / Math.PI
            })`}
            fill={colorForArrow(tone, color)}
            stroke="#10191c"
            strokeWidth={0.025}
            strokeLinejoin="round"
            opacity={better ? 0.92 : 0.7}
          />
        )
      })}
    </svg>
  )
}

function PromotionPicker({
  color,
  position,
  onPick,
  onCancel,
  pieceStyle,
  language,
}: {
  color: Color
  position: Position
  onPick: (type: PieceSymbol) => void
  onCancel: () => void
  pieceStyle: PieceStyle
  language: 'ru' | 'en'
}) {
  const fromTop = position.row === 0
  return (
    <div
      className="absolute inset-0 z-30 rounded-md bg-background/55"
      onPointerDown={(event) => {
        event.stopPropagation()
        onCancel()
      }}
    >
      <div
        role="dialog"
        aria-label={language === 'ru' ? 'Превратить пешку в' : 'Promote pawn to'}
        className={cn(
          'absolute flex w-[12.5%] flex-col overflow-hidden rounded-md bg-eval-white shadow-2xl',
          fromTop ? 'top-0' : 'bottom-0 flex-col-reverse',
        )}
        style={{ left: `${position.col * 12.5}%` }}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {PROMOTIONS.map((type, i) => (
          <button
            key={type}
            type="button"
            autoFocus={i === 0}
            aria-label={tr(language, PIECE_NAMES[type])}
            onClick={() => onPick(type)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') event.stopPropagation()
            }}
            className="aspect-square w-full p-[6%] outline-none hover:bg-(--square-moved)/60 focus-visible:bg-(--square-moved)/60"
          >
            <img src={pieceImage(color, type, pieceStyle)} alt="" className="size-full" />
          </button>
        ))}
      </div>
    </div>
  )
}
