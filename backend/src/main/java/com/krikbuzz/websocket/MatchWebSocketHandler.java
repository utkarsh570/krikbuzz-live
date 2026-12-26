package com.krikbuzz.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.entity.Ball;
import com.krikbuzz.repo.BallRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.net.URI;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class MatchWebSocketHandler extends TextWebSocketHandler implements MessageListener {
    public static final String REDIS_CHANNEL = "krikbuzz:events";
    private final BallRepository balls;
    private final ObjectMapper mapper;
    private final StringRedisTemplate redis;
    private final boolean redisEnabled;
    private final Map<String, Map<String, SessionState>> sessions = new ConcurrentHashMap<>();

    public MatchWebSocketHandler(BallRepository balls, ObjectMapper mapper,
                                  ObjectProvider<StringRedisTemplate> redisProvider,
                                  @Value("${app.redis.url:}") String redisUrl) {
        this.balls = balls;
        this.mapper = mapper;
        this.redis = redisProvider.getIfAvailable();
        this.redisEnabled = redisUrl != null && !redisUrl.isBlank() && redis != null;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        LiveSessions.put(session.getId(), session);
        String matchId = queryValue(session, "matchId");
        if (matchId == null || matchId.isBlank()) matchId = "demo";
        long since = parseSince(queryValue(session, "since"));

        synchronized (this) {
            Map<String, SessionState> matchSessions =
                    sessions.computeIfAbsent(matchId, ignored -> new ConcurrentHashMap<>());
            matchSessions.put(session.getId(), new SessionState(since));

            for (Ball ball : balls.findByMatchIdAndSeqGreaterThanOrderBySeqAsc(matchId, since)) {
                sendBall(matchSessions.get(session.getId()), session, ball);
            }
        }
    }

    private void sendBall(SessionState state, WebSocketSession session, Ball ball) throws Exception {
        if (ball.getSeq() <= state.lastSeq) return;
        Map<String, Object> message = ballEvent(ball);
        if (session.isOpen()) {
            session.sendMessage(new TextMessage(mapper.writeValueAsString(message)));
            state.lastSeq = ball.getSeq();
        }
    }

    public synchronized void broadcast(String matchId, Ball ball) {
        publishOrBroadcast(matchId, ballEvent(ball));
    }

    public void broadcastEvent(String matchId, Object event) {
        publishOrBroadcast(matchId, event);
    }

    public void broadcastChat(String matchId, Object message) {
        publishOrBroadcast(matchId, message);
    }

    private Map<String, Object> ballEvent(Ball ball) {
        Map<String, Object> message = new LinkedHashMap<>();
        message.put("type", "ball");
        message.put("id", ball.getId());
        message.put("matchId", ball.getMatchId());
        message.put("seq", ball.getSeq());
        message.put("innings", ball.getInnings());
        message.put("overNumber", ball.getOverNumber());
        message.put("ballInOver", ball.getBallInOver());
        message.put("runs", ball.getRuns());
        message.put("extraRuns", ball.getExtraRuns());
        message.put("extraType", ball.getExtraType());
        message.put("isWicket", ball.isWicket());
        message.put("dismissalText", ball.getDismissalText());
        message.put("batter", ball.getBatter());
        message.put("bowler", ball.getBowler());
        message.put("commentary", ball.getCommentary());
        message.put("scoreSummary", ball.getScoreSummary());
        message.put("createdAt", ball.getCreatedAt());
        return message;
    }

    private void publishOrBroadcast(String matchId, Object event) {
        if (redisEnabled) {
            try {
                Map<String, Object> envelope = Map.of("matchId", matchId, "event", event);
                redis.convertAndSend(REDIS_CHANNEL, mapper.writeValueAsString(envelope));
                return;
            } catch (Exception ignored) {
                // Redis is optional; use local delivery when publishing is unavailable.
            }
        }
        broadcastLocal(matchId, event);
    }

    private synchronized void broadcastLocal(String matchId, Object event) {
        Map<String, SessionState> matchSessions = sessions.get(matchId);
        if (matchSessions == null) return;
        matchSessions.forEach((id, state) -> {
            WebSocketSession session = LiveSessions.get(id);
            if (session != null) {
                try {
                    Long ballSeq = ballSeq(event);
                    if (ballSeq != null) {
                        long seq = ballSeq;
                        if (seq <= state.lastSeq) return;
                    }
                    session.sendMessage(new TextMessage(mapper.writeValueAsString(event)));
                    if (ballSeq != null) state.lastSeq = ballSeq;
                } catch (Exception ignored) {}
            }
        });
    }

    private Long ballSeq(Object event) {
        if (event instanceof JsonNode node) {
            return "ball".equals(node.path("type").asText()) && node.path("seq").canConvertToLong()
                    ? node.path("seq").longValue() : null;
        }
        if (event instanceof Map<?, ?> map && "ball".equals(map.get("type")) && map.get("seq") instanceof Number seq) {
            return seq.longValue();
        }
        return null;
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        try {
            var envelope = mapper.readTree(message.getBody());
            String matchId = envelope.path("matchId").asText();
            if (matchId.isBlank() || envelope.get("event") == null) return;
            broadcastLocal(matchId, envelope.get("event"));
        } catch (Exception ignored) {
            // Ignore malformed messages published to the application channel.
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        LiveSessions.remove(session.getId());
        sessions.values().forEach(map -> map.remove(session.getId()));
    }

    private String queryValue(WebSocketSession session, String name) {
        URI uri = session.getUri();
        if (uri == null || uri.getQuery() == null) return null;
        for (String part : uri.getQuery().split("&")) {
            String[] pair = part.split("=", 2);
            if (pair.length == 2 && pair[0].equals(name)) return pair[1];
        }
        return null;
    }

    private long parseSince(String value) {
        try { return value == null ? 0 : Long.parseLong(value); }
        catch (NumberFormatException ex) { return 0; }
    }

    private static final class SessionState {
        private long lastSeq;
        SessionState(long lastSeq) { this.lastSeq = lastSeq; }
    }

    private static final class LiveSessions {
        private static final Map<String, WebSocketSession> SESSIONS = new ConcurrentHashMap<>();
        static WebSocketSession get(String id) { return SESSIONS.get(id); }
        static void put(String id, WebSocketSession session) { SESSIONS.put(id, session); }
        static void remove(String id) { SESSIONS.remove(id); }
    }
}
