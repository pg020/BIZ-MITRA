package com.bizmitra.service;

import com.bizmitra.dto.PlanDtos;
import com.bizmitra.entity.BusinessPlan;
import com.bizmitra.entity.BusinessProject;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.repository.BusinessPlanRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class BusinessPlanServiceTest {

    private BusinessPlanRepository plans;
    private ProjectService projects;
    private GeminiClient gemini;
    private BusinessPlanService service;
    private BusinessProject project;
    private FounderProfile profile;

    @BeforeEach
    void setUp() {
        plans = mock(BusinessPlanRepository.class);
        projects = mock(ProjectService.class);
        gemini = mock(GeminiClient.class);
        service = new BusinessPlanService(plans, projects, gemini, new ObjectMapper());

        profile = new FounderProfile();
        profile.setId(UUID.randomUUID());
        profile.setPreferredLanguage("hi");

        project = new BusinessProject();
        project.setId(UUID.randomUUID());
        project.setUserId(profile.getId());
        project.setName("Chai Corner");
        project.setCategory("FOOD");
        project.setLocation("Pune");
        project.setEstimatedBudget(new BigDecimal("100000"));
        project.setProjectLanguage("hi");
        project.setStage("IDEA");

        when(projects.require(profile.getId(), project.getId())).thenReturn(project);
        when(plans.findByProjectId(project.getId())).thenReturn(Optional.empty());
        when(plans.save(any(BusinessPlan.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void generatesThreeTierCapitalPlanWithLocalFallbackWhenAiUnavailable() {
        when(gemini.generate(anyString(), anyInt())).thenReturn(Optional.empty());

        PlanDtos.PlanResponse response = service.generate(profile, project.getId(), null);

        assertThat(response.sections()).containsKeys(
                PlanDtos.KEY_EXECUTIVE_SUMMARY,
                PlanDtos.KEY_TARGET_CUSTOMERS,
                PlanDtos.KEY_REVENUE_MODEL,
                PlanDtos.KEY_CAPITAL_RECOMMENDED,
                PlanDtos.KEY_CAPITAL_OVER,
                PlanDtos.KEY_CAPITAL_UNDER,
                PlanDtos.KEY_RISKS,
                PlanDtos.KEY_NON_RISKS);
        assertThat(response.sections().get(PlanDtos.KEY_CAPITAL_OVER).content()).contains("over-investment");
        assertThat(response.sections().get(PlanDtos.KEY_CAPITAL_UNDER).content()).contains("under-investment");
        assertThat(response.sections().get(PlanDtos.KEY_EXECUTIVE_SUMMARY).label())
                .isEqualTo(BusinessPlan.LABEL_ASSUMPTION);
        assertThat(response.versionNumber()).isEqualTo(1);
    }

    @Test
    void editsMarkSectionsAsFounderProvidedAndBumpVersion() {
        BusinessPlan existing = new BusinessPlan();
        existing.setProjectId(project.getId());
        existing.setVersionNumber(2);
        existing.setExecutiveSummary("old");
        when(plans.findByProjectId(project.getId())).thenReturn(Optional.of(existing));
        when(plans.save(any(BusinessPlan.class))).thenAnswer(invocation -> invocation.getArgument(0));

        PlanDtos.PlanResponse response = service.update(profile, project.getId(),
                new PlanDtos.PlanUpdateRequest(java.util.Map.of(PlanDtos.KEY_EXECUTIVE_SUMMARY, "My own summary")));

        assertThat(response.versionNumber()).isEqualTo(3);
        assertThat(response.sections().get(PlanDtos.KEY_EXECUTIVE_SUMMARY).content()).isEqualTo("My own summary");
        assertThat(response.sections().get(PlanDtos.KEY_EXECUTIVE_SUMMARY).label())
                .isEqualTo(BusinessPlan.LABEL_FOUNDER);
    }
}
