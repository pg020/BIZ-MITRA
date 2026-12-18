# BIZ MITRA v11: a voice guide that explains everything

Built on v10 (see `UPGRADE_NOTES_v10.md`).

## Deploying

**Frontend only.** The backend is the same as v10, with no SQL or settings changes. Redeploy the `frontend` folder.

## 1. "Speak to fill" is gone

The "Speak to fill" strip is removed from all 11 pages and popups that had it. The small "Speak" buttons under the dashboard description and the supplier note are also gone. Every box now has its own mic (below), so these were duplicates.

## 2. Why the site did not explain things by itself, and what changed

There were three reasons:

1. The guide stayed silent whenever the mic was open, and since v10 the mic stays open.
2. Browsers block speech until the first tap on a page, so the first page after opening the site was silent with no hint.
3. A box's tip was spoken only once per session, and only for 13 boxes.

Now:

- **Pages explain themselves, part by part.** On a page's first visit the guided tour reads each highlighted part aloud. It moves to the next part by itself when it finishes speaking, then asks: "What would you like to do now? Tell me, or tap a box to start." Pages without a tour say what the page is for and then ask the same question. The "?" button replays a tour.
- **Before the first tap**, a small note says "Tap anywhere to hear the voice guide". On that tap, the waiting words are spoken.
- **With the gold mic on**, the guide pauses listening while it talks, then listens again. One tap on the gold mic turns everything off.

## 3. Every answer box explains itself and has its own mic

- **Tap any box.** Its question is read out with what to write. For lists of up to 8 choices the choices are read too. It also says whether the box must be filled, then: "Type your answer, or tap the mic in the box and say it." The same text shows as a tip under the box, with a speaker button to hear it again.
- **A small mic appears inside the box you are on.** Move to another box and the mic moves with you: the old one goes away (and stops, if it was listening), and the new box is explained.
- **Box mic, gold mic off:** it listens for one answer, writes it in that box, says "Filled in: …", and switches off.
- **Gold mic on:** after a box is explained, what you say goes straight into that box, with no AI and no waiting. Then the next empty box opens and is explained, and so on. After the last box it says "Check your answers, then press …" and points at the button. **It never presses Submit or Create**, as before.
- **What it understands:**
  - **Numbers:** "50 thousand" → 50000, "2 lakh 50 thousand" → 250000, "15 हज़ार" → 15000, and digits in every Indian script. The words thousand, lakh and crore are understood in all 13 languages.
  - **Lists:** the name of a choice, or its number ("2" = the second choice).
  - **Email boxes:** "at" and "dot".
- **Typing wins:** start typing in a box and the guide stops talking, and the gold mic stops writing into that box. After that, what you say is treated as a command again, as before.
- **Left out:** password, OTP and secret boxes get no explanation and no mic, and the chat boxes keep their own mic.
- **Voice help off:** the "Turn off voice help" link stops the talking. The tips and box mics stay.

## 4. Other fixes found while testing

- Moving to the next box no longer switches the gold mic off.
- A stopped listener could still report "finished". That counted as an extra turn and put answers one box late. It no longer can.
- The texts that still said "six months" now say "1, 3, 6 or 12 months" (landing page, forecast title, tour), in all 13 languages.
- On phones, the "Simplified explanation (not AI)" label on the Loans page made the page too wide in Tamil, and long scheme names were squeezed in Kannada and Malayalam. Both now wrap.

## Text

The new and changed text is in `js/i18n-v11.js`: 21 texts, each in all 13 languages.

## Checked

In a browser, with a pretend microphone, pretend voices, and stand-in AI and Maps:

- The New project popup filled completely by voice: name → type of business → idea → town → money ("50 thousand") → stage, each box explained first, all answers in the right boxes, ending by pointing at "Create project" without pressing it.
- The box mic for one answer.
- Typing wins over the mic.
- The dashboard tour reading all 11 parts by itself, then asking what to do.
- The "tap to hear" note before the first tap.
- Voice navigation.
- 93 boxes on 8 pages in English, Tamil and Urdu on a phone: the mic always inside its box (on the left in Urdu), and the tip always on screen.
- All 13 languages on a phone with no overflow, missing text or script errors.

## Not checked here

- A real microphone and real voices. The test browser blocks the mic.
- How well a phone's speech recognition hears names and numbers in each language. This differs by phone and browser.
