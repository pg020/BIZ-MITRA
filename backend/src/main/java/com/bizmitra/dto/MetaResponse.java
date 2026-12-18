package com.bizmitra.dto;

import java.util.List;

public record MetaResponse(
        List<Language> languages,
        List<String> projectStages,
        List<String> taskStatuses,
        List<String> assistanceModes,
        List<String> businessStructures,
        List<String> businessCategories,
        List<String> supplierTypes,
        List<String> priceSourceTypes,
        List<String> genders,
        String supabaseUrl,
        String supabaseAnonKey,
        boolean authConfigured,
        boolean geminiConfigured,
        boolean mapsConfigured
) {
    public record Language(String code, String name) {
    }
}
