package com.bizmitra.util;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class LanguageDetectorTest {

    @Test
    void detectsIndicScripts() {
        assertThat(LanguageDetector.detect("मेरा बिज़नेस कैसे शुरू करूँ?", "en")).isEqualTo("hi");
        assertThat(LanguageDetector.detect("আমার ব্যবসা কীভাবে শুরু করব?", "en")).isEqualTo("bn");
        assertThat(LanguageDetector.detect("నా వ్యాపారం ఎలా ప్రారంభించాలి?", "en")).isEqualTo("te");
        assertThat(LanguageDetector.detect("என் வணிகத்தை எப்படி தொடங்குவது?", "en")).isEqualTo("ta");
        assertThat(LanguageDetector.detect("મારો ધંધો કેવી રીતે શરૂ કરું?", "en")).isEqualTo("gu");
        assertThat(LanguageDetector.detect("ನನ್ನ ವ್ಯಾಪಾರ ಹೇಗೆ ಪ್ರಾರಂಭಿಸುವುದು?", "en")).isEqualTo("kn");
        assertThat(LanguageDetector.detect("എന്റെ ബിസിനസ്സ് എങ്ങനെ തുടങ്ങും?", "en")).isEqualTo("ml");
        assertThat(LanguageDetector.detect("ਮੇਰਾ ਕਾਰੋਬਾਰ ਕਿਵੇਂ ਸ਼ੁਰੂ ਕਰਾਂ?", "en")).isEqualTo("pa");
        assertThat(LanguageDetector.detect("ମୋର ବ୍ୟବସାୟ କିପରି ଆରମ୍ଭ କରିବି?", "en")).isEqualTo("or");
        assertThat(LanguageDetector.detect("میں اپنا کاروبار کیسے شروع کروں؟", "en")).isEqualTo("ur");
    }

    @Test
    void resolvesSharedScriptsWithPreferredLanguage() {
        assertThat(LanguageDetector.detect("माझा व्यवसाय कसा सुरू करू?", "mr")).isEqualTo("mr");
        assertThat(LanguageDetector.detect("माझा व्यवसाय कसा सुरू करू?", "hi")).isEqualTo("hi");
        assertThat(LanguageDetector.detect("মোৰ ব্যৱসায় কেনেকৈ আৰম্ভ কৰিম?", "as")).isEqualTo("as");
        assertThat(LanguageDetector.detect("আমার ব্যবসা কীভাবে শুরু করব?", "as")).isEqualTo("as");
    }

    @Test
    void fallsBackToEnglishForLatinText() {
        assertThat(LanguageDetector.detect("How do I start my business?", "hi")).isEqualTo("en");
        assertThat(LanguageDetector.detect("", "te")).isEqualTo("te");
    }
}
