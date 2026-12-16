package com.bizmitra.service;

import com.bizmitra.dto.SupplierDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.entity.Supplier;
import com.bizmitra.entity.SupplierPrice;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.SupplierPriceRepository;
import com.bizmitra.repository.SupplierRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class SupplierService {

    private final SupplierRepository suppliers;
    private final SupplierPriceRepository prices;

    public SupplierService(SupplierRepository suppliers, SupplierPriceRepository prices) {
        this.suppliers = suppliers;
        this.prices = prices;
    }

    @Transactional(readOnly = true)
    public List<SupplierDtos.SupplierResponse> search(String material, String location, String q) {
        String mat = normalize(material);
        List<Supplier> rows = suppliers.search(mat, normalize(location), normalize(q));
        if (rows.isEmpty()) {
            return List.of();
        }
        Map<UUID, List<SupplierPrice>> byId = new LinkedHashMap<>();
        prices.findBySupplierIdInOrderByLastVerifiedAtDesc(rows.stream().map(Supplier::getId).toList())
                .forEach(p -> byId.computeIfAbsent(p.getSupplierId(), id -> new ArrayList<>()).add(p));
        return rows.stream().map(supplier -> {
            List<SupplierPrice> priceRows = byId.getOrDefault(supplier.getId(), List.of());
            if (!mat.isBlank()) {
                priceRows = priceRows.stream()
                        .filter(p -> p.getMaterial().toLowerCase().contains(mat))
                        .toList();
            }
            return SupplierDtos.SupplierResponse.from(supplier,
                    priceRows.stream().map(SupplierDtos.PriceResponse::from).toList());
        }).toList();
    }

    @Transactional(readOnly = true)
    public SupplierDtos.SupplierResponse get(UUID supplierId) {
        Supplier supplier = suppliers.findById(supplierId)
                .orElseThrow(() -> ApiException.notFound("SUPPLIER_NOT_FOUND", "Supplier not found"));
        List<SupplierDtos.PriceResponse> priceRows = prices.findBySupplierIdOrderByLastVerifiedAtDesc(supplierId)
                .stream().map(SupplierDtos.PriceResponse::from).toList();
        return SupplierDtos.SupplierResponse.from(supplier, priceRows);
    }

    @Transactional
    public SupplierDtos.PriceResponse submitPrice(FounderProfile profile, UUID supplierId,
                                                  SupplierDtos.CreatePriceRequest req) {
        Supplier supplier = suppliers.findById(supplierId)
                .orElseThrow(() -> ApiException.notFound("SUPPLIER_NOT_FOUND", "Supplier not found"));
        SupplierPrice price = new SupplierPrice();
        price.setSupplierId(supplier.getId());
        price.setMaterial(req.material().trim());
        price.setUnit(req.unit().trim());
        price.setPrice(req.price());
        price.setNote(req.note());
        price.setSubmittedBy(profile.getId());
        price.setSourceType(SupplierPrice.SourceType.COMMUNITY_SUBMITTED);
        price.setLastVerifiedAt(Instant.now());
        return SupplierDtos.PriceResponse.from(prices.save(price));
    }

    private String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim().toLowerCase() : "";
    }
}
