package com.bizmitra.service;

import com.bizmitra.dto.ProjectDtos;
import com.bizmitra.entity.BusinessProject;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.BusinessProjectRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ProjectServiceTest {

    private BusinessProjectRepository projects;
    private ProjectService service;

    @BeforeEach
    void setUp() {
        projects = mock(BusinessProjectRepository.class);
        service = new ProjectService(projects);
    }

    @Test
    void foreignProjectIsReportedAsNotFound() {
        UUID userId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        when(projects.findByIdAndUserId(projectId, userId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(userId, projectId))
                .isInstanceOf(ApiException.class)
                .hasMessage("Project not found");
    }

    @Test
    void createAppliesDefaults() {
        when(projects.save(any(BusinessProject.class))).thenAnswer(invocation -> invocation.getArgument(0));
        UUID userId = UUID.randomUUID();

        ProjectDtos.ProjectResponse response = service.create(userId,
                new ProjectDtos.ProjectRequest("Tea Stall", null, null, null, null, null, null));

        assertThat(response.stage()).isEqualTo("IDEA");
        assertThat(response.projectLanguage()).isEqualTo("en");
        assertThat(response.archived()).isFalse();
    }

    @Test
    void deleteChecksOwnershipBeforeDeleting() {
        UUID userId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        when(projects.findByIdAndUserId(projectId, userId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(userId, projectId)).isInstanceOf(ApiException.class);
        verify(projects, never()).delete(any());
    }
}
