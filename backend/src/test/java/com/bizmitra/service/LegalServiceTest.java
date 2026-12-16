package com.bizmitra.service;

import com.bizmitra.dto.LegalDtos;
import com.bizmitra.entity.LegalRequirement;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.LegalRequirementRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class LegalServiceTest {

    private LegalRequirementRepository repository;
    private GeminiClient gemini;
    private LegalService service;

    @BeforeEach
    void setUp() {
        repository = mock(LegalRequirementRepository.class);
        gemini = mock(GeminiClient.class);
        service = new LegalService(repository, gemini);
    }

    @Test
    void checklistAcceptsShortStructureAliasAndReturnsDisclaimer() {
        when(repository.findChecklist(any(), any(), any())).thenReturn(List.of(new LegalRequirement()));
        LegalDtos.ChecklistResponse response = service.checklist("proprietorship", "FOOD", "Maharashtra");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<String>> structures = ArgumentCaptor.forClass(List.class);
        verify(repository).findChecklist(structures.capture(), any(), any());
        assertThat(structures.getValue()).containsExactly("SOLE_PROPRIETORSHIP", "ALL");
        assertThat(response.businessStructure()).isEqualTo("SOLE_PROPRIETORSHIP");
        assertThat(response.disclaimer()).isNotBlank();
    }

    @Test
    void rejectsUnknownStructure() {
        assertThatThrownBy(() -> service.checklist("CORPORATION", null, null))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("structure");
    }

    @Test
    void explainFallsBackLocallyWhenAiUnavailable() {
        LegalRequirement requirement = new LegalRequirement();
        requirement.setId(UUID.randomUUID());
        requirement.setLicenseName("FSSAI Registration");
        requirement.setAuthority("FSSAI");
        requirement.setApplicabilityRule("Required for food businesses.");
        requirement.setRenewalPeriod("1-5 years");
        requirement.setOfficialUrl("https://foscos.fssai.gov.in/");
        when(repository.findById(requirement.getId())).thenReturn(Optional.of(requirement));
        when(gemini.generate(anyString(), anyInt())).thenReturn(Optional.empty());

        LegalDtos.ExplainResponse response = service.explain(requirement.getId(), "hi");

        assertThat(response.source()).isEqualTo("LOCAL_FALLBACK");
        assertThat(response.explanation()).contains("FSSAI").contains("foscos");
        assertThat(response.disclaimer()).isNotBlank();
    }
}
