package com.bizmitra.service;

import com.bizmitra.dto.ProjectDtos;
import com.bizmitra.entity.BusinessProject;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.BusinessProjectRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class ProjectService {

    private final BusinessProjectRepository projects;

    public ProjectService(BusinessProjectRepository projects) {
        this.projects = projects;
    }

    @Transactional(readOnly = true)
    public List<ProjectDtos.ProjectResponse> list(UUID userId, Boolean archived) {
        List<BusinessProject> rows = archived == null
                ? projects.findByUserIdOrderByUpdatedAtDesc(userId)
                : projects.findByUserIdAndArchivedOrderByUpdatedAtDesc(userId, archived);
        return rows.stream().map(ProjectDtos.ProjectResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public ProjectDtos.ProjectResponse get(UUID userId, UUID projectId) {
        return ProjectDtos.ProjectResponse.from(require(userId, projectId));
    }

    @Transactional
    public ProjectDtos.ProjectResponse create(UUID userId, ProjectDtos.ProjectRequest req) {
        BusinessProject project = new BusinessProject();
        project.setUserId(userId);
        apply(project, req);
        return ProjectDtos.ProjectResponse.from(projects.save(project));
    }

    @Transactional
    public ProjectDtos.ProjectResponse update(UUID userId, UUID projectId, ProjectDtos.ProjectRequest req) {
        BusinessProject project = require(userId, projectId);
        apply(project, req);
        return ProjectDtos.ProjectResponse.from(projects.save(project));
    }

    @Transactional
    public ProjectDtos.ProjectResponse setArchived(UUID userId, UUID projectId, boolean archived) {
        BusinessProject project = require(userId, projectId);
        project.setArchived(archived);
        return ProjectDtos.ProjectResponse.from(projects.save(project));
    }

    @Transactional
    public void delete(UUID userId, UUID projectId) {
        BusinessProject project = require(userId, projectId);
        projects.delete(project);
    }

    @Transactional(readOnly = true)
    public BusinessProject require(UUID userId, UUID projectId) {
        return projects.findByIdAndUserId(projectId, userId)
                .orElseThrow(() -> ApiException.notFound("PROJECT_NOT_FOUND", "Project not found"));
    }

    private void apply(BusinessProject project, ProjectDtos.ProjectRequest req) {
        project.setName(req.name().trim());
        project.setCategory(req.category());
        project.setDescription(req.description());
        project.setLocation(req.location());
        project.setEstimatedBudget(req.estimatedBudget());
        project.setProjectLanguage(req.projectLanguage() == null ? "en" : req.projectLanguage());
        project.setStage(req.stage() == null ? "IDEA" : req.stage());
    }
}
