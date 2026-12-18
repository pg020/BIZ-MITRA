package com.bizmitra.repository;

import com.bizmitra.entity.AiChatMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AiChatMessageRepository extends JpaRepository<AiChatMessage, UUID> {

    List<AiChatMessage> findByChatIdOrderByCreatedAtDesc(UUID chatId, Pageable pageable);
}
