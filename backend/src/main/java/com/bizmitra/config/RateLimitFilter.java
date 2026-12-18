package com.bizmitra.config;

import com.bizmitra.exception.ApiError;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Protects the shared Gemini quota. Counts are kept in memory, so they start again when the server restarts and each
 * server instance counts on its own. That is enough to stop a script from using up the free quota, not a billing control.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    static final long MAX_BODY_BYTES = 3_200_000;
    static final int GUEST_PER_MINUTE = 6;
    static final int GUEST_PER_DAY = 30;
    static final int ALL_GUESTS_PER_DAY = 400;
    static final int USER_PER_MINUTE = 20;
    static final int USER_PER_DAY = 250;

    private static final long MINUTE = 60;
    private static final long DAY = 86_400;
    private static final int MAX_KEYS = 20_000;
    private static final Pattern AI_POST = Pattern.compile(
            "^/api/(voice/interpret|guest/chat|assistant/chat|radar|suppliers/ai-lookup|schemes/ai-advisor"
                    + "|schemes/[^/]+/explain|legal/explain/[^/]+"
                    + "|projects/[^/]+/(mentor/chat|plan/generate|blueprint))/?$");

    private static final Pattern GUEST_POST = Pattern.compile("^/api/(voice/interpret|guest/chat)/?$");

    private final ObjectMapper mapper;
    private final Clock clock;
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    private record Window(long resetAt, int count) {
    }

    public RateLimitFilter(ObjectMapper mapper) {
        this(mapper, Clock.systemUTC());
    }

    RateLimitFilter(ObjectMapper mapper, Clock clock) {
        this.mapper = mapper;
        this.clock = clock;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getContentLengthLong() > MAX_BODY_BYTES) {
            write(request, response, 413, "TOO_LARGE", "The request is too large");
            return;
        }
        if ("POST".equals(request.getMethod()) && AI_POST.matcher(request.getRequestURI()).matches()) {
            long wait = retryAfter(request);
            if (wait > 0) {
                response.setHeader("Retry-After", String.valueOf(wait));
                write(request, response, 429, wait > 120 ? "DAILY_LIMIT" : "RATE_LIMITED",
                        "Too many AI requests. Please try again later.");
                return;
            }
        }
        chain.doFilter(request, response);
    }

    /** Seconds to wait, or 0 when the request may go ahead. */
    private long retryAfter(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt) {
            String key = "u:" + jwt.getSubject();
            long wait = hit(key + ":m", MINUTE, USER_PER_MINUTE);
            return wait > 0 ? wait : hit(key + ":d", DAY, USER_PER_DAY);
        }
        if (!GUEST_POST.matcher(request.getRequestURI()).matches()) {
            return 0;   // refused with 401 further on, so it must not use up the guests' share
        }
        String key = "ip:" + request.getRemoteAddr();
        long wait = hit(key + ":m", MINUTE, GUEST_PER_MINUTE);
        if (wait == 0) {
            wait = hit(key + ":d", DAY, GUEST_PER_DAY);
        }
        return wait > 0 ? wait : hit("guests:d", DAY, ALL_GUESTS_PER_DAY);
    }

    private long hit(String key, long seconds, int limit) {
        long now = clock.instant().getEpochSecond();
        if (windows.size() > MAX_KEYS) {
            windows.values().removeIf(w -> w.resetAt() <= now);
        }
        Window w = windows.compute(key, (k, old) -> old == null || old.resetAt() <= now
                ? new Window(now + seconds, 1) : new Window(old.resetAt(), old.count() + 1));
        return w.count() > limit ? Math.max(1, w.resetAt() - now) : 0;
    }

    private void write(HttpServletRequest request, HttpServletResponse response, int status, String code,
                       String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        mapper.writeValue(response.getOutputStream(),
                new ApiError(Instant.now(clock), status, code, message, request.getRequestURI(), null));
    }
}
