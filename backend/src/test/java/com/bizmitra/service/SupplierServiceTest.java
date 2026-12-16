package com.bizmitra.service;

import com.bizmitra.dto.SupplierDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.entity.Supplier;
import com.bizmitra.entity.SupplierPrice;
import com.bizmitra.repository.SupplierPriceRepository;
import com.bizmitra.repository.SupplierRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SupplierServiceTest {

    private SupplierRepository suppliers;
    private SupplierPriceRepository prices;
    private SupplierService service;

    @BeforeEach
    void setUp() {
        suppliers = mock(SupplierRepository.class);
        prices = mock(SupplierPriceRepository.class);
        service = new SupplierService(suppliers, prices);
    }

    @Test
    void submittedPriceIsAlwaysCommunitySubmittedAndTimestamped() {
        UUID supplierId = UUID.randomUUID();
        Supplier supplier = new Supplier();
        supplier.setId(supplierId);
        supplier.setName("Demo Godown");
        supplier.setType(Supplier.Type.GODOWN);
        when(suppliers.findById(supplierId)).thenReturn(Optional.of(supplier));
        when(prices.save(any(SupplierPrice.class))).thenAnswer(invocation -> invocation.getArgument(0));

        FounderProfile profile = new FounderProfile();
        profile.setId(UUID.randomUUID());

        SupplierDtos.PriceResponse response = service.submitPrice(profile, supplierId,
                new SupplierDtos.CreatePriceRequest("Rice", "per quintal", new BigDecimal("3100"), "checked today"));

        assertThat(response.sourceType()).isEqualTo("COMMUNITY_SUBMITTED");
        assertThat(response.lastVerifiedAt()).isNotNull();
        assertThat(response.price()).isEqualByComparingTo("3100");
    }

    @Test
    void missingSupplierReturnsNotFound() {
        when(suppliers.findById(any())).thenReturn(Optional.empty());
        FounderProfile profile = new FounderProfile();
        profile.setId(UUID.randomUUID());

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.submitPrice(profile, UUID.randomUUID(),
                        new SupplierDtos.CreatePriceRequest("Rice", "kg", BigDecimal.TEN, null)))
                .hasMessage("Supplier not found");
    }
}
