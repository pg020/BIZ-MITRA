package com.bizmitra.dto;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record SessionResponse(ProfileDtos.ProfileResponse profile, boolean newUser) {
    }
}
