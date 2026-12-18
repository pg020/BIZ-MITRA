package com.bizmitra.repository;

import com.bizmitra.entity.MentorMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MentorMessageRepository extends JpaRepository<MentorMessage, UUID> {

    List<MentorMessage> findByProjectIdOrderByCreatedAtDesc(UUID projectId, Pageable pageable);

    List<MentorMessage> findByProjectIdAndSenderOrderByCreatedAtDesc(UUID projectId, MentorMessage.Sender sender,
                                                                     Pageable pageable);

    long countByProjectId(UUID projectId);

    void deleteByProjectId(UUID projectId);
}
