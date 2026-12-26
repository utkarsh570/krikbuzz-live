# Krikbuzz Live — Full-Stack Architecture & Contract Rules

## Stack
- Backend: Java 21, Spring Boot 3.4+, Spring Web, Spring WebSocket (raw TextWebSocketHandler, NO STOMP/SockJS), Spring Data JPA, PostgreSQL, Spring Security (Stateless JWT).
- Frontend: React, TypeScript, Vite, Tailwind CSS (mobile-first).
- AI: Groq / Gemini REST API via RestClient. Never block the live ball feed on AI calls (@Async).

## Strict API Contract (Automated Tests Verify These Exact Paths & Shapes)
1. GET /api/health -> 200 OK: { "status": "ok" }
2. POST /api/auth/signup { "email", "password", "name" } -> 200 OK: { "token": "...", "user": { "id", "email", "name", "role" } } (Default role: "fan")
3. POST /api/auth/login { "email", "password" } -> 200 OK: { "token": "...", "user": { "id", "email", "name", "role" } }
4. GET /api/matches -> 200 OK: list of matches (must always include match with id = "demo")
5. GET /api/matches/{id}/balls?since={seq} -> 200 OK: { "balls": [...] } ordered by seq ASC where seq > since
6. WebSocket /ws?matchId={id}&since={seq} -> Raw JSON messages. Every ball message MUST have "type": "ball" and strictly increasing integer "seq". On connect with since, replay missed balls (seq > since) in order before streaming live balls.
7. POST /api/matches/{id}/predictions { "innings", "over", "bucket" } -> bucket is "0-5", "6-10", or "11+". Reject if over already started or user already predicted this over (400/409). Scoring after over ends: 10 pts exact, 3 pts adjacent bucket.
8. GET /api/matches/{id}/leaderboard -> 200 OK: ranked user scores for the match.
9. POST /api/matches/{id}/chat { "text" } -> Rate limit 5 msgs / 10s per user (429). AI moderation blocks abuse with HTTP 422. Broadcast valid chat over WebSocket.
10. POST /api/matches/{id}/ask { "question" } -> 200 OK: { "answer": "..." }. Compute exact stats in Java first; instruct LLM to answer ONLY from provided stats or say it doesn't have enough data.
11. POST /api/matches/{id}/simulate -> Admin role only (403 for fan).
