package com.bizmitra.service;

import org.springframework.stereotype.Service;

import java.util.Map;

/**
 * Always-available mentor used when Gemini is unavailable (quota, network, missing key).
 * Answers in all 13 supported languages with a warm line, an honest simplified-mode note
 * and exactly one clarifying question.
 */
@Service
public class LocalMentorService {

    private record Script(String line1, String line2, String question) {
    }

    private static final Script ENGLISH = new Script(
            "Hello! I am your BIZ MITRA mentor.",
            "The AI is resting right now, so I am helping in simple mode.",
            "First tell me: which city are you in, and which customers do you want to sell to?");

    private static final Map<String, Script> SCRIPTS = Map.ofEntries(
            Map.entry("hi", new Script(
                    "नमस्ते! मैं आपका BIZ MITRA मार्गदर्शक हूँ।",
                    "अभी AI आराम कर रहा है, इसलिए मैं सरल तरीके से मदद कर रहा हूँ।",
                    "पहले बताइए: आप किस शहर में हैं और किन ग्राहकों को बेचना चाहते हैं?")),
            Map.entry("bn", new Script(
                    "নমস্কার! আমি আপনার BIZ MITRA মেন্টর।",
                    "এখন AI বিশ্রামে আছে, তাই আমি সহজ ভাষায় সাহায্য করছি।",
                    "প্রথমে বলুন: আপনি কোন শহরে আছেন এবং কোন গ্রাহকদের কাছে বিক্রি করতে চান?")),
            Map.entry("te", new Script(
                    "నమస్తే! నేను మీ BIZ MITRA మెంటర్.",
                    "ఇప్పుడు AI విశ్రాంతిలో ఉంది, కాబట్టి నేను సులభంగా సహాయం చేస్తున్నాను.",
                    "మొదట చెప్పండి: మీరు ఏ నగరంలో ఉన్నారు, ఏ కస్టమర్లకు అమ్మాలనుకుంటున్నారు?")),
            Map.entry("ta", new Script(
                    "வணக்கம்! நான் உங்கள் BIZ MITRA வழிகாட்டி.",
                    "இப்போது AI ஓய்வில் உள்ளது, எனவே எளிய முறையில் உதவுகிறேன்.",
                    "முதலில் சொல்லுங்கள்: நீங்கள் எந்த நகரத்தில் இருக்கிறீர்கள், யாருக்கு விற்க விரும்புகிறீர்கள்?")),
            Map.entry("mr", new Script(
                    "नमस्कार! मी तुमचा BIZ MITRA मार्गदर्शक आहे.",
                    "सध्या AI विश्रांती घेत आहे, म्हणून मी सोप्या पद्धतीने मदत करत आहे.",
                    "आधी सांगा: तुम्ही कोणत्या शहरात आहात आणि कोणत्या ग्राहकांना विकू इच्छिता?")),
            Map.entry("gu", new Script(
                    "નમસ્તે! હું તમારો BIZ MITRA માર્ગદર્શક છું.",
                    "હાલ AI આરામ કરી રહ્યું છે, તેથી હું સરળ રીતે મદદ કરું છું.",
                    "પહેલા કહો: તમે કયા શહેરમાં છો અને કયા ગ્રાહકોને વેચવા માંગો છો?")),
            Map.entry("kn", new Script(
                    "ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ BIZ MITRA ಮಾರ್ಗದರ್ಶಕ.",
                    "ಸದ್ಯ AI ವಿಶ್ರಾಂತಿಯಲ್ಲಿದೆ, ಆದ್ದರಿಂದ ಸರಳ ರೀತಿಯಲ್ಲಿ ಸಹಾಯ ಮಾಡುತ್ತಿದ್ದೇನೆ.",
                    "ಮೊದಲು ಹೇಳಿ: ನೀವು ಯಾವ ನಗರದಲ್ಲಿದ್ದೀರಿ, ಯಾರಿಗೆ ಮಾರಾಟ ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?")),
            Map.entry("ml", new Script(
                    "നമസ്കാരം! ഞാൻ നിങ്ങളുടെ BIZ MITRA മെന്റർ.",
                    "ഇപ്പോൾ AI വിശ്രമത്തിലാണ്, അതിനാൽ ലളിതമായി സഹായിക്കുന്നു.",
                    "ആദ്യം പറയൂ: നിങ്ങൾ ഏത് നഗരത്തിലാണ്, ആർക്ക് വിൽക്കാൻ ആഗ്രഹിക്കുന്നു?")),
            Map.entry("pa", new Script(
                    "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਤੁਹਾਡਾ BIZ MITRA ਮਾਰਗਦਰਸ਼ਕ ਹਾਂ।",
                    "ਹੁਣ AI ਆਰਾਮ ਕਰ ਰਿਹਾ ਹੈ, ਇਸ ਲਈ ਮੈਂ ਸਧਾਰਨ ਤਰੀਕੇ ਨਾਲ ਮਦਦ ਕਰ ਰਿਹਾ ਹਾਂ।",
                    "ਪਹਿਲਾਂ ਦੱਸੋ: ਤੁਸੀਂ ਕਿਹੜੇ ਸ਼ਹਿਰ ਵਿੱਚ ਹੋ ਅਤੇ ਕਿਨ੍ਹਾਂ ਗਾਹਕਾਂ ਨੂੰ ਵੇਚਣਾ ਚਾਹੁੰਦੇ ਹੋ?")),
            Map.entry("or", new Script(
                    "ନମସ୍କାର! ମୁଁ ଆପଣଙ୍କ BIZ MITRA ମାର୍ଗଦର୍ଶକ।",
                    "ବର୍ତ୍ତମାନ AI ବିଶ୍ରାମ ନେଉଛି, ତେଣୁ ମୁଁ ସରଳ ଭାବରେ ସାହାଯ୍ୟ କରୁଛି।",
                    "ପ୍ରଥମେ କୁହନ୍ତୁ: ଆପଣ କେଉଁ ସହରରେ ଅଛନ୍ତି ଏବଂ କାହାକୁ ବିକ୍ରି କରିବାକୁ ଚାହୁଁଛନ୍ତି?")),
            Map.entry("as", new Script(
                    "নমস্কাৰ! মই আপোনাৰ BIZ MITRA মেন্টৰ।",
                    "এতিয়া AI বিশ্ৰামত আছে, সেইবাবে মই সৰলভাৱে সহায় কৰিছোঁ।",
                    "প্ৰথমে কওক: আপুনি কোনখন চহৰত আছে আৰু কোন গ্ৰাহকক বিক্ৰী কৰিব বিচাৰে?")),
            Map.entry("ur", new Script(
                    "السلام علیکم! میں آپ کا BIZ MITRA مینٹر ہوں۔",
                    "ابھی AI آرام کر رہا ہے، اس لیے میں آسان انداز میں مدد کر رہا ہوں۔",
                    "پہلے بتائیں: آپ کس شہر میں ہیں اور کس گاہک کو بیچنا چاہتے ہیں؟")),
            Map.entry("en", ENGLISH));

    public String reply(String language) {
        Script script = SCRIPTS.getOrDefault(language == null ? "en" : language, ENGLISH);
        return script.line1() + " " + script.line2() + " " + script.question();
    }
}
