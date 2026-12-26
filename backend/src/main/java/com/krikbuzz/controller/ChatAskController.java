package com.krikbuzz.controller;

import com.krikbuzz.dto.ApiDtos;
import com.krikbuzz.entity.ChatMessage;
import com.krikbuzz.entity.User;
import com.krikbuzz.repo.ChatMessageRepository;
import com.krikbuzz.repo.MatchRepository;
import com.krikbuzz.service.AiFeatureService;
import com.krikbuzz.websocket.MatchWebSocketHandler;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.time.Instant;

@RestController
@RequestMapping("/api/matches")
public class ChatAskController {
    private final MatchRepository matches;
    private final ChatMessageRepository messages;
    private final MatchWebSocketHandler websocket;
    private final AiFeatureService aiFeatures;
    private final Map<String, Deque<Long>> messageTimes = new ConcurrentHashMap<>();

    public ChatAskController(MatchRepository matches, ChatMessageRepository messages,
                             MatchWebSocketHandler websocket, AiFeatureService aiFeatures) {
        this.matches=matches; this.messages=messages; this.websocket=websocket; this.aiFeatures=aiFeatures;
    }

    @PostMapping("/{id}/chat")
    public Map<String, Object> chat(@PathVariable String id,
                                    @Valid @RequestBody ApiDtos.ChatRequest request,
                                    @AuthenticationPrincipal User user) {
        matches.findById(id).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        long now = System.currentTimeMillis();
        Deque<Long> times = messageTimes.computeIfAbsent(user.getId(), ignored -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() >= 10_000) times.removeFirst();
            if (times.size() >= 5) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Rate limit exceeded");
            times.addLast(now);
        }
        String text = request.text().trim();
        if (aiFeatures.isAbusive(text)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Message blocked by moderation");
        }
        ChatMessage message = messages.save(new ChatMessage(
                id, user.getId(), user.getName(), text, Instant.now()));
        websocket.broadcastChat(id, Map.of("type", "chat", "message", message));
        return Map.of("status", "sent");
    }

    @PostMapping("/{id}/ask")
    public ApiDtos.AnswerResponse ask(@PathVariable String id,
                                      @Valid @RequestBody ApiDtos.AskRequest request) {
        matches.findById(id).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        return new ApiDtos.AnswerResponse(aiFeatures.answer(id, request.question()));
    }
}
