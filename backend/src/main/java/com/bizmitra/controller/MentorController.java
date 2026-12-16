package com.bizmitra.controller;

import com.bizmitra.dto.MentorDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.MentorService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/mentor")
@Tag(name = "Mentor", description = "AI founder mentor with local fallback")
public class MentorController {

    private final CurrentUserService currentUser;
    private final MentorService mentor;

    public MentorController(CurrentUserService currentUser, MentorService mentor) {
        this.currentUser = currentUser;
        this.mentor = mentor;
    }

    @GetMapping("/chat")
    public MentorDtos.ChatHistoryResponse history(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId) {
        FounderProfile profile = currentUser.require(jwt);
        return mentor.history(profile, projectId);
    }

    @PostMapping("/chat")
    public MentorDtos.ChatResponse chat(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
                                        @Valid @RequestBody MentorDtos.ChatRequest request) {
        FounderProfile profile = currentUser.require(jwt);
        return mentor.chat(profile, projectId, request);
    }
}
