// Records the demo video (headless, 1280x720) and gallery screenshots.
//   node scripts/demo.mjs <out-dir> [chrome-executable]
// Captions and the tap highlight are injected by this script only; they are not part of the app.
import { mkdir, readdir, rename } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { startServer } from './serve.mjs';

const outDir = process.argv[2] || 'video';
const executablePath = process.argv[3] || process.env.CHROME ||
  join(homedir(), 'AppData/Local/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe');
await mkdir(join(outDir, 'gallery'), { recursive: true });

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ headless: true, executablePath });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, recordVideo: { dir: outDir, size: { width: 1280, height: 720 } } });
const page = await ctx.newPage();
page.on('dialog', (d) => d.accept());
let shotNo = 0;
const wait = (ms) => page.waitForTimeout(ms);
const gallery = async (name) => { shotNo += 1; await page.evaluate(() => document.querySelector('#demo-cap')?.setAttribute('hidden', '')); await page.screenshot({ path: join(outDir, 'gallery', `${String(shotNo).padStart(2, '0')}_${name}.png`) }); await page.evaluate(() => document.querySelector('#demo-cap')?.removeAttribute('hidden')); };

async function overlay() {
  await page.evaluate(() => {
    if (document.querySelector('#demo-cap')) return;
    const s = document.createElement('style');
    s.textContent = `#demo-cap{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);max-width:1040px;width:calc(100% - 80px);background:rgba(17,17,17,.92);color:#fff;font:500 21px/1.4 "Segoe UI",sans-serif;padding:12px 20px;border-radius:8px;z-index:9999;text-align:center;pointer-events:none}
      #demo-cap[hidden]{display:none}
      .demo-tap{position:fixed;border:3px solid #1F6C9F;border-radius:8px;z-index:9998;pointer-events:none;animation:demotap .7s ease-out forwards}
      @keyframes demotap{from{opacity:1;transform:scale(1.15)}to{opacity:0;transform:scale(1)}}
      #demo-title{position:fixed;inset:0;background:#F7F6F3;color:#2F3437;display:flex;flex-direction:column;justify-content:center;align-items:center;z-index:10000;text-align:center;font-family:"Segoe UI",sans-serif}
      #demo-title h1{font:400 72px/1.1 Georgia,serif;margin:0;letter-spacing:-.02em;max-width:none}
      #demo-title p{font-size:26px;color:#5F5E5A;margin-top:18px;max-width:900px}`;
    document.head.append(s);
    const c = document.createElement('div');
    c.id = 'demo-cap';
    c.setAttribute('aria-hidden', 'true');
    c.hidden = true;
    document.body.append(c);
  });
}
async function cap(text, ms = 3200) {
  await overlay();
  await page.evaluate((t) => { const c = document.querySelector('#demo-cap'); c.textContent = t; c.hidden = !t; }, text);
  if (ms) await wait(ms);
}
async function tap(selector, pause = 700) {
  const loc = page.locator(selector).first();
  await loc.scrollIntoViewIfNeeded();
  const box = await loc.boundingBox();
  if (box) {
    await page.evaluate((b) => {
      const d = document.createElement('div');
      d.className = 'demo-tap';
      Object.assign(d.style, { left: `${b.x - 4}px`, top: `${b.y - 4}px`, width: `${b.width + 8}px`, height: `${b.height + 8}px` });
      document.body.append(d);
      setTimeout(() => d.remove(), 800);
    }, box);
  }
  await wait(350);
  await loc.click();
  await wait(pause);
}
async function title(h, p, ms) {
  await page.evaluate(([a, b]) => {
    const d = document.createElement('div');
    d.id = 'demo-title';
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML = `<h1></h1><p></p>`;
    d.querySelector('h1').textContent = a;
    d.querySelector('p').textContent = b;
    document.body.append(d);
  }, [h, p]);
  await wait(ms);
  await page.evaluate(() => document.querySelector('#demo-title')?.remove());
}
const scrollTo = (sel) => page.locator(sel).first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
const scrollBy = (y) => page.evaluate((v) => window.scrollBy(0, v), y);

await page.goto(base);
await page.waitForSelector('#view-title');
await overlay();
await title('Previsit', 'A sensory forecast for unfamiliar places, and cards you can show instead of explaining.', 3800);

await cap('A dentist, a haircut, a blood test. For many autistic people and people with ADHD, the hard part is not knowing what the visit will ask of your senses.', 5200);
await gallery('home');
await scrollTo('#how-h');
await cap('Previsit breaks a visit into steps and compares each step with what you can take today.', 4000);
await scrollTo('#main');

// senses
await tap('[data-action="go"][data-view="senses"].primary');
await cap('Step 1. Say what is hard for you: seven senses, four levels. There are no right answers.', 1500);
for (const [ch, v] of [['sound', 2], ['light', 1], ['crowd', 1], ['touch', 2], ['smell', 1], ['waiting', 2], ['talk', 1]]) {
  await tap(`input[name="sense-${ch}"][value="${v}"] + span`, 350);
}
await wait(800);
await scrollTo('#main');
await gallery('my_senses');
await wait(600);

// plan
await tap('[data-action="go"][data-view="plan"].primary');
await cap('Step 2. Pick the closest visit. Every step can be edited, moved or removed.', 2600);
await tap('[data-template="dentist"]', 900);
await scrollTo('#fc-h');
await cap('The forecast: each step is calm, watch, or a hot spot. Always a word and a shape, never colour alone.', 5000);
await gallery('forecast');
await scrollBy(330);
await cap('The cleaning is the hardest step: loud, and someone is touching you.', 4200);
await scrollBy(700);
await wait(1500);

// low energy
await cap('Low energy today? Say so, and the forecast becomes one level stricter.', 1600);
await tap('.nav [data-view="senses"]');
await tap('input[name="energy"][value="low"] + span', 900);
await tap('.nav [data-view="plan"]');
await scrollTo('#fc-h');
await wait(2800);
await tap('.nav [data-view="senses"]', 300);
await tap('input[name="energy"][value="usual"] + span', 300);
await tap('.nav [data-view="plan"]', 600);

// edit a step
await scrollTo('#step-h-3');
await cap('Know this dentist is quiet? Change the step and the forecast redraws.', 1200);
await tap('#edit-3', 900);
await gallery('edit_step');
await page.locator('#ld-3-light').scrollIntoViewIfNeeded();
await page.selectOption('#ld-3-light', '1');
await wait(1800);
await tap('#edit-3', 800);

// supports
await scrollTo('#help-h');
await cap('What could help: things you can do, and things you can ask for.', 1500);
for (const k of ['sound:0', 'sound:2', 'touch:1', 'touch:2', 'waiting:2']) await tap(`[data-key="${k}"]`, 450);
await wait(900);
await gallery('what_could_help');

// cards
await tap('[data-action="go"][data-view="cards"].primary');
await cap('Step 3. Cards to show instead of explaining. Nothing is shared unless you choose it.', 1500);
await scrollTo('#am-h');
for (const id of ['autistic', 'eyes', 'one', 'break']) await tap(`[data-action="about"][data-id="${id}"]`, 450);
await scrollTo('#main');
await wait(1500);
await gallery('cards');
await tap('[data-card="requests"]', 300);
await cap('', 0);
await wait(2500);
await gallery('full_screen_requests');
await cap('Full screen, large text, turned towards the other person. Read aloud uses the device voice.', 3800);
await page.keyboard.press('Escape');
await wait(500);
await tap('[data-card="q-nospeech"]', 300);
await cap('For moments when speaking is not possible.', 3200);
await page.keyboard.press('Escape');
await wait(500);
await scrollTo('#type-h');
await cap('Or type anything and show it.', 600);
await page.locator('#type-text').click();
await page.keyboard.type('Could I have the last appointment of the day? It is quieter.', { delay: 35 });
await tap('[data-action="show-typed"]', 2200);
await page.keyboard.press('Escape');
await wait(400);

// go mode
await tap('.nav [data-view="go"]');
await cap('Go mode: on the day, one step at a time, with your plan for that step.', 3200);
await tap('[data-action="go-step"][data-dir="1"]', 900);
await tap('[data-action="go-step"][data-dir="1"]', 900);
await tap('#timer-btn', 300);
await page.locator('#timer-out').evaluate((el) => el.scrollIntoView({ block: 'center' }));
await cap('Waiting with no idea how long? The timer shows how long you have waited against the expected time.', 4800);
await gallery('go_mode');
await tap('[data-action="go-step"][data-dir="1"]', 900);
await tap('[data-card="q-break"]', 300);
await cap('One tap to the break card.', 2600);
await page.keyboard.press('Escape');
await wait(400);

// display
await tap('[data-action="open-display"]', 600);
await cap('Display: light, dim or high contrast, four text sizes, wider spacing, a wide-letter font, no movement.', 1200);
await tap('input[name="display-theme"][value="contrast"] + span', 400);
await tap('input[name="display-size"][value="125"] + span', 400);
await tap('input[name="display-spacing"][value="wide"] + span', 900);
await tap('#display .primary', 600);
await tap('.nav [data-view="plan"]', 600);
await scrollTo('#fc-h');
await wait(2600);
await gallery('high_contrast_large_text');
await tap('[data-action="open-display"]', 300);
await tap('input[name="display-theme"][value="light"] + span', 200);
await tap('input[name="display-size"][value="100"] + span', 200);
await tap('input[name="display-spacing"][value="normal"] + span', 200);
await tap('#display .primary', 400);

// privacy and close
await tap('.brand', 500);
await scrollTo('#priv-h');
await cap('No account, no server, no tracking. Nothing leaves your device. Keeping plans is your choice.', 4800);
await gallery('privacy');
await cap('', 0);
await title('Previsit', 'lutimize.github.io/previsit · built for Hack4Service: AccessHack', 3600);

const video = page.video();
await ctx.close();
const path = await video.path();
await rename(path, join(outDir, 'previsit_demo.webm'));
await browser.close();
server.close();
console.log('done', (await readdir(join(outDir, 'gallery'))).length, 'gallery images');
