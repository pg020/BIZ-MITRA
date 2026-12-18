package com.bizmitra.security;

import com.bizmitra.config.AppProperties;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Verifies that only Supabase-issued access tokens are accepted, including audience/issuer/expiry
 * and signature enforcement, and that missing Supabase config fails fast at startup.
 */
class SupabaseJwtDecoderTest {

    private static final String SUPABASE_SECRET = "supabase-secret-at-least-32-characters-long";
    private static final String SUPABASE_URL = "https://project-ref.supabase.co";
    private static final String SUPABASE_ISSUER = SUPABASE_URL + "/auth/v1";

    @Test
    void legacyHs256TokenIsAccepted() throws Exception {
        SupabaseJwtDecoder decoder = new SupabaseJwtDecoder(props(SUPABASE_URL, SUPABASE_SECRET));

        Jwt jwt = decoder.decode(hs256(SUPABASE_SECRET, SUPABASE_ISSUER, "authenticated",
                "supabase-user-1", Instant.now().plusSeconds(3600)));

        assertThat(jwt.getSubject()).isEqualTo("supabase-user-1");
        assertThat(jwt.getIssuer().toString()).isEqualTo(SUPABASE_ISSUER);
        assertThat(jwt.getAudience()).containsExactly("authenticated");
    }

    @Test
    void wrongAudienceIsRejected() throws Exception {
        SupabaseJwtDecoder decoder = new SupabaseJwtDecoder(props(SUPABASE_URL, SUPABASE_SECRET));

        String token = hs256(SUPABASE_SECRET, SUPABASE_ISSUER, "anon", "supabase-user-1",
                Instant.now().plusSeconds(3600));

        assertThatThrownBy(() -> decoder.decode(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void wrongIssuerIsRejected() throws Exception {
        SupabaseJwtDecoder decoder = new SupabaseJwtDecoder(props(SUPABASE_URL, SUPABASE_SECRET));

        String token = hs256(SUPABASE_SECRET, "https://evil.example.com/auth/v1", "authenticated",
                "supabase-user-1", Instant.now().plusSeconds(3600));

        assertThatThrownBy(() -> decoder.decode(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void wrongSignatureIsRejected() throws Exception {
        SupabaseJwtDecoder decoder = new SupabaseJwtDecoder(props(SUPABASE_URL, SUPABASE_SECRET));

        String token = hs256("a-different-secret-at-least-32-characters", SUPABASE_ISSUER, "authenticated",
                "supabase-user-1", Instant.now().plusSeconds(3600));

        assertThatThrownBy(() -> decoder.decode(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void expiredTokenIsRejected() throws Exception {
        SupabaseJwtDecoder decoder = new SupabaseJwtDecoder(props(SUPABASE_URL, SUPABASE_SECRET));

        String token = hs256(SUPABASE_SECRET, SUPABASE_ISSUER, "authenticated", "supabase-user-1",
                Instant.now().minusSeconds(60));

        assertThatThrownBy(() -> decoder.decode(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void hs256TokenIsRejectedWhenOnlyJwksIsConfigured() throws Exception {
        SupabaseJwtDecoder decoder = new SupabaseJwtDecoder(props(SUPABASE_URL, ""));

        String token = hs256(SUPABASE_SECRET, SUPABASE_ISSUER, "authenticated", "supabase-user-1",
                Instant.now().plusSeconds(3600));

        assertThatThrownBy(() -> decoder.decode(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void malformedTokensAreRejected() {
        SupabaseJwtDecoder decoder = new SupabaseJwtDecoder(props(SUPABASE_URL, SUPABASE_SECRET));

        assertThatThrownBy(() -> decoder.decode("not-a-jwt")).isInstanceOf(JwtException.class);
        assertThatThrownBy(() -> decoder.decode("a.b.c")).isInstanceOf(JwtException.class);
    }

    @Test
    void missingSupabaseConfigurationFailsFast() {
        assertThatThrownBy(() -> new SupabaseJwtDecoder(props("", "")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Supabase auth is not configured");
    }

    private static AppProperties props(String url, String secret) {
        return new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Supabase(url, "test-anon-key", secret, null, "authenticated", ""),
                new AppProperties.Gemini("", "gemini-2.5-flash", 20, "http://localhost"),
                new AppProperties.Maps("", "http://localhost"));
    }

    private static String hs256(String secret, String issuer, String audience, String subject, Instant expiry)
            throws Exception {
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer(issuer)
                .audience(audience)
                .subject(subject)
                .issueTime(new Date())
                .expirationTime(Date.from(expiry))
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        jwt.sign(new MACSigner(secret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }
}
