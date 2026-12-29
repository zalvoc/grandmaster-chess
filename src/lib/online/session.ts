import type { DataConnection, Peer } from 'peerjs'
import type { Color } from '@/lib/chess/types'
import { GameModel } from '@/lib/game-model'
import { GameClock } from '@/lib/chess/clock'
import { getSettings } from '@/lib/settings'
import { getPeerRatings, getRatingForTimeControl } from '@/lib/player-profile'
import type { PeerMessage } from './protocol'
import { parseMessage } from './protocol'
import type { AgreedResult, Seat } from './room'
import { createSeat, hostPeerId, loadSeat, saveSeat } from './room'

const PING_EVERY = 3_000
/** Silence longer than this counts as a lost connection. */
const SILENCE_LIMIT = 15_000
const CONNECT_TIMEOUT = 12_000
const RETRY_DELAY = 2_000
const MAX_RETRIES = 3 // Retries after the initial connection attempt.

/** Public STUN endpoints help WebRTC discover direct routes across NATs. */
const PEER_OPTIONS = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' },
      // PeerJS's public TURN relays provide a fallback for restrictive NATs.
      {
        urls: [
          'turn:eu-0.turn.peerjs.com:3478',
          'turn:us-0.turn.peerjs.com:3478',
        ],
        username: 'peerjs',
        credential: 'peerjsp',
      },
    ] satisfies RTCIceServer[],
    sdpSemantics: 'unified-plan' as const,
  },
}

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
export type QuickReactionId = 'good-move' | 'blunder' | 'respect' | 'clock'
export type OnlineReaction = { id: QuickReactionId; color: Color; sequence: number }

export type OnlineState = {
  role: Seat['role']
  status: OnlineStatus
  error: string | null
  myColor: Color
  opponentName: string | null
  opponentRating: number | null
  rated: boolean
  draw: Offer
  rematch: Offer
  reaction: OnlineReaction | null
}

const otherColor = (color: Color): Color => (color === 'w' ? 'b' : 'w')

/**
 * One player's end of a peer-to-peer game. The host claims a peer id derived
 * from the room code; the guest dials it. Moves then travel directly between
 * the browsers, and PeerJS's public service is only used for the introduction.
 */
export class OnlineSession {
  readonly model: GameModel
  readonly clock: GameClock
  private readonly code: string
  private seat: Seat
  private state: OnlineState
  private listeners = new Set<() => void>()

  private peer: Peer | null = null
  private connection: DataConnection | null = null
  private guestId: string | null = null
  private lastHeard = 0
  private retryAttempts = 0
  private hasPlayed = false
  private heartbeat: ReturnType<typeof setInterval> | undefined
  private clockPulse: ReturnType<typeof setInterval> | undefined
  private lastClockSent = 0
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private connectTimer: ReturnType<typeof setTimeout> | undefined
  /** Bumped on every start and stop, so late callbacks from an old run are ignored. */
  private run = 0
  private reactionSequence = 0

  constructor(code: string) {
    this.code = code
    this.seat = loadSeat(code) ?? createSeat('guest', 'w')
    this.clock = new GameClock(this.seat.timeControl, null, this.seat.clock)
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
      opponentRating: null,
      rated: this.seat.rated,
      draw: 'none',
      rematch: 'none',
      reaction: null,
    }
    this.model.subscribe(() => this.persist())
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
    this.retryAttempts = 0
    this.persist()
    this.update({ status: 'starting', error: null })
    void this.openPeer(this.run)
    this.heartbeat = setInterval(() => this.checkConnection(), PING_EVERY)
    this.clockPulse = setInterval(() => this.pulseClock(), 100)
  }

  stop = () => {
    this.run++
    clearInterval(this.heartbeat)
    clearInterval(this.clockPulse)
    clearTimeout(this.retryTimer)
    clearTimeout(this.connectTimer)
    this.retryTimer = undefined
    this.connectTimer = undefined
    this.connection = null
    this.peer?.destroy()
    this.peer = null
  }

  /** Plays a move for this side. Refused while the opponent is unreachable. */
  play(uci: string): boolean {
    const { turn, plies } = this.model.get()
    if (this.state.status !== 'connected' || turn !== this.state.myColor)
      return false
    const flagged = this.clock.tick()
    if (flagged) {
      this.timeout(flagged)
      return false
    }
    if (!this.model.play(uci)) return false
    this.clock.switchTurn(this.model.get().turn)
    this.send({ t: 'move', ply: plies.length, uci })
    this.sendClock()
    if (this.state.draw !== 'none') this.send({ t: 'draw-decline' })
    this.update({ draw: 'none' })
    return true
  }

  resign() {
    if (this.state.status !== 'connected') return
    this.model.resign(this.state.myColor)
    this.clock.pause()
    this.send({ t: 'resign' })
    if (this.seat.role === 'host') this.sendSync()
  }

  /** The online host is authoritative when a clock reaches zero. */
  timeout = (color: Color) => {
    if (this.seat.role !== 'host' || this.model.get().result) return
    if (this.clock.get().flagged !== color) return
    this.model.timeout(color)
    this.sendSync()
  }

  /** Adds fifteen seconds to the opponent's clock, preserving host authority. */
  addTime = (color: Color) => {
    if (this.state.status !== 'connected') return
    if (color !== otherColor(this.state.myColor)) return
    if (this.seat.role === 'host') {
      this.clock.addTime(color, 15_000)
      this.sendClock()
      this.persist()
    } else {
      this.send({ t: 'add-time', by: this.state.myColor })
    }
  }

  /** Sends a small, translated-by-id reaction through the peer data channel. */
  sendReaction(id: QuickReactionId) {
    if (this.state.status !== 'connected' || this.model.get().result) return
    this.update({ reaction: { id, color: this.state.myColor, sequence: ++this.reactionSequence } })
    this.send({ t: 'reaction', id })
  }

  clearReaction(sequence: number) {
    if (this.state.reaction?.sequence === sequence) this.update({ reaction: null })
  }

  /** Offers a draw, or accepts the one on the table. */
  offerDraw() {
    if (this.state.draw === 'received') {
      this.model.agreeDraw()
      this.clock.pause()
      this.send({ t: 'draw-accept' })
      this.update({ draw: 'none' })
      if (this.seat.role === 'host') this.sendSync()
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
      timeControl: this.clock.get().timeControl,
      clock: this.clock.get(),
    }
    saveSeat(this.code, this.seat)
  }

  private fail(error: string) {
    this.stop()
    this.update({ status: 'failed', error })
  }

  private retry(
    run: number,
    action: () => void,
    failureMessage = 'Could not reconnect after 3 attempts. Select Reconnect to try again.',
  ) {
    if (run !== this.run || this.retryTimer) return
    if (this.retryAttempts >= MAX_RETRIES) {
      // A lost signalling socket does not necessarily mean the direct data
      // channel is gone. Keep an already-live game usable in that case.
      if (this.connection?.open) return
      this.fail(failureMessage)
      return
    }

    this.retryAttempts += 1
    this.update({
      status: this.connection?.open ? 'connected' : 'reconnecting',
      error: null,
    })
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined
      if (run === this.run) action()
    }, RETRY_DELAY)
  }

  // --- Matchmaking -------------------------------------------------------

  private async openPeer(run: number) {
    const { Peer } = await import('peerjs')
    if (run !== this.run) return
    this.peer?.destroy()
    const peer =
      this.seat.role === 'host'
        ? new Peer(hostPeerId(this.code), PEER_OPTIONS)
        : new Peer(PEER_OPTIONS)
    this.peer = peer
    const live = () => run === this.run && peer === this.peer

    // A signalling connection can stall without emitting an error. Bound it
    // so the normal retry policy can recover instead of leaving a spinner up.
    clearTimeout(this.connectTimer)
    this.connectTimer = setTimeout(() => {
      if (!live()) return
      peer.destroy()
      this.connectTimer = undefined
      this.retry(run, () => void this.openPeer(run))
    }, CONNECT_TIMEOUT)

    peer.on('open', () => {
      if (!live()) return
      clearTimeout(this.connectTimer)
      this.connectTimer = undefined
      if (this.connection?.open) {
        this.connected(this.state.opponentName ?? 'Opponent', this.state.opponentRating)
        return
      }
      if (this.seat.role === 'guest') this.dial(run)
      else {
        this.retryAttempts = 0
        this.update({
          status: this.hasPlayed ? 'reconnecting' : 'waiting',
          error: null,
        })
      }
    })

    peer.on('connection', (connection) => {
      if (live()) this.receiveGuest(connection, run)
    })

    // Only the introduction service dropped; a game in progress keeps running.
    peer.on('disconnected', () => {
      if (live() && !peer.destroyed)
        this.retry(run, () => {
          if (!live() || peer.destroyed || !peer.disconnected) return
          peer.reconnect()
          clearTimeout(this.connectTimer)
          const reconnectTimer = setTimeout(() => {
            if (!live() || this.connectTimer !== reconnectTimer) return
            peer.destroy()
            this.connectTimer = undefined
            this.retry(run, () => void this.openPeer(run))
          }, CONNECT_TIMEOUT)
          this.connectTimer = reconnectTimer
        })
    })

    peer.on('error', (error) => {
      if (!live()) return
      clearTimeout(this.connectTimer)
      this.connectTimer = undefined
      switch (error.type) {
        case 'browser-incompatible':
          this.fail('This browser doesn’t support peer-to-peer games.')
          return
        case 'peer-unavailable':
          this.joinFailed(
            run,
            'No open game was found for this room. Ask your friend to keep their game page open.',
          )
          return
        case 'unavailable-id':
          // After a refresh the service can hold our old id for a little while.
          this.retry(run, () => void this.openPeer(run))
          return
        case 'webrtc':
          if (!this.connection?.open)
            this.retry(
              run,
              () => {
                if (this.peer?.open) this.dial(run)
                else void this.openPeer(run)
              },
              'A direct WebRTC connection could not be established. Check your network or VPN.',
            )
          return
        default:
          if (this.connection?.open) return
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
      this.connectTimer = undefined
      connection.close()
      this.joinFailed(
        run,
        'Your friend’s game was found, but a direct connection could not be made. A firewall or VPN may be blocking WebRTC.',
      )
    }, CONNECT_TIMEOUT)

    connection.on('open', () => {
      if (run !== this.run) return
      clearTimeout(this.connectTimer)
      this.connectTimer = undefined
      this.connection = connection
      this.lastHeard = Date.now()
      this.send({
        t: 'hello',
        clientId: this.seat.clientId,
        name: getSettings().name || 'Player',
        ratings: getPeerRatings(),
      })
    })
    this.listen(connection, run)
  }

  private joinFailed(run: number, error: string) {
    clearTimeout(this.connectTimer)
    this.connectTimer = undefined
    this.retry(
      run,
      () => {
        if (this.peer?.open) this.dial(run)
        else void this.openPeer(run)
      },
      error,
    )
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
      const opponentRating = message.ratings?.[this.seat.timeControl === 'bullet' ? 'bullet' : this.seat.timeControl === 'blitz' ? 'blitz' : this.seat.timeControl === 'rapid' ? 'rapid' : 'classical'] ?? 800
      this.connected(message.name, opponentRating)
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

  private connected(opponentName: string, opponentRating: number | null = this.state.opponentRating) {
    this.hasPlayed = true
    if (
      this.seat.role === 'host' &&
      !this.model.get().result &&
      !this.clock.get().active &&
      !this.clock.get().flagged
    )
      this.clock.start(this.model.get().turn)
    this.retryAttempts = 0
    this.update({
      status: 'connected',
      error: null,
      opponentName: opponentName.trim() || null,
      opponentRating,
      rated: this.seat.rated,
    })
  }

  private pulseClock() {
    const flagged = this.clock.tick()
    if (flagged && this.seat.role === 'host') this.timeout(flagged)
    if (
      this.seat.role === 'host' &&
      this.state.status === 'connected' &&
      Date.now() - this.lastClockSent >= 1_000
    ) {
      this.sendClock()
      this.persist()
    }
  }

  private sendClock() {
    if (this.seat.role !== 'host') return
    this.lastClockSent = Date.now()
    this.send({ t: 'clock', snapshot: this.clock.get() })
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
    this.retryAttempts = 0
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
    if (!result) return null
    return result.reason === 'resignation' ||
      result.reason === 'agreement' ||
      result.reason === 'timeout'
      ? { winner: result.winner, reason: result.reason }
      : null
  }

  private sendSync() {
    this.send({
      t: 'sync',
      gameId: this.model.get().id,
      hostColor: this.seat.hostColor,
      hostName: getSettings().name || 'Player',
      hostRating: getRatingForTimeControl(this.seat.timeControl),
      rated: this.seat.rated,
      moves: this.model.moves,
      result: this.agreedResult(),
      timeControl: this.clock.get().timeControl,
      clock: this.clock.get(),
    })
  }

  private resync() {
    if (this.seat.role === 'host') this.sendSync()
    else
      this.send({
        t: 'hello',
        clientId: this.seat.clientId,
        name: getSettings().name || 'Player',
        ratings: getPeerRatings(),
      })
  }

  private startRematch() {
    this.seat = { ...this.seat, hostColor: otherColor(this.seat.hostColor) }
    this.model.reset()
    this.clock.reset('w')
    this.update({ myColor: this.myColor(), rematch: 'none', draw: 'none', reaction: null })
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
          timeControl: message.timeControl,
          rated: message.rated,
          clock: message.clock,
        }
        this.clock.apply(message.clock)
        this.model.reset(message.moves, message.gameId, message.result)
        this.connected(message.hostName, message.hostRating)
        this.update({ myColor: this.myColor(), opponentRating: message.hostRating, rated: message.rated, draw: 'none', rematch: 'none', reaction: null })
        return
      case 'move': {
        const { plies, turn } = this.model.get()
        if (isHost) {
          const flagged = this.clock.tick()
          if (flagged) {
            this.timeout(flagged)
            return
          }
        }
        const theirTurn = turn !== this.state.myColor
        if (
          theirTurn &&
          message.ply === plies.length &&
          this.model.play(message.uci)
        ) {
          this.clock.switchTurn(this.model.get().turn)
          this.update({ draw: 'none' })
          if (isHost) this.sendClock()
        } else this.resync()
        return
      }
      case 'resign':
        this.model.resign(otherColor(this.state.myColor))
        this.clock.pause()
        if (isHost) this.sendSync()
        return
      case 'clock':
        if (!isHost) this.clock.apply(message.snapshot)
        return
      case 'add-time':
        if (
          isHost &&
          message.by === otherColor(this.state.myColor) &&
          !this.model.get().result
        ) {
          this.clock.addTime(otherColor(message.by), 15_000)
          this.sendClock()
          this.persist()
        }
        return
      case 'draw-offer':
        if (!this.model.get().result) this.update({ draw: 'received' })
        return
      case 'draw-accept':
        if (this.state.draw !== 'sent') return
        this.model.agreeDraw()
        this.clock.pause()
        this.update({ draw: 'none' })
        if (isHost) this.sendSync()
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
      case 'reaction':
        this.update({ reaction: { id: message.id, color: otherColor(this.state.myColor), sequence: ++this.reactionSequence } })
        return
      case 'full':
        if (!isHost)
          this.fail('Two players are already in this game. Start a new one.')
        return
      case 'ping':
        return
    }
  }
}
