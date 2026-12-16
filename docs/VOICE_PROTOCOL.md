# BIZ MITRA — Multilingual Gemini Voice Protocol

The floating microphone (`frontend/js/voice.js`) operates the **entire website by voice** in all **13 Indian languages** (`hi, bn, te, ta, mr, gu, kn, ml, pa, or, as, ur, en`), including navigation, theme/language switching, asking the AI Mentor, and **filling out any form or user detail on screen**.

## 1. End-to-End Flow

```
User speaks into floating mic (or types / records audio)
  │
  ├── Primary Hands-Free Audio Capture (MediaRecorder + Web Audio silence auto-stop → base64)
  │     └── Fallback/Quick Dictation: Browser Web Speech API (SpeechRecognition)
  │
  ├── Frontend collects active screen & form context (voice-gemini.js → collectScreenContext):
  │     - route (e.g. #/onboarding, #/dashboard, #/projects, #/tools/suppliers, #/tools/schemes)
  │     - activeModal (e.g. New Project modal if open)
  │     - visibleFields: [{ name, label, type, options: [{ value, label }] }]
  │
  ▼
POST /api/voice/interpret  (backend VoiceController → VoiceService → GeminiClient)
  │
  ├── Gemini reads spoken text (or audio inlineData) in ANY of the 13 languages
  │   and maps user intent + values onto the visible screen/form schema
  │
  ▼
Structured JSON Response:
{
  "transcript": "…",
  "action": "navigate | fill_fields | mentor_ask | language | theme | sign_out | help | none",
  "target": "dashboard | projects | newproject | prices | loans | legal | profile | onboarding | mentor | plan | tasks | slides | map | analyse | home | welcome",
  "languageCode": "bn",
  "themeMode": "dark | light",
  "fields": { "fullName": "Asha", "age": "34", "gender": "FEMALE" },
  "submit": true,
  "mentorMessage": "…",
  "reply": "Short confirmation in the user's language",
  "source": "GEMINI | LOCAL_FALLBACK"
}
  │
  ▼
Frontend Execution (voice.js → executeAiResult / applyFields):
  - fill_fields: populates matching input/select/textarea/checkbox/radio elements,
    fires input/change events, highlights fields, and clicks submit when submit=true
  - navigate / mentor_ask / language / theme / sign_out: executes directly
  - speaks reply aloud via speechSynthesis when a matching voice exists
```

## 2. Example Voice Commands (Any of the 13 Languages)

- **Switch language:** *"Switch to Bengali"* / *"বাংলা ভাষা চালু করো"* / *"தமிழ்"*
- **Fill Onboarding / Profile:** *"My name is Asha Devi, age 34, female, manual mode, save"* / *"मेरा नाम आशा देवी है, उम्र 34, महिला"*
- **Create a Business Project:** *"Create a food project called Chai Corner in Pune with budget 100000"*
- **Fill Sales Planner:** *"Monthly sales 45000, monthly costs 28000, 150 customers, 2 people working, analyse"*
- **Search Wholesale Prices / Loans:** *"Search rice prices in Delhi"* / *"Find 2 lakh loan for women bakery"*
- **Navigate anywhere:** *"Open loans"*, *"Open tasks"*, *"Open slides"*, *"Dark theme"*
