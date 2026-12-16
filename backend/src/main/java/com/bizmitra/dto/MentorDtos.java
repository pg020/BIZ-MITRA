package com.bizmitra.dto;

import com.bizmitra.entity.MentorMessage;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class MentorDtos {

    private MentorDtos() {
    }

    public record ChatRequest(
            @NotBlank(message = "message is required")
            @Size(max = 2000) String message,
            @Pattern(regexp = "^(TEXT|VOICE|SLIDES)$", message = "inputMode must be TEXT, VOICE or SLIDES")
            String inputMode,
            @Pattern(regexp = ProjectDtos.LANGUAGE_REGEX, message = "unsupported language") String language
    ) {
    }

    public record ChatResponse(
            UUID projectId,
            String reply,
            String detectedLanguage,
            String source,
            UUID messageId,
            Instant createdAt
    ) {
    }

    public record MessageResponse(
            UUID id,
            String sender,
            String content,
            String detectedLanguage,
            String inputMode,
            String source,
            Instant createdAt
    ) {
        public static MessageResponse from(MentorMessage m) {
            return new MessageResponse(m.getId(), m.getSender().name(), m.getContent(), m.getDetectedLanguage(),
                    m.getInputMode().name(), m.getSource().name(), m.getCreatedAt());
        }
    }

    public record ChatHistoryResponse(UUID projectId, List<MessageResponse> messages) {
    }
}
