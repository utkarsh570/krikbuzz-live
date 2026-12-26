export type User = {
  id: string
  email: string
  name: string
  role: 'fan' | 'admin' | string
}

export type AuthSession = {
  token: string
  user: User
}

export type Match = {
  id: string
  title: string
  teamA: string
  teamB: string
  status: string
  innings: number
  runs: number
  wickets: number
  legalBalls: number
  runRate: number
}

export type Ball = {
  id: number | null
  matchId: string
  seq: number
  innings: number
  overNumber: number
  ballInOver: number
  runs: number
  extraRuns: number
  extraType: string | null
  isWicket: boolean
  dismissalText: string | null
  batter: string
  bowler: string
  commentary: string
  scoreSummary: string
  createdAt: string
}

export type ChatMessage = {
  id: number
  matchId: string
  userId: string
  userName: string
  text: string
  createdAt: string
}

export type LeaderboardEntry = {
  userId: string
  name: string
  points: number
  correctPredictions: number
}

export type InningsSummary = {
  innings: number
  highlights: string[]
}

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline'
