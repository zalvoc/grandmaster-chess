import type { DataConnection, Peer } from 'peerjs'
import type { Color } from '@/lib/chess/types'
import { GameModel } from '@/lib/game-model'
import { getSettings } from '@/lib/settings'
import {
  addClockTime,
  clockRemaining,
  initialClock,
  settleClock,
  switchClock,
} from '@/lib/time-control'
import type { ClockSnapshot } from '@/lib/time-control'
import type { PeerMessage } from './protocol'
import { parseMessage } from './protocol'
import type { AgreedResult, Seat } from './room'
import { createSeat, hostPeerId, loadSeat, saveSeat } from './room'

const PING_EVERY = 3_000
/** Silence longer than this counts as a lost connection. */
const SILENCE_LIMIT = 15_000
const CONNECT_TIMEOUT = 12_000
const RETRY_DELAY = 3_000
const MAX_JOIN_ATTEMPTS = 5
const CLOCK_TICK_MS = 200
const CLOCK_BROADCAST_MS = 1_000

export type OnlineStatus =
  /** Reaching the matchmaking service. */
  | 'starting'
  /** Host only: the room is open and nobody has joined. */
  | 'waiting'
  /** Guest only: contacting the host. */
  | 'joining'
  | 'connected'
  | 'reconnecting'
  | 'failed'

export type Offer = 'none' | 'sent' | 'received'

export type OnlineState = {
  role: Seat['role']
  status: OnlineStatus
  error: string | null
  myColor: Color
  opponentName: string | null
  draw: Offer
  rematch: Offer
  clock: ClockSnapshot
}

const otherColor = (color: Color): Color => (color === 'w' ? 'b' : 'w')

/**
 * One player's end of a peer-to-peer game. The host claims a peer id derived
 * from the room code; the guest dials it. Moves then travel directly between
 * the browsers, and PeerJS's public service is only used for the introduction.
 */
export class OnlineSession {
  readonly model: GameModel
  private readonly code: string
  private seat: Seat
  private state: OnlineState
  private clock: ClockSnapshot
  private listeners = new Set<() => void>()

  private peer: Peer | null = null
  private connection: DataConnection | null = null
  private guestId: string | null = null
  private lastHeard = 0
  private joinAttempts = 0
  private hasPlayed = false
  private heartbeat: ReturnType<typeof setInterval> | undefined
  private clockTimer: ReturnType<typeof setInterval> | undefined
  private lastClockBroadcast = 0
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private connectTimer: ReturnType<typeof setTimeout> | undefined
  /** Bumped on every start and stop, so late callbacks from an old run are ignored. */
  private run = 0

  constructor(code: string) {
    this.code = code
    this.seat = loadSeat(code) ?? createSeat('guest', 'w')
    this.clock = this.seat.clock ?? initialClock(this.seat.timeControl, 'w')
    this.model = new GameModel(
      this.seat.moves,
      this.seat.gameId,
      this.seat.result,
    )
    this.hasPlayed = this.seat.moves.length > 0
    this.state = {
      role: this.seat.role,
      status: 'starting',
      error: null,
      myColor: this.myColor(),
      opponentName: null,
      draw: 'none',
      rematch: 'none',
      clock: this.clock,
    }
    this.model.subscribe(() => {
      if (this.model.get().result && this.clock.activeColor) {
        this.setClock({ ...settleClock(this.clock), activeColor: null })
      } else {
        this.persist()
      }
    })
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  get = () => this.state

  start = () => {
    this.stop()
    this.joinAttempts = 0
    this.persist()
    this.update({ status: 'starting', error: null })
    void this.openPeer(this.run)
    this.heartbeat = setInterval(() => this.checkConnection(), PING_EVERY)
    this.clockTimer = setInterval(() => this.tickClock(), CLOCK_TICK_MS)
  }

  stop = () => {
    this.run++
    clearInterval(this.heartbeat)
    clearInterval(this.clockTimer)
    clearTimeout(this.retryTimer)
    clearTimeout(this.connectTimer)
    this.connection = null
    this.peer?.destroy()
    this.peer = null
  }

  /** Plays a move for this side. Refused while the opponent is unreachable. */
  play(uci: string): boolean {
    const { turn, plies } = this.model.get()
    if (this.state.status !== 'connected' || turn !== this.state.myColor)
      return false

    const now = Date.now()
    const settled = settleClock(this.clock, now)
    if (
      this.seat.role === 'host' &&
      settled.activeColor === turn &&
      clockRemaining(settled, turn, now) === 0
    ) {
      this.setClock({ ...settled, activeColor: null })
      this.model.timeout(turn)
      this.sendSync()
      return false
    }

    if (!this.model.play(uci)) return false
    this.setClock(
      switchClock(
        settled,
        this.model.get().result ? null : this.model.get().turn,
        now,
      ),
    )
    this.send({ t: 'move', ply: plies.length, uci })
    if (this.seat.role === 'host') this.send({ t: 'clock', clock: this.clock })
    if (this.state.draw === 'received') this.send({ t: 'draw-decline' })
    this.update({ draw: 'none' })
    return true
  }

  /** Adds fifteen seconds to the opponent's clock (the host applies the update). */
  addOpponentTime() {
    if (this.model.get().result || this.clock.timeControl === 'unlimited') return
    if (this.seat.role === 'host') {
      this.tickClock()
      if (this.model.get().result) return
      this.setClock(addClockTime(this.clock, otherColor(this.state.myColor), 15))
      this.send({ t: 'clock', clock: this.clock })
    } else {
      this.send({ t: 'bonus' })
    }
  }

  resign() {
    if (this.state.status !== 'connected') return
    this.model.resign(this.state.myColor)
    this.send({ t: 'resign' })
  }

  /** Offers a draw, or accepts the one on the table. */
  offerDraw() {
    if (this.state.draw === 'received') {
      this.model.agreeDraw()
      this.send({ t: 'draw-accept' })
      this.update({ draw: 'none' })
    } else if (this.state.draw === 'none') {
      this.send({ t: 'draw-offer' })
      this.update({ draw: 'sent' })
    }
  }

  declineDraw() {
    this.send({ t: 'draw-decline' })
    this.update({ draw: 'none' })
  }

  /** Asks for another game, or accepts the opponent's request. */
  requestRematch() {
    if (this.state.rematch === 'sent') return
    const accepting = this.state.rematch === 'received'
    this.update({ rematch: 'sent' })
    if (accepting && this.seat.role === 'host') this.startRematch()
    else this.send({ t: 'rematch' })
  }

  private myColor(): Color {
    return this.seat.role === 'host'
      ? this.seat.hostColor
      : otherColor(this.seat.hostColor)
  }

  private setClock(clock: ClockSnapshot, persist = true) {
    this.clock = clock
    this.seat = { ...this.seat, timeControl: clock.timeControl, clock }
    this.update({ clock })
    if (persist) this.persist()
  }

  private tickClock() {
    if (
      this.seat.role !== 'host' ||
      this.model.get().result ||
      this.clock.timeControl === 'unlimited' ||
      !this.clock.activeColor
    ) return

    const now = Date.now()
    const settled = settleClock(this.clock, now)
    const active = settled.activeColor
    this.setClock(settled, false)
    if (active && clockRemaining(settled, active, now) === 0) {
      this.setClock({ ...settled, activeColor: null })
      this.model.timeout(active)
      this.sendSync()
      return
    }
    if (now - this.lastClockBroadcast >= CLOCK_BROADCAST_MS) {
      this.lastClockBroadcast = now
      this.persist()
      this.send({ t: 'clock', clock: this.clock })
    }
  }

  private update(patch: Partial<OnlineState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }

  private persist() {
    this.seat = {
      ...this.seat,
      gameId: this.model.get().id,
      moves: this.model.moves,
      result: this.agreedResult(),
      timeControl: this.seat.timeControl,
      clock: this.clock,
    }
    saveSeat(this.code, this.seat)
  }

  private fail(error: string) {
    this.stop()
    this.update({ status: 'failed', error })
  }

  private retry(run: number, action: () => void) {
    clearTimeout(this.retryTimer)
    this.retryTimer = setTimeout(() => {
      if (run === this.run) action()
    }, RETRY_DELAY)
  }

  // --- Matchmaking -------------------------------------------------------

  private async openPeer(run: number) {
    const { Peer } = await import('peerjs')
    if (run !== this.run) return
    this.peer?.destroy()
    const peer =
      this.seat.role === 'host' ? new Peer(hostPeerId(this.code)) : new Peer()
    this.peer = peer
    const live = () => run === this.run && peer === this.peer

    peer.on('open', () => {
      if (!live() || this.connection?.open) return
      if (this.seat.role === 'guest') this.dial(run)
      else
        this.update({
          status: this.hasPlayed ? 'reconnecting' : 'waiting',
          error: null,
        })
    })

    peer.on('connection', (connection) => {
      if (live()) this.receiveGuest(connection, run)
    })

    // Only the introduction service dropped; a game in progress keeps running.
    peer.on('disconnected', () => {
      if (live() && !peer.destroyed)
        this.retry(run, () => {
          if (live() && !peer.destroyed && peer.disconnected) peer.reconnect()
        })
    })

    peer.on('error', (error) => {
      if (!live()) return
      switch (error.type) {
        case 'browser-incompatible':
          this.fail('This browser doesn’t support peer-to-peer games.')
          return
        case 'peer-unavailable':
          this.joinFailed(
            run,
            `No open game was found for ${this.code}. Check the code, and ask your friend to keep their game page open.`,
          )
          return
        case 'unavailable-id':
          // After a refresh the service can hold our old id for a little while.
          this.retry(run, () => void this.openPeer(run))
          return
        case 'webrtc':
          return
        default:
          if (this.connection?.open) return
          this.update({
            error: 'The matchmaking service isn’t responding. Trying again…',
          })
          this.retry(run, () => void this.openPeer(run))
      }
    })
  }

  private dial(run: number) {
    if (!this.peer || run !== this.run) return
    this.update({ status: this.hasPlayed ? 'reconnecting' : 'joining' })
    const connection = this.peer.connect(hostPeerId(this.code), {
      reliable: true,
      serialization: 'json',
    })
    clearTimeout(this.connectTimer)
    this.connectTimer = setTimeout(() => {
      if (run !== this.run || connection.open) return
      connection.close()
      this.joinFailed(
        run,
        'Your friend’s game was found, but a direct connection couldn’t be made. A strict firewall or VPN on either side can block it; try another network.',
      )
    }, CONNECT_TIMEOUT)

    connection.on('open', () => {
      if (run !== this.run) return
      clearTimeout(this.connectTimer)
      this.connection = connection
      this.lastHeard = Date.now()
      this.send({
        t: 'hello',
        clientId: this.seat.clientId,
        name: getSettings().name,
      })
    })
    this.listen(connection, run)
  }

  private joinFailed(run: number, error: string) {
    clearTimeout(this.connectTimer)
    this.joinAttempts++
    // Mid-game the host is probably refreshing, so keep trying for as long as it takes.
    if (!this.hasPlayed && this.joinAttempts >= MAX_JOIN_ATTEMPTS) {
      this.fail(error)
      return
    }
    this.retry(run, () => {
      if (this.peer?.open) this.dial(run)
      else void this.openPeer(run)
    })
  }

  private receiveGuest(connection: DataConnection, run: number) {
    const onHello = (data: unknown) => {
      const message = parseMessage(data)
      if (run !== this.run || message?.t !== 'hello') return
      connection.off('data', onHello)
      const seatTaken =
        this.connection?.open &&
        this.guestId !== message.clientId &&
        Date.now() - this.lastHeard < SILENCE_LIMIT
      if (seatTaken) {
        void connection.send({ t: 'full' } satisfies PeerMessage)
        setTimeout(() => connection.close(), 1000)
        return
      }
      const previous = this.connection
      this.connection = connection
      previous?.close()
      this.guestId = message.clientId
      this.lastHeard = Date.now()
      this.listen(connection, run)
      this.connected(message.name)
      this.sendSync()
    }
    connection.on('data', onHello)
  }

  // --- Connection --------------------------------------------------------

  private listen(connection: DataConnection, run: number) {
    const live = () => run === this.run && connection === this.connection
    connection.on('data', (data) => {
      if (!live()) return
      this.lastHeard = Date.now()
      const message = parseMessage(data)
      if (message) this.receive(message)
    })
    connection.on('close', () => {
      if (live()) this.connectionLost()
    })
  }

  private connected(opponentName: string) {
    this.hasPlayed = true
    if (this.seat.role === 'host' && !this.model.get().result) {
      const now = Date.now()
      const settled = settleClock(this.clock, now)
      this.setClock(
        settled.activeColor || settled.timeControl === 'unlimited'
          ? settled
          : switchClock(settled, this.model.get().turn, now),
      )
    }
    this.joinAttempts = 0
    this.update({
      status: 'connected',
      error: null,
      opponentName: opponentName.trim() || null,
    })
  }

  private checkConnection() {
    if (!this.connection) return
    if (Date.now() - this.lastHeard > SILENCE_LIMIT) {
      const stale = this.connection
      this.connectionLost()
      stale.close()
    } else {
      this.send({ t: 'ping' })
    }
  }

  private connectionLost() {
    this.connection = null
    this.update({ status: 'reconnecting', draw: 'none', rematch: 'none' })
    if (this.seat.role !== 'guest') return
    const run = this.run
    this.retry(run, () => {
      if (this.peer?.open) this.dial(run)
      else void this.openPeer(run)
    })
  }

  private send(message: PeerMessage) {
    if (this.connection?.open) void this.connection.send(message)
  }

  private agreedResult(): AgreedResult | null {
    const { result } = this.model.get()
    return result &&
      (result.reason === 'resignation' ||
        result.reason === 'agreement' ||
        result.reason === 'timeout')
      ? { winner: result.winner, reason: result.reason }
      : null
  }

  private sendSync() {
    const now = Date.now()
    this.setClock(settleClock(this.clock, now))
    this.send({
      t: 'sync',
      gameId: this.model.get().id,
      hostColor: this.seat.hostColor,
      hostName: getSettings().name,
      moves: this.model.moves,
      result: this.agreedResult(),
      clock: this.clock,
    })
  }

  private resync() {
    if (this.seat.role === 'host') this.sendSync()
    else
      this.send({
        t: 'hello',
        clientId: this.seat.clientId,
        name: getSettings().name,
      })
  }

  private startRematch() {
    this.seat = { ...this.seat, hostColor: otherColor(this.seat.hostColor) }
    this.model.reset()
    this.setClock(initialClock(this.seat.timeControl, 'w'))
    this.update({ myColor: this.myColor(), rematch: 'none', draw: 'none' })
    this.sendSync()
  }

  private receive(message: PeerMessage) {
    const isHost = this.seat.role === 'host'
    switch (message.t) {
      case 'hello':
        if (isHost) this.sendSync()
        return
      case 'sync':
        if (isHost) return
        this.seat = {
          ...this.seat,
          hostColor: message.hostColor,
          timeControl: message.clock.timeControl,
          clock: message.clock,
        }
        this.clock = message.clock
        this.model.reset(message.moves, message.gameId, message.result)
        this.connected(message.hostName)
        this.update({
          myColor: this.myColor(),
          draw: 'none',
          rematch: 'none',
          clock: this.clock,
        })
        return
      case 'move': {
        const { plies, turn } = this.model.get()
        const theirTurn = turn !== this.state.myColor
        const now = Date.now()
        const settled = settleClock(this.clock, now)
        if (
          theirTurn &&
          message.ply === plies.length &&
          !(isHost && settled.activeColor === turn && clockRemaining(settled, turn, now) === 0) &&
          this.model.play(message.uci)
        ) {
          this.setClock(
            switchClock(
              settled,
              this.model.get().result ? null : this.model.get().turn,
              now,
            ),
          )
          this.update({ draw: 'none' })
          if (isHost) this.send({ t: 'clock', clock: this.clock })
        } else if (isHost && settled.activeColor === turn && clockRemaining(settled, turn, now) === 0) {
          this.setClock({ ...settled, activeColor: null })
          this.model.timeout(turn)
          this.sendSync()
        } else this.resync()
        return
      }
      case 'resign':
        this.model.resign(otherColor(this.state.myColor))
        return
      case 'draw-offer':
        if (!this.model.get().result) this.update({ draw: 'received' })
        return
      case 'draw-accept':
        if (this.state.draw !== 'sent') return
        this.model.agreeDraw()
        this.update({ draw: 'none' })
        return
      case 'draw-decline':
        this.update({ draw: 'none' })
        return
      case 'rematch':
        if (!this.model.get().result) return
        if (isHost && this.state.rematch === 'sent') this.startRematch()
        else if (this.state.rematch !== 'sent')
          this.update({ rematch: 'received' })
        return
      case 'full':
        if (!isHost)
          this.fail('Two players are already in this game. Start a new one.')
        return
      case 'clock':
        if (!isHost) this.setClock(message.clock)
        return
      case 'bonus':
        if (isHost && !this.model.get().result && this.clock.timeControl !== 'unlimited') {
          this.tickClock()
          if (!this.model.get().result) {
            this.setClock(addClockTime(this.clock, this.state.myColor, 15))
            this.send({ t: 'clock', clock: this.clock })
          }
        }
        return
      case 'ping':
        return
    }
  }
}
