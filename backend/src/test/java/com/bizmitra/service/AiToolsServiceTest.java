package com.bizmitra.service;

import com.bizmitra.dto.SchemeDtos;
import com.bizmitra.dto.SupplierDtos;
import com.bizmitra.entity.LoanProduct;
import com.bizmitra.repository.LoanProductRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AiToolsServiceTest {

    @Test
    void parsesGeminiSuppliersLookupWithMapsUrl() {
        GeminiClient gemini = mock(GeminiClient.class);
        LoanProductRepository repo = mock(LoanProductRepository.class);
        when(gemini.generateJson(anyString(), anyInt())).thenReturn(Optional.of("""
                {
                  "summary": "Check Azadpur Mandi for wholesale rates.",
                  "markets": [
                    {
                      "name": "Azadpur Mandi",
                      "type": "WHOLESALER",
                      "location": "Delhi",
                      "materials": ["Rice", "Sugar"],
                      "prices": [
                        {
                          "material": "Rice",
                          "unit": "per quintal",
                          "estimatedPrice": 3400,
                          "priceRange": "₹3,200–₹3,600",
                          "note": "Indicative bulk rate"
                        }
                      ]
                    }
                  ]
                }
                """));

        AiToolsService service = new AiToolsService(gemini, repo, new ObjectMapper());
        SupplierDtos.AiLookupResponse res = service.lookupSuppliers(
                new SupplierDtos.AiLookupRequest("Rice", "Delhi", null, "en"));

        assertThat(res.source()).isEqualTo("GEMINI");
        assertThat(res.markets()).hasSize(1);
        assertThat(res.markets().get(0).mapsUrl()).contains("Azadpur");
        assertThat(res.markets().get(0).tradersUrl()).contains("Rice");
        assertThat(res.markets().get(0).prices().get(0).sourceType()).isEqualTo("AI_ESTIMATE");
    }

    @Test
    void sanitizesPlaceholderPhoneAndKeepsRealOfficeNumber() {
        GeminiClient gemini = mock(GeminiClient.class);
        LoanProductRepository repo = mock(LoanProductRepository.class);
        when(gemini.generateJson(anyString(), anyInt())).thenReturn(Optional.of("""
                {
                  "summary": "Check local markets.",
                  "markets": [
                    {
                      "name": "Fake Hub",
                      "type": "WHOLESALER",
                      "location": "Delhi",
                      "phone": "+91 90000 00001",
                      "materials": ["Sugar"],
                      "prices": []
                    },
                    {
                      "name": "eNAM Mandi Office",
                      "type": "WHOLESALER",
                      "location": "Delhi",
                      "mapsQuery": "Azadpur Mandi, Delhi",
                      "phone": "1800-270-0224",
                      "materials": ["Sugar"],
                      "prices": []
                    }
                  ]
                }
                """));

        AiToolsService service = new AiToolsService(gemini, repo, new ObjectMapper());
        SupplierDtos.AiLookupResponse res = service.lookupSuppliers(
                new SupplierDtos.AiLookupRequest("Sugar", "Delhi", null, "en"));

        assertThat(res.markets()).hasSize(2);
        assertThat(res.markets().get(0).phone()).isNull();
        assertThat(res.markets().get(0).callUrl()).isNull();
        assertThat(res.markets().get(1).phone()).isEqualTo("1800-270-0224");
        assertThat(res.markets().get(1).callUrl()).isEqualTo("tel:18002700224");
        assertThat(res.markets().get(1).mapsUrl()).contains("Azadpur+Mandi");
    }

    @Test
    void parsesGeminiSchemesAdvice() {
        GeminiClient gemini = mock(GeminiClient.class);
        LoanProductRepository repo = mock(LoanProductRepository.class);
        LoanProduct lp = new LoanProduct();
        lp.setId(UUID.randomUUID());
        lp.setName("PMMY Shishu");
        lp.setProvider("MUDRA");
        lp.setProviderType("GOVT_SCHEME");
        lp.setAmountMin(BigDecimal.ZERO);
        lp.setAmountMax(new BigDecimal("50000"));
        lp.setLastVerifiedDate(LocalDate.of(2026, 12, 10));
        when(repo.findAll()).thenReturn(List.of(lp));
        when(gemini.generateJson(anyString(), anyInt())).thenReturn(Optional.of("""
                {
                  "summary": "PMMY Shishu fits small starter needs.",
                  "schemes": [
                    {
                      "provider": "MUDRA",
                      "providerType": "GOVT_SCHEME",
                      "name": "PMMY Shishu",
                      "schemeTier": "Shishu",
                      "amountRange": "₹0 – ₹50,000",
                      "interestRateRange": "As per lender",
                      "tenure": "Up to 5 years",
                      "collateral": "None",
                      "eligibility": "Micro enterprise",
                      "documents": "KYC",
                      "whyItFits": "Matches ₹50,000 requirement",
                      "applyUrl": "https://www.udyamimitra.in/",
                      "lastVerifiedDate": "2026-12-10"
                    }
                  ]
                }
                """));

        AiToolsService service = new AiToolsService(gemini, repo, new ObjectMapper());
        SchemeDtos.AiAdvisorResponse res = service.adviseSchemes(
                new SchemeDtos.AiAdvisorRequest("tea stall", null, null, new BigDecimal("50000"), false, "bn"), null);

        assertThat(res.source()).isEqualTo("GEMINI");
        assertThat(res.schemes()).hasSize(1);
        assertThat(res.schemes().get(0).name()).isEqualTo("PMMY Shishu");
    }
}
