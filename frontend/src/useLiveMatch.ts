import { useCallback, useEffect, useRef, useState } from 'react'
import { api, WS_URL } from './api'
import type { Ball, ChatMessage, ConnectionState, InningsSummary, Match } from './types'

const CACHE_KEY = 'krikbuzz.match-cache.v1'
const CACHE_BALL_LIMIT = 120

type CachedMatch = {
  match: Match
  balls: Ball[]
  lastSeq: number
  firstInningsScore?: string | null
}

type SocketEvent = {
  type?: string
  seq?: number
  commentary?: string
  message?: ChatMessage
  innings?: number
  highlights?: string[]
} & Partial<Ball>

function readCache(): CachedMatch | null {
  try {
    const value = localStorage.getItem(CACHE_KEY)
    return value ? (JSON.parse(value) as CachedMatch) : null
  } catch {
    return null
  }
}

function mergeBalls(current: Ball[], incoming: Ball[]): Ball[] {
  const bySeq = new Map(current.map((ball) => [ball.seq, ball]))
  incoming.forEach((ball) => {
    const existing = bySeq.get(ball.seq)
    bySeq.set(ball.seq, existing ? { ...existing, ...ball } : ball)
  })
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-CACHE_BALL_LIMIT)
}

function applyBallToScore(match: Match | null, ball: Ball): Match | null {
  if (!match || ball.innings < match.innings) return match
  const inningsChanged = ball.innings > match.innings
  const parts = ball.scoreSummary.split('/')
  const runs = Number(parts[0])
  const wickets = Number(parts[1])
  if (!Number.isFinite(runs) || !Number.isFinite(wickets)) return match
  const legalDelivery = ball.extraType !== 'wide' && ball.extraType !== 'no_ball'
  const legalBalls = Math.max(
    0,
    (ball.overNumber - 1) * 6 + ball.ballInOver - 1 + (legalDelivery ? 1 : 0),
  )
  return {
    ...match,
    innings: ball.innings,
    status: 'LIVE',
    runs,
    wickets,
    legalBalls: inningsChanged ? legalBalls : Math.max(match.legalBalls, legalBalls),
    runRate: legalBalls === 0 ? 0 : Math.round((runs * 6 * 100) / legalBalls) / 100,
  }
}

function socketAddress(since: number): string {
  const url = new URL(WS_URL)
  url.searchParams.set('matchId', 'demo')
  url.searchParams.set('since', String(since))
  return url.toString()
}

export function useLiveMatch() {
  const cached = useRef(readCache()).current
  const [match, setMatch] = useState<Match | null>(cached?.match ?? null)
  const [balls, setBalls] = useState<Ball[]>(cached?.balls ?? [])
  const [firstInningsScore, setFirstInningsScore] = useState<string | null>(cached?.firstInningsScore ?? null)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [summary, setSummary] = useState<InningsSummary | null>(null)
  const [connection, setConnection] = useState<ConnectionState>('connecting')
  const [loading, setLoading] = useState(!cached)
  const [error, setError] = useState('')
  const [lastSeq, setLastSeq] = useState(cached?.lastSeq ?? 0)
  const lastSeqRef = useRef(cached?.lastSeq ?? 0)

  useEffect(() => {
    let disposed = false
    let socket: WebSocket | null = null
    let reconnectTimer: number | undefined
    let retryCount = 0

    const updateLastSeq = (seq: number) => {
      lastSeqRef.current = seq
      setLastSeq(seq)
    }

    const handleEvent = (event: SocketEvent) => {
      if (event.type === 'ball' && typeof event.seq === 'number') {
        const seq = event.seq
        if (seq <= lastSeqRef.current) return
        if (lastSeqRef.current > 0 && seq !== lastSeqRef.current + 1) {
          socket?.close()
          return
        }
        const ball = event as Ball
        updateLastSeq(seq)
        setBalls((current) => mergeBalls(current, [ball]))
        if (ball.innings === 1) setFirstInningsScore(ball.scoreSummary)
        setMatch((current) => applyBallToScore(current, ball))
        return
      }

      if (event.type === 'commentary' && typeof event.seq === 'number') {
        setBalls((current) => current.map((ball) =>
          ball.seq === event.seq ? { ...ball, commentary: event.commentary || ball.commentary } : ball,
        ))
        return
      }

      if (event.type === 'chat' && event.message) {
        setChatMessages((current) => [...current.slice(-99), event.message!])
        return
      }

      if (event.type === 'innings_summary') {
        setSummary({
          innings: event.innings || 1,
          highlights: event.highlights || [],
        })
      }
    }

    const connect = () => {
      if (disposed) return
      setConnection(retryCount === 0 ? 'connecting' : 'reconnecting')
      try {
        socket = new WebSocket(socketAddress(lastSeqRef.current))
      } catch {
        scheduleReconnect()
        return
      }

      socket.onopen = () => {
        retryCount = 0
        setConnection('live')
        setError('')
      }
      socket.onmessage = (message) => {
        try {
          handleEvent(JSON.parse(message.data) as SocketEvent)
        } catch {
          setError('Received an unreadable live update. Reconnecting…')
          socket?.close()
        }
      }
      socket.onerror = () => socket?.close()
      socket.onclose = () => {
        if (!disposed) scheduleReconnect()
      }
    }

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer !== undefined) return
      setConnection('reconnecting')
      const delay = Math.min(30_000, 500 * 2 ** Math.min(retryCount, 6))
      retryCount += 1
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = undefined
        connect()
      }, delay)
    }

    const loadMatch = async () => {
      try {
        const matches = await api.matches()
        const demo = matches.find((item) => item.id === 'demo')
        if (!demo) throw new Error('The demo match is not available yet.')
        const updates = await api.balls('demo', lastSeqRef.current)
        const allBalls = cached?.firstInningsScore
          ? updates.balls
          : (await api.balls('demo', 0)).balls
        if (disposed) return
        const latestUpdate = [...allBalls].reverse().find((ball) => ball.innings === demo.innings)
        const firstInningsBall = [...allBalls].reverse().find((ball) => ball.innings === 1)
        setMatch(latestUpdate ? applyBallToScore(demo, latestUpdate) : demo)
        setBalls((current) => mergeBalls(current, allBalls))
        if (firstInningsBall) setFirstInningsScore(firstInningsBall.scoreSummary)
        if (allBalls.length > 0) {
          updateLastSeq(Math.max(lastSeqRef.current, ...allBalls.map((ball) => ball.seq)))
        }
        setError('')
      } catch (reason) {
        if (disposed) return
        if (!cached) {
          setError(reason instanceof Error ? reason.message : 'Could not load the match.')
        } else {
          setError('You are offline. Showing the latest saved scorecard.')
          setConnection('offline')
        }
      } finally {
        if (!disposed) setLoading(false)
        connect()
      }
    }

    void loadMatch()
    return () => {
      disposed = true
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer)
      socket?.close()
    }
  }, [])

  useEffect(() => {
    if (!match) return
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        match,
        balls: balls.slice(-CACHE_BALL_LIMIT),
        lastSeq,
        firstInningsScore,
      } satisfies CachedMatch))
    } catch {
      setError('The browser could not save the offline scorecard.')
    }
  }, [balls, firstInningsScore, lastSeq, match])

  const lastBall = balls[balls.length - 1]
  const refreshLeaderboardTrigger = lastBall?.ballInOver === 6 ? lastBall.seq : undefined
  const clearError = useCallback(() => setError(''), [])

  return {
    match,
    balls,
    firstInningsScore,
    chatMessages,
    summary,
    connection,
    loading,
    error,
    lastSeq,
    refreshLeaderboardTrigger,
    setError,
    clearError,
  }
}
