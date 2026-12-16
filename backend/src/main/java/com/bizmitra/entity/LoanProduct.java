package com.bizmitra.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UuidGenerator;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "loan_products")
@Getter
@Setter
@NoArgsConstructor
public class LoanProduct {

    @Id
    @GeneratedValue
    @UuidGenerator
    private UUID id;

    @Column(nullable = false, length = 120)
    private String provider;

    @Column(name = "provider_type", nullable = false, length = 24)
    private String providerType;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(name = "scheme_tier", length = 80)
    private String schemeTier;

    @Column(name = "amount_min", precision = 14, scale = 2)
    private BigDecimal amountMin;

    @Column(name = "amount_max", precision = 14, scale = 2)
    private BigDecimal amountMax;

    @Column(name = "interest_rate_range", length = 80)
    private String interestRateRange;

    @Column(name = "rate_type", length = 40)
    private String rateType;

    @Column(length = 80)
    private String tenure;

    @Column(columnDefinition = "text")
    private String fees;

    @Column(columnDefinition = "text")
    private String collateral;

    @Column(columnDefinition = "text")
    private String eligibility;

    @Column(columnDefinition = "text")
    private String documents;

    @Column(name = "apply_url", length = 400)
    private String applyUrl;

    @Column(length = 200)
    private String source;

    @Column(name = "last_verified_date")
    private LocalDate lastVerifiedDate;

    @Column(name = "demographic_tags", length = 16)
    private String demographicTags = "ALL";

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
