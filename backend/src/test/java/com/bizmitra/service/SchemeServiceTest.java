package com.bizmitra.service;

import com.bizmitra.dto.SchemeDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.entity.LoanProduct;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.LoanProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.util.Collection;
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

class SchemeServiceTest {

    private LoanProductRepository products;
    private GeminiClient gemini;
    private SchemeService service;

    @BeforeEach
    void setUp() {
        products = mock(LoanProductRepository.class);
        gemini = mock(GeminiClient.class);
        service = new SchemeService(products, gemini);
    }

    @Test
    void bankFilterUsesBothBankTypesAndWomenTag() {
        LoanProduct women = product("PUBLIC_BANK", "WOMEN");
        LoanProduct general = product("PRIVATE_BANK", "ALL");
        when(products.search(any(), any())).thenReturn(List.of(women, general));

        List<SchemeDtos.SchemeResponse> result = service.list("BANK", "WOMEN", null, null);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Collection<String>> types = ArgumentCaptor.forClass(Collection.class);
        verify(products).search(types.capture(), any());
        assertThat(types.getValue()).containsExactly("PUBLIC_BANK", "PRIVATE_BANK");
        assertThat(result).extracting(SchemeDtos.SchemeResponse::name)
                .containsExactly("Demo scheme", "Demo scheme");
    }

    @Test
    void seniorProfileIsAutoIncludedForProfileAwareSearch() {
        LoanProduct senior = product("PUBLIC_BANK", "SENIOR");
        LoanProduct women = product("PUBLIC_BANK", "WOMEN");
        when(products.search(any(), any())).thenReturn(List.of(senior, women));

        FounderProfile profile = new FounderProfile();
        profile.setAge(65);
        profile.setGender("MALE");

        List<SchemeDtos.SchemeResponse> result = service.list(null, null, null, profile);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).demographicTags()).isEqualTo("SENIOR");
    }

    @Test
    void invalidDemographicIsRejected() {
        assertThatThrownBy(() -> service.list(null, "STUDENT", null, null))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("demographic");
    }

    @Test
    void negativeAmountIsRejected() {
        assertThatThrownBy(() -> service.list(null, null, new BigDecimal("-1"), null))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("amount");
    }

    @Test
    void explainFallsBackLocallyWhenAiIsUnavailable() {
        LoanProduct p = product("PUBLIC_BANK", "ALL");
        p.setSource("Official bank page");
        p.setLastVerifiedDate(java.time.LocalDate.of(2026, 12, 10));
        when(products.findById(p.getId())).thenReturn(Optional.of(p));
        when(gemini.generate(anyString(), anyInt())).thenReturn(Optional.empty());

        SchemeDtos.ExplainResponse result = service.explain(p.getId(), "hi");

        assertThat(result.source()).isEqualTo("LOCAL_FALLBACK");
        assertThat(result.explanation()).contains("Demo scheme").contains("Demo Bank");
        assertThat(result.disclaimer()).isNotBlank();
        assertThat(result.lastVerifiedDate()).isEqualTo(java.time.LocalDate.of(2026, 12, 10));
    }

    @Test
    void explainUsesGeminiWhenAvailable() {
        LoanProduct p = product("PUBLIC_BANK", "ALL");
        when(products.findById(p.getId())).thenReturn(Optional.of(p));
        when(gemini.generate(anyString(), anyInt())).thenReturn(Optional.of("Simple explanation"));

        SchemeDtos.ExplainResponse result = service.explain(p.getId(), null);

        assertThat(result.source()).isEqualTo("GEMINI");
        assertThat(result.explanation()).isEqualTo("Simple explanation");
    }

    @Test
    void explainUnknownSchemeIsNotFound() {
        when(products.findById(any(UUID.class))).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.explain(UUID.randomUUID(), "en"))
                .isInstanceOf(ApiException.class)
                .hasMessage("Scheme not found");
    }

    private LoanProduct product(String type, String tag) {
        LoanProduct p = new LoanProduct();
        p.setId(java.util.UUID.randomUUID());
        p.setProvider("Demo Bank");
        p.setProviderType(type);
        p.setName("Demo scheme");
        p.setDemographicTags(tag);
        p.setAmountMin(BigDecimal.ZERO);
        p.setAmountMax(new BigDecimal("1000000"));
        return p;
    }
}
