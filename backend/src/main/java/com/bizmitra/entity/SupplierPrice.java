package com.bizmitra.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
import java.util.UUID;

@Entity
@Table(name = "supplier_prices")
@Getter
@Setter
@NoArgsConstructor
public class SupplierPrice {

    public enum SourceType {VERIFIED_QUOTE, COMMUNITY_SUBMITTED, AI_ESTIMATE}

    @Id
    @GeneratedValue
    @UuidGenerator
    private UUID id;

    @Column(name = "supplier_id", nullable = false)
    private UUID supplierId;

    @Column(nullable = false, length = 120)
    private String material;

    @Column(nullable = false, length = 32)
    private String unit;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 24)
    private SourceType sourceType = SourceType.COMMUNITY_SUBMITTED;

    @Column(columnDefinition = "text")
    private String note;

    @Column(name = "submitted_by")
    private UUID submittedBy;

    @Column(name = "last_verified_at", nullable = false)
    private Instant lastVerifiedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
