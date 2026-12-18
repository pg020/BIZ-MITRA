package com.bizmitra.dto;

import com.bizmitra.entity.FounderProfile;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class ProfileDtos {

    private ProfileDtos() {
    }

    public record ProfileResponse(
            UUID id,
            String fullName,
            String email,
            String preferredLanguage,
            boolean autoDetectLanguage,
            Integer age,
            String gender,
            String assistanceMode,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ProfileResponse from(FounderProfile p) {
            return new ProfileResponse(p.getId(), p.getFullName(), p.getEmail(), p.getPreferredLanguage(),
                    p.isAutoDetectLanguage(), p.getAge(), p.getGender(), p.getAssistanceMode(),
                    p.getCreatedAt(), p.getUpdatedAt());
        }
    }

    public record UpdateProfileRequest(
            @Size(max = 120) String fullName,
            @Pattern(regexp = "^(hi|bn|te|ta|mr|gu|kn|ml|pa|or|as|ur|en)$",
                    message = "preferredLanguage must be one of hi,bn,te,ta,mr,gu,kn,ml,pa,or,as,ur,en")
            String preferredLanguage,
            Boolean autoDetectLanguage,
            @Min(value = 13, message = "age must be at least 13")
            @Max(value = 110, message = "age must be at most 110")
            Integer age,
            @Size(max = 24) String gender,
            @Pattern(regexp = "^(MANUAL|AUTOMATIC)$", message = "assistanceMode must be MANUAL or AUTOMATIC")
            String assistanceMode
    ) {
    }

    public record DeleteResponse(boolean signInRemoved) {
    }
}
