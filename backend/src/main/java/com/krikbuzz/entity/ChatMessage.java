package com.krikbuzz.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="chat_messages", indexes=@Index(name="idx_chat_match_created", columnList="matchId,createdAt"))
public class ChatMessage {
    @Id
    @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;
    @Column(nullable=false)
    private String matchId;
    @Column(nullable=false)
    private String userId;
    @Column(nullable=false)
    private String userName;
    @Column(nullable=false, length=1000)
    private String text;
    @Column(nullable=false)
    private Instant createdAt;

    public ChatMessage() {}
    public ChatMessage(String matchId, String userId, String userName, String text, Instant createdAt) {
        this.matchId=matchId; this.userId=userId; this.userName=userName; this.text=text; this.createdAt=createdAt;
    }
    public Long getId() { return id; }
    public String getMatchId() { return matchId; }
    public String getUserId() { return userId; }
    public String getUserName() { return userName; }
    public String getText() { return text; }
    public Instant getCreatedAt() { return createdAt; }
}
