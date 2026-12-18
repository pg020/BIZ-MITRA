package com.bizmitra.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Cors cors,
        Supabase supabase,
        Gemini gemini,
        Maps maps
) {
    public record Cors(List<String> allowedOrigins) {
    }

    public record Supabase(String url, String anonKey, String jwtSecret, String issuer, String audience,
                           String serviceRoleKey) {
    }

    public record Gemini(String apiKey, String model, int timeoutSeconds, String baseUrl) {
    }

    public record Maps(String apiKey, String baseUrl) {
    }
}
