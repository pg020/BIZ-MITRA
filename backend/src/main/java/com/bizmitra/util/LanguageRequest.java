package com.bizmitra.util;

import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Finds an explicit request for a reply language ("answer in Tamil", "हिंदी में बताओ").
 * A language that is only mentioned ("I want to open a Tamil restaurant") is not a request.
 */
public final class LanguageRequest {

    private static final Map<String, List<String>> NAMES = new LinkedHashMap<>();
    /** Words that mean "say / write / explain / please / switch" in the supported languages. */
    private static final Pattern ASKS = Pattern.compile("\\b(reply|answer|respond|speak|talk|tell|explain|write|say|"
            + "chat|continue|switch|change|translate|use|please|batao|bataiye|bolo|boliye|likho|samjhao)\\b"
            + "|बता|बोल|जवाब|लिख|समझा|बात कर|सांग|उत्तर|बदल"
            + "|বল|উত্তর|লিখ|লেখ|বোঝা|বুজা|কোৱা|ক'বা|কওক|উত্তৰ|চেপ|చెప్ప|మాట్లాడ|రాయ|సమాధాన|వివరి"
            + "|சொல்|பேச|பதில்|எழுது|விளக்கு|કહ|બોલ|જવાબ|લખ|સમજાવ|ಹೇಳ|ಮಾತನಾಡ|ಉತ್ತರ|ಬರೆ|ವಿವರಿ"
            + "|പറയ|സംസാരി|മറുപടി|എഴുത|വിശദ|ਦੱਸ|ਬੋਲ|ਜਵਾਬ|ਲਿਖ|ਸਮਝਾ|କୁହ|କହ|ଉତ୍ତର|ଲେଖ|ବୁଝା"
            + "|بتا|بول|جواب|لکھ|سمجھا|بات کر");
    private static final int SHORT = 4;

    static {
        NAMES.put("hi", List.of("hindi", "हिंदी", "हिन्दी", "हिंदीत", "হিন্দি", "హిందీ", "ஹிந்தி", "இந்தி", "હિન્દી", "ಹಿಂದಿ", "ഹിന്ദി", "ਹਿੰਦੀ", "ହିନ୍ଦୀ", "ہندی"));
        NAMES.put("bn", List.of("bengali", "bangla", "बंगाली", "बांग्ला", "বাংলা", "బెంగాలీ", "பெங்காலி", "வங்காள", "બંગાળી", "ಬಂಗಾಳಿ", "ബംഗാളി", "ਬੰਗਾਲੀ", "ବଙ୍ଗଳା", "بنگالی", "بنگلہ"));
        NAMES.put("te", List.of("telugu", "तेलुगु", "तेलुगू", "তেলুগু", "తెలుగు", "தெலுங்கு", "તેલુગુ", "ತೆಲುಗು", "തെലുങ്ക്", "തെലുങ്കി", "ਤੇਲਗੂ", "ତେଲୁଗୁ", "تیلگو"));
        NAMES.put("ta", List.of("tamil", "तमिल", "तमिळ", "তামিল", "తమిళ", "தமிழ்", "தமிழி", "તમિલ", "ತಮಿಳು", "തമിഴ്", "തമിഴി", "ਤਮਿਲ", "ତାମିଲ", "تامل", "تمل"));
        NAMES.put("mr", List.of("marathi", "मराठी", "মারাঠি", "మరాఠీ", "மராத்தி", "મરાઠી", "ಮರಾಠಿ", "മറാത്തി", "മറാഠി", "ਮਰਾਠੀ", "ମରାଠୀ", "مراٹھی"));
        NAMES.put("gu", List.of("gujarati", "गुजराती", "গুজরাটি", "గుజరాతీ", "குஜராத்தி", "ગુજરાતી", "ಗುಜರಾತಿ", "ഗുജറാത്തി", "ਗੁਜਰਾਤੀ", "ଗୁଜରାଟୀ", "گجراتی"));
        NAMES.put("kn", List.of("kannada", "कन्नड़", "कन्नड", "কন্নড়", "కన్నడ", "கன்னட", "કન્નડ", "ಕನ್ನಡ", "കന്നഡ", "ਕੰਨੜ", "କନ୍ନଡ", "کنڑ"));
        NAMES.put("ml", List.of("malayalam", "मलयालम", "মালয়ালম", "మలయాళ", "மலையாள", "મલયાલમ", "ಮಲಯಾಳ", "മലയാളം", "മലയാളത്തി", "ਮਲਿਆਲਮ", "ମାଲାୟଲମ", "ملیالم"));
        NAMES.put("pa", List.of("punjabi", "पंजाबी", "পাঞ্জাবি", "పంజాబీ", "பஞ்சாபி", "પંજાબી", "ಪಂಜಾಬಿ", "പഞ്ചാബി", "ਪੰਜਾਬੀ", "ପଞ୍ଜାବୀ", "پنجابی"));
        NAMES.put("or", List.of("odia", "oriya", "ओड़िया", "उड़िया", "ওড়িয়া", "ఒడియా", "ஒடியா", "ઓડિયા", "ಒಡಿಯಾ", "ഒഡിയ", "ਉੜੀਆ", "ଓଡ଼ିଆ", "ଓଡିଆ", "اوڈیا"));
        NAMES.put("as", List.of("assamese", "असमिया", "অসমীয়া", "অসমিয়া", "অসমীয়াত", "అస్సామీ", "அசாமிய", "આસામી", "ಅಸ್ಸಾಮಿ", "അസമീസ്", "ਅਸਾਮੀ", "ଅସମୀୟା", "آسامی"));
        NAMES.put("ur", List.of("urdu", "उर्दू", "উর্দু", "ఉర్దూ", "உருது", "ઉર્દૂ", "ಉರ್ದು", "ഉർദു", "ਉਰਦੂ", "ଉର୍ଦ୍ଦୁ", "اردو"));
        NAMES.put("en", List.of("english", "अंग्रेज़ी", "अंग्रेजी", "इंग्लिश", "इंग्रजी", "ইংরেজি", "ইংৰাজী", "ఇంగ్లీష్", "ఇంగ్లీషు", "ஆங்கில", "அங்கிலம்", "અંગ્રેજી", "ಇಂಗ್ಲಿಷ್", "ಆಂಗ್ಲ", "ഇംഗ്ലീഷ്", "ഇംഗ്ലീഷി", "ਅੰਗਰੇਜ਼ੀ", "ਅੰਗਰੇਜ਼ੀ", "ଇଂରାଜୀ", "انگریزی"));
        NAMES.replaceAll((code, names) -> names.stream().map(LanguageRequest::normalize).toList());
    }

    private LanguageRequest() {
    }

    /** Language code, or null when the message does not ask for one. */
    public static String find(String message) {
        if (message == null || message.isBlank()) {
            return null;
        }
        String text = normalize(message);
        boolean isShort = text.trim().split("\\s+").length <= SHORT;
        if (!isShort && !ASKS.matcher(text).find()) {
            return null;
        }
        String best = null;
        int at = -1;
        for (Map.Entry<String, List<String>> e : NAMES.entrySet()) {
            for (String name : e.getValue()) {
                int i = requestAt(text, name, isShort);
                // "not Hindi, answer in Tamil": the last one wins
                if (i > at) {
                    at = i;
                    best = e.getKey();
                }
            }
        }
        return best;
    }

    private static int requestAt(String text, String name, boolean isShort) {
        boolean latin = name.charAt(0) < 128;
        String n = Pattern.quote(name);
        // the name must be used as "in <language>", or be nearly all of a short message
        Pattern p;
        if (latin) {
            p = Pattern.compile("\\b(?:in|into|to|use|speak)\\s+(?:simple\\s+|easy\\s+)?" + n + "\\b|\\b" + n
                    + "\\s+(?:me|mein|main|please|mai|language)\\b|^\\W*" + n + "\\W*$");
        } else {
            // Indic scripts join "in" to the word or put it right after
            p = Pattern.compile(n + "(?:\\s*(?:में|मे|मध्ये|भाषा|भाषेत|त(?![\\p{L}\\p{M}])|তে|য়|ত(?![\\p{L}\\p{M}])|లో|ల్లో|లొ|லில்|ல்|ில்|த்தில்|માં|ನಲ್ಲಿ|ದಲ್ಲಿ|ല്|ൽ|യിൽ|ത്തിൽ|ലിൽ|ਵਿੱਚ|ਵਿਚ|ଭାଷା|ରେ|میں|زبان))"
                    + (isShort ? "|^\\W*" + n + "\\W*$" : ""));
        }
        var m = p.matcher(text);
        int last = -1;
        while (m.find()) {
            last = m.start();
        }
        return last;
    }

    private static String normalize(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
    }
}
