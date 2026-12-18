// i18n engine + language metadata. UI is translated in English and Hindi; every other
// supported language falls back to English (and says so honestly). Mentor/plan text comes
// from the backend in the founder's language and is shown as-is.

export const LANGS = [
  { code: 'hi', name: 'हिन्दी', english: 'Hindi', bcp47: 'hi-IN' },
  { code: 'en', name: 'English', english: 'English', bcp47: 'en-IN' },
  { code: 'bn', name: 'বাংলা', english: 'Bengali', bcp47: 'bn-IN' },
  { code: 'te', name: 'తెలుగు', english: 'Telugu', bcp47: 'te-IN' },
  { code: 'ta', name: 'தமிழ்', english: 'Tamil', bcp47: 'ta-IN' },
  { code: 'mr', name: 'मराठी', english: 'Marathi', bcp47: 'mr-IN' },
  { code: 'gu', name: 'ગુજરાતી', english: 'Gujarati', bcp47: 'gu-IN' },
  { code: 'kn', name: 'ಕನ್ನಡ', english: 'Kannada', bcp47: 'kn-IN' },
  { code: 'ml', name: 'മലയാളം', english: 'Malayalam', bcp47: 'ml-IN' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', english: 'Punjabi', bcp47: 'pa-IN' },
  { code: 'or', name: 'ଓଡ଼ିଆ', english: 'Odia', bcp47: 'or-IN' },
  { code: 'as', name: 'অসমীয়া', english: 'Assamese', bcp47: 'as-IN' },
  { code: 'ur', name: 'اردو', english: 'Urdu', bcp47: 'ur-IN', rtl: true },
];
export const SUPPORTED = LANGS.map((l) => l.code);
export const langMeta = (code) => LANGS.find((l) => l.code === code) || LANGS[1];

const KEY = 'bm.lang';
let current = 'en';
try {
  const saved = localStorage.getItem(KEY);
  if (saved && SUPPORTED.includes(saved)) current = saved;
  else if ((navigator.language || '').toLowerCase().startsWith('hi')) current = 'hi';
} catch { /* storage blocked: stay on English */ }

export const getLang = () => current;
const EXTRA = {};
export function registerDict(code, entries) { EXTRA[code] = Object.assign(EXTRA[code] || {}, entries); }
/** The language the interface strings are really in. */
export const uiLang = () => (current === 'en' || current === 'hi' || EXTRA[current] ? current : 'en');
/** true when the chosen language has no translated UI (we show English + an honest note). */
export const isUiFallback = () => uiLang() !== current;

export function applyDocLang() {
  const meta = langMeta(current);
  const root = document.documentElement;
  root.lang = current;
  root.dir = meta.rtl ? 'rtl' : 'ltr';
}
export function setLang(code) {
  if (!SUPPORTED.includes(code)) return;
  current = code;
  try { localStorage.setItem(KEY, code); } catch { /* ignore */ }
  applyDocLang();
  window.dispatchEvent(new CustomEvent('langchange', { detail: code }));
}

/** t('key', {name}) — falls back to English, then to the key. With quiet=true returns '' when missing. */
export function t(key, vars = {}, quiet = false) {
  const code = uiLang();
  const dict = code === 'hi' ? HI : (EXTRA[code] || EN);
  let s = dict[key];
  if (s === undefined) s = EN[key];
  if (s === undefined) return quiet ? '' : key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
}
export function fallbackNote() {
  return isUiFallback() ? t('lang.fallbackNote', { language: langMeta(current).name }) : '';
}
export function dictionaries() { return { EN, HI }; }

/* ===== dictionaries are appended below ===== */

const EN = {
  /* common */
  "common.cancel": "Cancel", "common.clear": "Clear", "common.close": "Close", "common.confirm": "Confirm", "common.delete": "Delete",
  "common.edit": "Edit", "common.loading": "Loading…", "common.opensNewTab": "opens in a new tab", "common.retry": "Try again",
  "common.saveChanges": "Save changes", "common.savedAt": "Saved at {time}", "common.saving": "Saving…", "common.search": "Search",
  "nav.skip": "Skip to content", "nav.projects": "Projects", "nav.prices": "Prices", "nav.loans": "Loans", "nav.legal": "Licences", "nav.roadmap": "Roadmap", "nav.profile": "Profile",
  "offline.banner": "You are offline. Changes will not save until you are back online.",
  "boot.errorTitle": "We can't reach the server", "boot.errorText": "Check that the BIZ MITRA server is running and try again.",
  "boot.offlineTitle": "You are offline", "boot.offlineText": "Connect to the internet and try again.",
  "leave.title": "Leave without saving?", "leave.text": "You have edits that are not saved. If you leave, they will be lost.", "leave.confirm": "Leave page",

  /* language */
  "lang.pick": "Choose your language", "lang.fallbackNote": "The interface is in English; the mentor replies in {language}.",
  "lang.changeTitle": "Change language?", "lang.changeText": "The page will reload in the new language and unsaved edits will be lost.", "lang.change": "Change language",
  "lang.notSaved": "Language changed on this device, but it could not be saved to your account. {reason}",

  /* errors */
  "err.generic": "Something went wrong. Please try again.",
  "err.NETWORK": "Can't reach the server. Check your internet and try again.", "err.TIMEOUT": "The server took too long to answer. Please try again.",
  "err.INTERNAL_ERROR": "Something went wrong on our side. Please retry.", "err.UNAUTHENTICATED": "Please sign in again.",
  "err.PROFILE_NOT_READY": "Your profile is still being set up. Please try again.", "err.VALIDATION_ERROR": "Some fields need fixing.",
  "err.PROJECT_NOT_FOUND": "We couldn't find this project.", "err.PLAN_NOT_FOUND": "No plan yet for this project.", "err.FORBIDDEN": "You can't do that.",
  "err.DATA_CONFLICT": "That conflicts with existing data. Please refresh and try again.", "err.MALFORMED_JSON": "We couldn't read that request. Please try again.", "err.INVALID_GENDER": "Please choose one of the listed options.",

  /* voice */
  "voice.placeholder": "Tell me your business idea, in your own words…", "voice.ideaLabel": "Your business idea", "voice.kept": "Kept on this device. You will see it after you sign in.",
  "voice.listening": "Listening… tap to stop", "voice.listeningHint": "Listening. Speak now.", "voice.unsupported": "Voice typing isn't available in this browser. Type your idea instead.",
  "voice.err.not-allowed": "The microphone is blocked. Allow microphone access in your browser settings, or type instead.", "voice.err.service-not-allowed": "Voice typing is blocked on this device. Type instead.",
  "voice.err.no-speech": "We didn't hear anything. Tap the microphone and try again.", "voice.err.audio-capture": "No microphone was found on this device.",
  "voice.err.network": "Voice typing needs an internet connection.", "voice.err.language-not-supported": "This browser can't listen in this language. Type instead.",
  "voice.err.aborted": "Listening stopped.", "voice.err.unknown": "Voice typing didn't work. Please type instead.",

  /* welcome + auth */
  "welcome.title": "Your business mentor, in your own language.", "welcome.sub": "Starting a business in India? Get a plan, a money guide and licence help — one step at a time.",
  "welcome.v1.title": "A mentor in your language.", "welcome.v1.text": "Ask by typing or speaking. Replies come back in the language you choose.",
  "welcome.v2.title": "A plan you can edit.", "welcome.v2.text": "See how much to invest, what happens if you invest too much, and too little.",
  "welcome.v3.title": "Loans and licences, with sources.", "welcome.v3.text": "Every scheme and licence shows where it came from and when it was last checked.",
  "welcome.talkTitle": "Talk to AI — hands-free start", "welcome.talkSub": "Tap the big button and say your idea. We keep it so you can start your first project after sign-in.", "welcome.talk": "Talk to AI",
  "auth.title": "Sign in to start", "auth.tab.google": "Google", "auth.tab.email": "Email code", "auth.google": "Continue with Google", "auth.googleHint": "Use your Google account. We never see your Google password.",
  "auth.email": "Your email", "auth.emailInvalid": "Enter a valid email address, like name@example.com.", "auth.sendCode": "Send 6-digit code", "auth.sending": "Sending…",
  "auth.codeSent": "We sent a 6-digit code to {email}.", "auth.codeResent": "A new code was sent to {email}.", "auth.code": "6-digit code", "auth.codeInvalid": "Enter the 6 digits from your email.",
  "auth.verify": "Verify and sign in", "auth.verifying": "Checking…", "auth.resend": "Send a new code", "auth.resendIn": "Send a new code in {s}s", "auth.changeEmail": "Use a different email",
  "auth.spam": "Can't find it? Check your spam or promotions folder.", "auth.tooMany": "Too many tries. Please wait a minute and try again.",
  "auth.notConfigured": "Sign-in is not set up yet", "auth.notConfiguredText": "Sign-in is not configured on the server yet. Ask the person who runs this app to add the Supabase settings.",
  "auth.expired": "Your session expired. Please sign in again.",

  /* onboarding + profile */
  "onboard.title": "Tell us about you", "onboard.sub": "Only your name is required. You can change everything later.", "onboard.continue": "Save and continue", "onboard.done": "Welcome! Your profile is saved.",
  "onboard.ideaTitle": "Your idea is saved", "onboard.ideaHint": "We'll use it to start your first project.",
  "profile.title": "Your profile", "profile.fullName": "Full name", "profile.nameRequired": "Please enter your name.", "profile.age": "Age (optional)", "profile.ageHint": "Used to suggest schemes for senior citizens.",
  "profile.gender": "Gender (optional)", "profile.genderNone": "Not set", "profile.language": "Preferred language", "profile.languageHint": "The mentor, plans and explanations reply in this language.",
  "profile.mode": "How should we help you?", "profile.mode.MANUAL": "You decide each step. Nothing is done for you.", "profile.mode.AUTOMATIC": "We suggest the next step for you to confirm.",
  "profile.autoDetect": "Detect my language automatically", "profile.autoDetectHint": "The mentor replies in the language you write in.",
  "profile.email": "Email", "profile.emailHint": "From your sign-in. It can't be changed here.", "profile.saved": "Profile saved.", "profile.nothingChanged": "Nothing to change.",
  "profile.aiTitle": "About the AI mentor",
  "profile.aiOn": "The AI mentor is connected on the server. Replies say when they come from the AI.", "profile.aiOff": "The AI is not connected right now, so you get simplified answers. Every simplified answer is labelled.",
  "profile.dataTitle": "Your data", "profile.data1": "Your projects, chats, plans and tasks belong to your account.", "profile.data2": "We never store your Google password or your email codes.", "profile.data3": "The AI runs on the server only. No AI key is ever in your browser.",
  "profile.signOut": "Sign out", "profile.signOutTitle": "Sign out?", "profile.signOutText": "You will need to sign in again to see your projects.",

  /* projects */
  "projects.title": "My projects", "projects.new": "New project", "projects.edit": "Edit project", "projects.create": "Create project", "projects.firstProject": "Start your first project",
  "projects.showArchived": "Show archived", "projects.archivedBadge": "Archived", "projects.archive": "Archive", "projects.reopen": "Reopen", "projects.archived": "Project archived.", "projects.reopened": "Project reopened.",
  "projects.name": "Project name", "projects.nameRequired": "Give your project a name.", "projects.category": "Type of business", "projects.description": "What is the idea?", "projects.descriptionHint": "A few lines are enough.",
  "projects.location": "Town or city", "projects.budget": "Money you can invest (₹)", "projects.budgetHint": "A rough number is fine.", "projects.budgetInvalid": "Enter a number that is 0 or more.",
  "projects.language": "Language for this project", "projects.stage": "Where are you now?", "projects.noBudget": "Budget not set", "projects.updated": "Updated {date}",
  "projects.saved": "Project saved.", "projects.created": "Project created.", "projects.deleted": "Project deleted.", "projects.deleteTitle": "Delete “{name}”?", "projects.deleteText": "This also deletes its chat, plan and tasks. You can't undo this.",
  "projects.emptyTitle": "No projects yet", "projects.emptyText": "A project holds one business idea — its mentor chat, plan and tasks. Start with a name and a few lines about your idea.",
  "projects.emptyArchivedTitle": "No archived projects", "projects.emptyArchivedText": "Projects you archive will show up here.",
  "project.back": "All projects", "project.language": "Language", "project.sections": "Project sections", "project.notFound": "Project not found", "project.notFoundText": "It may have been deleted, or it isn't in your account.",
  "tab.mentor": "Mentor", "tab.plan": "Plan", "tab.tasks": "Tasks", "tab.slides": "Slides",

  /* mentor */
  "mentor.logLabel": "Mentor chat", "mentor.typing": "Mentor is typing…", "mentor.q1": "How much money do I need?", "mentor.q2": "Who will buy from me?", "mentor.q3": "What should I do next?", "mentor.quickLabel": "Quick questions",
  "mentor.placeholder": "Ask your question here…", "mentor.inputLabel": "Your message", "mentor.send": "Send", "mentor.voice": "Speak your message", "mentor.voiceReady": "Heard you. Check the words, then press Send.",
  "mentor.reload": "Reload chat", "mentor.you": "You", "mentor.mentor": "Mentor", "mentor.viaVoice": "voice", "mentor.sending": "Sending…", "mentor.empty": "Type or speak a message first.",
  "mentor.emptyTitle": "Ask your first question", "mentor.emptyText": "Tell the mentor about your idea, or tap a quick question below.",
  "mentor.srcAi": "Gemini AI mentor", "mentor.srcLocal": "Simplified answer (AI is not used for this reply)",
  "mentor.fallbackNote": "AI is resting (free quota) — simplified answers for now. Retry in a minute.",

  /* plan */
  "plan.title": "Business plan", "plan.version": "Version {n}", "plan.updated": "Updated {date}", "plan.generate": "Generate plan", "plan.generating": "Making your plan… this can take a little while.", "plan.generated": "Plan ready.",
  "plan.emptyTitle": "No plan yet", "plan.emptyText": "We'll draft a plan with three capital levels. You can edit every part.", "plan.extraLabel": "Anything else we should know? (optional)", "plan.extraPlaceholder": "For example: I already have a shop on rent.", "plan.extraHint": "This helps the plan fit your situation.",
  "plan.save": "Save changes", "plan.regenerate": "Regenerate", "plan.regenTitle": "Make a new plan?", "plan.regenWarn": "A new plan replaces the current text. You can still edit it afterwards.", "plan.regenWarnUnsaved": "You have unsaved edits. A new plan replaces all the text and your unsaved edits will be lost.",
  "plan.unsaved": "{n} section(s) edited, not saved yet.", "plan.edited": "Edited — not saved yet", "plan.assumptionNote": "Some parts are assumptions made while the AI was resting. Please check them with your own numbers.",
  "plan.legendTitle": "What do the labels mean?", "plan.label.FOUNDER_PROVIDED": "Founder-provided", "plan.label.AI_SUGGESTION": "AI suggestion", "plan.label.ASSUMPTION": "Assumption",
  "plan.legend.FOUNDER_PROVIDED": "Written or edited by you.", "plan.legend.AI_SUGGESTION": "Drafted by the AI. Check it before you rely on it.", "plan.legend.ASSUMPTION": "A simple guess made without the AI. Replace it with real numbers.",
  "plan.capitalGroup": "How much money to put in", "plan.capitalHint": "Three levels: the amount we suggest, what happens if you invest too much, and what happens if you invest too little.",
  "plan.s.executiveSummary": "Executive summary", "plan.s.targetCustomers": "Target customers", "plan.s.revenueModel": "Revenue model", "plan.s.capitalRecommended": "Recommended capital",
  "plan.s.capitalOverInvestment": "If you invest too much", "plan.s.capitalUnderInvestment": "If you invest too little", "plan.s.risks": "Risks", "plan.s.nonRisks": "Non-risks",

  /* tasks */
  "tasks.newTask": "Add a task", "tasks.title": "Task", "tasks.titleRequired": "Write what needs to be done.", "tasks.description": "Details (optional)", "tasks.due": "Due date (optional)", "tasks.add": "Add task", "tasks.added": "Task added.",
  "tasks.emptyTitle": "No tasks yet", "tasks.emptyText": "Add one small thing you can do this week.", "tasks.groupEmpty": "Nothing here.", "tasks.count": "{n} tasks", "tasks.dueOn": "Due {date}", "tasks.overdue": "overdue",
  "tasks.statusFor": "Status of {title}", "tasks.reopen": "Reopen", "tasks.deleteFor": "Delete task {title}", "tasks.deleteTitle": "Delete this task?", "tasks.deleteText": "“{title}” will be removed.", "tasks.deleted": "Task deleted.",

  /* slides */
  "slides.back": "Back", "slides.next": "Next", "slides.read": "Read aloud", "slides.stop": "Stop", "slides.repeat": "Repeat", "slides.autoRead": "Auto-read", "slides.markDone": "Mark done", "slides.marked": "Task marked done.",
  "slides.progress": "Slide {n} of {total}", "slides.showFull": "Show the full text", "slides.voiceOff": "Voice commands: off", "slides.voiceOn": "Voice commands: listening", "slides.voiceHint": "Say: next, back, read, or done.",
  "slides.heard": "Heard: “{text}”", "slides.notUnderstood": "Heard “{text}” — try: next, back, read, done.", "slides.notTask": "“Done” works on a task slide.",
  "slides.noVoice": "This device has no {language} voice, so read-aloud is off. The text stays on screen.", "slides.noTts": "This browser can't read aloud. The text stays on screen.", "slides.voiceUsing": "Reading aloud with: {name}", "slides.speakFail": "Reading aloud failed on this device.",
  "slides.k.summary": "Your idea", "slides.k.customers": "Who will buy", "slides.k.money": "Money you need", "slides.k.risks": "Watch out for", "slides.k.task": "Do this next", "slides.k.done": "Well done", "slides.k.next": "Next step", "slides.k.empty": "Nothing to show yet",
  "slides.allDone": "All tasks done. Great work!", "slides.noTasks": "Add your first task in the Tasks tab.", "slides.empty": "Make your plan or add a task, then come back here.",

  /* suppliers */
  "sup.title": "Godown and supplier prices", "sup.sub": "Find shops, wholesalers and godowns, and see the prices people have reported.", "sup.honestTitle": "Read this first",
  "sup.honest": "Prices shown here are AI market estimates or community-reported rates, not live shop quotes. Every price shows its source and date. Confirm numbers and rates on Google Maps or with the supplier first.",
  "sup.searchLabel": "Search suppliers", "sup.fMaterial": "Material", "sup.fMaterialEx": "e.g. rice", "sup.fLocation": "Place", "sup.fLocationEx": "e.g. Delhi", "sup.fQ": "Any words", "sup.fQEx": "e.g. wholesale",
  "sup.emptyTitle": "No suppliers found", "sup.emptyText": "Try fewer words, or clear the search.", "sup.call": "Call", "sup.maps": "Open in Maps", "sup.prices": "Prices", "sup.noPrices": "No prices reported yet.",
  "sup.priceCaption": "Reported prices", "sup.material": "Material", "sup.unit": "Unit", "sup.price": "Price", "sup.source": "Source", "sup.checked": "Last checked", "sup.note": "Note",
  "sup.addPriceTitle": "Add a price you know", "sup.addPrice": "Add price", "sup.priceInr": "Price (₹)", "sup.unitEx": "e.g. per kg", "sup.noteField": "Note (optional)", "sup.communityHint": "Your price will be shown as “Community submitted”.",
  "sup.reqMaterial": "Enter the material.", "sup.reqUnit": "Enter the unit, like per kg.", "sup.reqPrice": "Enter a price above 0.", "sup.added": "Price added.",

  /* schemes */
  "sch.title": "Loans and schemes", "sch.sub": "Bank loans and government schemes for small businesses.", "sch.disclaimerTitle": "Information only",
  "sch.disclaimer": "This is general information, not a loan offer. Only the bank or scheme office can approve a loan. Check every detail on the official page before you apply.",
  "sch.filters": "Filter loans and schemes", "sch.type": "Type", "sch.typeAll": "All", "sch.typeBank": "Bank loans", "sch.typeGovt": "Government schemes", "sch.who": "Who is it for?", "sch.whoAll": "Everyone", "sch.whoWomen": "Women", "sch.whoSenior": "Senior citizens",
  "sch.needed": "Amount you need (₹)", "sch.neededEx": "e.g. 200000", "sch.match": "Match my profile", "sch.matchHint": "Uses gender: {gender}, age: {age}", "sch.notSet": "not set",
  "sch.amount": "Loan amount", "sch.interest": "Interest", "sch.tenure": "Repayment time", "sch.fees": "Fees", "sch.collateral": "Security needed", "sch.eligibility": "Who can apply", "sch.documents": "Documents",
  "sch.source": "Source", "sch.verified": "Last verified {date}", "sch.upTo": "up to {amount}", "sch.from": "from {amount}", "sch.apply": "Official page", "sch.explain": "Explain simply", "sch.explainTitle": "In simple words",
  "sch.emptyTitle": "No loans match", "sch.emptyText": "Try a different amount, or turn off “Match my profile”.",
  "src.ai": "AI explanation", "src.local": "Simplified explanation (not AI)",

  /* legal */
  "legal.title": "Licence checklist", "legal.sub": "See which central-government licences and registrations may apply to your business.", "legal.disclaimerTitle": "Information, not legal advice",
  "legal.disclaimer": "This is general information, not legal advice. Rules change. Confirm with the official authority or a qualified professional.",
  "legal.structure": "Business structure", "legal.choose": "Choose one…", "legal.category": "Type of business", "legal.anyCategory": "Any type", "legal.state": "State (optional)", "legal.stateHint": "State rules are not included yet.",
  "legal.show": "Show checklist", "legal.pickStructure": "Choose your business structure first.", "legal.resultTitle": "{n} licences and registrations",
  "legal.centralOnly": "This checklist covers central-level requirements only.", "legal.stateNotSeeded": "State-specific rules for {state} are not included yet. Ask your local office about state licences.",
  "legal.authority": "Authority", "legal.applies": "When it applies", "legal.renewal": "Renewal", "legal.notes": "Notes", "legal.official": "Official page", "legal.explain": "Explain simply",
  "legal.print": "Print or save as PDF", "legal.download": "Download .txt", "legal.emptyTitle": "Nothing listed", "legal.emptyText": "No central requirements matched these choices.", "legal.txtTitle": "BIZ MITRA — Licence checklist", "legal.generated": "Created on",

  /* roadmap */
  "road.title": "Coming in future phases", "road.sub": "Ideas we want to build later. None of these work yet.", "road.planned": "Planned", "road.note": "These are plans, not features. Nothing here is connected to your account.",
  "road.video.title": "10-minute video engine", "road.video.text": "Short videos that walk you through your plan.", "road.feeds.title": "Live crowdsourced godown feeds", "road.feeds.text": "Prices from many shops, updated by the community.",
  "road.rates.title": "Live bank rate feeds", "road.rates.text": "Loan rates that update from banks.", "road.studio.title": "3D design studio", "road.studio.text": "Design your shop or stall in 3D.", "road.memory.title": "Founder memory", "road.memory.text": "A mentor that remembers your journey.",

  /* enums */
  "enum.category.FOOD": "Food", "enum.category.RETAIL": "Retail", "enum.category.MANUFACTURING": "Manufacturing", "enum.category.SERVICE": "Service", "enum.category.OTHER": "Other",
  "enum.stage.IDEA": "Idea", "enum.stage.PLANNING": "Planning", "enum.stage.LAUNCHED": "Launched", "enum.stage.RUNNING": "Running", "enum.stage.PAUSED": "Paused",
  "enum.gender.FEMALE": "Female", "enum.gender.MALE": "Male", "enum.gender.OTHER": "Other", "enum.gender.PREFER_NOT_TO_SAY": "Prefer not to say",
  "enum.mode.MANUAL": "Manual", "enum.mode.AUTOMATIC": "Automatic",
  "enum.taskStatus.TODO": "To do", "enum.taskStatus.IN_PROGRESS": "In progress", "enum.taskStatus.DONE": "Done",
  "enum.priceSource.VERIFIED_QUOTE": "Verified quote", "enum.priceSource.COMMUNITY_SUBMITTED": "Community submitted", "enum.priceSource.AI_ESTIMATE": "AI estimate",
  "enum.supplierType.SHOP": "Shop", "enum.supplierType.WHOLESALER": "Wholesaler", "enum.supplierType.GODOWN": "Godown", "enum.supplierType.WAREHOUSE": "Warehouse", "enum.supplierType.MANUFACTURER": "Manufacturer",
  "enum.structure.SOLE_PROPRIETORSHIP": "Sole proprietorship", "enum.structure.PARTNERSHIP": "Partnership", "enum.structure.LLP": "LLP", "enum.structure.PRIVATE_LIMITED": "Private limited company",
  "enum.providerType.PUBLIC_BANK": "Public bank", "enum.providerType.PRIVATE_BANK": "Private bank", "enum.providerType.GOVT_SCHEME": "Government scheme",
  "enum.rateType.FIXED": "fixed", "enum.rateType.FLOATING": "floating", "enum.demographic.WOMEN": "Women", "enum.demographic.SENIOR": "Senior citizens",
};

const HI = {
  "common.cancel": "रद्द करें", "common.clear": "साफ़ करें", "common.close": "बंद करें", "common.confirm": "पक्का करें", "common.delete": "हटाएँ",
  "common.edit": "बदलें", "common.loading": "लोड हो रहा है…", "common.opensNewTab": "नए टैब में खुलता है", "common.retry": "फिर कोशिश करें",
  "common.saveChanges": "बदलाव सहेजें", "common.savedAt": "{time} पर सहेजा गया", "common.saving": "सहेजा जा रहा है…", "common.search": "खोजें",
  "nav.skip": "सीधे मुख्य भाग पर जाएँ", "nav.projects": "प्रोजेक्ट", "nav.prices": "भाव", "nav.loans": "लोन", "nav.legal": "लाइसेंस", "nav.roadmap": "आगे की योजना", "nav.profile": "प्रोफ़ाइल",
  "offline.banner": "आप ऑफ़लाइन हैं। इंटरनेट लौटने तक बदलाव सहेजे नहीं जाएँगे।",
  "boot.errorTitle": "सर्वर से संपर्क नहीं हो पा रहा", "boot.errorText": "जाँचें कि BIZ MITRA सर्वर चालू है, फिर दोबारा कोशिश करें।",
  "boot.offlineTitle": "आप ऑफ़लाइन हैं", "boot.offlineText": "इंटरनेट से जुड़ें और फिर कोशिश करें।",
  "leave.title": "बिना सहेजे छोड़ें?", "leave.text": "आपके कुछ बदलाव सहेजे नहीं गए हैं। पेज छोड़ने पर वे खो जाएँगे।", "leave.confirm": "पेज छोड़ें",

  "lang.pick": "अपनी भाषा चुनें", "lang.fallbackNote": "ऐप की भाषा हिन्दी है; मेंटर {language} में जवाब देगा।",
  "lang.changeTitle": "भाषा बदलें?", "lang.changeText": "पेज नई भाषा में दोबारा खुलेगा और न सहेजे बदलाव खो जाएँगे।", "lang.change": "भाषा बदलें",
  "lang.notSaved": "भाषा इस फ़ोन में बदल गई, पर आपके खाते में सहेजी नहीं जा सकी। {reason}",

  "err.generic": "कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।",
  "err.NETWORK": "सर्वर तक नहीं पहुँच पा रहे। इंटरनेट जाँचकर फिर कोशिश करें।", "err.TIMEOUT": "सर्वर ने जवाब देने में बहुत देर लगाई। फिर कोशिश करें।",
  "err.INTERNAL_ERROR": "हमारी तरफ़ कुछ गड़बड़ हुई। कृपया दोबारा कोशिश करें।", "err.UNAUTHENTICATED": "कृपया फिर से साइन इन करें।",
  "err.PROFILE_NOT_READY": "आपकी प्रोफ़ाइल अभी बन रही है। फिर कोशिश करें।", "err.VALIDATION_ERROR": "कुछ जानकारी ठीक करनी होगी।",
  "err.PROJECT_NOT_FOUND": "यह प्रोजेक्ट नहीं मिला।", "err.PLAN_NOT_FOUND": "इस प्रोजेक्ट का अभी कोई प्लान नहीं है।", "err.FORBIDDEN": "आप यह नहीं कर सकते।",
  "err.DATA_CONFLICT": "यह पहले से मौजूद जानकारी से टकराता है। पेज रीफ़्रेश करके फिर कोशिश करें।", "err.MALFORMED_JSON": "हम यह अनुरोध पढ़ नहीं पाए। फिर कोशिश करें।", "err.INVALID_GENDER": "कृपया दिए गए विकल्पों में से एक चुनें।",

  "voice.placeholder": "अपना बिज़नेस आइडिया अपने शब्दों में बताइए…", "voice.ideaLabel": "आपका बिज़नेस आइडिया", "voice.kept": "इस फ़ोन में रखा गया है। साइन इन के बाद दिखेगा।",
  "voice.listening": "सुन रहे हैं… रोकने के लिए दबाएँ", "voice.listeningHint": "सुन रहे हैं। अब बोलिए।", "voice.unsupported": "इस ब्राउज़र में बोलकर लिखना उपलब्ध नहीं है। कृपया आइडिया टाइप करें।",
  "voice.err.not-allowed": "माइक्रोफ़ोन बंद है। ब्राउज़र सेटिंग में माइक की अनुमति दें, या टाइप करें।", "voice.err.service-not-allowed": "इस फ़ोन पर बोलकर लिखना बंद है। टाइप करें।",
  "voice.err.no-speech": "कुछ सुनाई नहीं दिया। माइक दबाकर फिर बोलिए।", "voice.err.audio-capture": "इस फ़ोन में माइक्रोफ़ोन नहीं मिला।",
  "voice.err.network": "बोलकर लिखने के लिए इंटरनेट चाहिए।", "voice.err.language-not-supported": "यह ब्राउज़र इस भाषा में नहीं सुन सकता। टाइप करें।",
  "voice.err.aborted": "सुनना बंद हो गया।", "voice.err.unknown": "बोलकर लिखना नहीं चला। कृपया टाइप करें।",

  "welcome.title": "आपका बिज़नेस मेंटर, आपकी अपनी भाषा में।", "welcome.sub": "भारत में बिज़नेस शुरू करना है? प्लान, पैसों की समझ और लाइसेंस में मदद पाइए — एक-एक क़दम करके।",
  "welcome.v1.title": "आपकी भाषा में मेंटर।", "welcome.v1.text": "टाइप करके या बोलकर पूछिए। जवाब आपकी चुनी भाषा में आएगा।",
  "welcome.v2.title": "ऐसा प्लान जिसे आप बदल सकें।", "welcome.v2.text": "देखिए कितना पैसा लगाना ठीक है, और ज़्यादा या कम लगाने पर क्या होगा।",
  "welcome.v3.title": "लोन और लाइसेंस, स्रोत के साथ।", "welcome.v3.text": "हर स्कीम और लाइसेंस के साथ दिखता है कि जानकारी कहाँ से आई और कब जाँची गई।",
  "welcome.talkTitle": "AI से बात करें — बिना टाइप किए शुरू करें", "welcome.talkSub": "बड़ा बटन दबाकर अपना आइडिया बोलिए। हम उसे रखेंगे, ताकि साइन इन के बाद पहला प्रोजेक्ट बना सकें।", "welcome.talk": "AI से बात करें",
  "auth.title": "शुरू करने के लिए साइन इन करें", "auth.tab.google": "Google", "auth.tab.email": "ईमेल कोड", "auth.google": "Google से आगे बढ़ें", "auth.googleHint": "अपना Google खाता इस्तेमाल करें। हम आपका Google पासवर्ड कभी नहीं देखते।",
  "auth.email": "आपका ईमेल", "auth.emailInvalid": "सही ईमेल लिखें, जैसे name@example.com।", "auth.sendCode": "6 अंकों का कोड भेजें", "auth.sending": "भेजा जा रहा है…",
  "auth.codeSent": "हमने {email} पर 6 अंकों का कोड भेजा है।", "auth.codeResent": "{email} पर नया कोड भेजा गया।", "auth.code": "6 अंकों का कोड", "auth.codeInvalid": "ईमेल में आए 6 अंक लिखें।",
  "auth.verify": "जाँचें और साइन इन करें", "auth.verifying": "जाँच हो रही है…", "auth.resend": "नया कोड भेजें", "auth.resendIn": "{s} सेकंड में नया कोड भेजें", "auth.changeEmail": "दूसरा ईमेल इस्तेमाल करें",
  "auth.spam": "नहीं मिला? स्पैम या प्रमोशन फ़ोल्डर देखें।", "auth.tooMany": "बहुत बार कोशिश हो गई। एक मिनट रुककर फिर कोशिश करें।",
  "auth.notConfigured": "साइन इन अभी तैयार नहीं है", "auth.notConfiguredText": "सर्वर पर साइन इन अभी सेट नहीं है। इस ऐप को चलाने वाले से Supabase सेटिंग जोड़ने को कहें।",
  "auth.expired": "आपका सत्र समाप्त हो गया। कृपया फिर से साइन इन करें।",

  "onboard.title": "अपने बारे में बताइए", "onboard.sub": "सिर्फ़ नाम ज़रूरी है। बाकी सब बाद में बदल सकते हैं।", "onboard.continue": "सहेजें और आगे बढ़ें", "onboard.done": "स्वागत है! आपकी प्रोफ़ाइल सहेज ली गई।",
  "onboard.ideaTitle": "आपका आइडिया सहेजा है", "onboard.ideaHint": "इससे हम आपका पहला प्रोजेक्ट शुरू करेंगे।",
  "profile.title": "आपकी प्रोफ़ाइल", "profile.fullName": "पूरा नाम", "profile.nameRequired": "कृपया अपना नाम लिखें।", "profile.age": "उम्र (वैकल्पिक)", "profile.ageHint": "वरिष्ठ नागरिकों की स्कीम सुझाने के लिए इस्तेमाल होती है।",
  "profile.gender": "लिंग (वैकल्पिक)", "profile.genderNone": "नहीं बताया", "profile.language": "पसंदीदा भाषा", "profile.languageHint": "मेंटर, प्लान और समझाइश इसी भाषा में आएँगे।",
  "profile.mode": "हम आपकी मदद कैसे करें?", "profile.mode.MANUAL": "हर क़दम आप तय करते हैं। आपके लिए कुछ अपने-आप नहीं होता।", "profile.mode.AUTOMATIC": "हम अगला क़दम सुझाते हैं, आप पक्का करते हैं।",
  "profile.autoDetect": "मेरी भाषा अपने-आप पहचानें", "profile.autoDetectHint": "आप जिस भाषा में लिखेंगे, मेंटर उसी में जवाब देगा।",
  "profile.email": "ईमेल", "profile.emailHint": "आपके साइन इन से लिया गया है। यहाँ बदला नहीं जा सकता।", "profile.saved": "प्रोफ़ाइल सहेजी गई।", "profile.nothingChanged": "कुछ बदला नहीं है।",
  "profile.aiTitle": "AI मेंटर के बारे में",
  "profile.aiOn": "AI मेंटर सर्वर से जुड़ा है। AI से आए जवाबों पर यह लिखा होता है।", "profile.aiOff": "AI अभी जुड़ा नहीं है, इसलिए आपको सरल जवाब मिलेंगे। हर सरल जवाब पर यह साफ़ लिखा होता है।",
  "profile.dataTitle": "आपका डेटा", "profile.data1": "आपके प्रोजेक्ट, चैट, प्लान और काम आपके खाते के हैं।", "profile.data2": "हम आपका Google पासवर्ड या ईमेल कोड कभी नहीं रखते।", "profile.data3": "AI सिर्फ़ सर्वर पर चलता है। आपके ब्राउज़र में AI की कोई चाबी नहीं होती।",
  "profile.signOut": "साइन आउट", "profile.signOutTitle": "साइन आउट करें?", "profile.signOutText": "अपने प्रोजेक्ट देखने के लिए आपको फिर साइन इन करना होगा।",

  "projects.title": "मेरे प्रोजेक्ट", "projects.new": "नया प्रोजेक्ट", "projects.edit": "प्रोजेक्ट बदलें", "projects.create": "प्रोजेक्ट बनाएँ", "projects.firstProject": "अपना पहला प्रोजेक्ट शुरू करें",
  "projects.showArchived": "संग्रहित दिखाएँ", "projects.archivedBadge": "संग्रहित", "projects.archive": "संग्रह में रखें", "projects.reopen": "फिर खोलें", "projects.archived": "प्रोजेक्ट संग्रह में रखा गया।", "projects.reopened": "प्रोजेक्ट फिर खोला गया।",
  "projects.name": "प्रोजेक्ट का नाम", "projects.nameRequired": "प्रोजेक्ट का नाम लिखें।", "projects.category": "बिज़नेस का प्रकार", "projects.description": "आइडिया क्या है?", "projects.descriptionHint": "कुछ पंक्तियाँ काफ़ी हैं।",
  "projects.location": "शहर या कस्बा", "projects.budget": "आप कितना पैसा लगा सकते हैं (₹)", "projects.budgetHint": "मोटा अंदाज़ा भी चलेगा।", "projects.budgetInvalid": "0 या उससे ज़्यादा की संख्या लिखें।",
  "projects.language": "इस प्रोजेक्ट की भाषा", "projects.stage": "अभी आप कहाँ हैं?", "projects.noBudget": "बजट तय नहीं", "projects.updated": "{date} को बदला गया",
  "projects.saved": "प्रोजेक्ट सहेजा गया।", "projects.created": "प्रोजेक्ट बन गया।", "projects.deleted": "प्रोजेक्ट हटा दिया गया।", "projects.deleteTitle": "“{name}” हटाएँ?", "projects.deleteText": "इसकी चैट, प्लान और काम भी हट जाएँगे। इसे वापस नहीं लाया जा सकता।",
  "projects.emptyTitle": "अभी कोई प्रोजेक्ट नहीं", "projects.emptyText": "एक प्रोजेक्ट में एक बिज़नेस आइडिया होता है — उसकी मेंटर चैट, प्लान और काम। नाम और आइडिया की कुछ पंक्तियों से शुरू करें।",
  "projects.emptyArchivedTitle": "कोई संग्रहित प्रोजेक्ट नहीं", "projects.emptyArchivedText": "जिन प्रोजेक्ट को आप संग्रह में रखेंगे वे यहाँ दिखेंगे।",
  "project.back": "सभी प्रोजेक्ट", "project.language": "भाषा", "project.sections": "प्रोजेक्ट के हिस्से", "project.notFound": "प्रोजेक्ट नहीं मिला", "project.notFoundText": "हो सकता है यह हटा दिया गया हो, या आपके खाते में न हो।",
  "tab.mentor": "मेंटर", "tab.plan": "प्लान", "tab.tasks": "काम", "tab.slides": "स्लाइड",

  "mentor.logLabel": "मेंटर चैट", "mentor.typing": "मेंटर लिख रहा है…", "mentor.q1": "मुझे कितने पैसे चाहिए?", "mentor.q2": "मेरा सामान कौन ख़रीदेगा?", "mentor.q3": "अब मुझे क्या करना चाहिए?", "mentor.quickLabel": "जल्दी वाले सवाल",
  "mentor.placeholder": "अपना सवाल यहाँ लिखें…", "mentor.inputLabel": "आपका संदेश", "mentor.send": "भेजें", "mentor.voice": "बोलकर संदेश दें", "mentor.voiceReady": "सुन लिया। शब्द जाँचें, फिर भेजें दबाएँ।",
  "mentor.reload": "चैट फिर लोड करें", "mentor.you": "आप", "mentor.mentor": "मेंटर", "mentor.viaVoice": "आवाज़", "mentor.sending": "भेजा जा रहा है…", "mentor.empty": "पहले कुछ लिखें या बोलें।",
  "mentor.emptyTitle": "अपना पहला सवाल पूछिए", "mentor.emptyText": "मेंटर को अपने आइडिया के बारे में बताइए, या नीचे का कोई जल्दी वाला सवाल दबाइए।",
  "mentor.srcAi": "Gemini AI मेंटर", "mentor.srcLocal": "सरल जवाब (इस जवाब में AI इस्तेमाल नहीं हुआ)",
  "mentor.fallbackNote": "AI अभी आराम कर रहा है (मुफ़्त सीमा) — फ़िलहाल सरल जवाब मिलेंगे। एक मिनट बाद फिर कोशिश करें।",

  "plan.title": "बिज़नेस प्लान", "plan.version": "संस्करण {n}", "plan.updated": "{date} को बदला गया", "plan.generate": "प्लान बनाएँ", "plan.generating": "आपका प्लान बन रहा है… थोड़ा समय लग सकता है।", "plan.generated": "प्लान तैयार है।",
  "plan.emptyTitle": "अभी कोई प्लान नहीं", "plan.emptyText": "हम तीन पूँजी स्तरों वाला प्लान बनाएँगे। आप हर हिस्सा बदल सकते हैं।", "plan.extraLabel": "कुछ और बताना है? (वैकल्पिक)", "plan.extraPlaceholder": "जैसे: मेरे पास किराए की दुकान पहले से है।", "plan.extraHint": "इससे प्लान आपकी हालत के हिसाब से बनेगा।",
  "plan.save": "बदलाव सहेजें", "plan.regenerate": "फिर से बनाएँ", "plan.regenTitle": "नया प्लान बनाएँ?", "plan.regenWarn": "नया प्लान मौजूदा लिखे को बदल देगा। बाद में भी आप उसे बदल सकते हैं।", "plan.regenWarnUnsaved": "आपके कुछ बदलाव सहेजे नहीं हैं। नया प्लान पूरा लिखा बदल देगा और वे बदलाव खो जाएँगे।",
  "plan.unsaved": "{n} हिस्से बदले गए, अभी सहेजे नहीं।", "plan.edited": "बदला गया — अभी सहेजा नहीं", "plan.assumptionNote": "कुछ हिस्से अंदाज़े हैं, जो AI के आराम करते समय बने। कृपया अपने आँकड़ों से जाँच लें।",
  "plan.legendTitle": "इन लेबल का मतलब क्या है?", "plan.label.FOUNDER_PROVIDED": "आपका लिखा", "plan.label.AI_SUGGESTION": "AI का सुझाव", "plan.label.ASSUMPTION": "अंदाज़ा",
  "plan.legend.FOUNDER_PROVIDED": "आपने लिखा या बदला है।", "plan.legend.AI_SUGGESTION": "AI ने लिखा है। भरोसा करने से पहले जाँच लें।", "plan.legend.ASSUMPTION": "AI के बिना लगाया सीधा अंदाज़ा। इसे असली आँकड़ों से बदलें।",
  "plan.capitalGroup": "कितना पैसा लगाएँ", "plan.capitalHint": "तीन स्तर: हमारा सुझाया हुआ रक़म, ज़्यादा लगाने पर क्या होगा, और कम लगाने पर क्या होगा।",
  "plan.s.executiveSummary": "सारांश", "plan.s.targetCustomers": "ग्राहक कौन होंगे", "plan.s.revenueModel": "कमाई का तरीक़ा", "plan.s.capitalRecommended": "सुझाई गई पूँजी",
  "plan.s.capitalOverInvestment": "ज़्यादा पैसा लगाने पर", "plan.s.capitalUnderInvestment": "कम पैसा लगाने पर", "plan.s.risks": "जोखिम", "plan.s.nonRisks": "जो जोखिम नहीं हैं",

  "tasks.newTask": "नया काम जोड़ें", "tasks.title": "काम", "tasks.titleRequired": "लिखें कि क्या करना है।", "tasks.description": "ब्योरा (वैकल्पिक)", "tasks.due": "आख़िरी तारीख़ (वैकल्पिक)", "tasks.add": "काम जोड़ें", "tasks.added": "काम जुड़ गया।",
  "tasks.emptyTitle": "अभी कोई काम नहीं", "tasks.emptyText": "इस हफ़्ते करने लायक़ एक छोटा-सा काम जोड़ें।", "tasks.groupEmpty": "यहाँ कुछ नहीं।", "tasks.count": "{n} काम", "tasks.dueOn": "आख़िरी तारीख़ {date}", "tasks.overdue": "देर हो चुकी",
  "tasks.statusFor": "{title} की स्थिति", "tasks.reopen": "फिर खोलें", "tasks.deleteFor": "काम {title} हटाएँ", "tasks.deleteTitle": "यह काम हटाएँ?", "tasks.deleteText": "“{title}” हटा दिया जाएगा।", "tasks.deleted": "काम हटा दिया गया।",

  "slides.back": "पीछे", "slides.next": "आगे", "slides.read": "पढ़कर सुनाएँ", "slides.stop": "रोकें", "slides.repeat": "दोबारा सुनाएँ", "slides.autoRead": "अपने-आप पढ़ें", "slides.markDone": "हो गया", "slides.marked": "काम पूरा हुआ।",
  "slides.progress": "स्लाइड {n} / {total}", "slides.showFull": "पूरा लिखा दिखाएँ", "slides.voiceOff": "आवाज़ से कमांड: बंद", "slides.voiceOn": "आवाज़ से कमांड: सुन रहे हैं", "slides.voiceHint": "बोलिए: अगला, पीछे, पढ़ो, या हो गया।",
  "slides.heard": "सुना: “{text}”", "slides.notUnderstood": "“{text}” सुना — ये बोलकर देखें: अगला, पीछे, पढ़ो, हो गया।", "slides.notTask": "“हो गया” काम वाली स्लाइड पर चलता है।",
  "slides.noVoice": "इस फ़ोन में {language} आवाज़ नहीं है, इसलिए पढ़कर सुनाना बंद है। लिखा हुआ स्क्रीन पर रहेगा।", "slides.noTts": "यह ब्राउज़र पढ़कर नहीं सुना सकता। लिखा हुआ स्क्रीन पर रहेगा।", "slides.voiceUsing": "इस आवाज़ में सुनाया जाएगा: {name}", "slides.speakFail": "इस फ़ोन पर पढ़कर सुनाना नहीं चला।",
  "slides.k.summary": "आपका आइडिया", "slides.k.customers": "कौन ख़रीदेगा", "slides.k.money": "कितना पैसा चाहिए", "slides.k.risks": "इनसे सावधान रहें", "slides.k.task": "अब यह करें", "slides.k.done": "शाबाश", "slides.k.next": "अगला क़दम", "slides.k.empty": "अभी दिखाने को कुछ नहीं",
  "slides.allDone": "सारे काम पूरे हुए। बहुत बढ़िया!", "slides.noTasks": "“काम” टैब में अपना पहला काम जोड़ें।", "slides.empty": "पहले प्लान बनाएँ या कोई काम जोड़ें, फिर यहाँ लौटें।",

  "sup.title": "गोदाम और सप्लायर के भाव", "sup.sub": "दुकानें, थोक विक्रेता और गोदाम खोजें, और लोगों के बताए भाव देखें।", "sup.honestTitle": "पहले यह पढ़ें",
  "sup.honest": "यहाँ दिखने वाले भाव Gemini AI थोक बाज़ार अनुमान या लोगों द्वारा बताए गए भाव हैं, लाइव दुकान दरें नहीं। हर भाव के साथ स्रोत और जाँच की तारीख़ दिखती है। ख़रीदने से पहले सप्लायर से पक्का करें।",
  "sup.searchLabel": "सप्लायर खोजें", "sup.fMaterial": "सामान", "sup.fMaterialEx": "जैसे चावल", "sup.fLocation": "जगह", "sup.fLocationEx": "जैसे दिल्ली", "sup.fQ": "कोई भी शब्द", "sup.fQEx": "जैसे थोक",
  "sup.emptyTitle": "कोई सप्लायर नहीं मिला", "sup.emptyText": "कम शब्द आज़माएँ, या खोज साफ़ करें।", "sup.call": "फ़ोन करें", "sup.maps": "नक़्शे में खोलें", "sup.prices": "भाव", "sup.noPrices": "अभी कोई भाव नहीं बताया गया।",
  "sup.priceCaption": "बताए गए भाव", "sup.material": "सामान", "sup.unit": "इकाई", "sup.price": "भाव", "sup.source": "स्रोत", "sup.checked": "आख़िरी जाँच", "sup.note": "टिप्पणी",
  "sup.addPriceTitle": "आपको पता कोई भाव जोड़ें", "sup.addPrice": "भाव जोड़ें", "sup.priceInr": "भाव (₹)", "sup.unitEx": "जैसे प्रति किलो", "sup.noteField": "टिप्पणी (वैकल्पिक)", "sup.communityHint": "आपका भाव “समुदाय द्वारा दिया गया” लिखकर दिखेगा।",
  "sup.reqMaterial": "सामान का नाम लिखें।", "sup.reqUnit": "इकाई लिखें, जैसे प्रति किलो।", "sup.reqPrice": "0 से ज़्यादा भाव लिखें।", "sup.added": "भाव जुड़ गया।",

  "sch.title": "लोन और स्कीम", "sch.sub": "छोटे बिज़नेस के लिए बैंक लोन और सरकारी स्कीम।", "sch.disclaimerTitle": "सिर्फ़ जानकारी",
  "sch.disclaimer": "यह सामान्य जानकारी है, लोन का प्रस्ताव नहीं। लोन सिर्फ़ बैंक या स्कीम कार्यालय ही मंज़ूर कर सकता है। आवेदन से पहले हर बात आधिकारिक पेज पर जाँच लें।",
  "sch.filters": "लोन और स्कीम छाँटें", "sch.type": "प्रकार", "sch.typeAll": "सभी", "sch.typeBank": "बैंक लोन", "sch.typeGovt": "सरकारी स्कीम", "sch.who": "किसके लिए?", "sch.whoAll": "सभी", "sch.whoWomen": "महिलाएँ", "sch.whoSenior": "वरिष्ठ नागरिक",
  "sch.needed": "आपको कितनी रक़म चाहिए (₹)", "sch.neededEx": "जैसे 200000", "sch.match": "मेरी प्रोफ़ाइल से मिलाएँ", "sch.matchHint": "लिंग: {gender}, उम्र: {age} का इस्तेमाल होगा", "sch.notSet": "तय नहीं",
  "sch.amount": "लोन की रक़म", "sch.interest": "ब्याज", "sch.tenure": "चुकाने का समय", "sch.fees": "शुल्क", "sch.collateral": "ज़मानत / गिरवी", "sch.eligibility": "कौन आवेदन कर सकता है", "sch.documents": "दस्तावेज़",
  "sch.source": "स्रोत", "sch.verified": "आख़िरी जाँच {date}", "sch.upTo": "{amount} तक", "sch.from": "{amount} से", "sch.apply": "आधिकारिक पेज", "sch.explain": "आसान भाषा में समझाएँ", "sch.explainTitle": "आसान शब्दों में",
  "sch.emptyTitle": "कोई लोन मेल नहीं खाता", "sch.emptyText": "दूसरी रक़म आज़माएँ, या “मेरी प्रोफ़ाइल से मिलाएँ” बंद करें।",
  "src.ai": "AI की समझाइश", "src.local": "सरल समझाइश (AI नहीं)",

  "legal.title": "लाइसेंस की सूची", "legal.sub": "देखिए आपके बिज़नेस पर केंद्र सरकार के कौन-से लाइसेंस और पंजीकरण लागू हो सकते हैं।", "legal.disclaimerTitle": "जानकारी है, क़ानूनी सलाह नहीं",
  "legal.disclaimer": "यह सामान्य जानकारी है, क़ानूनी सलाह नहीं। नियम बदलते रहते हैं। आधिकारिक विभाग या योग्य विशेषज्ञ से पक्का कर लें।",
  "legal.structure": "बिज़नेस का ढाँचा", "legal.choose": "एक चुनें…", "legal.category": "बिज़नेस का प्रकार", "legal.anyCategory": "कोई भी प्रकार", "legal.state": "राज्य (वैकल्पिक)", "legal.stateHint": "राज्य के नियम अभी शामिल नहीं हैं।",
  "legal.show": "सूची दिखाएँ", "legal.pickStructure": "पहले बिज़नेस का ढाँचा चुनें।", "legal.resultTitle": "{n} लाइसेंस और पंजीकरण",
  "legal.centralOnly": "यह सूची सिर्फ़ केंद्र स्तर की ज़रूरतें बताती है।", "legal.stateNotSeeded": "{state} के राज्य-स्तरीय नियम अभी शामिल नहीं हैं। राज्य के लाइसेंस के लिए अपने स्थानीय कार्यालय से पूछें।",
  "legal.authority": "विभाग", "legal.applies": "कब लागू होता है", "legal.renewal": "नवीनीकरण", "legal.notes": "टिप्पणी", "legal.official": "आधिकारिक पेज", "legal.explain": "आसान भाषा में समझाएँ",
  "legal.print": "प्रिंट करें या PDF सहेजें", "legal.download": ".txt डाउनलोड करें", "legal.emptyTitle": "कुछ नहीं मिला", "legal.emptyText": "इन चुनावों के लिए केंद्र की कोई ज़रूरत नहीं मिली।", "legal.txtTitle": "BIZ MITRA — लाइसेंस की सूची", "legal.generated": "बनाया गया",

  "road.title": "आने वाले चरणों में", "road.sub": "वे चीज़ें जो हम आगे बनाना चाहते हैं। इनमें से अभी कुछ नहीं चलता।", "road.planned": "योजना में", "road.note": "ये योजनाएँ हैं, सुविधाएँ नहीं। इनमें से कुछ भी आपके खाते से जुड़ा नहीं है।",
  "road.video.title": "10 मिनट का वीडियो इंजन", "road.video.text": "छोटे वीडियो जो आपका प्लान समझाएँ।", "road.feeds.title": "समुदाय से मिलने वाले गोदाम भाव", "road.feeds.text": "कई दुकानों के भाव, जिन्हें समुदाय अपडेट करे।",
  "road.rates.title": "बैंक दरों का लाइव फ़ीड", "road.rates.text": "बैंकों से अपने-आप अपडेट होने वाली लोन दरें।", "road.studio.title": "3D डिज़ाइन स्टूडियो", "road.studio.text": "अपनी दुकान या ठेला 3D में डिज़ाइन करें।", "road.memory.title": "संस्थापक की याददाश्त", "road.memory.text": "ऐसा मेंटर जो आपका पूरा सफ़र याद रखे।",

  "enum.category.FOOD": "खान-पान", "enum.category.RETAIL": "खुदरा दुकान", "enum.category.MANUFACTURING": "निर्माण", "enum.category.SERVICE": "सेवा", "enum.category.OTHER": "अन्य",
  "enum.stage.IDEA": "आइडिया", "enum.stage.PLANNING": "योजना", "enum.stage.LAUNCHED": "शुरू हो गया", "enum.stage.RUNNING": "चल रहा है", "enum.stage.PAUSED": "रुका हुआ",
  "enum.gender.FEMALE": "महिला", "enum.gender.MALE": "पुरुष", "enum.gender.OTHER": "अन्य", "enum.gender.PREFER_NOT_TO_SAY": "बताना नहीं चाहते",
  "enum.mode.MANUAL": "ख़ुद करें", "enum.mode.AUTOMATIC": "सुझाव के साथ",
  "enum.taskStatus.TODO": "करना है", "enum.taskStatus.IN_PROGRESS": "चल रहा है", "enum.taskStatus.DONE": "पूरा हुआ",
  "enum.priceSource.VERIFIED_QUOTE": "जाँचा हुआ भाव", "enum.priceSource.COMMUNITY_SUBMITTED": "समुदाय द्वारा दिया गया", "enum.priceSource.AI_ESTIMATE": "AI का अनुमान",
  "enum.supplierType.SHOP": "दुकान", "enum.supplierType.WHOLESALER": "थोक विक्रेता", "enum.supplierType.GODOWN": "गोदाम", "enum.supplierType.WAREHOUSE": "वेयरहाउस", "enum.supplierType.MANUFACTURER": "निर्माता",
  "enum.structure.SOLE_PROPRIETORSHIP": "एकल स्वामित्व", "enum.structure.PARTNERSHIP": "साझेदारी", "enum.structure.LLP": "LLP", "enum.structure.PRIVATE_LIMITED": "प्राइवेट लिमिटेड कंपनी",
  "enum.providerType.PUBLIC_BANK": "सरकारी बैंक", "enum.providerType.PRIVATE_BANK": "निजी बैंक", "enum.providerType.GOVT_SCHEME": "सरकारी स्कीम",
  "enum.rateType.FIXED": "स्थिर", "enum.rateType.FLOATING": "बदलती", "enum.demographic.WOMEN": "महिलाएँ", "enum.demographic.SENIOR": "वरिष्ठ नागरिक",
};

applyDocLang();
