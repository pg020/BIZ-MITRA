package com.bizmitra.util;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class LanguageRequestTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "Please answer in Tamil|ta", "Can you explain this to me in simple Hindi?|hi", "Hindi me batao|hi",
            "Telugu|te", "Switch to English|en", "Don't use Hindi, reply in Marathi|mr",
            "हिंदी में बताओ|hi", "मराठीत सांगा|mr", "বাংলায় বলুন|bn", "বাংলা|bn", "తెలుగులో చెప్పండి|te", "தமிழில் சொல்லுங்கள்|ta",
            "ગુજરાતીમાં કહો|gu", "ಕನ್ನಡದಲ್ಲಿ ಹೇಳಿ|kn", "മലയാളത്തിൽ പറയൂ|ml", "ਪੰਜਾਬੀ ਵਿੱਚ ਦੱਸੋ|pa", "ଓଡ଼ିଆରେ କୁହନ୍ତୁ|or",
            "অসমীয়াত কওক|as", "اردو میں بتائیں|ur", "अंग्रेज़ी में समझाओ|en"})
    void findsRequests(String message, String code) {
        assertThat(LanguageRequest.find(message)).isEqualTo(code);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "I want to open a Tamil restaurant near the bus stand", "Tell me how to sell Punjabi food in my town",
            "How many people speak with my shop every day?", "मैं पंजाबी ढाबा खोलना चाहता हूँ", "What is the rent?", ""})
    void ignoresMentions(String message) {
        assertThat(LanguageRequest.find(message)).isNull();
    }
}
