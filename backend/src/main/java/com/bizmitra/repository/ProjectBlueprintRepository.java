package com.bizmitra.repository;

import com.bizmitra.entity.ProjectBlueprint;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ProjectBlueprintRepository extends JpaRepository<ProjectBlueprint, UUID> {

    Optional<ProjectBlueprint> findByProjectId(UUID projectId);
}
