package com.bizmitra.dto;

import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public final class VoiceDtos {

    private VoiceDtos() {
    }

    public record FieldOption(String value, String label) {
    }

    public record VisibleField(
            String name,
            String label,
            String type,
            List<FieldOption> options
    ) {
    }

    public record InterpretRequest(
            @Size(max = 2000) String transcript,
            @Size(max = 2000000) String audioBase64,
            @Size(max = 80) String audioMimeType,
            @Size(max = 16) String language,
            boolean signedIn,
            @Size(max = 200) String route,
            @Size(max = 80) String activeModal,
            List<VisibleField> visibleFields
    ) {
    }

    public record InterpretResponse(
            String transcript,
            String action,
            String target,
            String languageCode,
            String themeMode,
            Map<String, String> fields,
            boolean submit,
            String mentorMessage,
            String reply,
            String source
    ) {
    }
}
