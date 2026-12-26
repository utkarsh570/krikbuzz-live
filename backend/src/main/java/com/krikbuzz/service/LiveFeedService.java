package com.krikbuzz.service;

import com.krikbuzz.entity.Ball;
import com.krikbuzz.entity.Match;
import com.krikbuzz.repo.BallRepository;
import com.krikbuzz.repo.MatchRepository;
import com.krikbuzz.websocket.MatchWebSocketHandler;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.Random;

@Service
public class LiveFeedService {
    private final MatchRepository matches;
    private final BallRepository balls;
    private final MatchWebSocketHandler websocket;
    private final PredictionService predictions;
    private final AiFeatureService aiFeatures;
    private final Random random = new Random();

    public LiveFeedService(MatchRepository matches, BallRepository balls,
                           MatchWebSocketHandler websocket, PredictionService predictions,
                           AiFeatureService aiFeatures) {
        this.matches=matches; this.balls=balls; this.websocket=websocket;
        this.predictions=predictions; this.aiFeatures=aiFeatures;
    }

    @Scheduled(fixedRate=2500)
    public synchronized void scheduledSimulation() {
        generateOneBall("demo");
    }

    @Transactional
    public synchronized Ball generateOneBall(String matchId) {
        Match match = matches.findById(matchId).orElseGet(() ->
                matches.save(new Match("demo", "India vs Australia - Live T20", "India", "Australia")));
        if (match.getLegalBalls() >= 120 || match.getWickets() >= 10) {
            resetMatch(match);
        }

        int overNumber = match.getLegalBalls() / 6 + 1;
        int ballInOver = match.getLegalBalls() % 6 + 1;
        int outcome = random.nextInt(100);
        int runs = outcome < 45 ? 0 : outcome < 68 ? 1 : outcome < 82 ? 2 :
                outcome < 92 ? 4 : outcome < 97 ? 6 : 3;
        int extraRuns = 0;
        String extraType = null;
        boolean wicket = outcome >= 97 && outcome < 100 && random.nextInt(4) == 0;
        if (outcome >= 97 && outcome < 100 && random.nextInt(5) == 0) {
            extraType = random.nextBoolean() ? "wide" : "no_ball";
            extraRuns = 1;
            runs = 0;
            wicket = false;
        }

        match.setRuns(match.getRuns() + runs + extraRuns);
        if (wicket) match.setWickets(match.getWickets() + 1);
        if (extraType == null) match.setLegalBalls(match.getLegalBalls() + 1);
        double overs = match.getLegalBalls() / 6.0;
        match.setRunRate(match.getLegalBalls() == 0 ? 0.0 :
                Math.round(match.getRuns() * 6.0 / match.getLegalBalls() * 100.0) / 100.0);
        matches.save(match);

        long seq = balls.findTopByMatchIdOrderBySeqDesc(matchId).map(Ball::getSeq).orElse(0L) + 1;
        Ball ball = new Ball();
        ball.setMatchId(matchId);
        ball.setSeq(seq);
        ball.setInnings(match.getInnings());
        ball.setOverNumber(overNumber);
        ball.setBallInOver(ballInOver);
        ball.setRuns(runs);
        ball.setExtraRuns(extraRuns);
        ball.setExtraType(extraType);
        ball.setWicket(wicket);
        ball.setDismissalText(wicket ? "Batter is out" : null);
        ball.setBatter("Batter " + ((match.getLegalBalls() % 10) + 1));
        ball.setBowler("Bowler " + ((overNumber % 5) + 1));
        ball.setCommentary(wicket ? "Wicket! " + runs + " run(s) scored." :
                extraType != null ? extraType + ", " + extraRuns + " run(s) added." :
                        runs == 0 ? "No run." : runs + " run(s).");
        ball.setScoreSummary(match.getRuns() + "/" + match.getWickets());
        ball.setCreatedAt(Instant.now());
        balls.save(ball);

        if (extraType == null && match.getLegalBalls() % 6 == 0) {
            predictions.scoreCompletedOver(matchId, match.getInnings(), overNumber);
        }
        websocket.broadcast(matchId, ball);
        afterCommit(() -> aiFeatures.generateBallCommentaryAsync(ball.getId()));

        if (match.getLegalBalls() >= 120 || match.getWickets() >= 10) {
            match.setStatus("INNINGS_COMPLETE");
            matches.save(match);
            int completedInnings = match.getInnings();
            afterCommit(() -> aiFeatures.generateInningsSummaryAsync(matchId, completedInnings));
        }
        return ball;
    }

    private void resetMatch(Match match) {
        match.setRuns(0);
        match.setWickets(0);
        match.setLegalBalls(0);
        match.setRunRate(0.0);
        match.setStatus("LIVE");
        match.setInnings(match.getInnings() >= 2 ? 1 : match.getInnings() + 1);
    }

    private void afterCommit(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            action.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                action.run();
            }
        });
    }
}
