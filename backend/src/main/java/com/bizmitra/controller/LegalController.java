package com.bizmitra.controller;

import com.bizmitra.dto.LegalDtos;
import com.bizmitra.service.LegalService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/legal")
@Tag(name = "Legal", description = "Licence checklist and simple-language explanations")
public class LegalController {

    private final LegalService legal;

    public LegalController(LegalService legal) {
        this.legal = legal;
    }

    @GetMapping("/checklist")
    public LegalDtos.ChecklistResponse checklist(@RequestParam String structure,
                                                 @RequestParam(required = false) String category,
                                                 @RequestParam(required = false) String state) {
        return legal.checklist(structure, category, state);
    }

    @PostMapping("/explain/{requirementId}")
    public LegalDtos.ExplainResponse explain(@PathVariable UUID requirementId,
                                             @RequestParam(required = false) String language) {
        return legal.explain(requirementId, language);
    }
}
