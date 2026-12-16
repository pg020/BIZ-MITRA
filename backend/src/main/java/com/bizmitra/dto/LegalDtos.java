package com.bizmitra.dto;

import com.bizmitra.entity.LegalRequirement;

import java.util.List;
import java.util.UUID;

public final class LegalDtos {

    public static final String DISCLAIMER =
            "This checklist is general information, not legal advice. Rules change and state rules differ. "
                    + "Verify every item on the official portal or with a licensed professional before acting.";

    private LegalDtos() {
    }

    public record RequirementDto(
            UUID id,
            String licenseName,
            String authority,
            String applicabilityRule,
            String renewalPeriod,
            String officialUrl,
            String notes
    ) {
        public static RequirementDto from(LegalRequirement r) {
            return new RequirementDto(r.getId(), r.getLicenseName(), r.getAuthority(),
                    r.getApplicabilityRule(), r.getRenewalPeriod(), r.getOfficialUrl(), r.getNotes());
        }
    }

    public record ChecklistResponse(
            String businessStructure,
            String businessCategory,
            String state,
            String disclaimer,
            List<RequirementDto> requirements
    ) {
    }

    public record ExplainResponse(UUID requirementId, String explanation, String source, String disclaimer) {
    }
}
