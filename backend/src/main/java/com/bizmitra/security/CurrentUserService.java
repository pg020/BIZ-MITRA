package com.bizmitra.security;

import com.bizmitra.entity.FounderProfile;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.FounderProfileRepository;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

@Service
public class CurrentUserService {

    private final FounderProfileRepository profiles;

    public CurrentUserService(FounderProfileRepository profiles) {
        this.profiles = profiles;
    }

    public FounderProfile require(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null) {
            throw ApiException.unauthorized("UNAUTHENTICATED", "A valid bearer token is required");
        }
        return profiles.findBySupabaseUserId(jwt.getSubject())
                .orElseThrow(() -> ApiException.unauthorized("PROFILE_NOT_READY",
                        "Call POST /api/auth/session once after sign-in to create your profile"));
    }
}
