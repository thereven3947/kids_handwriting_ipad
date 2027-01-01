# Little Letter Practice

A kid-friendly handwriting practice app for iPad and desktop browsers. Children trace letters with numbered stroke-order guides, practice writing on their own in blank boxes, and learn picture words. Works with a finger, mouse or Apple Pencil and can be installed like a native app from Safari.

**▶ Play online for free: https://thereven3947.github.io/kids_handwriting_ipad/**

No sign-up, no ads and no data leaves the device – everything runs in the browser.

## Features

- **English:** letters (A–Z with lowercase) and 371 picture words in 13 groups,
  including school, actions, numbers, feelings, describing words and common reading words
  (for example 🐱 cat, ✏️ pencil, 🏃 run, 3️⃣ three)
- **Chinese:** choose traditional or simplified characters, then practice 52 beginner
  characters or 44 picture words. Guides use ordered stroke medians from
  [Hanzi Writer Data](https://github.com/chanind/hanzi-writer-data), derived from
  [Make Me a Hanzi](https://github.com/skishore/makemeahanzi). Its stroke order
  follows mainland Chinese conventions, which can differ from Taiwan's conventions.
- Chinese modes display bilingual Chinese and English controls and feedback. For words,
  the word-audio button reads the whole word; separate buttons read each character.
- The word banks are curated for beginning readers around first grade; exact vocabulary
  requirements vary by school and region.
- In Words mode, search by word or category. Separate keywords with spaces or commas;
  results include a word when **any** keyword matches. Chinese searches also accept
  either script and English meanings. The dropdown and navigation show matching words.
- Three practice modes:
  - **Trace** – numbered stroke-order tracks (1, 2, 3 …) with direction arrows
  - **Trace + Write** – trace on top, then write the same letters in blank boxes below
  - **Write** – blank boxes only, no tracks
- For characters with many strokes, the full guide remains visible while the arrows
  show one stroke at a time; use the arrow buttons to move between strokes.
- Every word has an emoji picture, a short sentence and a 🔊 button that reads it aloud,
  plus a "Spell it" button (C, A, T… cat)
- Letter sounds (phonics): each letter has buttons for the name and every sound it makes,
  with a picture word and the sound's letters highlighted – e.g. A: 🍎 **a**pple ("app,
  app, apple"), 🎂 c**a**ke ("A"), ⌚ w**a**tch ("ah"), 🛋️ sof**a** ("uh"); vowels and
  C, G, S, Y have more than one sound
- Forgiving judging with a buffer zone (see below), stars for good work, and per-letter
  feedback: correct letters keep a green check, only the ones to redo are cleared.
  In Write mode, failed characters show their tracks for the next attempt.
- Responsive layout: sidebar + big board on iPad landscape and desktop, stacked on iPad
  portrait and phones; ink stays in place when the iPad rotates
- Apple Pencil palm rejection, pencil/eraser tools, colors
- Word list: a grown-up picks up to 200 words for one task; each word gets a ✅ once the
  child writes it well enough (see "Word list" below)
- "For grown-ups" panel: build the word list, show the judging zone, turn auto-check on/off, pick the voice
  and test the sound
- Remembers the last letter/word, mode and settings
- Installable as a web app on iPad via Home Screen

## Word list

1. Open "For grown-ups" and choose Trace, Trace + Write or Write. Tap a category to add all
   its words (tap again to remove them), or ▾ to pick single words. While searching, a
   category covers only the words found. Change the language at the top to mix English and
   Chinese words.
2. Tap **Start**. The list appears above the writing board, for example "3 of 8 done".
3. A word is checked off when it passes in the chosen way (Trace + Write always counts), and
   the next unfinished word opens. Tapping a word on the list opens it directly.

The list and its checkmarks stay on the device, also after a restart, until **Uncheck all**
or **Clear list** is tapped. Nothing is uploaded and no account is needed.

**Share link** puts the words, without checkmarks, in a link for another device. The words
are after the `#`, a part of the address that browsers do not send to the server. Opening a
link replaces the list on that device; opening the same list again keeps its checkmarks.
On iPad, links open in Safari, which keeps its own storage: for the Home Screen app, copy the
link and paste it under "For grown-ups" there.

## How drawings are judged

Each letter box is judged on its own (`scoring.js`):

- **Trace boxes** use a judging buffer around the track (16% of the letter height on each
  side, shown in green when "Show the judging zone" is on). A letter counts when
  - at least **50 %** of the ink is inside the buffer,
  - at least **60 %** of the track is covered, and
  - the shape generally looks like the letter (a point-cloud shape match; stroke order and
    direction do not matter).
- **Write boxes** hide the track. The drawing is compared with the character's shape and
  normalized track, including coverage of each guide stroke. Size, position and small
  tilts can vary, but the letter must not be tiny. English writing is compared with
  other same-case letters; Chinese writing is compared with the other bundled Chinese
  characters using the same shape threshold and relative-match rule. This is not a
  general Chinese handwriting recognizer: unbundled characters are not compared, and
  stroke order and direction are not checked.

The thresholds were tuned with simulated wobbly "child" handwriting (`tests/simulate.js`):
typical tracing passes for every letter, messy tracing still passes ~94 % of the time,
and drawing a different letter is rejected (only near look-alikes such as *c*/*s* can slip by).

## Adding words

Add a line to the right group in `vocabulary.js`:

```js
["duck", "🦆", "The duck says quack."],
```

Words must be 1–6 lowercase letters, except the uppercase pronoun `I`. Use emoji that iPadOS 15 can show (Emoji 13 or older)
so the picture appears on older iPads. Run the tests afterwards – they check that every
word fits on phone, iPad and desktop screens.

## Sound

Chinese words and characters use a Mandarin voice for Taiwan (traditional) or mainland
China (simplified), when available on the device. Select a Mandarin voice under
"For grown-ups" while using Chinese mode, or install one in iPadOS settings if needed.
The English letter-sound buttons remain available in English mode.

Speech uses the device's built-in voices (Web Speech API), so it works offline and needs
no audio files. The app picks an English voice installed on the device (for example
Samantha on iPad, Zira on Windows), even if the device's default voice is another
language; online voices such as Chrome's "Google US English" can still be chosen under
"For grown-ups". Voices spell out strings they don't know letter by letter, so letter
sounds only use real words, letter names and common sounds ("ah", "eh", "uh", "buh"…).
Long vowels say their name ("A, A, cake"); short a and short i use the classic chant
"app, app, apple" and "in, in, insect".

Each pronunciation begins with a short "Listen!" or Chinese "聽！ / 听！" cue so the
audio can start before the target word. All parts are spoken in one go, each as its own
short sentence – "Listen! App! App! Apple!"
(`speech.js`). Measured with Windows voices, this gives every part the same pitch and
loudness with an even pause in between. Commas ("app, app, apple") make the voice add
sentence melody (soft start, loud middle, fading end), and speaking the parts separately
makes the audio stop and restart between them, which many speakers clip.

If you hear nothing:

- open "For grown-ups" → **Test sound**; the button pulses while it is speaking
- check the device volume (on iPad also the silent switch / Control Center)
- choose another voice in the **Voice** list
- some embedded browsers (such as the browser inside VS Code) may not play speech –
  open `http://localhost:8000` in Safari, Chrome or Edge instead

## Links for specific practice

Add options to the address, e.g.

- `?letter=B&mode=write`
- `?word=cat&mode=both`
- `?zone=1` to show the judging zone

## Requirements

- iPad running iPadOS 15 or later with Safari, or any modern desktop browser
- Internet connection for the first loading of the app (optional after installation)

## Installation on iPad

1. Open https://thereven3947.github.io/kids_handwriting_ipad/ in Safari.
2. Tap the Share button.
3. Choose Add to Home Screen.
4. Confirm the name and tap Add.
5. The app will appear on the Home Screen and can be opened like a normal app.

## Hosting

The site is a plain static web app hosted for free on **GitHub Pages** from the `master`
branch (repository root). Every push to `master` updates the website within a minute or two.
It also works on any other static host (Netlify, Cloudflare Pages, …) – just upload the files.

## Run locally on a computer

From the project folder:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Files

- `index.html` – main app screen
- `styles.css` – responsive, child-friendly layout and styling
- `guides.js` – letter stroke tracks (A–Z, a–z), sheet layout and guide drawing
- `scoring.js` – buffer-zone and shape judging
- `vocabulary.js` – picture words, grouped by topic
- `chinese.js` and `chinese-data/` – beginner Chinese vocabulary and bundled stroke data;
  the data's redistribution license is in `chinese-data/ARPHICPL.TXT`
- `locales.js` – bilingual traditional and simplified Chinese interface text
- `phonics.js` – letter sounds with picture words
- `speech.js` – picks an English voice and plays speech reliably
- `tasklist.js` – the grown-up's word list: checkmarks, saving format and share links
- `app.js` – drawing, modes and app behavior
- `manifest.webmanifest` – app installation metadata
- `sw.js` – offline cache support
- `tests/guides.test.js` – checks every letter track and the sheet layouts
- `tests/scoring.test.js` – checks the judging (lenient for real tracing, rejects wrong letters) and the word list
- `tests/phonics.test.js` – checks the letter sounds
- `tests/tasklist.test.js` – checks the word list and its share links
- `tests/simulate.js` – simulated child handwriting used by the tests
- `tests/gallery.html` – visual gallery of all letter guides

## Letter guides

Each letter in `guides.js` is built from lines and arcs on handwriting-paper
units (`0` = top line, `0.5` = midline, `1` = baseline, `1.4` = descender line).
Strokes are listed in teaching order (Zaner-Bloser style) and run in the
direction they should be written; the app numbers them automatically.

## Testing

```bash
node --test "tests/*.test.js"
```

The tests check every letter's track (stroke count, position on the guide
lines, top-down/left-to-right stroke starts, connected shapes), that every
sheet fits on phone, iPad and desktop sizes, and simulate children's tracing and
writing: wobbly but correct drawings pass, while other letters, half-finished
letters, tiny letters and scribbles fail.

To eyeball all guides at once, start the local server and open
`http://localhost:8000/tests/gallery.html`.

## Notes

This is a lightweight PWA (Progressive Web App). It works best when served via HTTPS or localhost. On iPad, the install flow is usually done in Safari, not the App Store.
