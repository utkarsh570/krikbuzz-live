package com.krikbuzz.repo;

import com.krikbuzz.entity.Prediction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PredictionRepository extends JpaRepository<Prediction, Long> {
    Optional<Prediction> findByMatchIdAndUserIdAndInningsAndOverNumber(String matchId, String userId, int innings, int overNumber);
    List<Prediction> findByMatchId(String matchId);
    List<Prediction> findByMatchIdAndSettledFalseAndOverNumberAndInnings(String matchId, int overNumber, int innings);
    List<Prediction> findByMatchIdAndOverNumberAndInnings(String matchId, int overNumber, int innings);
}
