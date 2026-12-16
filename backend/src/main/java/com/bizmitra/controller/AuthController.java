package com.bizmitra.controller;

import com.bizmitra.dto.AuthDtos;
import com.bizmitra.dto.ProfileDtos;
import com.bizmitra.service.ProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Auth", description = "Session bootstrap after Supabase sign-in")
public class AuthController {

    private final ProfileService profiles;

    public AuthController(ProfileService profiles) {
        this.profiles = profiles;
    }

    @PostMapping({"/session", "/callback"})
    @Operation(summary = "Create or load the founder profile for the signed-in Supabase user")
    public AuthDtos.SessionResponse session(@AuthenticationPrincipal Jwt jwt) {
        ProfileService.SessionResult result = profiles.findOrCreate(jwt);
        return new AuthDtos.SessionResponse(ProfileDtos.ProfileResponse.from(result.profile()), result.created());
    }
}
