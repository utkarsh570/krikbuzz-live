import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowUpRight,
  AudioLines,
  Award,
  CircleHelp,
  CircleUserRound,
  Clock3,
  Crown,
  LockKeyhole,
  LogOut,
  MessageCircle,
  Mic,
  Moon,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react'
import { ApiError, api } from './api'
import type { AuthSession, Ball, ChatMessage, ConnectionState, LeaderboardEntry, User } from './types'
import { useLiveMatch } from './useLiveMatch'

const AUTH_KEY = 'krikbuzz.auth.v1'
const DEMO_EMAIL = 'demo.fan@krikbuzz.com'
const DEMO_PASSWORD = 'password123'

type Tab = 'predict' | 'chat' | 'ask'
type PredictionPick = { innings: number; over: number; bucket: string }

type RecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => RecognitionLike
  webkitSpeechRecognition?: new () => RecognitionLike
}

function readAuth(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as AuthSession
    return session.token && session.user ? session : null
  } catch {
    return null
  }
}

function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`
}

function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase()
}

function connectionCopy(state: ConnectionState): string {
  return ({
    live: 'Live',
    connecting: 'Connecting',
    reconnecting: 'Reconnecting',
    offline: 'Offline',
  })[state]
}

function BallFeed({ balls, loading }: { balls: Ball[]; loading: boolean }) {
  const recentBalls = useMemo(() => [...balls].reverse().slice(0, 12), [balls])

  if (loading) {
    return (
      <div className="feed-skeleton" aria-label="Loading ball-by-ball feed">
        {[1, 2, 3, 4].map((item) => <div className="skeleton-line" key={item} />)}
      </div>
    )
  }

  if (recentBalls.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon"><Radio size={20} /></div>
        <strong>First ball is around the corner</strong>
        <span>The live feed will appear here as soon as play begins.</span>
      </div>
    )
  }

  return (
    <ol className="ball-list" aria-label="Recent ball-by-ball commentary">
      {recentBalls.map((ball) => {
        const isBoundary = ball.runs === 4 || ball.runs === 6
        const overLabel = `${Math.max(0, ball.overNumber - 1)}.${ball.ballInOver}`
        const result = ball.isWicket ? 'W' : ball.extraType ? ball.extraType.toUpperCase() : `${ball.runs}`
        return (
          <li className={`ball-row ${ball.isWicket ? 'is-wicket' : ''}`} key={`${ball.matchId}-${ball.seq}`}>
            <span className="ball-over">{overLabel}</span>
            <span className={`ball-result ${ball.isWicket ? 'result-wicket' : isBoundary ? 'result-boundary' : ''}`}>
              {result}
            </span>
            <span className="ball-copy">
              <span className="ball-matchup">{ball.batter} <span>vs</span> {ball.bowler}</span>
              <span className="ball-commentary">{ball.commentary || 'Commentary is on its way…'}</span>
            </span>
            <span className="ball-total">{ball.scoreSummary}</span>
          </li>
        )
      })}
    </ol>
  )
}

function AuthModal({
  onClose,
  onAuthenticated,
}: {
  onClose: () => void
  onAuthenticated: (session: AuthSession) => void
}) {
  const dialogRef = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const dialog = dialogRef.current
    const focusable = () => dialog?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    )
    focusable()?.[0]?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const elements = focusable()
      if (!elements?.length) return
      const first = elements[0]
      const last = elements[elements.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previousFocus?.focus()
    }
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const session = mode === 'login'
        ? await api.login(email, password)
        : await api.signup(email, password, name)
      onAuthenticated(session)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not authenticate.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="auth-modal" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="icon-button modal-close" type="button" aria-label="Close sign in" onClick={onClose}>
          <X size={18} />
        </button>
        <div className="modal-mark"><span className="brand-mark">K</span></div>
        <p className="eyebrow">YOUR MATCHDAY, LIVE</p>
        <h2 id="auth-title">{mode === 'login' ? 'Welcome back' : 'Join the crowd'}</h2>
        <p className="modal-subtitle">
          {mode === 'login' ? 'Sign in to predict, chat, and ask the match.' : 'Create your fan account in a few seconds.'}
        </p>
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          {mode === 'signup' && (
            <label>
              Name
              <input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
          )}
          <label>
            Email
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {error && <div className="inline-error" role="alert">{error}</div>}
          <button className="button button-primary auth-submit" type="submit" disabled={busy}>
            {busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">
          {mode === 'login' ? 'New to Krikbuzz?' : 'Already have an account?'}
          <button type="button" onClick={() => { setError(''); setMode(mode === 'login' ? 'signup' : 'login') }}>
            {mode === 'login' ? 'Create account' : 'Sign in'}
          </button>
        </p>
      </section>
    </div>
  )
}

function PredictionPanel({
  user,
  token,
  innings,
  over,
  latestBall,
  refreshTrigger,
  onLogin,
  onNotice,
}: {
  user: User | null
  token?: string
  innings: number
  over: number
  latestBall?: Ball
  refreshTrigger?: number
  onLogin: () => void
  onNotice: (message: string, isError?: boolean) => void
}) {
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const [predictions, setPredictions] = useState<PredictionPick[]>([])
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(true)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [leaderboardError, setLeaderboardError] = useState('')
  const locked = Boolean(latestBall && latestBall.innings === innings && latestBall.overNumber >= over)
  const picks = ['0-5', '6-10', '11+']
  const storageKey = user ? `krikbuzz.prediction.${user.id}` : ''

  useEffect(() => {
    setPredictions([])
    setSelected('')
    if (!storageKey) return
    try {
      const saved = localStorage.getItem(storageKey)
      if (!saved) return
      const parsed = JSON.parse(saved) as PredictionPick | PredictionPick[]
      setPredictions(Array.isArray(parsed) ? parsed : [parsed])
    } catch {
      try { localStorage.removeItem(storageKey) } catch { /* Ignore unavailable local storage. */ }
    }
  }, [storageKey])

  const pick = predictions.find((prediction) => prediction.innings === innings && prediction.over === over)
  useEffect(() => {
    setSelected(pick?.bucket || '')
  }, [innings, over, pick?.bucket])

  const loadLeaderboard = useCallback(async () => {
    setLoadingLeaderboard(true)
    setLeaderboardError('')
    try {
      setLeaderboard(await api.leaderboard('demo'))
    } catch (reason) {
      setLeaderboardError(reason instanceof Error ? reason.message : 'Leaderboard could not load.')
    } finally {
      setLoadingLeaderboard(false)
    }
  }, [])

  useEffect(() => { void loadLeaderboard() }, [loadLeaderboard, refreshTrigger])

  const submit = async () => {
    if (!user || !token) {
      onLogin()
      return
    }
    if (!selected || locked || pick) return
    setBusy(true)
    try {
      await api.predict('demo', token, innings, over, selected)
      const saved = { innings, over, bucket: selected }
      const updated = [...predictions.filter((item) => item.innings !== innings || item.over !== over), saved]
      setPredictions(updated)
      try { localStorage.setItem(storageKey, JSON.stringify(updated)) } catch { /* Prediction remains visible for this session. */ }
      onNotice(`Prediction locked for over ${over}.`)
    } catch (reason) {
      const message = reason instanceof ApiError && reason.status === 400
        ? 'That over has started. Your next-over pick is locked.'
        : reason instanceof Error ? reason.message : 'Prediction could not be submitted.'
      onNotice(message, true)
      if (reason instanceof ApiError && reason.status === 409) {
        const duplicate = { innings, over, bucket: selected }
        setPredictions((current) => [...current.filter((item) => item.innings !== innings || item.over !== over), duplicate])
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="panel-content">
      <section className="prediction-block">
        <div className="panel-section-heading">
          <div>
            <span className="eyebrow">MAKE YOUR CALL</span>
            <h3>Runs in over {over}?</h3>
          </div>
          <span className="round-icon"><Zap size={17} /></span>
        </div>
        <p className="muted-copy">Pick the total runs before the first ball of the over.</p>
        <div className="pick-grid" role="group" aria-label={`Predict runs in over ${over}`}>
          {picks.map((pickOption, index) => (
            <button
              key={pickOption}
              type="button"
              className={`pick-option ${selected === pickOption ? 'pick-selected' : ''}`}
              onClick={() => setSelected(pickOption)}
              disabled={Boolean(pick || locked || busy)}
              aria-pressed={selected === pickOption}
            >
              <span>{pickOption}</span>
              <small>{index === 0 ? 'Steady' : index === 1 ? 'A good over' : 'Big over'}</small>
            </button>
          ))}
        </div>
        {pick ? (
          <div className="pick-confirmation" role="status">
            <ShieldCheck size={17} />
            <span>Your pick for over {pick.over}: <strong>{pick.bucket} runs</strong></span>
            <LockKeyhole size={15} className="lock-symbol" />
          </div>
        ) : locked ? (
          <div className="pick-locked"><LockKeyhole size={16} /> This over has started. Picks are locked.</div>
        ) : !user ? (
          <button className="button button-primary full-button" type="button" onClick={onLogin}>
            Sign in to predict <ArrowUpRight size={16} />
          </button>
        ) : (
          <button
            className="button button-primary full-button"
            type="button"
            onClick={() => void submit()}
            disabled={!selected || busy}
          >
            {busy ? 'Locking your pick…' : 'Lock in prediction'} <ArrowUpRight size={16} />
          </button>
        )}
        {predictions.filter((item) => item.innings === innings && item.over < over).slice(-2).map((previous) => (
          <p className="previous-pick" key={`${previous.innings}-${previous.over}`}>
            <LockKeyhole size={12} /> Over {previous.over} locked <strong>{previous.bucket}</strong>
          </p>
        ))}
      </section>

      <section className="leaderboard-block" aria-labelledby="leaderboard-title">
        <div className="panel-section-heading leaderboard-title">
          <div>
            <span className="eyebrow">FAN STANDINGS</span>
            <h3 id="leaderboard-title">Leaderboard</h3>
          </div>
          <Trophy size={18} className="leaderboard-icon" />
        </div>
        {loadingLeaderboard ? (
          <div className="leaderboard-skeleton" aria-label="Loading leaderboard">
            <div className="skeleton-line" /><div className="skeleton-line" /><div className="skeleton-line" />
          </div>
        ) : leaderboardError ? (
          <p className="empty-inline" role="status">{leaderboardError}</p>
        ) : leaderboard.length === 0 ? (
          <div className="leaderboard-empty">
            <Award size={20} />
            <span>First predictions are in. The race starts now.</span>
          </div>
        ) : (
          <ol className="leaderboard-list">
            {leaderboard.slice(0, 6).map((entry, index) => (
              <li className={`leaderboard-row ${entry.userId === user?.id ? 'leaderboard-you' : ''}`} key={entry.userId}>
                <span className={`leader-rank ${index === 0 ? 'rank-first' : ''}`}>
                  {index === 0 ? <Crown size={13} /> : String(index + 1).padStart(2, '0')}
                </span>
                <span className="leader-avatar">{initials(entry.name)}</span>
                <span className="leader-name">{entry.name}{entry.userId === user?.id && <small>YOU</small>}</span>
                <span className="leader-score"><b>{entry.points}</b><small>pts</small></span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

function ChatPanel({
  messages,
  user,
  token,
  onLogin,
}: {
  messages: ChatMessage[]
  user: User | null
  token?: string
  onLogin: () => void
}) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const feedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight
  }, [messages.length])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const message = text.trim()
    if (!message) return
    if (!user || !token) {
      onLogin()
      return
    }
    setSending(true)
    setFeedback(null)
    try {
      await api.chat('demo', token, message)
      setText('')
      setFeedback({ text: 'Message sent to the stands.', error: false })
    } catch (reason) {
      const status = reason instanceof ApiError ? reason.status : 0
      const copy = status === 429
        ? 'You’re sending messages too quickly. Try again in a few seconds.'
        : status === 422
          ? 'That message was blocked by AI moderation. Keep it respectful.'
          : reason instanceof Error ? reason.message : 'Message could not be sent.'
      setFeedback({ text: copy, error: true })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="chat-panel panel-content">
      <div className="chat-intro">
        <span className="eyebrow">THE FAN STANDS</span>
        <h3>Matchday chat</h3>
        <p>Keep it cricket. Keep it kind.</p>
      </div>
      <div className="chat-messages" ref={feedRef} role="log" aria-live="polite" aria-label="Live fan chat">
        {messages.length === 0 ? (
          <div className="chat-empty">
            <div className="chat-empty-icon"><MessageCircle size={19} /></div>
            <strong>It’s quiet in the stands</strong>
            <span>Drop the first matchday message.</span>
          </div>
        ) : messages.map((message, index) => {
          const ownMessage = message.userId === user?.id
          return (
            <article className={`chat-message ${ownMessage ? 'chat-message-own' : ''}`} key={`${message.id}-${index}`}>
              <span className="chat-avatar">{initials(message.userName)}</span>
              <div className="chat-bubble">
                <div className="chat-message-meta">
                  <strong>{ownMessage ? 'You' : message.userName}</strong>
                  <time>{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                </div>
                <p>{message.text}</p>
              </div>
            </article>
          )
        })}
      </div>
      <form className="chat-composer" onSubmit={(event) => void submit(event)}>
        <label className="sr-only" htmlFor="chat-text">Your matchday message</label>
        <input
          id="chat-text"
          value={text}
          maxLength={1000}
          onChange={(event) => setText(event.target.value)}
          placeholder={user ? 'Say something about the match…' : 'Sign in to join the chat'}
          disabled={sending}
        />
        <button className="send-button" type="submit" aria-label="Send chat message" disabled={sending || !text.trim()}>
          <Send size={17} />
        </button>
      </form>
      {feedback && (
        <p className={`chat-feedback ${feedback.error ? 'feedback-error' : ''}`} role="status">
          {feedback.error && <CircleHelp size={14} />}{feedback.text}
        </p>
      )}
      <p className="chat-rate-note"><ShieldCheck size={13} /> 5 messages every 10 seconds · AI moderated</p>
    </div>
  )
}

function AskPanel({ token, onLogin }: { token?: string; onLogin: () => void }) {
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const recognitionRef = useRef<RecognitionLike | null>(null)
  const suggestions = ['Who is the top scorer?', 'What is the current run rate?', 'Who took the most wickets?']

  const submitQuestion = async (value: string) => {
    const clean = value.trim()
    if (!clean || busy) return
    if (!token) {
      onLogin()
      return
    }
    setQuestion(clean)
    setBusy(true)
    setError('')
    setAnswer('')
    try {
      const result = await api.ask('demo', token, clean)
      setAnswer(result.answer)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The match could not answer right now.')
    } finally {
      setBusy(false)
    }
  }

  const toggleVoice = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
      setListening(false)
      return
    }
    const SpeechRecognition = (window as SpeechWindow).SpeechRecognition
      || (window as SpeechWindow).webkitSpeechRecognition
    if (!SpeechRecognition) {
      setError('Voice input is not supported by this browser. Try a current version of Chrome or Edge.')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-IN'
    recognition.continuous = false
    recognition.interimResults = false
    recognition.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript
      if (spoken) setQuestion(spoken)
    }
    recognition.onerror = () => setError('We couldn’t hear that clearly. Please try again.')
    recognition.onend = () => {
      recognitionRef.current = null
      setListening(false)
    }
    recognitionRef.current = recognition
    setError('')
    setListening(true)
    recognition.start()
  }

  useEffect(() => () => recognitionRef.current?.stop(), [])

  return (
    <div className="ask-panel panel-content">
      <div className="ask-intro">
        <span className="ai-orb"><Sparkles size={19} /></span>
        <span className="eyebrow">THE MATCH, IN YOUR WORDS</span>
        <h3>Ask the Match</h3>
        <p>Answers are grounded in the live scorecard and ball-by-ball data.</p>
      </div>
      <div className="question-suggestions" aria-label="Suggested questions">
        {suggestions.map((suggestion) => (
          <button key={suggestion} type="button" onClick={() => void submitQuestion(suggestion)} disabled={busy}>
            {suggestion}<ArrowUpRight size={13} />
          </button>
        ))}
      </div>
      <form className="ask-composer" onSubmit={(event) => {
        event.preventDefault()
        void submitQuestion(question)
      }}>
        <label className="sr-only" htmlFor="ask-question">Ask a question about this match</label>
        <input
          id="ask-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask anything about this match…"
          disabled={busy}
        />
        <button
          className={`voice-button ${listening ? 'voice-listening' : ''}`}
          type="button"
          onClick={toggleVoice}
          aria-label={listening ? 'Stop voice input' : 'Ask using your voice'}
          aria-pressed={listening}
        >
          {listening ? <AudioLines size={17} /> : <Mic size={17} />}
        </button>
        <button className="send-button ask-send" type="submit" aria-label="Send question" disabled={busy || !question.trim()}>
          {busy ? <span className="button-spinner" /> : <Send size={17} />}
        </button>
      </form>
      {listening && <p className="voice-caption"><AudioLines size={14} /> Listening… ask your question naturally.</p>}
      {error && <p className="ask-error" role="alert">{error}</p>}
      {answer && (
        <article className="answer-card" aria-live="polite">
          <div className="answer-spark"><Sparkles size={14} /></div>
          <div>
            <span className="eyebrow">MATCH ANSWER</span>
            <p>{answer}</p>
          </div>
        </article>
      )}
      <p className="grounding-note"><ShieldCheck size={13} /> Answers use match data only.</p>
    </div>
  )
}

function App() {
  const {
    match,
    balls,
    firstInningsScore,
    chatMessages,
    summary,
    connection,
    loading,
    error,
    refreshLeaderboardTrigger,
    setError,
  } = useLiveMatch()
  const [auth, setAuth] = useState<AuthSession | null>(readAuth)
  const [authOpen, setAuthOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('predict')
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('krikbuzz.theme') === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('krikbuzz.theme', theme) } catch { /* Theme remains available for this session. */ }
  }, [theme])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    try {
      if (!auth) localStorage.removeItem(AUTH_KEY)
      else localStorage.setItem(AUTH_KEY, JSON.stringify(auth))
    } catch {
      setNotice({ message: 'Your browser could not save the sign-in for next time.', error: true })
    }
  }, [auth])

  const currentInningsBalls = useMemo(
    () => balls.filter((ball) => ball.innings === match?.innings),
    [balls, match?.innings],
  )
  const latestBall = currentInningsBalls[currentInningsBalls.length - 1]
  const nextOver = latestBall ? latestBall.overNumber + 1 : 1
  const user = auth?.user ?? null
  const token = auth?.token
  const title = match?.title || 'India vs Australia - Live T20'

  const authenticated = (session: AuthSession) => {
    setAuth(session)
    setAuthOpen(false)
    setNotice({ message: `Welcome to the stands, ${session.user.name}.`, error: false })
  }

  const demoLogin = async () => {
    try {
      const session = await api.login(DEMO_EMAIL, DEMO_PASSWORD)
      authenticated(session)
      return
    } catch (reason) {
      if (!(reason instanceof ApiError) || reason.status !== 401) {
        setNotice({ message: reason instanceof Error ? reason.message : 'Demo sign in failed.', error: true })
        return
      }
    }
    try {
      const session = await api.signup(DEMO_EMAIL, DEMO_PASSWORD, 'Demo Fan')
      authenticated(session)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 409) {
        try {
          authenticated(await api.login(DEMO_EMAIL, DEMO_PASSWORD))
        } catch (loginError) {
          setNotice({ message: loginError instanceof Error ? loginError.message : 'Demo sign in failed.', error: true })
        }
      } else {
        setNotice({ message: reason instanceof Error ? reason.message : 'Demo sign in failed.', error: true })
      }
    }
  }

  const triggerBall = async () => {
    if (!token) return
    try {
      await api.simulate('demo', token)
      setNotice({ message: 'A new delivery is on its way.', error: false })
    } catch (reason) {
      setNotice({ message: reason instanceof Error ? reason.message : 'Could not trigger a ball.', error: true })
    }
  }

  const activeTab = (next: Tab, label: string) => (
    <button
      type="button"
      className={`tab-button ${tab === next ? 'tab-active' : ''}`}
      onClick={() => setTab(next)}
      aria-pressed={tab === next}
      role="tab"
      aria-selected={tab === next}
    >
      {next === 'predict' ? <Trophy size={16} /> : next === 'chat' ? <MessageCircle size={16} /> : <Sparkles size={16} />}
      {label}
      {next === 'chat' && chatMessages.length > 0 && <span className="tab-count">{chatMessages.length}</span>}
    </button>
  )

  const statusIcon = connection === 'live' ? <Wifi size={13} /> : connection === 'offline' ? <WifiOff size={13} /> : <Activity size={13} />
  const statusClass = `connection-pill connection-${connection}`

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#match-centre" aria-label="Krikbuzz Live home">
          <span className="brand-mark">K</span>
          <span className="brand-word">krikbuzz<span>live</span></span>
        </a>
        <nav className="topbar-actions" aria-label="Account and display controls">
          <span className={`connection-pill top-connection connection-${connection}`} aria-live="polite">
            <span className="connection-dot" />{connectionCopy(connection)}
          </span>
          {user?.role === 'admin' && (
            <button className="button button-admin" type="button" onClick={() => void triggerBall()} aria-label="Admin trigger a simulated ball">
              <Zap size={15} /> <span>Trigger ball</span>
            </button>
          )}
          <button
            className="icon-button theme-toggle"
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          {user ? (
            <div className="account-chip">
              <span className="account-avatar">{initials(user.name)}</span>
              <span className="account-name">{user.name}<small>{user.role}</small></span>
              <button className="icon-button logout-button" type="button" onClick={() => setAuth(null)} aria-label="Sign out">
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <>
              <button className="demo-login" type="button" onClick={() => void demoLogin()}>
                <CircleUserRound size={15} /><span>Demo fan</span>
              </button>
              <button className="button button-login" type="button" onClick={() => setAuthOpen(true)}>Sign in</button>
            </>
          )}
        </nav>
      </header>

      {error && (
        <div className={`notice-banner ${connection === 'offline' ? 'notice-offline' : ''}`} role="status">
          {connection === 'offline' ? <WifiOff size={16} /> : <CircleHelp size={16} />}
          <span>{error}</span>
          <button type="button" className="notice-dismiss" aria-label="Dismiss message" onClick={() => setError('')}><X size={15} /></button>
        </div>
      )}

      <section className="scoreboard" id="match-centre" aria-label="Live match scoreboard">
        <div className="scoreboard-topline">
          <div className="match-meta">
            <span className="live-tag"><span className="live-pulse" /> LIVE</span>
            <span className="meta-divider" />
            <span>INTERNATIONAL <i>·</i> T20</span>
          </div>
          <span className={statusClass}>{statusIcon}{connectionCopy(connection)}</span>
        </div>
        {loading && !match ? (
          <div className="score-skeleton" aria-label="Loading live scoreboard">
            <div className="skeleton-score" /><div className="skeleton-score short" />
          </div>
        ) : (
          <>
            <div className="scoreboard-main">
              <div className="team-score team-home">
                <span className="team-flag flag-india">IN</span>
                <span className="team-label">{match?.teamA || 'India'}<small>{match?.innings === 1 ? 'BATTING' : '1ST INNINGS'}</small></span>
                <strong>{match?.innings === 1 ? `${match.runs}/${match.wickets}` : firstInningsScore || '—'}</strong>
              </div>
              <div className="score-vs">VS<span>LIVE MATCH</span></div>
              <div className="team-score team-away">
                <strong>{match?.innings === 2 ? `${match.runs}/${match.wickets}` : '—'}</strong>
                <span className="team-label">{match?.teamB || 'Australia'}<small>{match?.innings === 2 ? 'BATTING' : 'UP NEXT'}</small></span>
                <span className="team-flag flag-australia">AU</span>
              </div>
            </div>
            <div className="scoreboard-divider" />
            <div className="score-stats">
              <div className="score-stat">
                <span>OVERS</span>
                <strong>{formatOvers(match?.legalBalls || 0)}<small> / 20</small></strong>
              </div>
              <div className="stat-separator" />
              <div className="score-stat">
                <span>RUN RATE</span>
                <strong>{(match?.runRate || 0).toFixed(2)}</strong>
              </div>
              <div className="stat-separator" />
              <div className="score-stat score-stat-status">
                <span>IN PLAY</span>
                <strong><span className="stat-live-dot" />{connection === 'live' ? 'Ball by ball' : connectionCopy(connection)}</strong>
              </div>
              <div className="scoreboard-match-name">{title}</div>
            </div>
          </>
        )}
        <div className="scoreboard-decoration" aria-hidden="true" />
      </section>

      {summary && (
        <section className="innings-summary" aria-label={`Innings ${summary.innings} highlights`}>
          <div className="summary-icon"><Sparkles size={16} /></div>
          <div className="summary-copy">
            <span className="eyebrow">INNINGS {summary.innings} · AI HIGHLIGHTS</span>
            <ul>{summary.highlights.map((highlight, index) => <li key={`${index}-${highlight}`}>{highlight}</li>)}</ul>
          </div>
        </section>
      )}

      <div className="dashboard-grid">
        <section className="feed-card card-surface" aria-labelledby="feed-title">
          <div className="card-heading">
            <div>
              <span className="eyebrow">EVERY BALL HAS A STORY</span>
              <h2 id="feed-title">Ball-by-ball</h2>
            </div>
            <span className="live-feed-label"><span className="connection-dot" /> LIVE FEED</span>
          </div>
          <BallFeed balls={balls} loading={loading && balls.length === 0} />
          <div className="feed-footer">
            <span><Clock3 size={13} /> Most recent first</span>
            <span>SEQ {String(balls[balls.length - 1]?.seq || 0).padStart(3, '0')}</span>
          </div>
        </section>

        <section className="interaction-card card-surface" aria-label="Matchday fan tools">
          <div className="tab-list" role="tablist" aria-label="Match features">
            {activeTab('predict', 'Predict')}
            {activeTab('chat', 'Chat')}
            {activeTab('ask', 'Ask AI')}
          </div>
          {tab === 'predict' && (
            <PredictionPanel
              user={user}
              token={token}
              innings={match?.innings || 1}
              over={nextOver}
              latestBall={latestBall}
              refreshTrigger={refreshLeaderboardTrigger}
              onLogin={() => setAuthOpen(true)}
              onNotice={(message, isError = false) => setNotice({ message, error: isError })}
            />
          )}
          {tab === 'chat' && <ChatPanel messages={chatMessages} user={user} token={token} onLogin={() => setAuthOpen(true)} />}
          {tab === 'ask' && <AskPanel token={token} onLogin={() => setAuthOpen(true)} />}
        </section>
      </div>

      <footer className="app-footer">
        <span className="footer-brand"><span className="brand-mark mini-mark">K</span> KRIkBUZZ LIVE</span>
        <span>Built for every over, every fan.</span>
        <span className="footer-seq">MATCH ID <b>DEMO</b></span>
      </footer>

      {notice && (
        <div className={`toast ${notice.error ? 'toast-error' : ''}`} role={notice.error ? 'alert' : 'status'}>
          {notice.error ? <CircleHelp size={16} /> : <ShieldCheck size={16} />}
          <span>{notice.message}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)}><X size={14} /></button>
        </div>
      )}

      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} onAuthenticated={authenticated} />}
    </main>
  )
}

export default App
