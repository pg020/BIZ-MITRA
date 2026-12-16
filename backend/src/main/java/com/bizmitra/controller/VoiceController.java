package com.bizmitra.controller;

import com.bizmitra.dto.VoiceDtos;
import com.bizmitra.service.VoiceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/voice")
@Tag(name = "Voice", description = "Multilingual Gemini voice command & form-filling interpreter")
public class VoiceController {

    private final VoiceService voice;

    public VoiceController(VoiceService voice) {
        this.voice = voice;
    }

    @PostMapping("/interpret")
    @Operation(summary = "Interpret speech or audio in any of 13 Indian languages into navigation or form actions")
    public VoiceDtos.InterpretResponse interpret(@Valid @RequestBody VoiceDtos.InterpretRequest request) {
        return voice.interpret(request);
    }
}
