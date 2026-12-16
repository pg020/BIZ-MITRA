package com.bizmitra.service;

import com.bizmitra.dto.TaskDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.entity.ProjectTask;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.ProjectTaskRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TaskServiceTest {

    private ProjectTaskRepository tasks;
    private ProjectService projects;
    private TaskService service;
    private FounderProfile profile;
    private UUID projectId;

    @BeforeEach
    void setUp() {
        tasks = mock(ProjectTaskRepository.class);
        projects = mock(ProjectService.class);
        service = new TaskService(tasks, projects);
        profile = new FounderProfile();
        profile.setId(UUID.randomUUID());
        projectId = UUID.randomUUID();
    }

    @Test
    void createAlwaysStartsAsTodoAndTrimsTitle() {
        when(tasks.save(any(ProjectTask.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDtos.TaskResponse response = service.create(profile, projectId,
                new TaskDtos.TaskRequest("  Buy a freezer  ", "used one is fine", LocalDate.of(2026, 12, 20)));

        assertThat(response.title()).isEqualTo("Buy a freezer");
        assertThat(response.status()).isEqualTo("TODO");
        assertThat(response.dueDate()).isEqualTo(LocalDate.of(2026, 12, 20));
        verify(projects).require(profile.getId(), projectId);
    }

    @Test
    void updateChangesStatusToDone() {
        ProjectTask task = task(projectId);
        when(tasks.findByIdAndProjectId(task.getId(), projectId)).thenReturn(Optional.of(task));
        when(tasks.save(any(ProjectTask.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDtos.TaskResponse response = service.update(profile, projectId, task.getId(),
                new TaskDtos.TaskUpdateRequest(null, null, "DONE", null));

        assertThat(response.status()).isEqualTo("DONE");
    }

    @Test
    void blankTitleOnUpdateIsRejected() {
        ProjectTask task = task(projectId);
        when(tasks.findByIdAndProjectId(task.getId(), projectId)).thenReturn(Optional.of(task));

        assertThatThrownBy(() -> service.update(profile, projectId, task.getId(),
                new TaskDtos.TaskUpdateRequest("   ", null, null, null)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("title");
        verify(tasks, never()).save(any());
    }

    @Test
    void unknownTaskIsNotFound() {
        when(tasks.findByIdAndProjectId(any(), any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(profile, projectId, UUID.randomUUID()))
                .isInstanceOf(ApiException.class)
                .hasMessage("Task not found");
    }

    @Test
    void projectAccessIsCheckedBeforeReadingTasks() {
        service.list(profile, projectId);

        verify(projects).require(profile.getId(), projectId);
        verify(tasks).findByProjectIdOrderByCreatedAtAsc(projectId);
    }

    private ProjectTask task(UUID forProject) {
        ProjectTask task = new ProjectTask();
        task.setId(UUID.randomUUID());
        task.setProjectId(forProject);
        task.setTitle("Buy a freezer");
        task.setStatus(ProjectTask.Status.TODO);
        return task;
    }
}
