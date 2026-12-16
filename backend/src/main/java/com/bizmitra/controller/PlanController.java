package com.bizmitra.controller;

import com.bizmitra.dto.PlanDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.BusinessPlanService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/plan")
@Tag(name = "Business plan", description = "Editable business plan with 3-tier capital sensitivity")
public class PlanController {

    private final CurrentUserService currentUser;
    private final BusinessPlanService plans;

    public PlanController(CurrentUserService currentUser, BusinessPlanService plans) {
        this.currentUser = currentUser;
        this.plans = plans;
    }

    @GetMapping
    public PlanDtos.PlanResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId) {
        FounderProfile profile = currentUser.require(jwt);
        return plans.get(profile, projectId);
    }

    @PostMapping("/generate")
    public PlanDtos.PlanResponse generate(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
                                          @RequestBody(required = false) PlanDtos.GeneratePlanRequest request) {
        FounderProfile profile = currentUser.require(jwt);
        return plans.generate(profile, projectId, request);
    }

    @PutMapping
    public PlanDtos.PlanResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
                                        @Valid @RequestBody PlanDtos.PlanUpdateRequest request) {
        FounderProfile profile = currentUser.require(jwt);
        return plans.update(profile, projectId, request);
    }
}
