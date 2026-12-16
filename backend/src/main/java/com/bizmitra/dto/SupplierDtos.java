package com.bizmitra.dto;

import com.bizmitra.entity.Supplier;
import com.bizmitra.entity.SupplierPrice;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class SupplierDtos {

    private SupplierDtos() {
    }

    public record PriceResponse(
            UUID id,
            String material,
            String unit,
            BigDecimal price,
            String sourceType,
            String note,
            Instant lastVerifiedAt
    ) {
        public static PriceResponse from(SupplierPrice p) {
            return new PriceResponse(p.getId(), p.getMaterial(), p.getUnit(), p.getPrice(),
                    p.getSourceType().name(), p.getNote(), p.getLastVerifiedAt());
        }
    }

    public record SupplierResponse(
            UUID id,
            String name,
            String type,
            List<String> materials,
            String location,
            Double lat,
            Double lng,
            String phone,
            String callUrl,
            String mapsUrl,
            List<PriceResponse> prices,
            Instant createdAt
    ) {
        public static SupplierResponse from(Supplier s, List<PriceResponse> prices) {
            String mapsUrl;
            if (s.getLat() != null && s.getLng() != null) {
                mapsUrl = "https://www.google.com/maps/search/?api=1&query=" + s.getLat() + "," + s.getLng();
            } else {
                mapsUrl = "https://www.google.com/maps/search/?api=1&query="
                        + java.net.URLEncoder.encode(s.getName() + " " + (s.getLocation() == null ? "" : s.getLocation()),
                        java.nio.charset.StandardCharsets.UTF_8);
            }
            String callUrl = s.getPhone() == null || s.getPhone().isBlank() ? null
                    : "tel:" + s.getPhone().replaceAll("[^+0-9]", "");
            return new SupplierResponse(s.getId(), s.getName(), s.getType().name(),
                    s.getMaterials() == null ? List.of() : List.of(s.getMaterials()), s.getLocation(),
                    s.getLat(), s.getLng(), s.getPhone(), callUrl, mapsUrl, prices, s.getCreatedAt());
        }
    }

    public record CreatePriceRequest(
            @NotBlank(message = "material is required")
            @Size(max = 120) String material,
            @NotBlank(message = "unit is required")
            @Size(max = 32) String unit,
            @NotNull(message = "price is required")
            @DecimalMin(value = "0.01", message = "price must be greater than zero")
            BigDecimal price,
            @Size(max = 500) String note
    ) {
    }

    public record AiLookupRequest(
            @Size(max = 120) String material,
            @Size(max = 120) String location,
            @Size(max = 240) String query,
            @Size(max = 16) String language
    ) {
    }

    public record AiPriceItem(
            String material,
            String unit,
            BigDecimal estimatedPrice,
            String priceRange,
            String sourceType,
            String note,
            Instant checkedAt
    ) {
    }

    public record AiMarketHub(
            String name,
            String type,
            String location,
            List<String> materials,
            String mapsQuery,
            String mapsUrl,
            String tradersUrl,
            String phone,
            String callUrl,
            List<AiPriceItem> prices
    ) {
    }

    public record AiLookupResponse(
            String summary,
            List<AiMarketHub> markets,
            String source,
            String disclaimer,
            Instant generatedAt
    ) {
    }
}
