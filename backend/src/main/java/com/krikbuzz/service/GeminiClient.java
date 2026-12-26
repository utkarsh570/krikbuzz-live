package com.krikbuzz.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class GeminiClient {
    private final String apiKey;
    private final String model;
    private final RestClient client;

    public GeminiClient(
            @Value("${llm.api.url:https://googleapis.com}") String apiUrl,
            @Value("${llm.api.key:}") String apiKey,
            @Value("${llm.model:gemini-2.5-flash}") String model) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model;
        this.client = RestClient.builder().baseUrl(apiUrl).build();
    }

    public Optional<String> complete(String systemPrompt, String userPrompt, double temperature) {
        if (apiKey.isBlank()) return Optional.empty();
        Map<String, Object> body = Map.of(
                "model", model,
                "temperature", temperature,
                "messages", List.of(
                        Map.of("role", "system", "content", systemPrompt),
                        Map.of("role", "user", "content", userPrompt)));
        try {
            JsonNode response = client.post()
                    .uri("/v1/chat/completions")
                    .contentType(MediaType.APPLICATION_JSON)
                    .headers(headers -> headers.setBearerAuth(apiKey))
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);
            JsonNode content = response == null ? null :
                    response.path("choices").path(0).path("message").path("content");
            if (content == null || !content.isTextual() || content.asText().isBlank()) return Optional.empty();
            return Optional.of(content.asText().trim());
        } catch (RestClientException | IllegalStateException ex) {
            return Optional.empty();
        }
    }
}
