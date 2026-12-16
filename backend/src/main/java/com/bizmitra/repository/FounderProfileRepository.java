package com.bizmitra.repository;

import com.bizmitra.entity.FounderProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface FounderProfileRepository extends JpaRepository<FounderProfile, UUID> {

    Optional<FounderProfile> findBySupabaseUserId(String supabaseUserId);
}
