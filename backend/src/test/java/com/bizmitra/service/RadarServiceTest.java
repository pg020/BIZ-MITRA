package com.bizmitra.service;

import com.bizmitra.config.AppProperties;
import com.bizmitra.dto.RadarDtos;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class RadarServiceTest {

    private HttpServer stub;

    @AfterEach
    void tearDown() {
        if (stub != null) {
            stub.stop(0);
        }
    }

    @Test
    void usesGooglePlacesReviewSummaryWhenIndividualReviewsAreEmpty() throws Exception {
        String placesJson = """
                {
                  "places": [
                    {
                      "displayName": { "text": "Hira Sweets" },
                      "formattedAddress": "Connaught Place, New Delhi",
                      "location": { "latitude": 28.6315, "longitude": 77.2167 },
                      "rating": 4.2,
                      "userRatingCount": 250,
                      "googleMapsUri": "https://maps.google.com/?cid=1",
                      "reviewSummary": {
                        "text": {
                          "text": "People praise fresh sweets. Some reviews mention slow counter service during rush hours."
                        }
                      }
                    },
                    {
                      "displayName": { "text": "Bangla Sweet House" },
                      "formattedAddress": "Gole Market, New Delhi",
                      "location": { "latitude": 28.6320, "longitude": 77.2150 },
                      "rating": 4.4,
                      "userRatingCount": 7246,
                      "googleMapsUri": "https://maps.google.com/?cid=2",
                      "reviewSummary": {
                        "text": {
                          "text": "Customers enjoy traditional mithai, though a few mention inconsistent quality on peak days."
                        }
                      }
                    }
                  ]
                }
                """;
        stub = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        stub.createContext("/", ex -> {
            byte[] b = placesJson.getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().set("Content-Type", "application/json");
            ex.sendResponseHeaders(200, b.length);
            ex.getResponseBody().write(b);
            ex.close();
        });
        stub.start();
        String baseUrl = "http://127.0.0.1:" + stub.getAddress().getPort();

        AppProperties props = new AppProperties(
                new AppProperties.Cors(java.util.List.of()),
                new AppProperties.Supabase("", "", "", "", "", ""),
                new AppProperties.Gemini("", "", 10, ""),
                new AppProperties.Maps("test-maps-key", baseUrl)
        );
        GeminiClient gemini = mock(GeminiClient.class);
        when(gemini.generateJson(anyString(), anyInt())).thenReturn(Optional.of("""
                {
                  "complaints": [{"point": "Slow counter service during rush hours", "evidence": [1]}],
                  "needs": [{"point": "Consistent peak-day quality", "evidence": [2]}],
                  "improvements": [{"point": "Add dedicated express counter for takeaways", "evidence": [1, 2]}]
                }
                """));

        RadarService service = new RadarService(props, gemini, new ObjectMapper(), RestClient.builder());
        RadarDtos.ScanResponse res = service.scan(new RadarDtos.ScanRequest(28.6315, 77.2167, "sweet shop", 2000, "en"));

        assertThat(res.places()).hasSize(2);
        assertThat(res.reviewsRead()).isEqualTo(2);
        assertThat(res.analysed()).isTrue();
        assertThat(res.complaints()).hasSize(1);
        assertThat(res.complaints().get(0).point()).contains("Slow counter service");
        assertThat(res.improvements().get(0).places()).isEqualTo(2);
    }
}
