import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, Navigate, createFileRoute } from '@tanstack/react-router'
import { Check, Copy, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { BoardSkeleton } from '@/components/game/board-skeleton'
import { ConfirmButton } from '@/components/game/confirm-button'
import { GameScreen } from '@/components/game/game-screen'
import { MessageCard } from '@/components/game/message-card'
import { Button } from '@/components/ui/button'
import { useGame } from '@/lib/game-model'
import { parseRoomCode, roomLink } from '@/lib/online/room'
import { OnlineSession, type OnlineStatus } from '@/lib/online/session'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'
import { getRatingForTimeControl } from '@/lib/player-profile'
import { playNoticeSound } from '@/lib/sounds'

export const Route = createFileRoute('/play/online')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { room?: string } => ({
    room: parseRoomCode(String(search.room ?? '')) ?? undefined,
  }),
  head: () => ({
    meta: [
      { title: 'Online game · Grandmaster Analyzer' },
      { name: 'robots', content: 'noindex' },
    ],
  }),
  pendingComponent: BoardSkeleton,
  component: OnlinePage,
})

function OnlinePage() {
  const { room } = Route.useSearch()
  if (!room) return <Navigate to="/" replace />
  return <OnlineGame key={room} code={room} />
}

function OnlineGame({ code }: { code: string }) {
  const [session] = useState(() => new OnlineSession(code))
  const online = useSyncExternalStore(session.subscribe, session.get)
  const game = useGame(session.model)
  const { name, language } = useSettings()
  const text = (value: string) => tr(language, value)

  useEffect(() => {
    session.start()
    return session.stop
  }, [session])

  const { status, error, myColor, opponentName, opponentRating, rated, draw, rematch, reaction } = online
  const connected = status === 'connected'

  // Someone waiting for a friend has probably switched to another tab.
  const needsAttention =
    connected && (draw === 'received' || rematch === 'received')
  const wasConnected = useRef(false)
  useEffect(() => {
    if ((connected && !wasConnected.current) || needsAttention)
      playNoticeSound()
    wasConnected.current = connected
  }, [connected, needsAttention])

  useEffect(() => {
    if (!reaction) return
    const timer = setTimeout(() => session.clearReaction(reaction.sequence), 3_000)
    return () => clearTimeout(timer)
  }, [session, reaction])

  const [met, setMet] = useState(false)
  if (connected && !met) setMet(true)

  if (!met && game.plies.length === 0) {
    if (status === 'failed')
      return (
        <MessageCard title={text('Couldn’t join this game')}>
          <p role="alert" className="text-sm text-muted-foreground">
            {error ? text(error) : text('Connection interrupted.')}
          </p>
          <div className="flex gap-2">
            <Button className="h-11 flex-1 font-bold" onClick={session.start}>
              {text('Reconnect')}
            </Button>
            <Button asChild variant="secondary" className="h-11 flex-1">
              <Link to="/">{text('Home')}</Link>
            </Button>
          </div>
        </MessageCard>
      )
    if (online.role === 'host')
      return (
        <InviteCard
          code={code}
          status={status}
          onReconnect={session.start}
          ready={status === 'waiting'}
          playsWhite={myColor === 'w'}
          error={error}
          language={language}
        />
      )
    const connectionStatus =
      status === 'starting'
        ? text('Connecting to the server…')
        : status === 'joining'
          ? text('Searching for your friend…')
          : text('Reconnecting…')

    return (
      <MessageCard title={`${language === 'ru' ? 'Подключение к партии' : 'Joining game'} ${code}`}>
        <p
          role="status"
          className="animate-pulse text-sm text-muted-foreground motion-reduce:animate-none"
        >
          {error ? text(error) : connectionStatus}
        </p>
        {status === 'reconnecting' && (
          <Button className="h-11 w-full font-bold" onClick={session.start}>
            {text('Reconnect')}
          </Button>
        )}
        <Button asChild variant="secondary" className="h-11 w-full">
          <Link to="/">{text('Cancel')}</Link>
        </Button>
      </MessageCard>
    )
  }

  const eloLabel = text('ELO')
  const me = { name: name || 'You', note: `${getRatingForTimeControl(session.clock.get().timeControl)} ${eloLabel}` }
  const opponent = {
    name: opponentName ?? text('Opponent'),
    note: connected ? (opponentRating === null ? undefined : `${opponentRating} ${eloLabel}`) : text('Disconnected'),
  }
  const reactionLabel = reaction ? text(({
    'good-move': 'Good move! 👏',
    blunder: 'Blunder! 😱',
    respect: 'Respect 🤝',
    clock: 'Time is ticking ⏱️',
  } as const)[reaction.id]) : undefined
  const playerInfo = (color: 'w' | 'b') => ({
    ...(color === myColor ? me : opponent),
    reaction: reaction?.color === color ? reactionLabel : undefined,
  })

  return (
    <GameScreen
      game={game}
      mode="online"
      title={language === 'ru' ? `Комната ${code}` : `Room ${code}`}
      players={{
        w: playerInfo('w'),
        b: playerInfo('b'),
      }}
      userColor={myColor}
      rated={rated}
      ratingOpponent={opponentRating}
      clock={session.clock}
      clockManagedExternally
      onTimeout={session.timeout}
      onAddTime={session.addTime}
      canMove={connected && game.turn === myColor}
      onMove={(uci) => session.play(uci)}
      notice={
        !connected ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-inaccuracy/50 bg-inaccuracy/10 px-3 py-2">
            <p role="status" className="min-w-0 flex-1 text-xs">
              {error
                ? text(error)
                : text(
                    status === 'starting'
                      ? 'Connecting to the server…'
                      : status === 'joining'
                        ? 'Searching for your friend…'
                        : status === 'reconnecting'
                          ? 'Reconnecting…'
                          : 'Connection interrupted.',
                  )}
            </p>
            <Button size="sm" className="h-8" onClick={session.start}>
              {text('Reconnect')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <p
              role="status"
              className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"
            >
              <span className="size-1.5 rounded-full bg-current" />
              {text('Connected!')}
            </p>
            {draw === 'received' && (
              <div
                role="alert"
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-white/10 px-3 py-2 text-sm font-semibold"
              >
                <span className="mr-auto">{text('Your opponent offers a draw')}</span>
                <Button size="sm" onClick={() => session.offerDraw()}>
                  {text('Accept')}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => session.declineDraw()}
                >
                  {text('Decline')}
                </Button>
              </div>
            )}
          </div>
        )
      }
      actions={
        <>
          {!game.result && connected && (
            <div className="mb-1 flex w-full flex-wrap gap-1.5" aria-label={text('Quick reactions')}>
              {([
                ['good-move', 'Good move! 👏'],
                ['blunder', 'Blunder! 😱'],
                ['respect', 'Respect 🤝'],
                ['clock', 'Time is ticking ⏱️'],
              ] as const).map(([id, label]) => (
                <Button key={id} type="button" size="sm" variant="ghost" className="h-8 px-2 text-[0.68rem]" onClick={() => session.sendReaction(id)}>
                  {text(label)}
                </Button>
              ))}
            </div>
          )}
          <Button
            variant="secondary"
            className="h-10 flex-1"
            disabled={
              !connected || draw !== 'none' || game.plies.length < 2
            }
            onClick={() => session.offerDraw()}
          >
            {draw === 'sent' ? text('Draw offered') : text('Offer draw')}
          </Button>
          <ConfirmButton
            variant="secondary"
            className="h-10 flex-1"
            disabled={!connected}
            confirmLabel={text('Resign?')}
            onConfirm={() => session.resign()}
          >
            {text('Resign')}
          </ConfirmButton>
          {!connected && (
            <Button asChild variant="secondary" className="h-10 flex-1">
              <Link to="/">{text('Leave')}</Link>
            </Button>
          )}
        </>
      }
      resultActions={
        <>
          <Button
            variant="secondary"
            className="h-11"
            disabled={!connected || rematch === 'sent'}
            onClick={() => session.requestRematch()}
          >
            {rematch === 'received'
              ? text('Accept rematch')
              : rematch === 'sent'
                ? text('Rematch offered')
                : text('Rematch')}
          </Button>
          <Button asChild variant="ghost" className="h-11">
            <Link to="/">{text('Home')}</Link>
          </Button>
        </>
      }
    />
  )
}

function InviteCard({
  code,
  status,
  onReconnect,
  ready,
  playsWhite,
  error,
  language,
}: {
  code: string
  status: OnlineStatus
  onReconnect: () => void
  ready: boolean
  playsWhite: boolean
  error: string | null
  language: 'ru' | 'en'
}) {
  const text = (value: string) => tr(language, value)
  const [copied, setCopied] = useState(false)
  const link = roomLink(code)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error(language === 'ru' ? 'Копирование запрещено браузером. Выделите ссылку и скопируйте её вручную.' : 'Copying was blocked. Select the link and copy it yourself.')
    }
  }

  const share = () =>
    navigator
      .share({ title: 'Play chess with me', url: link })
      // Closing the share sheet rejects too, and needs no message.
      .catch(() => undefined)

  return (
    <MessageCard title={text('Invite your friend')}>
      <p className="text-sm text-muted-foreground">
        {language === 'ru' ? 'Друг может открыть ссылку или ввести код на главной странице. Вы играете за ' : 'They open the link, or type the code on the home page. You play '}
        {text(playsWhite ? 'White' : 'Black')}.
      </p>
      <p
        aria-label={`Room code ${code.split('').join(' ')}`}
        className="rounded-xl bg-eval-black py-5 text-center font-mono text-3xl font-bold tracking-[0.2em] text-eval-white ring-1 ring-white/10 select-all sm:text-4xl"
      >
        {code}
      </p>
      <p className="truncate rounded-lg border bg-white/5 px-3 py-2.5 text-sm select-all">
        {link}
      </p>
      <div className="flex gap-2">
        <Button
          className="h-11 flex-1 font-bold"
          onClick={() => void copy()}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? text('Copied') : text('Copy link')}
        </Button>
        {'share' in navigator && (
          <Button
            variant="secondary"
            className="h-11 flex-1"
            onClick={() => void share()}
          >
            <Share2 /> {text('Share')}
          </Button>
        )}
      </div>
      <p
        role="status"
        className="animate-pulse text-sm text-muted-foreground motion-reduce:animate-none"
      >
        {error
          ? text(error)
          : status === 'starting'
            ? text('Connecting to the server…')
            : ready
              ? text('Searching for your friend…')
              : text('Reconnecting…')}
      </p>
      {status === 'reconnecting' && (
        <Button className="h-10 w-full font-bold" onClick={onReconnect}>
          {text('Reconnect')}
        </Button>
      )}
      <Button asChild variant="ghost" className="h-10 w-full">
        <Link to="/">{text('Cancel')}</Link>
      </Button>
    </MessageCard>
  )
}
