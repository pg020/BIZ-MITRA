package com.bizmitra.dto;

import com.bizmitra.entity.ProjectTask;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class TaskDtos {

    private TaskDtos() {
    }

    public record TaskRequest(
            @NotBlank(message = "title is required")
            @Size(max = 200) String title,
            @Size(max = 4000) String description,
            LocalDate dueDate
    ) {
    }

    public record TaskUpdateRequest(
            @Size(max = 200) String title,
            @Size(max = 4000) String description,
            @Pattern(regexp = "^(TODO|IN_PROGRESS|DONE)$", message = "status must be TODO, IN_PROGRESS or DONE")
            String status,
            LocalDate dueDate
    ) {
    }

    public record TaskResponse(
            UUID id,
            UUID projectId,
            String title,
            String description,
            String status,
            LocalDate dueDate,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static TaskResponse from(ProjectTask t) {
            return new TaskResponse(t.getId(), t.getProjectId(), t.getTitle(), t.getDescription(),
                    t.getStatus().name(), t.getDueDate(), t.getCreatedAt(), t.getUpdatedAt());
        }
    }
}
