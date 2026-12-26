package com.krikbuzz.service;

import com.krikbuzz.dto.ApiDtos;
import com.krikbuzz.entity.Ball;
import com.krikbuzz.entity.Match;
import com.krikbuzz.entity.Prediction;
import com.krikbuzz.entity.User;
import com.krikbuzz.repo.BallRepository;
import com.krikbuzz.repo.MatchRepository;
import com.krikbuzz.repo.PredictionRepository;
import com.krikbuzz.repo.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
public class PredictionService {
    private final PredictionRepository predictions;
    private final MatchRepository matches;
    private final BallRepository balls;
    private final UserRepository users;

    public PredictionService(PredictionRepository predictions, MatchRepository matches,
                             BallRepository balls, UserRepository users) {
        this.predictions=predictions; this.matches=matches; this.balls=balls; this.users=users;
    }

    @Transactional
    public void create(String matchId, User user, ApiDtos.PredictionRequest request) {
        if (!Set.of("0-5","6-10","11+").contains(request.bucket())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid bucket");
        }
        Match match = matches.findById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        if (request.over() < 1 || request.over() > 20 || request.innings() != match.getInnings()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid innings or over");
        }
        int currentOver = balls.findTopByMatchIdAndInningsOrderBySeqDesc(matchId, request.innings())
                .map(Ball::getOverNumber).orElse(0);
        if (currentOver >= request.over()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Over already started");
        }
        if (predictions.findByMatchIdAndUserIdAndInningsAndOverNumber(
                matchId, user.getId(), request.innings(), request.over()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Prediction already made for this over");
        }
        try {
            predictions.saveAndFlush(new Prediction(matchId, user.getId(), request.innings(),
                    request.over(), request.bucket()));
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Prediction already made for this over", ex);
        }
    }

    @Transactional
    public void scoreCompletedOver(String matchId, int innings, int over) {
        int runs = balls.findByMatchIdAndInningsAndOverNumberOrderBySeqAsc(matchId, innings, over)
                .stream().mapToInt(ball -> ball.getRuns() + ball.getExtraRuns()).sum();
        String actual = runs <= 5 ? "0-5" : (runs <= 10 ? "6-10" : "11+");
        for (Prediction prediction : predictions.findByMatchIdAndSettledFalseAndOverNumberAndInnings(matchId, over, innings)) {
            int points = prediction.getBucket().equals(actual) ? 10 : isAdjacent(prediction.getBucket(), actual) ? 3 : 0;
            prediction.setPointsAwarded(points);
            prediction.setSettled(true);
            predictions.save(prediction);
        }
    }

    private boolean isAdjacent(String a, String b) {
        List<String> buckets = List.of("0-5","6-10","11+");
        return Math.abs(buckets.indexOf(a) - buckets.indexOf(b)) == 1;
    }

    public List<ApiDtos.LeaderboardEntry> leaderboard(String matchId) {
        Map<String, Score> scores = new HashMap<>();
        for (Prediction prediction : predictions.findByMatchId(matchId)) {
            Score score = scores.computeIfAbsent(prediction.getUserId(), ignored -> new Score());
            if (prediction.isSettled()) {
                score.points += prediction.getPointsAwarded();
                if (prediction.getPointsAwarded() == 10) score.correctPredictions++;
            }
        }
        List<ApiDtos.LeaderboardEntry> result = new ArrayList<>();
        scores.forEach((userId, score) -> {
            User user = users.findById(userId).orElse(null);
            result.add(new ApiDtos.LeaderboardEntry(userId,
                    user == null ? "Unknown" : user.getName(), score.points, score.correctPredictions));
        });
        result.sort(Comparator.comparingInt(ApiDtos.LeaderboardEntry::points).reversed()
                .thenComparing(ApiDtos.LeaderboardEntry::correctPredictions, Comparator.reverseOrder())
                .thenComparing(ApiDtos.LeaderboardEntry::name, String.CASE_INSENSITIVE_ORDER));
        return result;
    }

    private static final class Score {
        private int points;
        private int correctPredictions;
    }
}
