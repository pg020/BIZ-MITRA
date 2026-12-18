package com.bizmitra.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimitFilterTest {

    private Instant now = Instant.parse("2026-12-17T10:00:00Z");
    private final RateLimitFilter filter = new RateLimitFilter(new ObjectMapper().registerModule(new JavaTimeModule()), new Clock() {
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    });

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    private MockHttpServletResponse send(String method, String path, String ip, int bytes) throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest(method, path);
        req.setRemoteAddr(ip);
        req.setContent(new byte[bytes]);
        MockHttpServletResponse res = new MockHttpServletResponse();
        filter.doFilter(req, res, new MockFilterChain());
        return res;
    }

    @Test
    void limitsGuestsPerMinuteAndPerDay() throws Exception {
        for (int i = 0; i < RateLimitFilter.GUEST_PER_MINUTE; i++) {
            assertThat(send("POST", "/api/voice/interpret", "1.1.1.1", 10).getStatus()).isEqualTo(200);
        }
        MockHttpServletResponse res = send("POST", "/api/guest/chat", "1.1.1.1", 10);
        assertThat(res.getStatus()).isEqualTo(429);
        assertThat(res.getHeader("Retry-After")).isEqualTo("60");
        assertThat(res.getContentAsString()).contains("RATE_LIMITED");
        assertThat(send("POST", "/api/voice/interpret", "2.2.2.2", 10).getStatus()).isEqualTo(200);

        int ok = RateLimitFilter.GUEST_PER_MINUTE;
        for (int minute = 0; minute < 20; minute++) {
            now = now.plusSeconds(61);
            for (int i = 0; i < 3; i++) {
                if (send("POST", "/api/voice/interpret", "1.1.1.1", 10).getStatus() == 200) ok++;
            }
        }
        assertThat(ok).isEqualTo(RateLimitFilter.GUEST_PER_DAY);
        assertThat(send("POST", "/api/voice/interpret", "1.1.1.1", 10).getContentAsString()).contains("DAILY_LIMIT");
    }

    @Test
    void allGuestsTogetherHaveADailyCap() throws Exception {
        int ok = 0;
        for (int i = 0; i < RateLimitFilter.ALL_GUESTS_PER_DAY + 50; i++) {
            if (send("POST", "/api/guest/chat", "10.0." + i / 200 + "." + i % 200, 10).getStatus() == 200) ok++;
        }
        assertThat(ok).isEqualTo(RateLimitFilter.ALL_GUESTS_PER_DAY);
        // signed-in founders are not affected by that cap
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(
                Jwt.withTokenValue("t").header("alg", "none").subject("asha").build()));
        assertThat(send("POST", "/api/assistant/chat", "10.0.0.1", 10).getStatus()).isEqualTo(200);
    }

    @Test
    void leavesOrdinaryRequestsAloneAndRefusesHugeBodies() throws Exception {
        for (int i = 0; i < 100; i++) {
            assertThat(send("GET", "/api/schemes", "1.1.1.1", 0).getStatus()).isEqualTo(200);
        }
        assertThat(send("POST", "/api/voice/interpret", "1.1.1.1", (int) RateLimitFilter.MAX_BODY_BYTES + 1).getStatus()).isEqualTo(413);
    }
}
