package com.bizmitra.dto;

import com.bizmitra.entity.ProjectBlueprint;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class BlueprintDtos {

    private BlueprintDtos() {
    }

    public record Item(String name, String detail) {
    }

    public record Phase(String name, String when, List<String> steps) {
    }

    /** kind: ONE_TIME or DAILY. Amounts are AI estimates in rupees. */
    public record Cost(String name, String kind, long min, long max, String note) {
    }

    /** Totals are added up here from the cost lines, never taken from the AI. */
    public record Totals(long setupMin, long setupMax, long dailyMin, long dailyMax) {
    }

    public record Content(
            String overview,
            List<String> objectives,
            List<Item> features,
            List<Item> tools,
            List<Phase> roadmap,
            List<Cost> costs,
            Totals totals,
            List<Item> resources,
            List<String> improvements,
            List<String> future
    ) {
    }


    public record Response(UUID projectId, Content content, String language, Instant createdAt, Instant updatedAt) {
        public static Response from(ProjectBlueprint b) {
            return new Response(b.getProjectId(), b.getContent(), b.getLanguage(), b.getCreatedAt(), b.getUpdatedAt());
        }
    }
}
