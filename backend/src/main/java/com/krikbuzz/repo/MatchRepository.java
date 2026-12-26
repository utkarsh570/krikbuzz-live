package com.krikbuzz.repo;

import com.krikbuzz.entity.Match;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MatchRepository extends JpaRepository<Match, String> {}
