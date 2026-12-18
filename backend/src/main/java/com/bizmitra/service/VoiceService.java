package com.bizmitra.service;

import com.bizmitra.dto.VoiceDtos;
import com.bizmitra.util.Languages;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class VoiceService {

    private static final Set<String> ALLOWED_ACTIONS = Set.of(
            "navigate", "fill_fields", "press", "ask", "mentor_ask", "language", "theme", "sign_out", "help", "none");
    /** Never filled by voice, whatever the AI answers. The browser enforces the same list. */
    private static final java.util.regex.Pattern SECRET_FIELD = java.util.regex.Pattern.compile(
            "(?i).*(password|passcode|otp|^code$|\\bpin\\b|cvv|card|account.?number|upi|aadhaar).*|code");

    private final GeminiClient gemini;
    private final ObjectMapper mapper;

    public VoiceService(GeminiClient gemini, ObjectMapper mapper) {
        this.gemini = gemini;
        this.mapper = mapper;
    }

    public VoiceDtos.InterpretResponse interpret(VoiceDtos.InterpretRequest req) {
        String lang = Languages.isSupported(req.language()) ? req.language() : "en";
        boolean hasAudio = StringUtils.hasText(req.audioBase64());
        String transcript = req.transcript() == null ? "" : req.transcript().trim();

        if (!hasAudio && transcript.isBlank()) {
            return new VoiceDtos.InterpretResponse(
                    "", "none", null, null, null, Map.of(), false, null,
                    "Please speak or type what you want.", "LOCAL_FALLBACK");
        }

        String prompt = buildPrompt(req, lang, hasAudio);
        Optional<String> raw = hasAudio
                ? gemini.generateFromAudioJson(prompt, req.audioBase64().trim(), req.audioMimeType(), 900)
                : gemini.generateJson(prompt, 900);

        if (raw.isPresent()) {
            VoiceDtos.InterpretResponse parsed = parseGeminiResponse(raw.get(), transcript, req.controls());
            if (parsed != null) {
                return parsed;
            }
        }
        return localFallback(req, transcript, lang);
    }

    private String buildPrompt(VoiceDtos.InterpretRequest req, String lang, boolean hasAudio) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are the voice assistant inside BIZ MITRA, an Indian small-business web app.\n")
                .append("The user may speak in ANY of these 13 languages (or a mix with English): ")
                .append(String.join(", ", Languages.ALL.values())).append(".\n");
        if (hasAudio) {
            sb.append("First transcribe the attached audio accurately into text in the spoken language.\n");
        } else {
            sb.append("User speech transcript: \"").append(req.transcript().trim()).append("\"\n");
        }
        sb.append("Current UI language: ").append(Languages.name(lang)).append(" (").append(lang).append(")\n")
                .append("Signed in: ").append(req.signedIn()).append('\n')
                .append("Current route: ").append(req.route() == null ? "#/" : req.route()).append('\n');
        if (StringUtils.hasText(req.activeModal())) {
            sb.append("Active modal: ").append(req.activeModal()).append('\n');
        }
        if (req.visibleFields() != null && !req.visibleFields().isEmpty()) {
            sb.append("Visible form fields on screen right now:\n");
            for (VoiceDtos.VisibleField f : req.visibleFields()) {
                sb.append("- name=\"").append(f.name()).append("\", label=\"").append(f.label())
                        .append("\", type=\"").append(f.type()).append('"');
                if (f.options() != null && !f.options().isEmpty()) {
                    sb.append(", options=[");
                    for (int i = 0; i < f.options().size(); i++) {
                        VoiceDtos.FieldOption opt = f.options().get(i);
                        if (i > 0) sb.append(", ");
                        sb.append(opt.value()).append(" (").append(opt.label()).append(')');
                    }
                    sb.append(']');
                }
                sb.append('\n');
            }
        }

        if (req.controls() != null && !req.controls().isEmpty()) {
            sb.append("Buttons and links on screen right now:\n");
            for (VoiceDtos.Control c : req.controls()) {
                sb.append("- id=\"").append(c.id()).append("\", label=\"").append(c.label()).append('"')
                        .append(c.manual() ? ", manual=true" : "").append('\n');
            }
        }
        if (StringUtils.hasText(req.previous())) {
            sb.append("Just before this (the user may be answering it): ").append(req.previous()).append('\n');
        }
        sb.append("Reading language: ").append(Languages.name(lang)).append(" (").append(lang).append(")\n");

        sb.append("""
                Return ONLY a valid JSON object with these keys:
                {
                  "transcript": "what the user said",
                  "spokenLanguage": "code of the language the user spoke: hi|bn|te|ta|mr|gu|kn|ml|pa|or|as|ur|en",
                  "action": "navigate | fill_fields | press | ask | mentor_ask | language | theme | sign_out | help | none",
                  "target": "home | dashboard | projects | newproject | prices | loans | legal | profile | onboarding | roadmap | bizai | analysis | radar | mentor | blueprint | plan | tasks | slides | map | analyse | welcome | null",
                  "languageCode": "hi|bn|te|ta|mr|gu|kn|ml|pa|or|as|ur|en or null",
                  "themeMode": "dark | light | null",
                  "controlId": "id from the list of buttons and links, or null",
                  "fields": { "fieldName": "value" },
                  "submit": true or false,
                  "mentorMessage": "question for mentor if action is mentor_ask, else null",
                  "reply": "short warm confirmation (max 40 words) in the SAME language the user spoke"
                }
                Rules:
                - Understand ANY language spoken in the audio/transcript (Hindi, Bengali, Telugu, Tamil, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, English, or mixed), even if different from the current UI language.
                - Always write "reply" in the SAME language the user just spoke.
                - The user may speak one language and read another. Write every value in "fields" in the Reading language and its script: translate sentences, transliterate names. Numbers are plain digits.
                - If the user wants to tap, press, choose or open something from the list of buttons and links, use action="press" with its controlId. Use it also when manual=true: the app will only point at it, so say in "reply" that the user must tap it.
                - If you are not sure what the user wants, or two things fit, use action="ask" and put ONE short question in "reply". Never guess.
                - When you fill fields, "reply" must repeat every value you filled and ask the user to check it and press the button.
                - Never fill a password, a code or OTP, a card or bank number. Say that the user must type it.
                - CRITICAL: Do NOT choose action="navigate" when the user is entering or describing business/form details on the CURRENT screen OR when the Current route ALREADY shows the target form! Always use action="fill_fields" and map values strictly to visible field names:
                  * Dashboard Sales Planner (#/dashboard): "project" (project ID or name from options), "description" (what the business does / sells / problem), "revenue" (sales in one DAY, INR number; divide a monthly figure by 30), "expenses" (costs in one DAY, INR number; divide a monthly figure by 30), "customers" (customers in one DAY, number), "team" (people working number).
                  * Add/Edit Business modal (activeModal set): "name", "category" (an option value from the list), "description", "location", "estimatedBudget" (INR number), "projectLanguage", "stage" (IDEA|PLANNING|LAUNCHED|RUNNING|PAUSED).
                  * Profile/Onboarding (#/onboarding or #/profile): "fullName", "age", "gender" (FEMALE|MALE|OTHER|PREFER_NOT_TO_SAY), "preferredLanguage", "assistanceMode" (MANUAL|AUTOMATIC), "autoDetectLanguage" (true|false).
                  * Prices (#/tools/suppliers): "material", "location", "q".
                  * Loans (#/tools/schemes): "q", "category", "demographic", "amount".
                  * Email login (#/welcome): "email".
                - If the user wants to ADD/CREATE a brand-new business/project while NOT currently in that modal (activeModal is null), set action="navigate", target="newproject", and put extracted { "name", "category", "description", "location", "estimatedBudget" } in "fields".
                - If the user asks to open ANOTHER page AND gives details for it (e.g. "open prices and search rice in Imphal"), set action="navigate", target, fields, and submit=true.
                - Set submit=true if the user asks to save, search, submit, create, add, analyse or show. The app then points at the button; it does not press it. Set submit=false if they are only filling some fields and haven't asked to submit yet.
                - If the user asks to switch UI language ("Bengali", "বাংলা", "Tamil", "Hindi"), choose action="language" with languageCode.
                - If the user asks a business question ("how can I get more customers?"), choose action="mentor_ask" with mentorMessage.
                - If signedIn is false and target requires login (dashboard, projects, newproject, prices, loans, legal, profile, mentor, analysis, radar, plan, tasks, slides), still set action="navigate" and target (the frontend will redirect to sign-in).
                """);
        return sb.toString();
    }

    private VoiceDtos.InterpretResponse parseGeminiResponse(String raw, String originalTranscript,
                                                             List<VoiceDtos.Control> controls) {
        try {
            String cleaned = stripFences(raw);
            JsonNode node = mapper.readTree(cleaned);
            String action = node.path("action").asText("none").trim().toLowerCase(Locale.ROOT);
            if (!ALLOWED_ACTIONS.contains(action)) {
                action = "none";
            }
            String transcript = textOrNull(node.get("transcript"));
            if (!StringUtils.hasText(transcript)) {
                transcript = originalTranscript;
            }
            String target = textOrNull(node.get("target"));
            String languageCode = textOrNull(node.get("languageCode"));
            if (languageCode != null && !Languages.isSupported(languageCode)) {
                languageCode = null;
            }
            String themeMode = textOrNull(node.get("themeMode"));
            if (themeMode != null && !"dark".equals(themeMode) && !"light".equals(themeMode)) {
                themeMode = null;
            }
            Map<String, String> fields = new LinkedHashMap<>();
            JsonNode fieldsNode = node.get("fields");
            if (fieldsNode != null && fieldsNode.isObject()) {
                fieldsNode.fields().forEachRemaining(e -> {
                    if (e.getValue() != null && !e.getValue().isNull()) {
                        String val = e.getValue().asText("").trim();
                        if (!val.isEmpty() && !SECRET_FIELD.matcher(e.getKey()).matches()) {
                            fields.put(e.getKey(), val);
                        }
                    }
                });
            }
            String spoken = textOrNull(node.get("spokenLanguage"));
            if (!Languages.isSupported(spoken)) {
                spoken = null;
            }
            String controlId = textOrNull(node.get("controlId"));
            if ("press".equals(action)
                    && (controls == null || controls.stream().noneMatch(c -> c.id() != null && c.id().equals(textOrNull(node.get("controlId")))))) {
                action = "ask";   // the AI named something that is not on the screen
                controlId = null;
            }
            boolean submit = node.path("submit").asBoolean(false);
            String mentorMessage = textOrNull(node.get("mentorMessage"));
            String reply = textOrNull(node.get("reply"));
            if (!StringUtils.hasText(reply)) {
                reply = "Done.";
            }
            return new VoiceDtos.InterpretResponse(
                    transcript, action, target, languageCode, themeMode, fields, submit, mentorMessage, reply, "GEMINI",
                    spoken, controlId);
        } catch (Exception e) {
            return null;
        }
    }

    private VoiceDtos.InterpretResponse localFallback(VoiceDtos.InterpretRequest req, String transcript, String lang) {
        String lower = transcript.toLowerCase(Locale.ROOT);
        for (Map.Entry<String, String> entry : Languages.ALL.entrySet()) {
            if (lower.contains(entry.getValue().toLowerCase(Locale.ROOT))) {
                return new VoiceDtos.InterpretResponse(
                        transcript, "language", null, entry.getKey(), null, Map.of(), false, null,
                        "Switching to " + entry.getValue() + ".", "LOCAL_FALLBACK");
            }
        }
        if (lower.contains("dark") || lower.contains("light")) {
            return new VoiceDtos.InterpretResponse(
                    transcript, "theme", null, null, lower.contains("dark") ? "dark" : "light",
                    Map.of(), false, null, "Theme updated.", "LOCAL_FALLBACK");
        }
        if (req.visibleFields() != null && !req.visibleFields().isEmpty()) {
            Map<String, String> extracted = extractBasicFields(transcript, lower, req.visibleFields());
            if (!extracted.isEmpty()) {
                boolean wantSubmit = lower.contains("analyse") || lower.contains("analyze")
                        || lower.contains("save") || lower.contains("submit") || lower.contains("search");
                return new VoiceDtos.InterpretResponse(
                        transcript, "fill_fields", null, null, null, extracted, wantSubmit, null,
                        "Filled details on this screen.", "LOCAL_FALLBACK");
            }
        }
        String target = matchSimpleTarget(lower);
        if (target != null) {
            return new VoiceDtos.InterpretResponse(
                    transcript, "navigate", target, null, null, Map.of(), false, null,
                    "Opening " + target + ".", "LOCAL_FALLBACK");
        }
        return new VoiceDtos.InterpretResponse(
                transcript, "none", null, null, null, Map.of(), false, null,
                "Could not understand that command right now.", "LOCAL_FALLBACK");
    }

    private Map<String, String> extractBasicFields(String raw, String lower, List<VoiceDtos.VisibleField> visible) {
        Map<String, String> out = new LinkedHashMap<>();
        Set<String> names = visible.stream().map(VoiceDtos.VisibleField::name).collect(java.util.stream.Collectors.toSet());
        java.util.regex.Matcher mRev = java.util.regex.Pattern.compile("(?:sales|revenue|income|earn)\\D*(\\d[\\d,]*)").matcher(lower);
        if (mRev.find() && names.contains("revenue")) out.put("revenue", mRev.group(1).replace(",", ""));
        java.util.regex.Matcher mExp = java.util.regex.Pattern.compile("(?:cost|costs|expense|expenses|spend)\\D*(\\d[\\d,]*)").matcher(lower);
        if (mExp.find() && names.contains("expenses")) out.put("expenses", mExp.group(1).replace(",", ""));
        java.util.regex.Matcher mCust = java.util.regex.Pattern.compile("(\\d[\\d,]*)\\s*(?:customers|buyers|clients)").matcher(lower);
        if (mCust.find() && names.contains("customers")) out.put("customers", mCust.group(1).replace(",", ""));
        java.util.regex.Matcher mTeam = java.util.regex.Pattern.compile("(\\d+)\\s*(?:people|staff|workers|team)").matcher(lower);
        if (mTeam.find() && names.contains("team")) out.put("team", mTeam.group(1));
        if (names.contains("description") && out.isEmpty() && raw.length() > 18 && matchSimpleTarget(lower) == null) {
            out.put("description", raw.trim());
        }
        return out;
    }

    private String matchSimpleTarget(String lower) {
        List<Map.Entry<String, String>> pairs = List.of(
                Map.entry("loan", "loans"),
                Map.entry("scheme", "loans"),
                Map.entry("price", "prices"),
                Map.entry("godown", "prices"),
                Map.entry("supplier", "prices"),
                Map.entry("licence", "legal"),
                Map.entry("license", "legal"),
                Map.entry("legal", "legal"),
                Map.entry("dashboard", "dashboard"),
                Map.entry("project", "projects"),
                Map.entry("profile", "profile"),
                Map.entry("mentor", "mentor"),
                Map.entry("plan", "plan"),
                Map.entry("task", "tasks"),
                Map.entry("slide", "slides"),
                Map.entry("map", "map"));
        for (Map.Entry<String, String> p : pairs) {
            if (lower.contains(p.getKey())) {
                return p.getValue();
            }
        }
        return null;
    }

    private String textOrNull(JsonNode n) {
        if (n == null || n.isNull()) {
            return null;
        }
        String s = n.asText("").trim();
        return s.isEmpty() || "null".equalsIgnoreCase(s) ? null : s;
    }

    private String stripFences(String text) {
        String t = text.trim();
        if (t.startsWith("```")) {
            int firstNl = t.indexOf('\n');
            if (firstNl > 0) {
                t = t.substring(firstNl + 1);
            }
            int lastFence = t.lastIndexOf("```");
            if (lastFence > 0) {
                t = t.substring(0, lastFence);
            }
        }
        return t.trim();
    }
}
