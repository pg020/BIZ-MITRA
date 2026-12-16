package com.bizmitra.controller;

import com.bizmitra.dto.TaskDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.TaskService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/tasks")
@Tag(name = "Tasks", description = "Project task tracker")
public class TaskController {

    private final CurrentUserService currentUser;
    private final TaskService tasks;

    public TaskController(CurrentUserService currentUser, TaskService tasks) {
        this.currentUser = currentUser;
        this.tasks = tasks;
    }

    @GetMapping
    public List<TaskDtos.TaskResponse> list(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId) {
        FounderProfile profile = currentUser.require(jwt);
        return tasks.list(profile, projectId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TaskDtos.TaskResponse create(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
                                        @Valid @RequestBody TaskDtos.TaskRequest request) {
        FounderProfile profile = currentUser.require(jwt);
        return tasks.create(profile, projectId, request);
    }

    @PatchMapping("/{taskId}")
    public TaskDtos.TaskResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
                                        @PathVariable UUID taskId,
                                        @Valid @RequestBody TaskDtos.TaskUpdateRequest request) {
        FounderProfile profile = currentUser.require(jwt);
        return tasks.update(profile, projectId, taskId, request);
    }

    @DeleteMapping("/{taskId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId, @PathVariable UUID taskId) {
        FounderProfile profile = currentUser.require(jwt);
        tasks.delete(profile, projectId, taskId);
    }
}
