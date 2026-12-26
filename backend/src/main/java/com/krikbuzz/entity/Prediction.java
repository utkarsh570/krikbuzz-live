package com.krikbuzz.entity;

import jakarta.persistence.*;

@Entity
@Table(name="predictions", uniqueConstraints=@UniqueConstraint(columnNames={"matchId","userId","innings","overNumber"}))
public class Prediction {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;
    @Column(nullable=false)
    private String matchId;
    @Column(nullable=false)
    private String userId;
    private int innings;
    private int overNumber;
    private String bucket;
    private int pointsAwarded;
    @Column(nullable=false)
    private boolean settled;

    public Prediction() {}
    public Prediction(String matchId, String userId, int innings, int overNumber, String bucket) {
        this.matchId=matchId; this.userId=userId; this.innings=innings; this.overNumber=overNumber; this.bucket=bucket;
    }
    public Long getId() { return id; }
    public String getMatchId() { return matchId; }
    public String getUserId() { return userId; }
    public int getInnings() { return innings; }
    public int getOverNumber() { return overNumber; }
    public String getBucket() { return bucket; }
    public int getPointsAwarded() { return pointsAwarded; }
    public void setPointsAwarded(int pointsAwarded) { this.pointsAwarded=pointsAwarded; }
    public boolean isSettled() { return settled; }
    public void setSettled(boolean settled) { this.settled=settled; }
}
