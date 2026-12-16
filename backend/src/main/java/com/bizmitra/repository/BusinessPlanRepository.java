package com.bizmitra.repository;

import com.bizmitra.entity.BusinessPlan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface BusinessPlanRepository extends JpaRepository<BusinessPlan, UUID> {

    Optional<BusinessPlan> findByProjectId(UUID projectId);

    void deleteByProjectId(UUID projectId);
}
