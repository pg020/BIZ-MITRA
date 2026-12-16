package com.bizmitra.controller;

import com.bizmitra.dto.ProjectDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.ProjectService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
@Tag(name = "Projects", description = "Business projects (user-scoped)")
public class ProjectController {

    private final CurrentUserService currentUser;
    private final ProjectService projects;

    public ProjectController(CurrentUserService currentUser, ProjectService projects) {
        this.currentUser = currentUser;
        this.projects = projects;
    }

    @GetMapping
    public List<ProjectDtos.ProjectResponse> list(@AuthenticationPrincipal Jwt jwt,
                                                  @RequestParam(required = false) Boolean archived) {
        FounderProfile profile = currentUser.require(jwt);
        return projects.list(profile.getId(), archived);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectDtos.ProjectResponse create(@AuthenticationPrincipal Jwt jwt,
                                              @Valid @RequestBody ProjectDtos.ProjectRequest request) {
        FounderProfile profile = currentUser.require(jwt);
        return projects.create(profile.getId(), request);
    }

    @GetMapping("/{id}")
    public ProjectDtos.ProjectResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        FounderProfile profile = currentUser.require(jwt);
        return projects.get(profile.getId(), id);
    }

    @PutMapping("/{id}")
    public ProjectDtos.ProjectResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                              @Valid @RequestBody ProjectDtos.ProjectRequest request) {
        FounderProfile profile = currentUser.require(jwt);
        return projects.update(profile.getId(), id, request);
    }

    @PostMapping("/{id}/archive")
    public ProjectDtos.ProjectResponse archive(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        FounderProfile profile = currentUser.require(jwt);
        return projects.setArchived(profile.getId(), id, true);
    }

    @PostMapping("/{id}/reopen")
    public ProjectDtos.ProjectResponse reopen(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        FounderProfile profile = currentUser.require(jwt);
        return projects.setArchived(profile.getId(), id, false);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        FounderProfile profile = currentUser.require(jwt);
        projects.delete(profile.getId(), id);
    }
}
