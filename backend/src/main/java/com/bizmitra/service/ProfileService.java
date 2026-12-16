package com.bizmitra.service;

import com.bizmitra.dto.ProfileDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.exception.ApiException;
import com.bizmitra.repository.FounderProfileRepository;
import com.bizmitra.util.Languages;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class ProfileService {

    private static final Set<String> GENDERS =
            Set.of("FEMALE", "MALE", "OTHER", "PREFER_NOT_TO_SAY");

    private final FounderProfileRepository profiles;

    public ProfileService(FounderProfileRepository profiles) {
        this.profiles = profiles;
    }

    @Transactional
    public SessionResult findOrCreate(Jwt jwt) {
        if (!StringUtils.hasText(jwt.getSubject())) {
            throw ApiException.unauthorized("INVALID_TOKEN", "Token is missing the subject claim");
        }
        Optional<FounderProfile> existing = profiles.findBySupabaseUserId(jwt.getSubject());
        if (existing.isPresent()) {
            return new SessionResult(existing.get(), false);
        }
        FounderProfile profile = new FounderProfile();
        profile.setSupabaseUserId(jwt.getSubject());
        profile.setEmail(jwt.getClaimAsString("email"));
        profile.setFullName(extractName(jwt));
        profile.setPreferredLanguage("en");
        profile.setAutoDetectLanguage(true);
        profile.setAssistanceMode("MANUAL");
        return new SessionResult(profiles.save(profile), true);
    }

    @Transactional
    public ProfileDtos.ProfileResponse update(FounderProfile profile, ProfileDtos.UpdateProfileRequest req) {
        if (req.fullName() != null) {
            profile.setFullName(req.fullName().trim());
        }
        if (req.preferredLanguage() != null) {
            if (!Languages.isSupported(req.preferredLanguage())) {
                throw ApiException.badRequest("UNSUPPORTED_LANGUAGE", "Unsupported preferredLanguage");
            }
            profile.setPreferredLanguage(req.preferredLanguage());
        }
        if (req.autoDetectLanguage() != null) {
            profile.setAutoDetectLanguage(req.autoDetectLanguage());
        }
        if (req.age() != null) {
            profile.setAge(req.age());
        }
        if (req.gender() != null) {
            String gender = req.gender().trim().toUpperCase();
            if (!GENDERS.contains(gender)) {
                throw ApiException.badRequest("INVALID_GENDER",
                        "gender must be FEMALE, MALE, OTHER or PREFER_NOT_TO_SAY");
            }
            profile.setGender(gender);
        }
        if (req.assistanceMode() != null) {
            profile.setAssistanceMode(req.assistanceMode());
        }
        return ProfileDtos.ProfileResponse.from(profiles.save(profile));
    }

    private String extractName(Jwt jwt) {
        Map<String, Object> metadata = jwt.getClaimAsMap("user_metadata");
        if (metadata != null) {
            Object name = metadata.get("full_name");
            if (name instanceof String s && StringUtils.hasText(s)) {
                return s;
            }
            Object displayName = metadata.get("name");
            if (displayName instanceof String s && StringUtils.hasText(s)) {
                return s;
            }
        }
        String name = jwt.getClaimAsString("name");
        if (StringUtils.hasText(name)) {
            return name;
        }
        String email = jwt.getClaimAsString("email");
        if (StringUtils.hasText(email) && email.contains("@")) {
            return email.substring(0, email.indexOf('@'));
        }
        return "Founder";
    }

    public record SessionResult(FounderProfile profile, boolean created) {
    }
}
