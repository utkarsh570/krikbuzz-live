package com.krikbuzz.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class ApiDtos {
    public record PredictionRequest(int innings, int over, @NotBlank String bucket) {}
    public record ChatRequest(@NotBlank @Size(max=1000) String text) {}
    public record AskRequest(@NotBlank String question) {}
    public record AnswerResponse(String answer) {}
    public record LeaderboardEntry(String userId, String name, int points, int correctPredictions) {}
}
