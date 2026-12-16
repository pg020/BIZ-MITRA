package com.bizmitra.dto;

import com.bizmitra.entity.BusinessPlan;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

public final class PlanDtos {

    public static final String KEY_EXECUTIVE_SUMMARY = "executiveSummary";
    public static final String KEY_TARGET_CUSTOMERS = "targetCustomers";
    public static final String KEY_REVENUE_MODEL = "revenueModel";
    public static final String KEY_CAPITAL_RECOMMENDED = "capitalRecommended";
    public static final String KEY_CAPITAL_OVER = "capitalOverInvestment";
    public static final String KEY_CAPITAL_UNDER = "capitalUnderInvestment";
    public static final String KEY_RISKS = "risks";
    public static final String KEY_NON_RISKS = "nonRisks";

    private PlanDtos() {
    }

    public record PlanSectionDto(String content, String label) {
    }

    public record PlanResponse(
            UUID id,
            UUID projectId,
            Map<String, PlanSectionDto> sections,
            int versionNumber,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static PlanResponse from(BusinessPlan p) {
            Map<String, String> labels = p.getSectionLabels() == null ? Map.of() : p.getSectionLabels();
            Map<String, PlanSectionDto> sections = new LinkedHashMap<>();
            put(sections, KEY_EXECUTIVE_SUMMARY, p.getExecutiveSummary(), labels);
            put(sections, KEY_TARGET_CUSTOMERS, p.getTargetCustomers(), labels);
            put(sections, KEY_REVENUE_MODEL, p.getRevenueModel(), labels);
            put(sections, KEY_CAPITAL_RECOMMENDED, p.getCapitalRecommended(), labels);
            put(sections, KEY_CAPITAL_OVER, p.getCapitalOverInvestment(), labels);
            put(sections, KEY_CAPITAL_UNDER, p.getCapitalUnderInvestment(), labels);
            put(sections, KEY_RISKS, p.getRisks(), labels);
            put(sections, KEY_NON_RISKS, p.getNonRisks(), labels);
            return new PlanResponse(p.getId(), p.getProjectId(), sections, p.getVersionNumber(),
                    p.getCreatedAt(), p.getUpdatedAt());
        }

        private static void put(Map<String, PlanSectionDto> target, String key, String content,
                                Map<String, String> labels) {
            target.put(key, new PlanSectionDto(content, labels.getOrDefault(key, BusinessPlan.LABEL_AI)));
        }
    }

    public record PlanUpdateRequest(Map<String, String> sections) {
    }

    public record GeneratePlanRequest(String extraContext) {
    }
}
