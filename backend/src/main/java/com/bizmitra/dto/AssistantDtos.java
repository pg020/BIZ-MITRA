package com.bizmitra.dto;

import com.bizmitra.entity.AiChat;
import com.bizmitra.entity.AiChatMessage;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AssistantDtos {

    private AssistantDtos() {
    }

    public record Attachment(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Pattern(regexp = "^(image/(jpeg|png|webp)|application/pdf)$", message = "unsupported file type")
            String mimeType,
            @NotBlank @Size(max = 2_800_000) String base64
    ) {
    }

    public record SendRequest(
            UUID chatId,
            @NotBlank @Size(max = 2000) String message,
            @Pattern(regexp = ProjectDtos.LANGUAGE_REGEX, message = "unsupported language") String language,
            @Pattern(regexp = "^(IDEAS|COST)$", message = "tool must be IDEAS or COST") String tool,
            @Valid Attachment attachment
    ) {
    }

    public record RenameRequest(@NotBlank @Size(max = 120) String title) {
    }

    public record ChatSummary(UUID id, String title, String language, Instant createdAt, Instant updatedAt) {
        public static ChatSummary from(AiChat c) {
            return new ChatSummary(c.getId(), c.getTitle(), c.getLanguage(), c.getCreatedAt(), c.getUpdatedAt());
        }
    }

    public record Message(UUID id, String sender, String content, String language, String fileName, Instant createdAt) {
        public static Message from(AiChatMessage m) {
            return new Message(m.getId(), m.getSender().name(), m.getContent(), m.getDetectedLanguage(),
                    m.getFileName(), m.getCreatedAt());
        }
    }

    public record SendResponse(ChatSummary chat, Message question, Message reply) {
    }

    public record ChatDetail(ChatSummary chat, List<Message> messages) {
    }

    /** The guest's browser sends the recent turns itself: nothing from a guest is stored. */
    public record GuestTurn(boolean mine, @NotBlank @Size(max = 4000) String text) {
    }

    public record GuestRequest(
            @NotBlank @Size(max = 1000) String message,
            @Pattern(regexp = ProjectDtos.LANGUAGE_REGEX, message = "unsupported language") String language,
            @Pattern(regexp = ProjectDtos.LANGUAGE_REGEX, message = "unsupported chatLanguage") String chatLanguage,
            @Size(max = 8) List<@Valid GuestTurn> history
    ) {
    }

    public record GuestResponse(String reply, String language, String chatLanguage) {
    }
}
