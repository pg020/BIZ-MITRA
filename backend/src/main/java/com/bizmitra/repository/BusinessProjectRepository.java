package com.bizmitra.repository;

import com.bizmitra.entity.BusinessProject;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BusinessProjectRepository extends JpaRepository<BusinessProject, UUID> {

    List<BusinessProject> findByUserIdOrderByUpdatedAtDesc(UUID userId);

    List<BusinessProject> findByUserIdAndArchivedOrderByUpdatedAtDesc(UUID userId, boolean archived);

    Optional<BusinessProject> findByIdAndUserId(UUID id, UUID userId);

    long countByUserIdAndArchivedFalse(UUID userId);
}
