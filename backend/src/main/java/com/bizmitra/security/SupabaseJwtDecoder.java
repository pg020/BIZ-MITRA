package com.bizmitra.security;

import com.bizmitra.config.AppProperties;
import com.nimbusds.jwt.SignedJWT;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.util.StringUtils;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.util.List;

/**
 * Validates the Supabase-issued access tokens that the frontend gets after Google sign-in or an
 * email 6-digit code. Modern Supabase projects sign with ES256/RS256 and expose a JWKS endpoint;
 * legacy projects sign with HS256 using the project JWT secret. Both are supported.
 *
 * <p>The backend never issues tokens and never sees passwords or OTP codes.</p>
 */
public class SupabaseJwtDecoder implements JwtDecoder {

    private final JwtDecoder supabaseHsDecoder;
    private final String supabaseUrl;
    private final String supabaseIssuer;
    private final String supabaseAudience;
    private volatile NimbusJwtDecoder supabaseEsDecoder;
    private volatile NimbusJwtDecoder supabaseRsDecoder;

    public SupabaseJwtDecoder(AppProperties props) {
        String url = props.supabase().url();
        String secret = props.supabase().jwtSecret();
        this.supabaseUrl = StringUtils.hasText(url) ? stripTrailingSlash(url) : null;
        this.supabaseIssuer = StringUtils.hasText(props.supabase().issuer())
                ? props.supabase().issuer()
                : (supabaseUrl != null ? supabaseUrl + "/auth/v1" : null);
        this.supabaseAudience = StringUtils.hasText(props.supabase().audience())
                ? props.supabase().audience() : "authenticated";
        this.supabaseHsDecoder = StringUtils.hasText(secret)
                ? hsDecoder(secret, supabaseIssuer, supabaseAudience) : null;
        if (supabaseUrl == null && supabaseHsDecoder == null) {
            throw new IllegalStateException(
                    "Supabase auth is not configured. Set SUPABASE_URL (for the JWKS endpoint) and/or "
                            + "SUPABASE_JWT_SECRET (legacy HS256 projects) in the environment.");
        }
    }

    @Override
    public Jwt decode(String token) {
        String algorithm;
        try {
            algorithm = SignedJWT.parse(token).getHeader().getAlgorithm().getName();
        } catch (ParseException e) {
            throw new JwtException("Malformed token", e);
        }

        if ("HS256".equals(algorithm) && supabaseHsDecoder != null) {
            return supabaseHsDecoder.decode(token);
        }
        if (supabaseUrl != null) {
            if ("ES256".equals(algorithm)) {
                return esDecoder().decode(token);
            }
            if ("RS256".equals(algorithm)) {
                return rsDecoder().decode(token);
            }
        }
        throw new JwtException("Unsupported token algorithm; expected a Supabase-issued token");
    }

    private NimbusJwtDecoder esDecoder() {
        if (supabaseEsDecoder == null) {
            synchronized (this) {
                if (supabaseEsDecoder == null) {
                    supabaseEsDecoder = jwksDecoder(SignatureAlgorithm.ES256);
                }
            }
        }
        return supabaseEsDecoder;
    }

    private NimbusJwtDecoder rsDecoder() {
        if (supabaseRsDecoder == null) {
            synchronized (this) {
                if (supabaseRsDecoder == null) {
                    supabaseRsDecoder = jwksDecoder(SignatureAlgorithm.RS256);
                }
            }
        }
        return supabaseRsDecoder;
    }

    private NimbusJwtDecoder jwksDecoder(SignatureAlgorithm algorithm) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder
                .withJwkSetUri(supabaseUrl + "/auth/v1/.well-known/jwks.json")
                .jwsAlgorithm(algorithm)
                .build();
        decoder.setJwtValidator(validators(supabaseIssuer, supabaseAudience));
        return decoder;
    }

    private static JwtDecoder hsDecoder(String secret, String issuer, String audience) {
        SecretKeySpec key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key)
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
        decoder.setJwtValidator(validators(issuer, audience));
        return decoder;
    }

    private static OAuth2TokenValidator<Jwt> validators(String issuer, String audience) {
        OAuth2TokenValidator<Jwt> base = StringUtils.hasText(issuer)
                ? JwtValidators.createDefaultWithIssuer(issuer)
                : JwtValidators.createDefault();
        OAuth2TokenValidator<Jwt> audienceValidator = new JwtClaimValidator<List<String>>(
                JwtClaimNames.AUD, aud -> aud != null && aud.contains(audience));
        return new DelegatingOAuth2TokenValidator<>(base, audienceValidator);
    }

    private static String stripTrailingSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}
