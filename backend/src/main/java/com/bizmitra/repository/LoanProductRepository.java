package com.bizmitra.repository;

import com.bizmitra.entity.LoanProduct;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface LoanProductRepository extends JpaRepository<LoanProduct, UUID> {

    @Query("""
            select p from LoanProduct p
            where p.providerType in :providerTypes
              and (:amount is null
                   or ((p.amountMin is null or p.amountMin <= :amount)
                       and (p.amountMax is null or p.amountMax >= :amount)))
            order by p.providerType, p.provider, p.name
            """)
    List<LoanProduct> search(@Param("providerTypes") Collection<String> providerTypes,
                             @Param("amount") BigDecimal amount);
}
