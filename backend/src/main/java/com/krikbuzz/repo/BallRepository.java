package com.krikbuzz.repo;

import com.krikbuzz.entity.Ball;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface BallRepository extends JpaRepository<Ball, Long> {
    List<Ball> findByMatchIdOrderBySeqAsc(String matchId);
    List<Ball> findByMatchIdAndSeqGreaterThanOrderBySeqAsc(String matchId, long seq);
    Optional<Ball> findTopByMatchIdOrderBySeqDesc(String matchId);
    List<Ball> findByMatchIdAndInningsAndOverNumberOrderBySeqAsc(String matchId, int innings, int overNumber);
    List<Ball> findByMatchIdAndInningsOrderBySeqAsc(String matchId, int innings);
    Optional<Ball> findTopByMatchIdAndInningsOrderBySeqDesc(String matchId, int innings);
    boolean existsByMatchIdAndInningsAndOverNumber(String matchId, int innings, int overNumber);
}
