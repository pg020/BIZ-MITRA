package com.bizmitra.dto;

import com.bizmitra.entity.LoanProduct;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class SchemeDtos {

    public static final String DISCLAIMER =
            "This is general information, not a loan offer. Rates, fees and eligibility change; "
                    + "verify every detail on the official page or with the lender before applying. "
                    + "No approval is promised or implied.";

    private SchemeDtos() {
    }

    public record SchemeResponse(
            UUID id,
            String provider,
            String providerType,
            String name,
            String schemeTier,
            BigDecimal amountMin,
            BigDecimal amountMax,
            String interestRateRange,
            String rateType,
            String tenure,
            String fees,
            String collateral,
            String eligibility,
            String documents,
            String applyUrl,
            String source,
            LocalDate lastVerifiedDate,
            String demographicTags
    ) {
        public static SchemeResponse from(LoanProduct p) {
            return new SchemeResponse(p.getId(), p.getProvider(), p.getProviderType(), p.getName(),
                    p.getSchemeTier(), p.getAmountMin(), p.getAmountMax(), p.getInterestRateRange(),
                    p.getRateType(), p.getTenure(), p.getFees(), p.getCollateral(), p.getEligibility(),
                    p.getDocuments(), p.getApplyUrl(), p.getSource(), p.getLastVerifiedDate(),
                    p.getDemographicTags());
        }
    }

    public record ExplainResponse(
            UUID schemeId,
            String explanation,
            String source,
            String disclaimer,
            String applyUrl,
            LocalDate lastVerifiedDate
    ) {
    }

    public record AiAdvisorRequest(
            @Size(max = 400) String query,
            @Size(max = 20) String category,
            @Size(max = 20) String demographic,
            BigDecimal amount,
            boolean forProfile,
            @Size(max = 16) String language
    ) {
    }

    public record AiSchemeAdvice(
            String provider,
            String providerType,
            String name,
            String schemeTier,
            String amountRange,
            String interestRateRange,
            String tenure,
            String collateral,
            String eligibility,
            String documents,
            String whyItFits,
            String applyUrl,
            String lastVerifiedDate
    ) {
    }

    public record AiAdvisorResponse(
            String summary,
            List<AiSchemeAdvice> schemes,
            String source,
            String disclaimer,
            Instant generatedAt
    ) {
    }
}
