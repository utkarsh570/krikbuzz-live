package com.krikbuzz.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "balls", indexes = @Index(name="idx_ball_match_seq", columnList="matchId,seq"))
public class Ball {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable=false)
    private String matchId;
    @Column(nullable=false)
    private long seq;
    private int innings;
    private int overNumber;
    private int ballInOver;
    private int runs;
    private int extraRuns;
    private String extraType;
    private boolean isWicket;
    @Column(length=1000)
    private String dismissalText;
    private String batter;
    private String bowler;
    @Column(length=2000)
    private String commentary;
    @Column(length=100)
    private String scoreSummary;
    private Instant createdAt;

    public Ball() {}
    public Long getId() { return id; }
    public void setId(Long id) { this.id=id; }
    public String getMatchId() { return matchId; }
    public void setMatchId(String matchId) { this.matchId=matchId; }
    public long getSeq() { return seq; }
    public void setSeq(long seq) { this.seq=seq; }
    public int getInnings() { return innings; }
    public void setInnings(int innings) { this.innings=innings; }
    public int getOverNumber() { return overNumber; }
    public void setOverNumber(int overNumber) { this.overNumber=overNumber; }
    public int getBallInOver() { return ballInOver; }
    public void setBallInOver(int ballInOver) { this.ballInOver=ballInOver; }
    public int getRuns() { return runs; }
    public void setRuns(int runs) { this.runs=runs; }
    public int getExtraRuns() { return extraRuns; }
    public void setExtraRuns(int extraRuns) { this.extraRuns=extraRuns; }
    public String getExtraType() { return extraType; }
    public void setExtraType(String extraType) { this.extraType=extraType; }
    public boolean isWicket() { return isWicket; }
    public void setWicket(boolean wicket) { isWicket=wicket; }
    public String getDismissalText() { return dismissalText; }
    public void setDismissalText(String dismissalText) { this.dismissalText=dismissalText; }
    public String getBatter() { return batter; }
    public void setBatter(String batter) { this.batter=batter; }
    public String getBowler() { return bowler; }
    public void setBowler(String bowler) { this.bowler=bowler; }
    public String getCommentary() { return commentary; }
    public void setCommentary(String commentary) { this.commentary=commentary; }
    public String getScoreSummary() { return scoreSummary; }
    public void setScoreSummary(String scoreSummary) { this.scoreSummary=scoreSummary; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt=createdAt; }
}
