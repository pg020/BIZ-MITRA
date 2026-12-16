package com.bizmitra;

import com.fasterxml.jackson.databind.JsonNode;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * End-to-end boot test against a throwaway embedded PostgreSQL instance.
 *
 * <p>Named *IT so it is not part of the default {@code mvn test} run. Run it explicitly:
 * {@code ./mvnw test -Dtest=DatabaseBootIT}</p>
 *
 * <p>It proves the Flyway migrations apply cleanly, Hibernate {@code ddl-auto=validate} accepts
 * the schema, and the main API flows work (Supabase token → session, projects, mentor fallback,
 * plan, tasks, tools).</p>
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class DatabaseBootIT {

    private static final String SUPABASE_URL = "https://it-project.supabase.co";
    private static final String SUPABASE_ISSUER = SUPABASE_URL + "/auth/v1";
    private static final String SUPABASE_SECRET = "integration-test-secret-at-least-32-characters";

    private static EmbeddedPostgres postgres;

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) throws IOException {
        postgres = EmbeddedPostgres.builder().setPort(0).start();
        registry.add("spring.datasource.url", () -> postgres.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "postgres");
        // A local Supabase-compatible HS256 signer so the real auth path can be exercised offline.
        registry.add("app.supabase.url", () -> SUPABASE_URL);
        registry.add("app.supabase.anon-key", () -> "it-anon-key");
        registry.add("app.supabase.jwt-secret", () -> SUPABASE_SECRET);
        registry.add("app.supabase.issuer", () -> SUPABASE_ISSUER);
        // Force the deterministic local mentor / local plan path (no external AI calls in tests).
        registry.add("app.gemini.api-key", () -> "");
    }

    @AfterAll
    static void stopPostgres() throws IOException {
        if (postgres != null) {
            postgres.close();
            postgres = null;
        }
    }

    @Autowired
    private TestRestTemplate rest;

    @Autowired
    private JdbcTemplate jdbc;

    /** The default JDK-free request factory cannot send PATCH requests; the JDK HttpClient can. */
    @BeforeEach
    void useJdkHttpClient() {
        rest.getRestTemplate().setRequestFactory(new JdkClientHttpRequestFactory());
    }

    @Test
    void flywayMigrationsSeedToolsAndPassHibernateValidation() {
        assertThat(count("select count(*) from suppliers")).isEqualTo(8);
        assertThat(count("select count(*) from supplier_prices")).isEqualTo(9);
        assertThat(count("select count(*) from loan_products")).isEqualTo(20);
        assertThat(count("select count(*) from legal_requirements")).isGreaterThanOrEqualTo(10);

        // Guardrail: every seeded scheme carries a source and a last-verified date.
        assertThat(count("select count(*) from loan_products where source is null or last_verified_date is null"))
                .isZero();
        // Guardrail: demo supplier prices are labelled as community-submitted with a demo note.
        assertThat(count("select count(*) from supplier_prices where source_type <> 'COMMUNITY_SUBMITTED'"))
                .isZero();
        assertThat(count("select count(*) from supplier_prices where note not like '%demo%'")).isZero();
    }

    @Test
    void unauthenticatedRequestIsRejectedWith401() {
        ResponseEntity<String> response = rest.getForEntity("/api/projects", String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void metaExposesPublicAuthConfigAndOptionLists() {
        JsonNode meta = getJson("/api/meta", new HttpHeaders());
        assertThat(meta.path("supabaseUrl").asText()).isEqualTo(SUPABASE_URL);
        assertThat(meta.path("supabaseAnonKey").asText()).isEqualTo("it-anon-key");
        assertThat(meta.path("authConfigured").asBoolean()).isTrue();
        assertThat(meta.path("geminiConfigured").asBoolean()).isFalse();
        assertThat(meta.path("languages")).isNotEmpty();
        assertThat(meta.path("businessStructures")).isNotEmpty();
    }

    @Test
    void supabaseSessionAndFullProjectFlow() throws Exception {
        String accessToken = hs256(SUPABASE_SECRET, SUPABASE_ISSUER, "authenticated", "it-founder-1");
        HttpHeaders auth = bearer(accessToken);

        ResponseEntity<JsonNode> session = rest.exchange("/api/auth/session", HttpMethod.POST,
                new HttpEntity<>(auth), JsonNode.class);
        assertThat(session.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(session.getBody().path("newUser").asBoolean()).isTrue();
        String profileId = session.getBody().path("profile").path("id").asText();
        assertThat(profileId).isNotBlank();

        ResponseEntity<JsonNode> me = rest.exchange("/api/profile", HttpMethod.GET,
                new HttpEntity<>(auth), JsonNode.class);
        assertThat(me.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(me.getBody().path("fullName").asText()).isEqualTo("Integration Founder");

        JsonNode project = sendJson("/api/projects", HttpMethod.POST, auth, Map.of(
                "name", "Chai Corner",
                "category", "FOOD",
                "description", "Tea and snacks stall",
                "location", "Pune",
                "estimatedBudget", 100000,
                "projectLanguage", "hi",
                "stage", "IDEA"));
        String projectId = project.path("id").asText();
        assertThat(projectId).isNotBlank();
        assertThat(project.path("stage").asText()).isEqualTo("IDEA");

        ResponseEntity<JsonNode> list = rest.exchange("/api/projects", HttpMethod.GET,
                new HttpEntity<>(auth), JsonNode.class);
        assertThat(list.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(list.getBody()).hasSize(1);

        // Mentor chat without a Gemini key must fall back locally, in the detected language.
        JsonNode chat = sendJson("/api/projects/" + projectId + "/mentor/chat", HttpMethod.POST, auth,
                Map.of("message", "मुझे दुकान शुरू करने के लिए कितना पैसा चाहिए?", "inputMode", "TEXT"));
        assertThat(chat.path("source").asText()).isEqualTo("LOCAL_FALLBACK");
        assertThat(chat.path("detectedLanguage").asText()).isEqualTo("hi");
        assertThat(chat.path("reply").asText()).isNotBlank();

        JsonNode history = getJson("/api/projects/" + projectId + "/mentor/chat", auth);
        assertThat(history.path("messages")).hasSize(2);

        // Plan: local generator (no Gemini key), 3-tier capital sections, honestly labelled as assumptions.
        JsonNode plan = sendJson("/api/projects/" + projectId + "/plan/generate", HttpMethod.POST, auth,
                Map.of("extraContext", "I already have a rented shop"));
        JsonNode sections = plan.path("sections");
        assertThat(sections.size()).isEqualTo(8);
        assertThat(sections.path("capitalRecommended").path("label").asText()).isEqualTo("ASSUMPTION");
        assertThat(sections.path("capitalOverInvestment").path("content").asText()).isNotBlank();
        assertThat(sections.path("capitalUnderInvestment").path("content").asText()).isNotBlank();

        // Tasks: create, then mark done.
        JsonNode task = sendJson("/api/projects/" + projectId + "/tasks", HttpMethod.POST, auth,
                Map.of("title", "Buy a used freezer", "dueDate", "2026-12-20"));
        String taskId = task.path("id").asText();
        JsonNode done = sendJson("/api/projects/" + projectId + "/tasks/" + taskId, HttpMethod.PATCH, auth,
                Map.of("status", "DONE"));
        assertThat(done.path("status").asText()).isEqualTo("DONE");

        // Tools: supplier search, scheme directory, legal checklist.
        JsonNode suppliers = getJson("/api/suppliers?material=Rice", auth);
        assertThat(suppliers).isNotEmpty();
        assertThat(suppliers.get(0).path("prices").get(0).path("sourceType").asText())
                .isEqualTo("COMMUNITY_SUBMITTED");

        JsonNode schemes = getJson("/api/schemes?category=BANK&amount=500000", auth);
        assertThat(schemes).isNotEmpty();
        assertThat(schemes.get(0).path("source").asText()).isNotBlank();
        assertThat(schemes.get(0).path("lastVerifiedDate").asText()).isNotBlank();

        JsonNode schemeExplain = sendJson(
                "/api/schemes/" + schemes.get(0).path("id").asText() + "/explain?language=hi",
                HttpMethod.POST, auth, null);
        assertThat(schemeExplain.path("source").asText()).isEqualTo("LOCAL_FALLBACK");
        assertThat(schemeExplain.path("explanation").asText()).isNotBlank();
        assertThat(schemeExplain.path("disclaimer").asText()).isNotBlank();

        JsonNode checklist = getJson(
                "/api/legal/checklist?structure=SOLE_PROPRIETORSHIP&category=FOOD&state=Maharashtra", auth);
        assertThat(checklist.path("requirements")).isNotEmpty();
        assertThat(checklist.path("disclaimer").asText()).isNotBlank();

        // Cleanup path.
        ResponseEntity<Void> deleted = rest.exchange("/api/projects/" + projectId, HttpMethod.DELETE,
                new HttpEntity<>(auth), Void.class);
        assertThat(deleted.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
    }

    private String hs256(String secret, String issuer, String audience, String subject) throws Exception {
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer(issuer)
                .audience(audience)
                .subject(subject)
                .issueTime(new Date())
                .expirationTime(Date.from(Instant.now().plusSeconds(3600)))
                .claim("email", "it-founder@bizmitra.local")
                .claim("name", "Integration Founder")
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        jwt.sign(new MACSigner(secret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }

    private HttpHeaders bearer(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return headers;
    }

    private JsonNode sendJson(String path, HttpMethod method, HttpHeaders auth, Map<String, ?> body) {
        HttpHeaders headers = new HttpHeaders();
        headers.putAll(auth);
        headers.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<JsonNode> response = rest.exchange(path, method,
                new HttpEntity<>(body, headers), JsonNode.class);
        assertThat(response.getStatusCode().is2xxSuccessful())
                .as("%s %s -> %s", method, path, response.getStatusCode())
                .isTrue();
        return response.getBody();
    }

    private JsonNode getJson(String path, HttpHeaders auth) {
        ResponseEntity<JsonNode> response = rest.exchange(path, HttpMethod.GET,
                new HttpEntity<>(auth), JsonNode.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        return response.getBody();
    }

    private long count(String sql) {
        Long value = jdbc.queryForObject(sql, Long.class);
        return value == null ? 0 : value;
    }
}
