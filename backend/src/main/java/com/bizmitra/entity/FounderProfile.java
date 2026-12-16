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
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "founder_profiles")
@Getter
@Setter
@NoArgsConstructor
public class FounderProfile {

    @Id
    @GeneratedValue
    @UuidGenerator
    private UUID id;

    @Column(name = "supabase_user_id", nullable = false, unique = true, length = 64)
    private String supabaseUserId;

    @Column(name = "full_name", length = 120)
    private String fullName;

    @Column(length = 320)
    private String email;

    @Column(name = "preferred_language", nullable = false, length = 8)
    private String preferredLanguage = "en";

    @Column(name = "auto_detect_language", nullable = false)
    private boolean autoDetectLanguage = true;

    private Integer age;

    @Column(length = 24)
    private String gender;

    @Column(name = "assistance_mode", nullable = false, length = 16)
    private String assistanceMode = "MANUAL";

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
