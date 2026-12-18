package com.bizmitra.controller;

import com.bizmitra.dto.ProfileDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.AccountService;
import com.bizmitra.service.ProfileService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/profile")
@Tag(name = "Profile", description = "Founder profile")
public class ProfileController {

    private final CurrentUserService currentUser;
    private final ProfileService profiles;
    private final AccountService accounts;

    public ProfileController(CurrentUserService currentUser, ProfileService profiles, AccountService accounts) {
        this.currentUser = currentUser;
        this.profiles = profiles;
        this.accounts = accounts;
    }

    /** signInRemoved is false when SUPABASE_SERVICE_ROLE_KEY is not set: the data is gone, the sign-in is not. */
    @DeleteMapping
    public ProfileDtos.DeleteResponse delete(@AuthenticationPrincipal Jwt jwt) {
        return new ProfileDtos.DeleteResponse(accounts.delete(currentUser.require(jwt)));
    }

    @GetMapping
    public ProfileDtos.ProfileResponse get(@AuthenticationPrincipal Jwt jwt) {
        FounderProfile profile = currentUser.require(jwt);
        return ProfileDtos.ProfileResponse.from(profile);
    }

    @PutMapping
    public ProfileDtos.ProfileResponse update(@AuthenticationPrincipal Jwt jwt,
                                              @Valid @RequestBody ProfileDtos.UpdateProfileRequest request) {
        FounderProfile profile = currentUser.require(jwt);
        return profiles.update(profile, request);
    }
}
