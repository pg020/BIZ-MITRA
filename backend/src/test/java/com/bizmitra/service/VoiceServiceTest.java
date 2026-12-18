package com.bizmitra.service;

import com.bizmitra.dto.VoiceDtos;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class VoiceServiceTest {

    @Test
    void parsesGeminiFormFillJsonResponse() {
        GeminiClient gemini = mock(GeminiClient.class);
        when(gemini.generateJson(anyString(), anyInt())).thenReturn(Optional.of("""
                {
                  "transcript": "मेरा नाम आशा है उम्र 34 महिला",
                  "action": "fill_fields",
                  "target": null,
                  "languageCode": null,
                  "themeMode": null,
                  "fields": { "fullName": "Asha", "age": "34", "gender": "FEMALE" },
                  "submit": true,
                  "mentorMessage": null,
                  "reply": "मैंने आपकी जानकारी भर दी है।"
                }
                """));

        VoiceService service = new VoiceService(gemini, new ObjectMapper());
        VoiceDtos.InterpretResponse res = service.interpret(new VoiceDtos.InterpretRequest(
                "मेरा नाम आशा है उम्र 34 महिला", null, null, "hi", true, "#/onboarding", null,
                List.of(new VoiceDtos.VisibleField("fullName", "Full name", "text", List.of())), List.of(), null));

        assertThat(res.source()).isEqualTo("GEMINI");
        assertThat(res.action()).isEqualTo("fill_fields");
        assertThat(res.submit()).isTrue();
        assertThat(res.fields()).containsEntry("fullName", "Asha").containsEntry("gender", "FEMALE");
    }

    @Test
    void fallsBackLocallyWhenGeminiReturnsEmpty() {
        GeminiClient gemini = mock(GeminiClient.class);
        when(gemini.generateJson(anyString(), anyInt())).thenReturn(Optional.empty());

        VoiceService service = new VoiceService(gemini, new ObjectMapper());
        VoiceDtos.InterpretResponse res = service.interpret(new VoiceDtos.InterpretRequest(
                "open loans", null, null, "en", true, "#/dashboard", null, List.of(), List.of(), null));

        assertThat(res.source()).isEqualTo("LOCAL_FALLBACK");
        assertThat(res.action()).isEqualTo("navigate");
        assertThat(res.target()).isEqualTo("loans");
    }

    @Test
    void extractsLocalNumericFieldsWithoutRedirectingWhenFormVisible() {
        GeminiClient gemini = mock(GeminiClient.class);
        when(gemini.generateJson(anyString(), anyInt())).thenReturn(Optional.empty());

        VoiceService service = new VoiceService(gemini, new ObjectMapper());
        VoiceDtos.InterpretResponse res = service.interpret(new VoiceDtos.InterpretRequest(
                "monthly sales 50000 costs 30000 120 customers", null, null, "en", true, "#/dashboard", null,
                List.of(
                        new VoiceDtos.VisibleField("revenue", "Monthly sales", "number", List.of()),
                        new VoiceDtos.VisibleField("expenses", "Monthly costs", "number", List.of()),
                        new VoiceDtos.VisibleField("customers", "Customers", "number", List.of())
                ), List.of(), null));

        assertThat(res.action()).isEqualTo("fill_fields");
        assertThat(res.fields()).containsEntry("revenue", "50000")
                .containsEntry("expenses", "30000")
                .containsEntry("customers", "120");
    }

    @Test
    void refusesUnknownButtonsAndSecretFields() {
        GeminiClient gemini = mock(GeminiClient.class);
        when(gemini.generateJson(anyString(), anyInt())).thenReturn(Optional.of(
                "{\"action\":\"press\",\"controlId\":\"c9\",\"spokenLanguage\":\"ta\",\"fields\":{\"code\":\"123456\",\"password\":\"x\",\"name\":\"Asha\"}}"));
        VoiceService service = new VoiceService(gemini, new ObjectMapper());
        VoiceDtos.InterpretResponse res = service.interpret(new VoiceDtos.InterpretRequest(
                "press it", null, null, "en", true, "#/projects", null, List.of(),
                List.of(new VoiceDtos.Control("c1", "New project", false)), null));

        assertThat(res.action()).isEqualTo("ask");
        assertThat(res.controlId()).isNull();
        assertThat(res.spokenLanguage()).isEqualTo("ta");
        assertThat(res.fields()).containsOnlyKeys("name");
    }
}
