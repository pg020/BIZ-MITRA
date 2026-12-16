package com.bizmitra.util;

import java.util.regex.Pattern;

/**
 * Script-based language detection for the 13 supported languages.
 * Devanagari is shared by Hindi and Marathi, Bengali script by Bengali and Assamese;
 * the caller resolves those pairs using the founder's saved preference.
 */
public final class LanguageDetector {

    private static final Pattern URDU = Pattern.compile("[\\u0600-\\u06FF]");
    private static final Pattern DEVANAGARI = Pattern.compile("[\\u0900-\\u097F]");
    private static final Pattern BENGALI = Pattern.compile("[\\u0980-\\u09FF]");
    private static final Pattern GURMUKHI = Pattern.compile("[\\u0A00-\\u0A7F]");
    private static final Pattern GUJARATI = Pattern.compile("[\\u0A80-\\u0AFF]");
    private static final Pattern ODIA = Pattern.compile("[\\u0B00-\\u0B7F]");
    private static final Pattern TAMIL = Pattern.compile("[\\u0B80-\\u0BFF]");
    private static final Pattern TELUGU = Pattern.compile("[\\u0C00-\\u0C7F]");
    private static final Pattern KANNADA = Pattern.compile("[\\u0C80-\\u0CFF]");
    private static final Pattern MALAYALAM = Pattern.compile("[\\u0D00-\\u0D7F]");

    private LanguageDetector() {
    }

    /**
     * @param text     raw founder input
     * @param fallback founder's preferred language used when the script is shared or Latin
     */
    public static String detect(String text, String fallback) {
        String preferred = Languages.isSupported(fallback) ? fallback : "en";
        if (text == null || text.isBlank()) {
            return preferred;
        }
        if (URDU.matcher(text).find()) {
            return "ur";
        }
        if (DEVANAGARI.matcher(text).find()) {
            return "mr".equals(preferred) ? "mr" : "hi";
        }
        if (BENGALI.matcher(text).find()) {
            return "as".equals(preferred) ? "as" : "bn";
        }
        if (GURMUKHI.matcher(text).find()) {
            return "pa";
        }
        if (GUJARATI.matcher(text).find()) {
            return "gu";
        }
        if (ODIA.matcher(text).find()) {
            return "or";
        }
        if (TAMIL.matcher(text).find()) {
            return "ta";
        }
        if (TELUGU.matcher(text).find()) {
            return "te";
        }
        if (KANNADA.matcher(text).find()) {
            return "kn";
        }
        if (MALAYALAM.matcher(text).find()) {
            return "ml";
        }
        return "en";
    }
}
