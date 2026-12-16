package com.bizmitra.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class LocalMentorServiceTest {

    private final LocalMentorService service = new LocalMentorService();

    @Test
    void answersInEverySupportedLanguage() {
        List<String> languages = List.of("hi", "bn", "te", "ta", "mr", "gu", "kn", "ml", "pa", "or", "as", "ur", "en");
        for (String language : languages) {
            String reply = service.reply(language);
            assertThat(reply).as(language).isNotBlank();
            assertThat(reply).as(language).contains("BIZ MITRA");
            assertThat(reply).as(language).containsAnyOf("?", "؟");
        }
    }

    @Test
    void unknownLanguageFallsBackToEnglish() {
        String reply = service.reply("xx");
        assertThat(reply).contains("BIZ MITRA");
        assertThat(reply).contains("city");
    }
}
