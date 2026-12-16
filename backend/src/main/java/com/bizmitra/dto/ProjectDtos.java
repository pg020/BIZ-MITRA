package com.bizmitra.dto;

import com.bizmitra.entity.BusinessProject;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public final class ProjectDtos {

    public static final String LANGUAGE_REGEX = "^(hi|bn|te|ta|mr|gu|kn|ml|pa|or|as|ur|en)$";
    public static final String STAGE_REGEX = "^(IDEA|PLANNING|LAUNCHED|RUNNING|PAUSED)$";

    private ProjectDtos() {
    }

    public record ProjectRequest(
            @NotBlank(message = "name is required")
            @Size(max = 120) String name,
            @Size(max = 80) String category,
            @Size(max = 4000) String description,
            @Size(max = 160) String location,
            @PositiveOrZero BigDecimal estimatedBudget,
            @Pattern(regexp = LANGUAGE_REGEX, message = "unsupported projectLanguage") String projectLanguage,
            @Pattern(regexp = STAGE_REGEX, message = "stage must be IDEA, PLANNING, LAUNCHED, RUNNING or PAUSED")
            String stage
    ) {
    }

    public record ProjectResponse(
            UUID id,
            String name,
            String category,
            String description,
            String location,
            BigDecimal estimatedBudget,
            String projectLanguage,
            String stage,
            boolean archived,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ProjectResponse from(BusinessProject p) {
            return new ProjectResponse(p.getId(), p.getName(), p.getCategory(), p.getDescription(), p.getLocation(),
                    p.getEstimatedBudget(), p.getProjectLanguage(), p.getStage(), p.isArchived(),
                    p.getCreatedAt(), p.getUpdatedAt());
        }
    }
}
