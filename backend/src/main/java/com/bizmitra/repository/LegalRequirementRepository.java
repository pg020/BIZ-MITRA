package com.bizmitra.repository;

import com.bizmitra.entity.LegalRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface LegalRequirementRepository extends JpaRepository<LegalRequirement, UUID> {

    @Query("""
            select r from LegalRequirement r
            where r.businessStructure in :structures
              and (r.businessCategory is null
                   or (:category is not null and r.businessCategory = :category))
              and (r.state is null or r.state = :state)
            order by r.licenseName
            """)
    List<LegalRequirement> findChecklist(@Param("structures") List<String> structures,
                                         @Param("category") String category,
                                         @Param("state") String state);
}
