package com.bizmitra.util;

import java.util.LinkedHashMap;
import java.util.Map;

public final class Languages {

    public static final Map<String, String> ALL = new LinkedHashMap<>();

    static {
        ALL.put("hi", "Hindi");
        ALL.put("bn", "Bengali");
        ALL.put("te", "Telugu");
        ALL.put("ta", "Tamil");
        ALL.put("mr", "Marathi");
        ALL.put("gu", "Gujarati");
        ALL.put("kn", "Kannada");
        ALL.put("ml", "Malayalam");
        ALL.put("pa", "Punjabi");
        ALL.put("or", "Odia");
        ALL.put("as", "Assamese");
        ALL.put("ur", "Urdu");
        ALL.put("en", "English");
    }

    private Languages() {
    }

    public static String name(String code) {
        return ALL.getOrDefault(code == null ? "en" : code, "English");
    }

    public static boolean isSupported(String code) {
        return code != null && ALL.containsKey(code);
    }
}
