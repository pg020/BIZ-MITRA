package com.bizmitra.service;

import com.bizmitra.dto.TaskDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.entity.ProjectTask;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.ProjectTaskRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.UUID;

@Service
public class TaskService {

    private final ProjectTaskRepository tasks;
    private final ProjectService projects;

    public TaskService(ProjectTaskRepository tasks, ProjectService projects) {
        this.tasks = tasks;
        this.projects = projects;
    }

    @Transactional(readOnly = true)
    public List<TaskDtos.TaskResponse> list(FounderProfile profile, UUID projectId) {
        projects.require(profile.getId(), projectId);
        return tasks.findByProjectIdOrderByCreatedAtAsc(projectId).stream()
                .map(TaskDtos.TaskResponse::from).toList();
    }

    @Transactional
    public TaskDtos.TaskResponse create(FounderProfile profile, UUID projectId, TaskDtos.TaskRequest req) {
        projects.require(profile.getId(), projectId);
        ProjectTask task = new ProjectTask();
        task.setProjectId(projectId);
        task.setTitle(req.title().trim());
        task.setDescription(req.description());
        task.setDueDate(req.dueDate());
        task.setStatus(ProjectTask.Status.TODO);
        return TaskDtos.TaskResponse.from(tasks.save(task));
    }

    @Transactional
    public TaskDtos.TaskResponse update(FounderProfile profile, UUID projectId, UUID taskId,
                                        TaskDtos.TaskUpdateRequest req) {
        projects.require(profile.getId(), projectId);
        ProjectTask task = tasks.findByIdAndProjectId(taskId, projectId)
                .orElseThrow(() -> ApiException.notFound("TASK_NOT_FOUND", "Task not found"));
        if (req.title() != null) {
            if (!StringUtils.hasText(req.title())) {
                throw ApiException.badRequest("INVALID_TITLE", "Task title cannot be blank");
            }
            task.setTitle(req.title().trim());
        }
        if (req.description() != null) {
            task.setDescription(req.description());
        }
        if (req.status() != null) {
            task.setStatus(ProjectTask.Status.valueOf(req.status()));
        }
        if (req.dueDate() != null) {
            task.setDueDate(req.dueDate());
        }
        return TaskDtos.TaskResponse.from(tasks.save(task));
    }

    @Transactional
    public void delete(FounderProfile profile, UUID projectId, UUID taskId) {
        projects.require(profile.getId(), projectId);
        ProjectTask task = tasks.findByIdAndProjectId(taskId, projectId)
                .orElseThrow(() -> ApiException.notFound("TASK_NOT_FOUND", "Task not found"));
        tasks.delete(task);
    }
}
