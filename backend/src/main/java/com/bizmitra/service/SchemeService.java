package com.bizmitra.service;

import com.bizmitra.dto.SchemeDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.entity.LoanProduct;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.LoanProductRepository;
import com.bizmitra.util.Languages;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
public class SchemeService {

    private static final List<String> ALL_TYPES =
            List.of("GOVT_SCHEME", "PUBLIC_BANK", "PRIVATE_BANK");
    private static final Set<String> DEMOGRAPHICS = Set.of("WOMEN", "SENIOR", "ALL");

    private final LoanProductRepository products;
    private final GeminiClient gemini;

    public SchemeService(LoanProductRepository products, GeminiClient gemini) {
        this.products = products;
        this.gemini = gemini;
    }

    @Transactional(readOnly = true)
    public List<SchemeDtos.SchemeResponse> list(String category, String demographic, BigDecimal amount,
                                                FounderProfile profile) {
        List<String> types = switch (normalize(category)) {
            case "BANK" -> List.of("PUBLIC_BANK", "PRIVATE_BANK");
            case "GOVT" -> List.of("GOVT_SCHEME");
            case "", "ALL" -> ALL_TYPES;
            default -> throw ApiException.badRequest("INVALID_CATEGORY", "category must be BANK or GOVT");
        };
        if (amount != null && amount.signum() < 0) {
            throw ApiException.badRequest("INVALID_AMOUNT", "amount cannot be negative");
        }

        Set<String> tags = new HashSet<>();
        if (StringUtils.hasText(demographic)) {
            String tag = normalize(demographic);
            if (!DEMOGRAPHICS.contains(tag)) {
                throw ApiException.badRequest("INVALID_DEMOGRAPHIC", "demographic must be WOMEN or SENIOR");
            }
            if (!"ALL".equals(tag)) {
                tags.add(tag);
            }
        }
        if (profile != null) {
            if ("FEMALE".equalsIgnoreCase(profile.getGender()) || "WOMAN".equalsIgnoreCase(profile.getGender())) {
                tags.add("WOMEN");
            }
            if (profile.getAge() != null && profile.getAge() >= 60) {
                tags.add("SENIOR");
            }
        }

        return products.search(types, amount).stream()
                .filter(p -> tags.isEmpty() || "ALL".equals(p.getDemographicTags())
                        || tags.contains(p.getDemographicTags()))
                .map(SchemeDtos.SchemeResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public SchemeDtos.SchemeResponse get(UUID id) {
        LoanProduct product = products.findById(id)
                .orElseThrow(() -> ApiException.notFound("SCHEME_NOT_FOUND", "Scheme not found"));
        return SchemeDtos.SchemeResponse.from(product);
    }

    public SchemeDtos.ExplainResponse explain(UUID id, String language) {
        LoanProduct product = products.findById(id)
                .orElseThrow(() -> ApiException.notFound("SCHEME_NOT_FOUND", "Scheme not found"));
        String lang = Languages.isSupported(language) ? language : "en";
        String prompt = "Explain this Indian business loan or government scheme to a first-time founder, in "
                + Languages.name(lang) + " (" + lang + "), using very simple words and at most 110 words. "
                + "Do not promise approval, do not invent rates, and only use the facts below.\n"
                + "Name: " + product.getName() + "\n"
                + "Provider: " + product.getProvider() + " (" + product.getProviderType() + ")\n"
                + "Amount range: " + product.getAmountMin() + " to " + product.getAmountMax() + " INR\n"
                + "Interest: " + product.getInterestRateRange() + " (" + product.getRateType() + ")\n"
                + "Tenure: " + product.getTenure() + "\n"
                + "Fees: " + product.getFees() + "\n"
                + "Collateral: " + product.getCollateral() + "\n"
                + "Eligibility: " + product.getEligibility() + "\n"
                + "Documents: " + product.getDocuments() + "\n"
                + "Official page: " + product.getApplyUrl() + "\n"
                + "Source: " + product.getSource() + " (last verified " + product.getLastVerifiedDate() + ")";

        Optional<String> ai = gemini.generate(prompt, 500);
        return new SchemeDtos.ExplainResponse(id, ai.orElseGet(() -> fallback(product)),
                ai.isPresent() ? "GEMINI" : "LOCAL_FALLBACK", SchemeDtos.DISCLAIMER,
                product.getApplyUrl(), product.getLastVerifiedDate());
    }

    private String fallback(LoanProduct product) {
        StringBuilder sb = new StringBuilder();
        sb.append(product.getName());
        if (StringUtils.hasText(product.getProvider())) {
            sb.append(" is offered by ").append(product.getProvider());
        }
        sb.append('.');
        if (product.getAmountMin() != null && product.getAmountMax() != null) {
            sb.append(" Amount range: ").append(product.getAmountMin()).append(" to ")
                    .append(product.getAmountMax()).append(" INR.");
        }
        if (StringUtils.hasText(product.getInterestRateRange())) {
            sb.append(" Interest: ").append(product.getInterestRateRange());
            if (StringUtils.hasText(product.getRateType())) {
                sb.append(" (").append(product.getRateType()).append(')');
            }
            sb.append('.');
        }
        if (StringUtils.hasText(product.getTenure())) {
            sb.append(" Tenure: ").append(product.getTenure()).append('.');
        }
        if (StringUtils.hasText(product.getEligibility())) {
            sb.append(" Who can apply: ").append(product.getEligibility());
        }
        if (StringUtils.hasText(product.getApplyUrl())) {
            sb.append(" Check the official page: ").append(product.getApplyUrl());
        }
        sb.append(" Source: ").append(product.getSource())
                .append(" (last verified ").append(product.getLastVerifiedDate()).append(").");
        return sb.toString();
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
    }
}
