package com.bizmitra.controller;

import com.bizmitra.dto.RadarDtos;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.RadarService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "AI Radar", description = "Nearby competitors and what their reviews have in common")
public class RadarController {

    private final CurrentUserService currentUser;
    private final RadarService radar;

    public RadarController(CurrentUserService currentUser, RadarService radar) {
        this.currentUser = currentUser;
        this.radar = radar;
    }

    @PostMapping("/api/radar")
    public RadarDtos.ScanResponse scan(@AuthenticationPrincipal Jwt jwt,
                                       @Valid @RequestBody RadarDtos.ScanRequest request) {
        currentUser.require(jwt);
        return radar.scan(request);
    }
}
