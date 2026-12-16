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

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "legal_requirements")
@Getter
@Setter
@NoArgsConstructor
public class LegalRequirement {

    @Id
    @GeneratedValue
    @UuidGenerator
    private UUID id;

    @Column(name = "business_structure", nullable = false, length = 40)
    private String businessStructure;

    @Column(name = "business_category", length = 40)
    private String businessCategory;

    @Column(length = 60)
    private String state;

    @Column(name = "license_name", nullable = false, length = 160)
    private String licenseName;

    @Column(length = 160)
    private String authority;

    @Column(name = "applicability_rule", columnDefinition = "text")
    private String applicabilityRule;

    @Column(name = "renewal_period", length = 120)
    private String renewalPeriod;

    @Column(name = "official_url", length = 400)
    private String officialUrl;

    @Column(columnDefinition = "text")
    private String notes;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
