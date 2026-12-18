package com.bizmitra.service;

import com.bizmitra.dto.PlanDtos;
import com.bizmitra.entity.BusinessPlan;
import com.bizmitra.entity.BusinessProject;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.BusinessPlanRepository;
import com.bizmitra.util.Languages;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
public class BusinessPlanService {

    private static final Set<String> SECTION_KEYS = Set.of(
            PlanDtos.KEY_EXECUTIVE_SUMMARY,
            PlanDtos.KEY_TARGET_CUSTOMERS,
            PlanDtos.KEY_REVENUE_MODEL,
            PlanDtos.KEY_CAPITAL_RECOMMENDED,
            PlanDtos.KEY_CAPITAL_OVER,
            PlanDtos.KEY_CAPITAL_UNDER,
            PlanDtos.KEY_RISKS,
            PlanDtos.KEY_NON_RISKS);

    private final BusinessPlanRepository plans;
    private final ProjectService projects;
    private final GeminiClient gemini;
    private final ObjectMapper objectMapper;

    public BusinessPlanService(BusinessPlanRepository plans, ProjectService projects, GeminiClient gemini,
                               ObjectMapper objectMapper) {
        this.plans = plans;
        this.projects = projects;
        this.gemini = gemini;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public PlanDtos.PlanResponse get(FounderProfile profile, UUID projectId) {
        projects.require(profile.getId(), projectId);
        BusinessPlan plan = plans.findByProjectId(projectId)
                .orElseThrow(() -> ApiException.notFound("PLAN_NOT_FOUND",
                        "No business plan exists yet. Generate one first."));
        return PlanDtos.PlanResponse.from(plan);
    }

    /** Not transactional on purpose: a slow AI answer must not hold one of the few database connections. */
    public PlanDtos.PlanResponse generate(FounderProfile profile, UUID projectId,
                                          PlanDtos.GeneratePlanRequest req) {
        BusinessProject project = projects.require(profile.getId(), projectId);
        String language = StringUtils.hasText(project.getProjectLanguage())
                ? project.getProjectLanguage() : profile.getPreferredLanguage();

        Map<String, String> content = null;
        boolean fromAi = false;
        Optional<String> raw = gemini.generate(buildPrompt(project, req == null ? null : req.extraContext(), language),
                2200);
        if (raw.isPresent()) {
            content = parseSections(raw.get());
            fromAi = content != null;
        }
        if (content == null) {
            content = localSections(project);
        }

        BusinessPlan plan = plans.findByProjectId(projectId).orElseGet(() -> {
            BusinessPlan created = new BusinessPlan();
            created.setProjectId(projectId);
            created.setVersionNumber(0);
            return created;
        });
        if (plan.getVersionNumber() > 0) {
            plan.setVersionNumber(plan.getVersionNumber() + 1);
        } else {
            plan.setVersionNumber(1);
        }
        applySections(plan, content);
        plan.setSectionLabels(labelsFor(content.keySet(), fromAi ? BusinessPlan.LABEL_AI : BusinessPlan.LABEL_ASSUMPTION));
        plan.setConfirmedFacts(factsFor(project));
        return PlanDtos.PlanResponse.from(plans.save(plan));
    }

    @Transactional
    public PlanDtos.PlanResponse update(FounderProfile profile, UUID projectId, PlanDtos.PlanUpdateRequest req) {
        projects.require(profile.getId(), projectId);
        if (req.sections() == null || req.sections().isEmpty()) {
            throw ApiException.badRequest("EMPTY_UPDATE", "Provide at least one section to update");
        }
        for (String key : req.sections().keySet()) {
            if (!SECTION_KEYS.contains(key)) {
                throw ApiException.badRequest("UNKNOWN_SECTION", "Unknown plan section: " + key);
            }
        }
        BusinessPlan plan = plans.findByProjectId(projectId)
                .orElseThrow(() -> ApiException.notFound("PLAN_NOT_FOUND",
                        "No business plan exists yet. Generate one first."));
        req.sections().forEach((key, value) -> setSection(plan, key, value == null ? "" : value.trim()));
        Map<String, String> labels = plan.getSectionLabels() == null
                ? new LinkedHashMap<>() : new LinkedHashMap<>(plan.getSectionLabels());
        req.sections().keySet().forEach(key -> labels.put(key, BusinessPlan.LABEL_FOUNDER));
        plan.setSectionLabels(labels);
        plan.setVersionNumber(plan.getVersionNumber() + 1);
        return PlanDtos.PlanResponse.from(plans.save(plan));
    }

    private String buildPrompt(BusinessProject project, String extraContext, String language) {
        StringBuilder sb = new StringBuilder();
        sb.append("Create a practical business plan for a first-time founder in India.\n")
                .append("Reply with ONLY valid JSON (no markdown, no code fences) using exactly these keys:\n")
                .append("{\"executiveSummary\":\"\",\"targetCustomers\":\"\",\"revenueModel\":\"\",")
                .append("\"capitalRecommended\":\"\",\"capitalOverInvestment\":\"\",\"capitalUnderInvestment\":\"\",")
                .append("\"risks\":\"\",\"nonRisks\":\"\"}\n")
                .append("Write every value in ").append(Languages.name(language)).append(" (").append(language)
                .append("), in very simple words.\n")
                .append("Rules:\n")
                .append("- Never invent statistics, prices, interest rates or guarantees.\n")
                .append("- Capital tiers must be in Indian rupees (INR) with a one-line reason for each.\n")
                .append("- 'nonRisks' means things that look like risks but are normal and manageable.\n")
                .append("- Keep each value under 120 words.\n")
                .append("- Use only the facts given below; clearly mark anything you assume.\n\n")
                .append("Founder-provided facts:\n")
                .append("- Business name: ").append(project.getName()).append('\n');
        if (StringUtils.hasText(project.getCategory())) {
            sb.append("- Category: ").append(project.getCategory()).append('\n');
        }
        if (StringUtils.hasText(project.getDescription())) {
            sb.append("- Description: ").append(project.getDescription()).append('\n');
        }
        if (StringUtils.hasText(project.getLocation())) {
            sb.append("- Location: ").append(project.getLocation()).append('\n');
        }
        if (project.getEstimatedBudget() != null) {
            sb.append("- Estimated budget (INR): ").append(project.getEstimatedBudget()).append('\n');
        }
        sb.append("- Stage: ").append(project.getStage()).append('\n');
        if (StringUtils.hasText(extraContext)) {
            sb.append("- Extra context from founder: ").append(extraContext).append('\n');
        }
        return sb.toString();
    }

    private Map<String, String> parseSections(String raw) {
        try {
            int start = raw.indexOf('{');
            int end = raw.lastIndexOf('}');
            if (start < 0 || end <= start) {
                return null;
            }
            JsonNode node = objectMapper.readTree(raw.substring(start, end + 1));
            Map<String, String> content = new LinkedHashMap<>();
            for (String key : SECTION_KEYS) {
                String value = node.path(key).asText("").trim();
                if (StringUtils.hasText(value)) {
                    content.put(key, value);
                }
            }
            return content.isEmpty() ? null : content;
        } catch (Exception e) {
            return null;
        }
    }

    private Map<String, String> localSections(BusinessProject project) {
        String name = project.getName();
        String category = StringUtils.hasText(project.getCategory()) ? project.getCategory() : "product or service";
        String location = StringUtils.hasText(project.getLocation()) ? project.getLocation() : "your local market";
        boolean hasBudget = project.getEstimatedBudget() != null;
        String budget = hasBudget ? "₹" + project.getEstimatedBudget().toPlainString() : "not decided yet";

        Map<String, String> content = new LinkedHashMap<>();
        content.put(PlanDtos.KEY_EXECUTIVE_SUMMARY,
                name + " is a " + category + " business planned for " + location + ". "
                        + (StringUtils.hasText(project.getDescription())
                        ? project.getDescription() + " " : "")
                        + "This is a simplified plan because the AI is resting; refine it with your own numbers.");
        content.put(PlanDtos.KEY_TARGET_CUSTOMERS,
                "Start with nearby customers who already buy this type of " + category
                        + ". Talk to 10 of them, note what they pay today, and choose one main customer group to serve first.");
        content.put(PlanDtos.KEY_REVENUE_MODEL,
                "Earn mainly from selling your " + category + " at a margin over cost. "
                        + "Keep one simple price list, track daily sales and cash in hand, and avoid long credit at the start.");
        content.put(PlanDtos.KEY_CAPITAL_RECOMMENDED, hasBudget
                ? "Use about ₹" + money(project.getEstimatedBudget()) + " as the starting capital — enough for stock, "
                  + "a small setup, and two months of running costs. Keep a cash buffer instead of spending it all at once."
                : "Estimate your starting capital from stock, setup and two months of running costs. "
                  + "Add a small buffer, then start smaller and grow from actual sales.");
        content.put(PlanDtos.KEY_CAPITAL_OVER, hasBudget
                ? "Spending much more than ₹" + money(project.getEstimatedBudget().multiply(BigDecimal.valueOf(1.8)))
                  + " at the start is over-investment: rent, stock and equipment can sit idle before demand is proven."
                : "Over-investment means spending on a big shop, extra stock or equipment before you have regular customers.");
        content.put(PlanDtos.KEY_CAPITAL_UNDER, hasBudget
                ? "Spending less than ₹" + money(project.getEstimatedBudget().multiply(BigDecimal.valueOf(0.6)))
                  + " may be under-investment: stock-outs and poor setup can lose customers."
                : "Under-investment means starting so small that you cannot serve customers or keep enough stock.");
        content.put(PlanDtos.KEY_RISKS,
                "Main risks: demand lower than expected, cash-flow gaps from credit sales, supplier price changes, "
                        + "and delays in licences. Plan one backup supplier and keep a weekly cash check.");
        content.put(PlanDtos.KEY_NON_RISKS,
                "Not every worry is a risk: competition alone is normal, a slow first month is normal, "
                        + "and learning digital payments is a one-time effort. Focus on repeat customers.");
        return content;
    }

    private String money(BigDecimal value) {
        return value.setScale(0, RoundingMode.HALF_UP).toPlainString();
    }

    private void applySections(BusinessPlan plan, Map<String, String> content) {
        content.forEach((key, value) -> setSection(plan, key, value));
    }

    private void setSection(BusinessPlan plan, String key, String value) {
        switch (key) {
            case PlanDtos.KEY_EXECUTIVE_SUMMARY -> plan.setExecutiveSummary(value);
            case PlanDtos.KEY_TARGET_CUSTOMERS -> plan.setTargetCustomers(value);
            case PlanDtos.KEY_REVENUE_MODEL -> plan.setRevenueModel(value);
            case PlanDtos.KEY_CAPITAL_RECOMMENDED -> plan.setCapitalRecommended(value);
            case PlanDtos.KEY_CAPITAL_OVER -> plan.setCapitalOverInvestment(value);
            case PlanDtos.KEY_CAPITAL_UNDER -> plan.setCapitalUnderInvestment(value);
            case PlanDtos.KEY_RISKS -> plan.setRisks(value);
            case PlanDtos.KEY_NON_RISKS -> plan.setNonRisks(value);
            default -> throw ApiException.badRequest("UNKNOWN_SECTION", "Unknown plan section: " + key);
        }
    }

    private Map<String, String> labelsFor(java.util.Collection<String> keys, String label) {
        Map<String, String> labels = new LinkedHashMap<>();
        keys.forEach(key -> labels.put(key, label));
        return labels;
    }

    private Map<String, Object> factsFor(BusinessProject project) {
        Map<String, Object> facts = new LinkedHashMap<>();
        facts.put("name", project.getName());
        if (StringUtils.hasText(project.getCategory())) {
            facts.put("category", project.getCategory());
        }
        if (StringUtils.hasText(project.getLocation())) {
            facts.put("location", project.getLocation());
        }
        if (project.getEstimatedBudget() != null) {
            facts.put("estimatedBudget", project.getEstimatedBudget());
        }
        facts.put("stage", project.getStage());
        facts.put("language", project.getProjectLanguage());
        return facts;
    }
}
