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

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mentor_messages")
@Getter
@Setter
@NoArgsConstructor
public class MentorMessage {

    public enum Sender {FOUNDER, MENTOR}

    public enum Source {GEMINI, LOCAL_FALLBACK}

    public enum InputMode {TEXT, VOICE, SLIDES}

    @Id
    @GeneratedValue
    @UuidGenerator
    private UUID id;

    @Column(name = "project_id", nullable = false)
    private UUID projectId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Sender sender;

    @Column(nullable = false, columnDefinition = "text")
    private String content;

    @Column(name = "detected_language", length = 8)
    private String detectedLanguage;

    @Enumerated(EnumType.STRING)
    @Column(name = "input_mode", nullable = false, length = 16)
    private InputMode inputMode = InputMode.TEXT;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private Source source = Source.LOCAL_FALLBACK;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
