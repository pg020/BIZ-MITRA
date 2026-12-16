package com.bizmitra.service;

import com.bizmitra.dto.LegalDtos;
import com.bizmitra.entity.LegalRequirement;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.LegalRequirementRepository;
import com.bizmitra.util.Languages;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
public class LegalService {

    private static final Set<String> STRUCTURES =
            Set.of("SOLE_PROPRIETORSHIP", "PARTNERSHIP", "LLP", "PRIVATE_LIMITED");

    private final LegalRequirementRepository requirements;
    private final GeminiClient gemini;

    public LegalService(LegalRequirementRepository requirements, GeminiClient gemini) {
        this.requirements = requirements;
        this.gemini = gemini;
    }

    @Transactional(readOnly = true)
    public LegalDtos.ChecklistResponse checklist(String structure, String category, String state) {
        String normalizedStructure = normalizeStructure(structure);
        String normalizedCategory = StringUtils.hasText(category)
                ? category.trim().toUpperCase(Locale.ROOT) : null;
        String normalizedState = StringUtils.hasText(state) ? state.trim() : null;

        List<LegalRequirement> rows = requirements.findChecklist(
                List.of(normalizedStructure, "ALL"), normalizedCategory, normalizedState);
        return new LegalDtos.ChecklistResponse(normalizedStructure, normalizedCategory, normalizedState,
                LegalDtos.DISCLAIMER, rows.stream().map(LegalDtos.RequirementDto::from).toList());
    }

    public LegalDtos.ExplainResponse explain(UUID requirementId, String language) {
        LegalRequirement requirement = requirements.findById(requirementId)
                .orElseThrow(() -> ApiException.notFound("REQUIREMENT_NOT_FOUND", "Legal requirement not found"));
        String lang = Languages.isSupported(language) ? language : "en";
        String prompt = "Explain this business licence to a first-time founder in India, in "
                + Languages.name(lang) + " (" + lang + "), using very simple words and at most 100 words. "
                + "Do not give legal advice or invent rules; only explain what is written below.\n"
                + "Licence: " + requirement.getLicenseName() + "\n"
                + "Authority: " + requirement.getAuthority() + "\n"
                + "When it applies: " + requirement.getApplicabilityRule() + "\n"
                + "Renewal: " + requirement.getRenewalPeriod() + "\n"
                + "Notes: " + requirement.getNotes() + "\n"
                + "Official portal: " + requirement.getOfficialUrl();

        Optional<String> ai = gemini.generate(prompt, 500);
        String explanation = ai.orElseGet(() -> fallback(requirement));
        return new LegalDtos.ExplainResponse(requirementId, explanation,
                ai.isPresent() ? "GEMINI" : "LOCAL_FALLBACK", LegalDtos.DISCLAIMER);
    }

    private String fallback(LegalRequirement requirement) {
        StringBuilder sb = new StringBuilder();
        sb.append(requirement.getLicenseName());
        if (StringUtils.hasText(requirement.getAuthority())) {
            sb.append(" is handled by ").append(requirement.getAuthority()).append('.');
        } else {
            sb.append('.');
        }
        if (StringUtils.hasText(requirement.getApplicabilityRule())) {
            sb.append(' ').append(requirement.getApplicabilityRule());
        }
        if (StringUtils.hasText(requirement.getRenewalPeriod())) {
            sb.append(" Renewal: ").append(requirement.getRenewalPeriod()).append('.');
        }
        if (StringUtils.hasText(requirement.getOfficialUrl())) {
            sb.append(" Apply or verify here: ").append(requirement.getOfficialUrl());
        }
        return sb.toString();
    }

    private String normalizeStructure(String structure) {
        if (!StringUtils.hasText(structure)) {
            throw ApiException.badRequest("STRUCTURE_REQUIRED",
                    "structure is required (SOLE_PROPRIETORSHIP, PARTNERSHIP, LLP or PRIVATE_LIMITED)");
        }
        String value = structure.trim().toUpperCase(Locale.ROOT).replace(' ', '_').replace('-', '_');
        value = switch (value) {
            case "PROPRIETORSHIP", "SOLE_PROPRIETOR" -> "SOLE_PROPRIETORSHIP";
            case "PVT_LTD", "PRIVATE_LIMITED_COMPANY", "PRIVATE_LTD" -> "PRIVATE_LIMITED";
            case "LIMITED_LIABILITY_PARTNERSHIP" -> "LLP";
            default -> value;
        };
        if (!STRUCTURES.contains(value)) {
            throw ApiException.badRequest("INVALID_STRUCTURE",
                    "structure must be SOLE_PROPRIETORSHIP, PARTNERSHIP, LLP or PRIVATE_LIMITED");
        }
        return value;
    }
}
