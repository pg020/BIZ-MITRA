package com.bizmitra.controller;

import com.bizmitra.dto.BlueprintDtos;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.BlueprintService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/blueprint")
@Tag(name = "Blueprint", description = "AI project blueprint: steps, tools and estimated costs")
public class BlueprintController {

    private final CurrentUserService currentUser;
    private final BlueprintService blueprints;

    public BlueprintController(CurrentUserService currentUser, BlueprintService blueprints) {
        this.currentUser = currentUser;
        this.blueprints = blueprints;
    }

    @GetMapping
    public BlueprintDtos.Response get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId) {
        return blueprints.get(currentUser.require(jwt), projectId);
    }

    @PostMapping
    public BlueprintDtos.Response generate(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId) {
        return blueprints.generate(currentUser.require(jwt), projectId);
    }
}
