package com.bizmitra.controller;

import com.bizmitra.dto.AssistantDtos;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.AssistantService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@Tag(name = "Biz AI", description = "General business assistant with saved chats, and a limited guest version")
public class AssistantController {

    private final CurrentUserService currentUser;
    private final AssistantService assistant;

    public AssistantController(CurrentUserService currentUser, AssistantService assistant) {
        this.currentUser = currentUser;
        this.assistant = assistant;
    }

    @GetMapping("/api/assistant/chats")
    public List<AssistantDtos.ChatSummary> list(@AuthenticationPrincipal Jwt jwt) {
        return assistant.list(currentUser.require(jwt));
    }

    @GetMapping("/api/assistant/chats/{id}")
    public AssistantDtos.ChatDetail get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return assistant.get(currentUser.require(jwt), id);
    }

    @PatchMapping("/api/assistant/chats/{id}")
    public AssistantDtos.ChatSummary rename(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                            @Valid @RequestBody AssistantDtos.RenameRequest request) {
        return assistant.rename(currentUser.require(jwt), id, request.title());
    }

    @DeleteMapping("/api/assistant/chats/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        assistant.delete(currentUser.require(jwt), id);
    }

    @PostMapping("/api/assistant/chat")
    public AssistantDtos.SendResponse send(@AuthenticationPrincipal Jwt jwt,
                                           @Valid @RequestBody AssistantDtos.SendRequest request) {
        return assistant.send(currentUser.require(jwt), request);
    }

    @PostMapping("/api/guest/chat")
    public AssistantDtos.GuestResponse guest(@Valid @RequestBody AssistantDtos.GuestRequest request) {
        return assistant.guest(request);
    }
}
