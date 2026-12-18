package com.bizmitra.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public final class VoiceDtos {

    private VoiceDtos() {
    }

    public record FieldOption(String value, String label) {
    }

    public record VisibleField(
            @Size(max = 80) String name,
            @Size(max = 200) String label,
            @Size(max = 40) String type,
            @Size(max = 40) List<FieldOption> options
    ) {
    }

    /** A button or link the app registered for voice. manual = the app will only point at it, never press it. */
    public record Control(@Size(max = 40) String id, @Size(max = 120) String label, boolean manual) {
    }

    public record InterpretRequest(
            @Size(max = 2000) String transcript,
            @Size(max = 2000000) String audioBase64,
            @Size(max = 80) String audioMimeType,
            @Size(max = 16) String language,
            boolean signedIn,
            @Size(max = 200) String route,
            @Size(max = 80) String activeModal,
            @Size(max = 30) List<@Valid VisibleField> visibleFields,
            @Size(max = 60) List<@Valid Control> controls,
            /* what was said just before, so an answer to our own question makes sense */
            @Size(max = 600) String previous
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
            String source,
            String spokenLanguage,
            String controlId
    ) {
        public InterpretResponse(String transcript, String action, String target, String languageCode, String themeMode,
                                 Map<String, String> fields, boolean submit, String mentorMessage, String reply,
                                 String source) {
            this(transcript, action, target, languageCode, themeMode, fields, submit, mentorMessage, reply, source,
                    null, null);
        }
    }
}
