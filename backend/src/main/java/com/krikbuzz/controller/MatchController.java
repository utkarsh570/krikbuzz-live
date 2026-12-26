package com.krikbuzz.controller;

import com.krikbuzz.entity.Ball;
import com.krikbuzz.entity.Match;
import com.krikbuzz.entity.User;
import com.krikbuzz.dto.ApiDtos;
import com.krikbuzz.repo.BallRepository;
import com.krikbuzz.repo.MatchRepository;
import com.krikbuzz.service.LiveFeedService;
import com.krikbuzz.service.PredictionService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/matches")
public class MatchController {
    private final MatchRepository matches;
    private final BallRepository balls;
    private final LiveFeedService liveFeed;
    private final PredictionService predictions;

    public MatchController(MatchRepository matches, BallRepository balls,
                           LiveFeedService liveFeed, PredictionService predictions) {
        this.matches=matches; this.balls=balls; this.liveFeed=liveFeed; this.predictions=predictions;
    }

    @GetMapping
    public List<Match> all() {
        return matches.findAll();
    }

    @GetMapping("/{id}/balls")
    public Map<String, List<Ball>> balls(@PathVariable String id,
                                         @RequestParam(defaultValue="0") long since) {
        if (matches.findById(id).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        return Map.of("balls", balls.findByMatchIdAndSeqGreaterThanOrderBySeqAsc(id, since));
    }

    @PostMapping("/{id}/predictions")
    public Map<String, String> predict(@PathVariable String id,
                                       @Valid @RequestBody ApiDtos.PredictionRequest request,
                                       @AuthenticationPrincipal User user) {
        predictions.create(id, user, request);
        return Map.of("status", "accepted");
    }

    @GetMapping("/{id}/leaderboard")
    public List<ApiDtos.LeaderboardEntry> leaderboard(@PathVariable String id) {
        return predictions.leaderboard(id);
    }

    @PostMapping("/{id}/simulate")
    @PreAuthorize("hasRole('ADMIN')")
    public Ball simulate(@PathVariable String id) {
        if (matches.findById(id).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        return liveFeed.generateOneBall(id);
    }
}
