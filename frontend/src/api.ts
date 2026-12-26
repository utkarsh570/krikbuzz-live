import type { AuthSession, Ball, ChatMessage, LeaderboardEntry, Match } from './types'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '')
export const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws'

type ApiOptions = {
  method?: string
  token?: string
  body?: unknown
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, options: ApiOptions = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method || 'GET',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the Krikbuzz server. Check your connection and try again.', 0)
  }

  if (!response.ok) {
    const messages: Record<number, string> = {
      401: 'Please log in to continue.',
      409: 'You already submitted a prediction for this over.',
      422: 'Your message was blocked by AI moderation.',
      429: 'You are sending messages too quickly. Try again in a few seconds.',
    }
    let detail = ''
    try {
      const payload = (await response.json()) as { detail?: string; message?: string }
      detail = payload.detail || payload.message || ''
    } catch {
      // Some authentication and authorization errors have an empty response body.
    }
    throw new ApiError(messages[response.status] || detail || `Request failed (${response.status}).`, response.status)
  }

  return response.json() as Promise<T>
}

export const api = {
  login: (email: string, password: string) =>
    request<AuthSession>('/api/auth/login', { method: 'POST', body: { email, password } }),
  signup: (email: string, password: string, name: string) =>
    request<AuthSession>('/api/auth/signup', { method: 'POST', body: { email, password, name } }),
  matches: () => request<Match[]>('/api/matches'),
  balls: (matchId: string, since = 0) =>
    request<{ balls: Ball[] }>(`/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}`),
  leaderboard: (matchId: string) =>
    request<LeaderboardEntry[]>(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`),
  predict: (matchId: string, token: string, innings: number, over: number, bucket: string) =>
    request<{ status: string }>(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
      method: 'POST',
      token,
      body: { innings, over, bucket },
    }),
  chat: (matchId: string, token: string, text: string) =>
    request<{ status: string }>(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
      method: 'POST',
      token,
      body: { text },
    }),
  ask: (matchId: string, token: string, question: string) =>
    request<{ answer: string }>(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
      method: 'POST',
      token,
      body: { question },
    }),
  simulate: (matchId: string, token: string) =>
    request<Ball>(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
      method: 'POST',
      token,
    }),
}

export type { Ball, ChatMessage, LeaderboardEntry, Match }
