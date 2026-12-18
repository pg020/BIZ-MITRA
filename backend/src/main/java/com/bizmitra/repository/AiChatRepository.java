package com.bizmitra.repository;

import com.bizmitra.entity.AiChat;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AiChatRepository extends JpaRepository<AiChat, UUID> {

    List<AiChat> findByUserIdOrderByUpdatedAtDesc(UUID userId, Pageable pageable);

    Optional<AiChat> findByIdAndUserId(UUID id, UUID userId);
}
