// Voice command vocabulary for all 13 languages + a tolerant matcher.
// Words are a starting set: English words always work (people mix them in), and anything not matched
// here is passed to Gemini (see voice-gemini.js). Add more words per language freely.
import { LANGS } from './i18n.js';

const K = (o) => o;
export const INTENTS = [
  { id: 'newproject', signed: true, nav: 'intent.newproject', icon: 'plus', kw: K({
    en: ['new business', 'add business', 'new project', 'create business', 'add new'], hi: ['नया बिज़नेस', 'नया बिजनेस', 'नया व्यापार', 'नया प्रोजेक्ट', 'बिज़नेस जोड़', 'बिजनेस जोड़'],
    bn: ['নতুন ব্যবসা', 'নতুন প্রজেক্ট'], te: ['కొత్త వ్యాపారం', 'కొత్త ప్రాజెక్ట్'], ta: ['புதிய தொழில்', 'புதிய வணிகம்'], mr: ['नवीन व्यवसाय', 'नवा व्यवसाय', 'नवीन प्रोजेक्ट'],
    gu: ['નવો ધંધો', 'નવો વ્યવસાય', 'નવો પ્રોજેક્ટ'], kn: ['ಹೊಸ ವ್ಯಾಪಾರ', 'ಹೊಸ ಪ್ರಾಜೆಕ್ಟ್'], ml: ['പുതിയ ബിസിനസ്', 'പുതിയ സംരംഭം'], pa: ['ਨਵਾਂ ਕਾਰੋਬਾਰ', 'ਨਵਾਂ ਪ੍ਰੋਜੈਕਟ'], or: ['ନୂଆ ବ୍ୟବସାୟ', 'ନୂଆ ପ୍ରୋଜେକ୍ଟ'], as: ['নতুন ব্যৱসায়', 'নতুন প্ৰকল্প'], ur: ['نیا کاروبار', 'نیا پروجیکٹ'] }) },
  { id: 'analyse', signed: true, nav: 'intent.analyse', icon: 'chart', kw: K({
    en: ['analyse', 'analyze', 'growth', 'forecast', 'graph'], hi: ['ग्रोथ', 'विश्लेषण', 'ग्राफ', 'बढ़त', 'बढ़ोतरी'], bn: ['বৃদ্ধি', 'গ্রোথ', 'বিশ্লেষণ'], te: ['వృద్ధి', 'గ్రోత్', 'విశ్లేషణ'], ta: ['வளர்ச்சி', 'கிரோத்', 'பகுப்பாய்வு'],
    mr: ['वाढ', 'ग्रोथ', 'विश्लेषण'], gu: ['વૃદ્ધિ', 'ગ્રોથ', 'વિશ્લેષણ'], kn: ['ಬೆಳವಣಿಗೆ', 'ಗ್ರೋತ್', 'ವಿಶ್ಲೇಷಣೆ'], ml: ['വളർച്ച', 'ഗ്രോത്ത്', 'വിശകലനം'], pa: ['ਵਿਕਾਸ', 'ਗ੍ਰੋਥ', 'ਵਿਸ਼ਲੇਸ਼ਣ'], or: ['ବୃଦ୍ଧି', 'ଗ୍ରୋଥ', 'ବିଶ୍ଳେଷଣ'], as: ['বৃদ্ধি', 'গ্ৰোথ', 'বিশ্লেষণ'], ur: ['گروتھ', 'ترقی', 'تجزیہ'] }) },
  { id: 'map', signed: false, nav: 'intent.map', icon: 'pin', kw: K({
    en: ['map', 'nearby', 'near me', 'competitor'], hi: ['नक्शा', 'नक़्शा', 'मैप', 'आसपास', 'आस पास'], bn: ['মানচিত্র', 'ম্যাপ'], te: ['మ్యాప్', 'పటం'], ta: ['வரைபடம்', 'மேப்'], mr: ['नकाशा', 'मॅप'], gu: ['નકશો', 'મેપ'],
    kn: ['ನಕ್ಷೆ', 'ಮ್ಯಾಪ್'], ml: ['മാപ്പ്', 'ഭൂപടം'], pa: ['ਨਕਸ਼ਾ', 'ਮੈਪ'], or: ['ମାନଚିତ୍ର', 'ମ୍ୟାପ୍'], as: ['মানচিত্ৰ', 'মেপ'], ur: ['نقشہ', 'میپ'] }) },
  { id: 'bizai', signed: false, nav: 'nav.bizai', icon: 'spark', kw: K({ en: ['biz ai', 'ask ai'], hi: ['बिज़ एआई', 'बिज एआई', 'एआई से पूछ'] }) },
  { id: 'mentor', signed: true, nav: 'intent.mentor', icon: 'brain', kw: K({
    en: ['mentor', 'advice'], hi: ['मेंटर', 'सलाह', 'सवाल पूछ'], bn: ['মেন্টর', 'পরামর্শ'], te: ['మెంటర్', 'సలహా'], ta: ['வழிகாட்டி', 'மென்டார்', 'ஆலோசனை'], mr: ['मेंटर', 'सल्ला'], gu: ['મેન્ટર', 'સલાહ'],
    kn: ['ಮೆಂಟರ್', 'ಸಲಹೆ'], ml: ['മെന്റർ', 'ഉപദേശം'], pa: ['ਮੈਂਟਰ', 'ਸਲਾਹ'], or: ['ମେଣ୍ଟର', 'ପରାମର୍ଶ'], as: ['মেন্টৰ', 'পৰামৰ্শ'], ur: ['مینٹور', 'مشورہ'] }) },
  { id: 'prices', signed: true, nav: 'nav.prices', icon: 'store', kw: K({
    en: ['price', 'rate', 'supplier'], hi: ['भाव', 'दाम', 'कीमत', 'सप्लायर'], bn: ['দাম', 'দর'], te: ['ధర', 'రేటు'], ta: ['விலை'], mr: ['भाव', 'किंमत'], gu: ['ભાવ', 'કિંમત'], kn: ['ಬೆಲೆ', 'ದರ'], ml: ['വില'],
    pa: ['ਭਾਅ', 'ਕੀਮਤ'], or: ['ଦାମ', 'ମୂଲ୍ୟ'], as: ['দাম', 'মূল্য'], ur: ['قیمت', 'بھاؤ', 'ریٹ'] }) },
  { id: 'loans', signed: true, nav: 'nav.loans', icon: 'bank', kw: K({
    en: ['loan', 'scheme', 'finance', 'mudra'], hi: ['लोन', 'ऋण', 'कर्ज', 'योजना'], bn: ['ঋণ', 'লোন'], te: ['లోన్', 'రుణ'], ta: ['கடன்', 'லோன்'], mr: ['कर्ज', 'लोन'], gu: ['લોન', 'ધિરાણ'], kn: ['ಸಾಲ', 'ಲೋನ್'], ml: ['വായ്പ', 'ലോൺ'],
    pa: ['ਲੋਨ', 'ਕਰਜ਼'], or: ['ଋଣ', 'ଲୋନ'], as: ['ঋণ', 'লোন'], ur: ['قرض', 'لون'] }) },
  { id: 'legal', signed: true, nav: 'nav.legal', icon: 'clipboard', kw: K({
    en: ['licence', 'license', 'legal', 'registration', 'gst'], hi: ['लाइसेंस', 'रजिस्ट्रेशन', 'कानूनी', 'पंजीकरण'], bn: ['লাইসেন্স', 'নিবন্ধন'], te: ['లైసెన్స్', 'లైసెన్సు'], ta: ['உரிமம்', 'லைசென்ஸ்'], mr: ['परवाना', 'लायसन्स', 'लाइसेंस'],
    gu: ['લાઇસન્સ', 'લાયસન્સ'], kn: ['ಪರವಾನಗಿ', 'ಲೈಸೆನ್ಸ್'], ml: ['ലൈസൻസ്', 'ലൈസൻസ'], pa: ['ਲਾਇਸੈਂਸ', 'ਲਾਇਸੰਸ'], or: ['ଲାଇସେନ୍ସ'], as: ['লাইচেন্স', 'অনুজ্ঞাপত্ৰ'], ur: ['لائسنس', 'قانونی'] }) },
  { id: 'profile', signed: true, nav: 'nav.profile', icon: 'user', kw: K({
    en: ['profile', 'account', 'settings'], hi: ['प्रोफ़ाइल', 'प्रोफाइल', 'खाता'], bn: ['প্রোফাইল'], te: ['ప్రొఫైల్'], ta: ['சுயவிவரம்', 'புரொஃபைல்'], mr: ['प्रोफाइल'], gu: ['પ્રોફાઇલ'], kn: ['ಪ್ರೊಫೈಲ್'], ml: ['പ്രൊഫൈൽ'],
    pa: ['ਪ੍ਰੋਫਾਈਲ'], or: ['ପ୍ରୋଫାଇଲ୍'], as: ['প্ৰফাইল'], ur: ['پروفائل'] }) },
  { id: 'projects', signed: true, nav: 'nav.category', icon: 'folder', kw: K({
    en: ['projects', 'category', 'categories', 'my business', 'my businesses'], hi: ['श्रेणी', 'प्रोजेक्ट', 'मेरा बिज़नेस', 'मेरा बिजनेस', 'मेरे बिज़नेस', 'मेरा व्यापार'], bn: ['প্রজেক্ট', 'ব্যবসা'], te: ['ప్రాజెక్ట్', 'వ్యాపారం'], ta: ['திட்டம்', 'தொழில்', 'வணிகம்'], mr: ['प्रोजेक्ट', 'व्यवसाय'],
    gu: ['પ્રોજેક્ટ', 'ધંધો', 'વ્યવસાય'], kn: ['ಪ್ರಾಜೆಕ್ಟ್', 'ವ್ಯಾಪಾರ'], ml: ['പ്രോജക്റ്റ്', 'ബിസിനസ്'], pa: ['ਪ੍ਰੋਜੈਕਟ', 'ਕਾਰੋਬਾਰ'], or: ['ପ୍ରୋଜେକ୍ଟ', 'ବ୍ୟବସାୟ'], as: ['প্ৰকল্প', 'ব্যৱসায়'], ur: ['پروجیکٹ', 'کاروبار'] }) },
  { id: 'dashboard', signed: true, nav: 'nav.dashboard', icon: 'grid', kw: K({
    en: ['dashboard'], hi: ['डैशबोर्ड', 'डेशबोर्ड'], bn: ['ড্যাশবোর্ড'], te: ['డాష్‌బోర్డ్', 'డ్యాష్‌బోర్డ్'], ta: ['டாஷ்போர்டு'], mr: ['डॅशबोर्ड', 'डैशबोर्ड'], gu: ['ડેશબોર્ડ'], kn: ['ಡ್ಯಾಶ್‌ಬೋರ್ಡ್'], ml: ['ഡാഷ്ബോർഡ്'], pa: ['ਡੈਸ਼ਬੋਰਡ'], or: ['ଡ୍ୟାସବୋର୍ଡ'], as: ['ডেশ্বৰ্ড', 'ড্যাশবোর্ড'], ur: ['ڈیش بورڈ'] }) },
  { id: 'start', signed: false, only: 'out', nav: 'intent.start', icon: 'right', kw: K({
    en: ['get started', 'start', 'sign in', 'login', 'log in'], hi: ['शुरू', 'साइन इन', 'लॉगिन'], bn: ['শুরু', 'সাইন ইন', 'লগইন'], te: ['ప్రారంభ', 'సైన్ ఇన్', 'లాగిన్'], ta: ['தொடங்கு', 'உள்நுழை', 'லாகின்'], mr: ['सुरू', 'साइन इन', 'लॉगिन'],
    gu: ['શરૂ', 'સાઇન ઇન', 'લૉગિન'], kn: ['ಪ್ರಾರಂಭ', 'ಸೈನ್ ಇನ್', 'ಲಾಗಿನ್'], ml: ['തുടങ്ങ', 'സൈൻ ഇൻ', 'ലോഗിൻ'], pa: ['ਸ਼ੁਰੂ', 'ਸਾਈਨ ਇਨ', 'ਲੌਗਇਨ'], or: ['ଆରମ୍ଭ', 'ସାଇନ୍ ଇନ୍', 'ଲଗ୍ଇନ୍'], as: ['আৰম্ভ', 'চাইন ইন', 'লগইন'], ur: ['شروع', 'سائن ان', 'لاگ ان'] }) },
  { id: 'home', signed: false, nav: 'intent.home', icon: 'home', kw: K({
    en: ['home', 'main page', 'go back'], hi: ['होम', 'मुख्य पृष्ठ', 'वापस'], bn: ['হোম'], te: ['హోమ్'], ta: ['முகப்பு', 'ஹோம்'], mr: ['होम', 'मुख्यपृष्ठ'], gu: ['હોમ'], kn: ['ಹೋಮ್', 'ಮುಖಪುಟ'], ml: ['ഹോം'], pa: ['ਹੋਮ'], or: ['ହୋମ'], as: ['হোম'], ur: ['ہوم', 'مرکزی صفحہ'] }) },
  { id: 'theme', signed: false, nav: 'intent.theme', icon: 'sun', kw: K({ en: ['dark theme', 'dark mode', 'light theme', 'light mode', 'change theme'], hi: ['डार्क', 'लाइट मोड', 'थीम'] }) },
  { id: 'help', signed: false, nav: 'intent.help', icon: 'info', kw: K({
    en: ['help', 'what can i say', 'commands'], hi: ['मदद', 'सहायता', 'क्या बोल'], bn: ['সাহায্য'], te: ['సహాయం'], ta: ['உதவி'], mr: ['मदत'], gu: ['મદદ'], kn: ['ಸಹಾಯ'], ml: ['സഹായം'], pa: ['ਮਦਦ'], or: ['ସାହାଯ୍ୟ'], as: ['সহায়'], ur: ['مدد'] }) },
];

export const norm = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const hit = (text, kw) => {
  const k = norm(kw);
  if (!k) return false;
  return /^[a-z0-9 ]+$/.test(k) ? new RegExp(`(^| )${k.replace(/ /g, ' ')}`).test(text) : text.includes(k);   // English words match at word start
};

/** Language switch: "Hindi", "हिन्दी", "Tamil"… → language code. */
export function matchLanguage(transcript) {
  const text = norm(transcript);
  const found = LANGS.find((l) => hit(text, l.name) || hit(text, l.english));
  return found ? found.code : null;
}

/** Returns the intent id or null. `signed` filters intents that need an account. */
export function matchIntent(transcript, lang, signed) {
  const text = norm(transcript);
  if (!text) return null;
  for (const it of INTENTS) {
    if (it.only === 'out' && signed) continue;
    const words = [...(it.kw[lang] || []), ...(it.kw.en || [])];
    if (words.some((w) => hit(text, w))) return it.id;
  }
  return null;
}
/** One example word per intent in the current language, for the "you can say" chips. */
export const exampleWord = (it, lang) => (it.kw[lang] || it.kw.en)[0];
