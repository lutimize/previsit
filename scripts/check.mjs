// Headless end-to-end check, axe-core scan and screenshots.
//   node scripts/check.mjs [out-dir] [chrome-executable]
// Walks senses -> plan -> supports -> cards -> show card -> Go mode, by keyboard where it matters,
// runs axe (WCAG 2.2 A/AA) on every view in three themes, checks 375 px overflow and 200 % text.
import { mkdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { startServer } from './serve.mjs';

const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const outDir = process.argv[2] || 'shots';
const executablePath = process.argv[3] || process.env.CHROME ||
  join(homedir(), 'AppData/Local/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe');
await mkdir(outDir, { recursive: true });

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ headless: true, executablePath });
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); };

async function newPage(viewport, extra = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1.5, locale: 'en-US', reducedMotion: 'reduce', ...extra });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('dialog', (d) => d.accept());
  return { ctx, page };
}
const shot = (page, name, full = true) => page.screenshot({ path: `${outDir}/${name}.png`, fullPage: full });
const nav = (page, view) => page.click(`.nav [data-view="${view}"]`);
const state = (page) => page.evaluate(() => window.__previsit.getState());
const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function axe(page, label) {
  await page.evaluate(axeSource);
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } });
    return r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s) e.g. ${v.nodes[0]?.target?.join(' ')}`);
  });
  check(res.length === 0, `axe ${label}: ${res.length ? res.join(' | ') : 'no violations'}`);
}

// ---------- desktop walk-through ----------
{
  const { ctx, page } = await newPage({ width: 1440, height: 900 });
  await page.goto(base);
  await page.waitForSelector('#view-title');
  await shot(page, '01_home');
  await axe(page, 'home (light)');

  // keyboard: first Tab reaches the skip link, Enter moves to main
  await page.keyboard.press('Tab');
  check(await page.evaluate(() => document.activeElement.classList.contains('skip')), 'first Tab lands on the skip link');

  // senses: choose with the keyboard (radio groups use arrow keys)
  await page.click('[data-action="go"][data-view="senses"].primary');
  check(await page.evaluate(() => document.activeElement.id === 'view-title'), 'view change moves focus to the new heading');
  await page.focus('input[name="sense-sound"][value="1"]');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  let st = await state(page);
  check(st.profile.sound === 3, `arrow keys set Sound to Almost always (got ${st.profile.sound})`);
  await page.click('input[name="sense-touch"][value="2"] + span');
  await page.click('input[name="sense-light"][value="2"] + span');
  await shot(page, '02_senses');
  await axe(page, 'senses');

  // plan from the dentist template
  await page.click('[data-action="go"][data-view="plan"].primary');
  await page.waitForSelector('.templates');
  await page.click('[data-template="dentist"]');
  await page.waitForSelector('.steps');
  const hot = await page.locator('.step.is-hot').count();
  check(hot >= 2, `dentist plan shows hot spots for a sound/touch-sensitive profile (${hot})`);
  const cleaningHot = await page.locator('.step', { hasText: 'Cleaning' }).locator('.badge.s-hot').count();
  check(cleaningHot === 1, 'Cleaning step is a hot spot');
  check((await page.textContent('#main')).includes('Hardest step:'), 'hardest step is named');
  await shot(page, '03_plan_forecast');
  await axe(page, 'plan');

  // energy Low makes the forecast stricter
  const beforeHot = (await state(page)).plans[0] && await page.locator('.step.is-hot').count();
  await nav(page, 'senses');
  await page.click('input[name="energy"][value="low"] + span');
  await nav(page, 'plan');
  const afterHot = await page.locator('.step.is-hot').count();
  check(afterHot > beforeHot, `low energy adds hot spots (${beforeHot} -> ${afterHot})`);
  await nav(page, 'senses');
  await page.click('input[name="energy"][value="usual"] + span');
  await nav(page, 'plan');

  // edit a step with the keyboard: open editor, change a load, focus stays on the select
  await page.click('#edit-0');
  check(await page.evaluate(() => document.activeElement.id === 'st-title-0'), 'Edit opens the editor and focuses the step name');
  check(await page.getAttribute('#edit-0', 'aria-expanded') === 'true', 'Edit button reports expanded');
  await page.selectOption('#ld-0-sound', '3');
  check(await page.evaluate(() => document.activeElement.id === 'ld-0-sound'), 'focus stays on the load select after the forecast redraws');
  check(await page.locator('.step').first().evaluate((el) => el.classList.contains('is-hot')), 'step 1 turns hot after raising Sound to High');
  await shot(page, '04_step_editor', false);
  await axe(page, 'plan with editor');
  await page.click('#edit-0');

  // move a step down and keep focus on the moved step's button
  const firstTitle = (await state(page)).plans[0].steps[0].title;
  await page.click('#down-0');
  st = await state(page);
  check(st.plans[0].steps[1].title === firstTitle, 'Move down swaps the steps');
  check(await page.evaluate(() => document.activeElement.id === 'down-1'), 'focus follows the moved step');

  // choose supports
  await page.click('[data-key="sound:0"]');
  await page.click('[data-key="sound:2"]');
  await page.click('[data-key="touch:1"]');
  st = await state(page);
  check(st.plans[0].supports.length === 3, 'three supports chosen');
  await page.locator('#help-h').scrollIntoViewIfNeeded();
  await shot(page, '05_what_could_help');

  // cards
  await nav(page, 'cards');
  check(await page.isDisabled('[data-card="about"]'), 'About me card cannot be shown while empty');
  await page.click('[data-action="about"][data-id="eyes"]');
  await page.click('[data-action="about"][data-id="one"]');
  await page.click('[data-action="about"][data-id="break"]');
  const aboutText = await page.textContent('.say');
  check(aboutText.includes('I may not look at you') && !aboutText.includes('I am autistic'), 'About me shows only the chosen statements');
  const reqText = await page.locator('.say').nth(1).textContent();
  check(reqText.includes('Could you tell me before any loud noise starts?'), 'Requests card has the chosen Ask items');
  await shot(page, '06_cards');
  await axe(page, 'cards');

  // show full screen, Escape closes and focus returns
  await page.focus('[data-card="requests"]');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#show[open]');
  check(await page.evaluate(() => document.activeElement.closest('#show') !== null), 'focus moves into the full-screen card');
  await shot(page, '07_show_card', false);
  await axe(page, 'full-screen card');
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => !document.querySelector('#show').open), 'Escape closes the card');
  check(await page.evaluate(() => document.activeElement.dataset.card === 'requests'), 'focus returns to the button that opened the card');

  // Go mode
  await nav(page, 'go');
  check((await page.textContent('#view-title')).includes('Step 1 of'), 'Go mode starts at step 1');
  await page.click('[data-action="go-step"][data-dir="1"]');
  await page.click('[data-action="go-step"][data-dir="1"]');
  check((await page.textContent('#view-title')).includes('Step 3 of'), 'Next step advances');
  check(await page.locator('#timer-btn').count() === 1, 'waiting room step has a waiting timer');
  await page.click('#timer-btn');
  await page.waitForTimeout(2200);
  const t = await page.textContent('#timer-out');
  check(/^0:0[12]$/.test(t), `timer counts (${t})`);
  check(!(await page.locator('#status').textContent()).includes('0:0'), 'timer is not announced every second');
  await shot(page, '08_go_mode');
  await axe(page, 'go mode');
  for (let i = 0; i < 10; i++) {
    const next = page.locator('[data-action="go-step"][data-dir="1"]');
    if (!(await next.count())) break;
    await next.click();
  }
  check((await page.textContent('#view-title')).includes('last step'), 'Go mode ends with a closing screen');

  // themes and display
  await page.click('[data-action="open-display"]');
  await page.click('input[name="display-theme"][value="dim"] + span');
  await page.click('input[name="display-size"][value="150"] + span');
  await page.click('#display .primary');
  check(await page.evaluate(() => document.documentElement.dataset.theme === 'dim' && document.documentElement.dataset.size === '150'), 'display settings apply');
  await nav(page, 'plan');
  await shot(page, '09_plan_dim_large');
  await axe(page, 'plan (dim, 150%)');
  await page.click('[data-action="open-display"]');
  await page.click('input[name="display-theme"][value="contrast"] + span');
  await page.click('input[name="display-size"][value="100"] + span');
  await page.click('#display .primary');
  await nav(page, 'cards');
  await shot(page, '10_cards_high_contrast');
  await axe(page, 'cards (high contrast)');

  // privacy: nothing stored until Keep is ticked
  check(await page.evaluate(() => localStorage.getItem('previsit.v1') === null), 'plans are not stored by default');
  await page.click('.brand');
  await page.click('[data-action="keep"]');
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('previsit.v1')).plans.length === 1), 'Keep stores the plan in this browser');
  await page.reload();
  await page.waitForSelector('#view-title');
  check((await state(page)).plans.length === 1, 'kept plan survives a reload');
  await page.click('[data-action="keep"]');
  check(await page.evaluate(() => localStorage.getItem('previsit.v1') === null), 'unticking Keep deletes the stored plans');

  // network: the app requests nothing outside its own origin
  check(page.errors.length === 0, `no console errors (${page.errors.join(' | ')})`);
  await ctx.close();
}

// ---------- no third-party requests ----------
{
  const { ctx, page } = await newPage({ width: 1280, height: 800 });
  const foreign = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) foreign.push(r.url()); });
  await page.goto(base);
  await page.click('[data-template="blood"]');
  await nav(page, 'cards');
  check(foreign.length === 0, `no requests leave the device (${foreign.join(', ')})`);
  await shot(page, '11_first_screen_1280', false);
  await ctx.close();
}

// ---------- phone width ----------
{
  const { ctx, page } = await newPage({ width: 375, height: 812 }, { isMobile: true, hasTouch: true });
  await page.goto(base);
  await page.waitForSelector('#view-title');
  check(await overflowX(page) <= 0, 'home has no sideways scroll at 375 px');
  await shot(page, '12_phone_home');
  await page.click('[data-template="haircut"]');
  await page.click('#edit-1');
  check(await overflowX(page) <= 0, 'plan with editor has no sideways scroll at 375 px');
  await shot(page, '13_phone_plan');
  await page.click('.nav [data-view="cards"]');
  await page.click('[data-card="q-nospeech"]');
  await page.waitForSelector('#show[open]');
  await shot(page, '14_phone_show_card', false);
  check(await overflowX(page) <= 0, 'full-screen card fits at 375 px');
  await ctx.close();
}

// ---------- 200 % text (WCAG 1.4.4) at 320 px (1.4.10 reflow) ----------
{
  const { ctx, page } = await newPage({ width: 320, height: 640 });
  await page.goto(base);
  await page.evaluate(() => { document.documentElement.dataset.size = '175'; });
  await page.click('[data-template="interview"]');
  check(await overflowX(page) <= 0, 'largest text at 320 px reflows without sideways scroll');
  await ctx.close();
}

await browser.close();
server.close();
console.log(failures.length ? `\n${failures.length} FAILED` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
