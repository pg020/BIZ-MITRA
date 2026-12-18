package com.bizmitra.service;

import com.bizmitra.config.AppProperties;
import com.fasterxml.jackson.databind.JsonNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Thin Gemini client. One call per message. Any quota/transport failure returns Optional.empty()
 * so callers can switch to the always-available local mentor/plan fallback.
 */
@Component
public class GeminiClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiClient.class);

    private static final Duration RETRY_BUDGET = Duration.ofSeconds(35);

    private final AppProperties props;
    private final RestClient restClient;
    private final AtomicBoolean missingKeyLogged = new AtomicBoolean(false);

    public GeminiClient(AppProperties props, RestClient.Builder builder) {
        this.props = props;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(Math.max(5, props.gemini().timeoutSeconds())));
        this.restClient = builder
                .baseUrl(props.gemini().baseUrl())
                .requestFactory(factory)
                .build();
    }

    public Optional<String> generate(String prompt) {
        return generate(prompt, 900);
    }

    public Optional<String> generate(String prompt, int maxOutputTokens) {
        return callGemini(Map.of(
                "contents", List.of(Map.of(
                        "role", "user",
                        "parts", List.of(Map.of("text", prompt)))),
                "generationConfig", Map.of(
                        "temperature", 0.6,
                        "maxOutputTokens", maxOutputTokens)));
    }

    public Optional<String> generateJson(String prompt, int maxOutputTokens) {
        return callGemini(Map.of(
                "contents", List.of(Map.of(
                        "role", "user",
                        "parts", List.of(Map.of("text", prompt)))),
                "generationConfig", Map.of(
                        "temperature", 0.25,
                        "maxOutputTokens", maxOutputTokens,
                        "responseMimeType", "application/json")));
    }

    public Optional<String> generateFromAudioJson(String prompt, String audioBase64, String mimeType,
                                                  int maxOutputTokens) {
        if (!StringUtils.hasText(audioBase64)) {
            return Optional.empty();
        }
        String safeMime = StringUtils.hasText(mimeType) ? mimeType.trim() : "audio/webm";
        int semi = safeMime.indexOf(';');
        if (semi > 0) {
            safeMime = safeMime.substring(0, semi).trim();
        }
        return callGemini(Map.of(
                "contents", List.of(Map.of(
                        "role", "user",
                        "parts", List.of(
                                Map.of("inlineData", Map.of("mimeType", safeMime, "data", audioBase64)),
                                Map.of("text", prompt)))),
                "generationConfig", Map.of(
                        "temperature", 0.25,
                        "maxOutputTokens", maxOutputTokens,
                        "responseMimeType", "application/json")));
    }

    /** Text answer about an attached picture or PDF. */
    public Optional<String> generateWithFile(String prompt, String fileBase64, String mimeType, int maxOutputTokens) {
        return callGemini(Map.of(
                "contents", List.of(Map.of(
                        "role", "user",
                        "parts", List.of(
                                Map.of("inlineData", Map.of("mimeType", mimeType, "data", fileBase64)),
                                Map.of("text", prompt)))),
                "generationConfig", Map.of(
                        "temperature", 0.6,
                        "maxOutputTokens", maxOutputTokens)));
    }

    private Optional<String> callGemini(Map<String, Object> payload) {
        if (!StringUtils.hasText(props.gemini().apiKey())) {
            if (missingKeyLogged.compareAndSet(false, true)) {
                log.warn("GEMINI_API_KEY is not set — using built-in local fallback mode");
            }
            return Optional.empty();
        }

        long started = System.nanoTime();
        for (int attempt = 1; attempt <= 4; attempt++) {
            try {
                JsonNode response = restClient.post()
                        .uri(uri -> uri.path("/v1beta/models/{model}:generateContent")
                                .build(props.gemini().model()))
                        .header("x-goog-api-key", props.gemini().apiKey())
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(payload)
                        .retrieve()
                        .body(JsonNode.class);
                return extractText(response);
            } catch (RestClientResponseException e) {
                int status = e.getStatusCode().value();
                log.warn("Gemini request failed with status {} (attempt {})", status, attempt);
                if (status != 429 && status < 500) {
                    return Optional.empty();
                }
            } catch (Exception e) {
                log.warn("Gemini request failed: {} (attempt {})", e.getClass().getSimpleName(), attempt);
            }
            // the browser gives up after 70 seconds, so do not start another slow attempt near that limit
            if (System.nanoTime() - started > RETRY_BUDGET.toNanos()) {
                return Optional.empty();
            }
            if (attempt < 4) {
                sleep(500L * attempt);
            }
        }
        return Optional.empty();
    }

    private Optional<String> extractText(JsonNode response) {
        if (response == null) {
            return Optional.empty();
        }
        String blockReason = response.path("promptFeedback").path("blockReason").asText("");
        if (!blockReason.isBlank()) {
            log.warn("Gemini blocked the prompt: {}", blockReason);
            return Optional.empty();
        }
        JsonNode parts = response.path("candidates").path(0).path("content").path("parts");
        StringBuilder text = new StringBuilder();
        if (parts.isArray()) {
            for (JsonNode part : parts) {
                String value = part.path("text").asText("");
                if (!value.isBlank()) {
                    text.append(value);
                }
            }
        }
        String result = text.toString().trim();
        return result.isBlank() ? Optional.empty() : Optional.of(result);
    }

    private void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
