package com.bizmitra.repository;

import com.bizmitra.entity.SupplierPrice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface SupplierPriceRepository extends JpaRepository<SupplierPrice, UUID> {

    List<SupplierPrice> findBySupplierIdOrderByLastVerifiedAtDesc(UUID supplierId);

    List<SupplierPrice> findBySupplierIdInOrderByLastVerifiedAtDesc(Collection<UUID> supplierIds);
}
