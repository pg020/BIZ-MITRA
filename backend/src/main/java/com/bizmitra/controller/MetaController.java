package com.bizmitra.controller;

import com.bizmitra.config.AppProperties;
import com.bizmitra.dto.MetaResponse;
import com.bizmitra.util.Languages;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/meta")
@Tag(name = "Meta", description = "Static option lists and public client configuration")
public class MetaController {

    private final AppProperties props;

    public MetaController(AppProperties props) {
        this.props = props;
    }

    @GetMapping
    public MetaResponse meta() {
        List<MetaResponse.Language> languages = Languages.ALL.entrySet().stream()
                .map(e -> new MetaResponse.Language(e.getKey(), e.getValue()))
                .toList();
        String supabaseUrl = props.supabase().url();
        String anonKey = props.supabase().anonKey();
        return new MetaResponse(
                languages,
                List.of("IDEA", "PLANNING", "LAUNCHED", "RUNNING", "PAUSED"),
                List.of("TODO", "IN_PROGRESS", "DONE"),
                List.of("MANUAL", "AUTOMATIC"),
                List.of("SOLE_PROPRIETORSHIP", "PARTNERSHIP", "LLP", "PRIVATE_LIMITED"),
                List.of("FOOD", "RETAIL", "MANUFACTURING", "SERVICE", "OTHER"),
                List.of("SHOP", "WHOLESALER", "GODOWN", "WAREHOUSE", "MANUFACTURER"),
                List.of("VERIFIED_QUOTE", "COMMUNITY_SUBMITTED", "AI_ESTIMATE"),
                List.of("FEMALE", "MALE", "OTHER", "PREFER_NOT_TO_SAY"),
                supabaseUrl,
                anonKey,
                StringUtils.hasText(supabaseUrl) && StringUtils.hasText(anonKey),
                StringUtils.hasText(props.gemini().apiKey()),
                StringUtils.hasText(props.maps().apiKey()));
    }
}
