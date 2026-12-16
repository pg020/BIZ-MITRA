package com.bizmitra.service;

import com.bizmitra.dto.MentorDtos;
import com.bizmitra.entity.BusinessProject;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.entity.MentorMessage;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.MentorMessageRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class MentorServiceTest {

    private MentorMessageRepository messages;
    private GeminiClient gemini;
    private MentorService service;
    private ProjectService projects;
    private BusinessProject project;
    private FounderProfile profile;

    @BeforeEach
    void setUp() {
        projects = mock(ProjectService.class);
        messages = mock(MentorMessageRepository.class);
        gemini = mock(GeminiClient.class);
        service = new MentorService(projects, messages, gemini, new LocalMentorService());

        profile = new FounderProfile();
        profile.setId(UUID.randomUUID());
        profile.setPreferredLanguage("hi");

        project = new BusinessProject();
        project.setId(UUID.randomUUID());
        project.setName("Kirana Shop");
        project.setProjectLanguage("hi");
        project.setStage("IDEA");

        when(projects.require(profile.getId(), project.getId())).thenReturn(project);
        when(messages.findByProjectIdOrderByCreatedAtDesc(any(), any())).thenReturn(List.of());
        when(messages.save(any(MentorMessage.class))).thenAnswer(invocation -> {
            MentorMessage message = invocation.getArgument(0);
            message.setId(UUID.randomUUID());
            return message;
        });
    }

    @Test
    void fallsBackToLocalMentorInDetectedLanguage() {
        when(gemini.generate(anyString(), anyInt())).thenReturn(Optional.empty());

        MentorDtos.ChatResponse response = service.chat(profile, project.getId(),
                new MentorDtos.ChatRequest("मेरी दुकान कैसे शुरू करूँ?", "TEXT", null));

        assertThat(response.source()).isEqualTo("LOCAL_FALLBACK");
        assertThat(response.detectedLanguage()).isEqualTo("hi");
        assertThat(response.reply()).contains("BIZ MITRA").contains("?");
    }

    @Test
    void unknownProjectIsNotAccessible() {
        when(projects.require(org.mockito.ArgumentMatchers.eq(profile.getId()), any()))
                .thenThrow(ApiException.notFound("PROJECT_NOT_FOUND", "Project not found"));
        assertThatThrownBy(() -> service.chat(profile, UUID.randomUUID(),
                new MentorDtos.ChatRequest("hello", "TEXT", null)))
                .isInstanceOf(ApiException.class);
    }

    @Test
    void persistsFounderAndMentorMessages() {
        when(gemini.generate(anyString(), anyInt())).thenReturn(Optional.of("AI reply"));
        service.chat(profile, project.getId(), new MentorDtos.ChatRequest("Hello", "TEXT", "en"));

        ArgumentCaptor<MentorMessage> captor = ArgumentCaptor.forClass(MentorMessage.class);
        verify(messages, org.mockito.Mockito.times(2)).save(captor.capture());
        assertThat(captor.getAllValues().get(0).getSender()).isEqualTo(MentorMessage.Sender.FOUNDER);
        assertThat(captor.getAllValues().get(1).getSender()).isEqualTo(MentorMessage.Sender.MENTOR);
        assertThat(captor.getAllValues().get(1).getSource()).isEqualTo(MentorMessage.Source.GEMINI);
    }
}
