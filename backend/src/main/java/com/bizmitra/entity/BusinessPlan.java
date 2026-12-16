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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "business_plans")
@Getter
@Setter
@NoArgsConstructor
public class BusinessPlan {

    public static final String LABEL_FOUNDER = "FOUNDER_PROVIDED";
    public static final String LABEL_AI = "AI_SUGGESTION";
    public static final String LABEL_ASSUMPTION = "ASSUMPTION";

    @Id
    @GeneratedValue
    @UuidGenerator
    private UUID id;

    @Column(name = "project_id", nullable = false, unique = true)
    private UUID projectId;

    @Column(name = "executive_summary", columnDefinition = "text")
    private String executiveSummary;

    @Column(name = "target_customers", columnDefinition = "text")
    private String targetCustomers;

    @Column(name = "revenue_model", columnDefinition = "text")
    private String revenueModel;

    @Column(name = "capital_recommended", columnDefinition = "text")
    private String capitalRecommended;

    @Column(name = "capital_over_investment", columnDefinition = "text")
    private String capitalOverInvestment;

    @Column(name = "capital_under_investment", columnDefinition = "text")
    private String capitalUnderInvestment;

    @Column(columnDefinition = "text")
    private String risks;

    @Column(name = "non_risks", columnDefinition = "text")
    private String nonRisks;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "section_labels", nullable = false, columnDefinition = "jsonb")
    private Map<String, String> sectionLabels = new LinkedHashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "confirmed_facts", columnDefinition = "jsonb")
    private Map<String, Object> confirmedFacts = new LinkedHashMap<>();

    @Column(name = "version_number", nullable = false)
    private int versionNumber = 1;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
