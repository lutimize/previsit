# Previsit

**A sensory forecast for unfamiliar places, and cards you can show instead of explaining.**

Live: https://lutimize.github.io/previsit/

A dentist, a haircut, a blood test, a job interview, the first day in a new class. For many autistic people, people with ADHD and people with sensory processing differences, the hard part of these visits is not the visit itself but not knowing what it will ask of you: which step is loud, when someone will touch you, how long the waiting will last, when you will have to talk. Then, at the hardest moment, you are expected to explain all of this out loud.

Previsit does that preparation with you, step by step, and keeps it on your device.

## What it does

1. **My senses.** Seven channels: sound, light, people nearby, touch, smell and taste, waiting and the unknown, talking. For each you say how often it bothers you (Rarely, Sometimes, Often, Almost always). An *Energy today* setting makes the forecast one level stricter on a low day and one level looser on a good one.
2. **Plan.** Start from a visit (dentist check-up, haircut, blood test, job interview, first day in a new class, airport security, supermarket at a busy time) or a blank plan. Every step says what happens, how long it takes and how much of each channel it has. Every step can be edited, moved and removed.
3. **Forecast.** Each step is compared with your senses and marked **Hot spot** (more than you can take today), **Watch** (right at your limit) or **Calm**. A time strip shows the whole visit at a glance, and the hardest step is named.
4. **What could help.** For every channel that is a hot spot somewhere, Previsit lists things you can **do** (bring ear defenders, book the first slot of the day) and things you can **ask** for ("Please tell me before you touch me, and what you will do."). You tick what you want to try.
5. **Cards.** *About me* (only the sentences you choose; nothing is chosen for you), *My requests* (the Ask items you ticked), quick cards (*I need a break*, *I cannot talk right now*, *Please slow down*) and *Type and show*. Each opens full screen in large text to turn towards the other person, and can be read aloud with the device's own voice for moments when speaking is not possible.
6. **Go mode.** On the day: one step at a time, what is coming, your plan for that step, a waiting timer that shows how long you have waited against the expected time, and one-tap access to the break and no-speech cards. At the end it invites you to adjust the plan so the next forecast is closer to your real experience.

## Accessibility and inclusive design

- Built to WCAG 2.2 AA and checked in a headless browser on every view with axe-core (no violations), in three themes.
- **Never colour alone.** Status is a word plus a shape (diamond, triangle, circle) plus a border style (solid, dashed).
- **Keyboard and screen readers.** Skip link, landmarks, one `h1` per view, focus moves to the new heading on every view change and stays on the control you used when the forecast redraws (for example, after moving a step or changing a load). Radio groups use arrow keys. Changes are announced in a polite live region; the waiting timer is visible but not announced every second.
- **Display settings:** Light, Dim and High contrast themes; four text sizes; wide line and letter spacing; a wide-letter font; a "No movement" switch on top of the system reduced-motion setting.
- **Contrast** of every text and control pair in every theme is computed by `scripts/contrast.mjs` (text 4.5:1, borders and focus 3:1).
- **Reflow:** no sideways scrolling at 375 px or at 320 px with the largest text.
- **Touch targets** are at least 44 px; Go mode buttons are 56 px.
- **Plain language**, short sentences, no time limits, nothing that moves on its own.
- **Autonomy and privacy:** no account, no server, no analytics, no third-party requests (checked in the test). Plans are forgotten when the page closes unless you tick *Keep my plans on this device*; unticking deletes them. Plans can be saved to and opened from a file. Imported files are size-limited and every field is checked and cut to fixed lengths.

Previsit gives practical suggestions only. It is not medical advice and does not diagnose anything.

## Run it

No build step. Any static server works.

```
npm install          # only needed for the checks
npm start            # http://127.0.0.1:5181/
npm test             # unit tests for the forecast and the import check
npm run contrast     # contrast of every colour pair, three themes
npm run check        # headless walk-through, keyboard checks, axe-core, 375/320 px, screenshots in shots/
node scripts/demo.mjs video   # records the silent demo video and gallery images (headless)
```

`npm run check` uses a local Chromium headless shell; pass its path as the second argument or in `CHROME` if it is somewhere else.

## Built with

HTML, CSS and JavaScript (ES modules, no framework), the Web Speech API (`speechSynthesis`) for read-aloud, `<dialog>` for the full-screen cards, localStorage only when the user opts in. Checks: Node.js test runner, Playwright (headless Chromium), axe-core.

AI coding assistance (Claude) was used to write and test the code, which the hackathon rules allow.

## Files

- `index.html`, `styles.css`: shell and design tokens (three themes)
- `src/data.js`: channels, visit templates, supports and card sentences
- `src/logic.js`: the forecast and the import check (pure functions)
- `src/app.js`: the interface
- `test/`, `scripts/`: tests, contrast check, headless check, local server

## License

MIT, see `LICENSE`.
