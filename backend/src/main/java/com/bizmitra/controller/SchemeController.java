package com.bizmitra.controller;

import com.bizmitra.dto.SchemeDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.AiToolsService;
import com.bizmitra.service.SchemeService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/schemes")
@Tag(name = "Schemes", description = "Bank and government loan/scheme directory")
public class SchemeController {

    private final CurrentUserService currentUser;
    private final SchemeService schemes;
    private final AiToolsService aiTools;

    public SchemeController(CurrentUserService currentUser, SchemeService schemes, AiToolsService aiTools) {
        this.currentUser = currentUser;
        this.schemes = schemes;
        this.aiTools = aiTools;
    }

    @GetMapping
    public List<SchemeDtos.SchemeResponse> list(@AuthenticationPrincipal Jwt jwt,
                                                @RequestParam(required = false) String category,
                                                @RequestParam(required = false) String demographic,
                                                @RequestParam(required = false) BigDecimal amount,
                                                @RequestParam(defaultValue = "false") boolean forProfile) {
        FounderProfile profile = forProfile ? currentUser.require(jwt) : null;
        return schemes.list(category, demographic, amount, profile);
    }

    @GetMapping("/{id}")
    public SchemeDtos.SchemeResponse get(@PathVariable UUID id) {
        return schemes.get(id);
    }

    @PostMapping("/{id}/explain")
    public SchemeDtos.ExplainResponse explain(@PathVariable UUID id,
                                              @RequestParam(required = false) String language) {
        return schemes.explain(id, language);
    }

    @PostMapping("/ai-advisor")
    public SchemeDtos.AiAdvisorResponse aiAdvisor(@AuthenticationPrincipal Jwt jwt,
                                                  @Valid @RequestBody SchemeDtos.AiAdvisorRequest request) {
        FounderProfile profile = request.forProfile() ? currentUser.require(jwt) : null;
        return aiTools.adviseSchemes(request, profile);
    }
}
