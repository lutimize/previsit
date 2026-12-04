// Previsit UI. Plain DOM, one render function per view, one delegated click/change handler.
import { CHANNELS, LOADS, SENSITIVITY, ENERGY, TEMPLATES, ABOUT_ME, QUICK_CARDS } from './data.js';
import {
  STATUS, planForecast, supportsFor, supportByKey, formatMinutes, planFromTemplate, blankStep,
  cleanState, aboutMeLines, requestLines, todoLines, stepForecast,
} from './logic.js';

const STORE_KEY = 'previsit.v1';
const KEEP_KEY = 'previsit.keep';
const DISPLAY_KEY = 'previsit.display';
const channelName = Object.fromEntries(CHANNELS.map((c) => [c.id, c.name]));

// ---------- state ----------
const ui = { view: 'home', planId: null, openStep: null, goIndex: 0, timer: null, timerStart: 0, showText: '' };
let keep = false;
let state = cleanState({});

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeStorage(key, value) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); return true; } catch { return false; }
}
function load() {
  keep = readStorage(KEEP_KEY) === '1';
  if (keep) {
    try { state = cleanState(JSON.parse(readStorage(STORE_KEY) || '{}')); } catch { state = cleanState({}); }
  }
  ui.planId = state.plans[0]?.id || null;
}
function save() {
  if (keep) writeStorage(STORE_KEY, JSON.stringify(state));
}
const currentPlan = () => state.plans.find((p) => p.id === ui.planId) || null;
const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const main = () => $('#main');

function announce(msg) {
  const el = $('#status');
  el.textContent = '';
  setTimeout(() => { el.textContent = msg; }, 60);
}

const ICON = {
  calm: '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  watch: '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M6 1.2 11 10.5H1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  hot: '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M6 .8 11.2 6 6 11.2.8 6z" fill="currentColor"/></svg>',
};
const STATUS_WORD = { calm: 'Calm', watch: 'Watch', hot: 'Hot spot' };
const badge = (status) => `<span class="badge s-${status}">${ICON[status]}${STATUS_WORD[status]}</span>`;

// ---------- display settings ----------
const DISPLAY_DEFAULTS = { theme: 'light', size: '100', spacing: 'normal', font: 'standard', motion: 'system' };
const DISPLAY_FIELDS = [
  { id: 'theme', name: 'Colours', options: [['light', 'Light'], ['dim', 'Dim'], ['contrast', 'High contrast']] },
  { id: 'size', name: 'Text size', options: [['100', 'Normal'], ['125', 'Large'], ['150', 'Larger'], ['175', 'Largest']] },
  { id: 'spacing', name: 'Line and letter spacing', options: [['normal', 'Normal'], ['wide', 'Wide']] },
  { id: 'font', name: 'Font', options: [['standard', 'Standard'], ['readable', 'Wide letters (Verdana)']] },
  { id: 'motion', name: 'Movement', options: [['system', 'Follow my device'], ['reduce', 'No movement']] },
];
let display = { ...DISPLAY_DEFAULTS };
function loadDisplay() {
  try { display = { ...DISPLAY_DEFAULTS, ...JSON.parse(readStorage(DISPLAY_KEY) || '{}') }; } catch { display = { ...DISPLAY_DEFAULTS }; }
  for (const f of DISPLAY_FIELDS) if (!f.options.some(([v]) => v === display[f.id])) display[f.id] = DISPLAY_DEFAULTS[f.id];
  applyDisplay();
}
function applyDisplay() {
  const h = document.documentElement;
  for (const f of DISPLAY_FIELDS) h.dataset[f.id] = display[f.id];
}
function renderDisplayFields() {
  $('#display-fields').innerHTML = DISPLAY_FIELDS.map((f) => `
    <fieldset class="field">
      <legend>${f.name}</legend>
      <div class="choice">${f.options.map(([v, label]) => `
        <label><input type="radio" name="display-${f.id}" value="${v}" data-display="${f.id}" ${display[f.id] === v ? 'checked' : ''}><span>${label}</span></label>`).join('')}
      </div>
    </fieldset>`).join('');
}

// ---------- render ----------
function render(opts = {}) {
  stopTimer();
  const views = { home: viewHome, senses: viewSenses, plan: viewPlan, cards: viewCards, go: viewGo };
  main().innerHTML = `<div class="wrap">${(views[ui.view] || viewHome)()}</div>`;
  for (const b of document.querySelectorAll('.nav button')) {
    if (b.dataset.view === ui.view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  document.title = `${titleFor(ui.view)} · Previsit`;
  if (ui.view === 'go') startTimerIfNeeded();
  if (opts.focus) {
    const el = $(opts.focus);
    if (el) el.focus();
  } else if (opts.newView) {
    const h = $('#view-title');
    if (h) h.focus();
  }
}
function titleFor(view) {
  return { home: 'Plan around your senses', senses: 'My senses', plan: currentPlan()?.title || 'Plan', cards: 'Cards', go: 'Go mode' }[view] || 'Previsit';
}
function goTo(view, focus) {
  ui.view = view;
  ui.openStep = null;
  if (view === 'go') ui.goIndex = 0;
  render(focus ? { focus } : { newView: true });
  window.scrollTo(0, 0);
}

function viewHome() {
  const tpls = TEMPLATES.map((t, i) => `
    <li class="reveal" style="--i:${i}"><button type="button" class="tpl" data-action="new-plan" data-template="${t.id}">
      <strong>${esc(t.title)}</strong><span>${t.steps.length} steps · ${esc(t.place)}</span>
    </button></li>`).join('');
  const saved = state.plans.length ? `
    <section class="section" aria-labelledby="saved-h">
      <h2 id="saved-h">Your plans</h2>
      <ul class="saved">${state.plans.map((p) => `
        <li><span><strong>${esc(p.title)}</strong> <span class="muted">· ${p.steps.length} steps</span></span>
          <span class="row" style="margin:0">
            <button type="button" class="ghost small" data-action="open-plan" data-plan="${esc(p.id)}">Open<span class="sr-only"> ${esc(p.title)}</span></button>
            <button type="button" class="link danger" data-action="delete-plan" data-plan="${esc(p.id)}">Delete<span class="sr-only"> ${esc(p.title)}</span></button>
          </span></li>`).join('')}
      </ul>
    </section>` : '';
  return `
    <p class="kicker">Previsit</p>
    <h1 id="view-title" tabindex="-1">Know what a place will ask of your senses, before you go.</h1>
    <p class="lead">A dentist, a haircut, a blood test, a first class. Previsit breaks the visit into steps, compares each step with what your senses can take today, and shows where it may get too much. Then it helps you prepare: things you can do, things you can ask for, and cards you can show instead of explaining out loud.</p>
    <div class="row">
      <button type="button" class="primary" data-action="go" data-view="senses">Start with my senses</button>
      <button type="button" class="ghost" data-action="go" data-view="cards">Show a card now</button>
    </div>

    <section class="section" aria-labelledby="how-h">
      <h2 id="how-h">How it works</h2>
      <ol class="grid g3" style="list-style:none;padding:0">
        <li class="card reveal" style="--i:0"><p class="kicker">1 · My senses</p><h3>Say what is hard for you</h3><p class="muted">Sound, light, people nearby, touch, smell, waiting and talking. Change it any day: low energy makes everything one level harder.</p></li>
        <li class="card reveal" style="--i:1"><p class="kicker">2 · Plan</p><h3>See the hot spots</h3><p class="muted">Each step gets a forecast: calm, watch or hot spot. You choose what could help at the hot spots.</p></li>
        <li class="card reveal" style="--i:2"><p class="kicker">3 · Cards and Go mode</p><h3>Show, do not explain</h3><p class="muted">Full-screen cards to show staff, read aloud if you cannot speak, and one step at a time on the day.</p></li>
      </ol>
    </section>

    <section class="section" aria-labelledby="tpl-h">
      <h2 id="tpl-h">Start a plan</h2>
      <p class="muted">Pick the closest visit. You can change every step, add steps and remove them.</p>
      <ul class="templates">${tpls}
        <li class="reveal" style="--i:${TEMPLATES.length}"><button type="button" class="tpl" data-action="new-plan" data-template=""><strong>Blank plan</strong><span>Write your own steps</span></button></li>
      </ul>
    </section>
    ${saved}
    ${privacyBlock()}`;
}

function privacyBlock() {
  return `
    <section class="section card" aria-labelledby="priv-h">
      <h2 id="priv-h">Your data stays here</h2>
      <p class="muted">Previsit has no account and no server. What you type is not sent anywhere. By default it is forgotten when you close the page.</p>
      <label class="check"><input type="checkbox" data-action="keep" ${keep ? 'checked' : ''}> <span><strong>Keep my plans on this device</strong><br><span class="muted">Saved in this browser only. Turn off to delete them.</span></span></label>
      <div class="row">
        <button type="button" class="ghost small" data-action="export">Save to a file</button>
        <button type="button" class="ghost small" data-action="import-open">Open a file</button>
        <input type="file" id="import-file" accept="application/json,.json" hidden data-action="import" aria-label="Previsit file to open">
      </div>
    </section>`;
}

function viewSenses() {
  const senses = CHANNELS.map((c) => `
    <fieldset class="sense">
      <legend>${esc(c.name)}</legend>
      <p class="field-hint" id="hint-${c.id}">${esc(c.hint)}. How often does this bother you?</p>
      <div class="choice" aria-describedby="hint-${c.id}">${SENSITIVITY.map((label, v) => `
        <label><input type="radio" name="sense-${c.id}" value="${v}" data-action="sense" data-channel="${c.id}" ${state.profile[c.id] === v ? 'checked' : ''}><span>${label}</span></label>`).join('')}
      </div>
    </fieldset>`).join('');
  const energy = `
    <fieldset class="sense">
      <legend>Energy today</legend>
      <p class="field-hint" id="hint-energy">Tired, unwell or after a hard day? Set it to Low and the forecast becomes stricter.</p>
      <div class="choice" aria-describedby="hint-energy">${ENERGY.map((e) => `
        <label><input type="radio" name="energy" value="${e.id}" data-action="energy" ${state.energy === e.id ? 'checked' : ''}><span>${e.name}</span></label>`).join('')}
      </div>
    </fieldset>`;
  return `
    <div class="narrow">
      <p class="kicker">Step 1 of 3</p>
      <h1 id="view-title" tabindex="-1">My senses</h1>
      <p class="lead">There are no right answers. This only sets where the forecast draws the line for you.</p>
      <div class="section" style="margin-top:2rem">${energy}${senses}</div>
      <div class="row">
        <button type="button" class="primary" data-action="go" data-view="plan">Next: my plan</button>
      </div>
    </div>`;
}

function chooserPrompt(what) {
  return `
    <div class="narrow">
      <h1 id="view-title" tabindex="-1">${what}</h1>
      <p class="lead">You do not have a plan yet. Start from one of these visits.</p>
      <ul class="templates">${TEMPLATES.map((t) => `<li><button type="button" class="tpl" data-action="new-plan" data-template="${t.id}"><strong>${esc(t.title)}</strong><span>${t.steps.length} steps</span></button></li>`).join('')}
        <li><button type="button" class="tpl" data-action="new-plan" data-template=""><strong>Blank plan</strong><span>Write your own steps</span></button></li>
      </ul>
    </div>`;
}

function stepHtml(s, n, total) {
  const p = s.step;
  const chips = s.channels.filter((c) => c.load > 0).map((c) => {
    const over = c.status === STATUS.hot ? '<span class="sr-only">, above your limit today</span>' : c.status === STATUS.watch ? '<span class="sr-only">, at your limit</span>' : '';
    const cls = c.status === STATUS.calm ? '' : ` s-${c.status}`;
    const icon = c.status === STATUS.calm ? '' : ICON[c.status];
    return `<li class="chip${cls}">${icon}${esc(channelName[c.id])}: ${LOADS[c.load]}${over}</li>`;
  }).join('');
  const open = ui.openStep === n;
  const editor = open ? `
    <div class="editor" id="editor-${n}">
      <div class="field"><label for="st-title-${n}">Step name</label><input type="text" id="st-title-${n}" maxlength="80" value="${esc(p.title)}" data-action="step-field" data-step="${n}" data-field="title"></div>
      <div class="field"><label for="st-what-${n}">What happens</label><textarea id="st-what-${n}" maxlength="400" data-action="step-field" data-step="${n}" data-field="what">${esc(p.what)}</textarea></div>
      <div class="field" style="max-width:12rem"><label for="st-min-${n}">Minutes</label><input type="number" id="st-min-${n}" min="0" max="600" inputmode="numeric" value="${p.minutes}" data-action="step-field" data-step="${n}" data-field="minutes"></div>
      <p class="label" style="margin-top:1.25rem">How much of each does this step have?</p>
      <div class="loads">${CHANNELS.map((c) => `
        <div><label for="ld-${n}-${c.id}">${esc(c.name)}</label>
          <select id="ld-${n}-${c.id}" data-action="step-load" data-step="${n}" data-channel="${c.id}">${LOADS.map((l, v) => `<option value="${v}" ${p.load[c.id] === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}
      </div>
    </div>` : '';
  return `
    <li class="step is-${s.status}" aria-labelledby="step-h-${n}">
      <div class="step-head">
        <h3 id="step-h-${n}">${esc(p.title)}</h3>
        <span class="row" style="margin:0">${badge(s.status)} <span class="step-meta">about ${formatMinutes(p.minutes)}</span></span>
      </div>
      ${p.what ? `<p class="muted">${esc(p.what)}</p>` : ''}
      ${chips ? `<ul class="chips" aria-label="What this step has">${chips}</ul>` : '<p class="muted">Nothing set yet.</p>'}
      <div class="step-tools">
        <button type="button" class="ghost small" id="edit-${n}" data-action="toggle-step" data-step="${n}" aria-expanded="${open}" aria-controls="editor-${n}">${open ? 'Close editor' : 'Edit'}<span class="sr-only"> step ${n + 1}, ${esc(p.title)}</span></button>
        <button type="button" class="ghost small" id="up-${n}" data-action="move" data-step="${n}" data-dir="-1" ${n === 0 ? 'disabled' : ''}>Move up<span class="sr-only"> ${esc(p.title)}</span></button>
        <button type="button" class="ghost small" id="down-${n}" data-action="move" data-step="${n}" data-dir="1" ${n === total - 1 ? 'disabled' : ''}>Move down<span class="sr-only"> ${esc(p.title)}</span></button>
        <button type="button" class="link danger" data-action="remove-step" data-step="${n}">Remove<span class="sr-only"> ${esc(p.title)}</span></button>
      </div>
      ${editor}
    </li>`;
}

function viewPlan() {
  const plan = currentPlan();
  if (!plan) return chooserPrompt('Plan');
  const f = planForecast(plan, state.profile, state.energy);
  const help = supportsFor(f);
  const chosen = new Set(plan.supports);
  const energyNote = state.energy === 'low' ? ' Energy is set to Low, so the forecast is one level stricter.' : state.energy === 'good' ? ' Energy is set to Good, so the forecast is one level looser.' : '';
  const helpHtml = help.length ? help.map((h) => `
    <fieldset class="help-group">
      <legend>${esc(channelName[h.channel])} <span class="muted" style="font-weight:400">· hot spot in ${h.steps.map((i) => `step ${i + 1}`).join(', ')}</span></legend>
      <ul class="checklist">${h.supports.map((s) => `
        <li><label class="check"><input type="checkbox" data-action="support" data-key="${s.key}" ${chosen.has(s.key) ? 'checked' : ''}>
          <span><span class="tag tag-${s.kind}">${s.kind === 'ask' ? 'Ask' : 'Do'}</span>${esc(s.text)}</span></label></li>`).join('')}
      </ul>
    </fieldset>`).join('') : '<p class="muted">No hot spots with your current senses. You can still make cards.</p>';
  return `
    <p class="kicker">Step 2 of 3 · Plan</p>
    <h1 id="view-title" tabindex="-1">${esc(plan.title)}</h1>
    <div class="grid g2 no-print" style="max-width:46rem">
      <div class="field"><label for="plan-title">Name of the visit</label><input type="text" id="plan-title" maxlength="80" value="${esc(plan.title)}" data-action="plan-field" data-field="title"></div>
      <div class="field"><label for="plan-place">Place</label><input type="text" id="plan-place" maxlength="80" value="${esc(plan.place)}" data-action="plan-field" data-field="place"></div>
    </div>

    <section class="section" aria-labelledby="fc-h" style="margin-top:2.5rem">
      <h2 id="fc-h">Forecast</h2>
      <p class="muted">Compared with <button type="button" class="link" style="padding:0;min-height:0" data-action="go" data-view="senses">your senses</button>.${energyNote}</p>
      <div class="grid summary">
        <div class="card"><span class="muted">Steps</span><span class="num">${f.steps.length}</span></div>
        <div class="card"><span class="muted">About</span><span class="num">${formatMinutes(f.minutes)}</span></div>
        <div class="card s-hot" style="border-color:currentColor"><span>${ICON.hot} Hot spots</span><span class="num">${f.hot}</span></div>
        <div class="card s-watch" style="border-color:currentColor"><span>${ICON.watch} Watch</span><span class="num">${f.watch}</span></div>
      </div>
      <ol class="timeline" aria-label="Steps in time order, width shows how long each takes">${f.steps.map((s) => `<li class="t-${s.status}" style="--m:${Math.max(1, s.step.minutes)}"><span aria-hidden="true">${s.index + 1}</span><span class="sr-only">Step ${s.index + 1}, ${esc(s.step.title)}, ${formatMinutes(s.step.minutes)}, ${STATUS_WORD[s.status]}</span></li>`).join('')}</ol>
      <div class="timeline-cap" aria-hidden="true"><span>Start</span><span>${formatMinutes(f.minutes)}</span></div>
      ${f.peak ? `<p style="margin-top:1rem"><strong>Hardest step:</strong> ${f.peak.index + 1}. ${esc(f.peak.step.title)} (${f.peak.hot.map((id) => channelName[id]).join(', ')}).</p>` : ''}
      <ul class="legend" aria-label="What the marks mean">
        <li>${badge('hot')} more than you can take today</li>
        <li>${badge('watch')} right at your limit</li>
        <li>${badge('calm')} within your limit</li>
      </ul>
      <ol class="steps">${f.steps.map((s, n) => stepHtml(s, n, f.steps.length)).join('')}</ol>
      <div class="row no-print"><button type="button" class="ghost" data-action="add-step">Add a step</button></div>
    </section>

    <section class="section" aria-labelledby="help-h">
      <h2 id="help-h">What could help</h2>
      <p class="muted">Tick what you want to try. <span class="tag tag-ask">Ask</span> items go on your Requests card. <span class="tag tag-do">Do</span> items go on your checklist.</p>
      <div class="help">${helpHtml}</div>
    </section>

    <div class="row no-print section" style="margin-top:2.5rem">
      <button type="button" class="primary" data-action="go" data-view="cards">Next: my cards</button>
      <button type="button" class="ghost" data-action="go" data-view="go">Start Go mode</button>
      <button type="button" class="ghost" data-action="print">Print this plan</button>
    </div>
    ${printCards(plan)}`;
}

function printCards(plan) {
  const about = aboutMeLines(state, ABOUT_ME);
  const asks = requestLines(plan);
  const todo = todoLines(plan);
  return `
    <section class="print-only section" aria-hidden="true">
      <h2>To bring and to do</h2>${todo.length ? `<ul>${todo.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p>Nothing chosen.</p>'}
      <h2>About me</h2>${about.length ? about.map((t) => `<p>${esc(t)}</p>`).join('') : '<p>Nothing chosen.</p>'}
      <h2>My requests</h2>${asks.length ? asks.map((t) => `<p>${esc(t)}</p>`).join('') : '<p>Nothing chosen.</p>'}
    </section>`;
}

function sayCard(id, kicker, title, lines, emptyText) {
  return `
    <article class="say" aria-labelledby="${id}-h">
      <p class="kicker">${kicker}</p>
      <h3 id="${id}-h">${esc(title)}</h3>
      <div class="say-text">${lines.length ? lines.map((l) => `<p>${esc(l)}</p>`).join('') : `<p class="empty">${esc(emptyText)}</p>`}</div>
      <div class="row"><button type="button" class="primary" data-action="show" data-card="${id}" ${lines.length ? '' : 'disabled'}>Show full screen<span class="sr-only">: ${esc(title)}</span></button></div>
    </article>`;
}

function viewCards() {
  const plan = currentPlan();
  const about = aboutMeLines(state, ABOUT_ME);
  const asks = requestLines(plan);
  const chosen = new Set(state.aboutMe);
  return `
    <p class="kicker">Step 3 of 3 · Cards</p>
    <h1 id="view-title" tabindex="-1">Cards to show instead of explaining</h1>
    <p class="lead">Open a card full screen and turn your phone to the person. Read aloud speaks it with your device's voice.</p>

    <h2 class="section" style="margin-top:2.5rem">Your cards</h2>
    <div class="grid g2">
      ${sayCard('about', 'About me', 'About me', about, 'Choose what you want to share below.')}
      ${sayCard('requests', plan ? esc(plan.title) : 'Requests', 'My requests', asks, plan ? 'Tick Ask items in your plan under What could help.' : 'Make a plan first, then tick Ask items under What could help.')}
    </div>

    <section class="section" aria-labelledby="qc-h">
      <h2 id="qc-h">Quick cards</h2>
      <div class="grid g3">${QUICK_CARDS.map((q) => sayCard(`q-${q.id}`, 'Quick card', q.title, [q.text], '')).join('')}</div>
    </section>

    <section class="section" aria-labelledby="type-h">
      <h2 id="type-h">Type and show</h2>
      <div class="field" style="max-width:46rem"><label for="type-text">Write anything, then show it large</label><textarea id="type-text" maxlength="400"></textarea></div>
      <div class="row"><button type="button" class="primary" data-action="show-typed">Show what I typed</button></div>
    </section>

    <section class="section" aria-labelledby="am-h">
      <h2 id="am-h">Choose what goes on About me</h2>
      <p class="muted">Nothing is chosen for you. Share only what you want to.</p>
      <ul class="checklist" style="max-width:46rem">${ABOUT_ME.map((s) => `
        <li><label class="check"><input type="checkbox" data-action="about" data-id="${s.id}" ${chosen.has(s.id) ? 'checked' : ''}> <span>${esc(s.text)}</span></label></li>`).join('')}
      </ul>
      <div class="field" style="max-width:46rem"><label for="about-custom">Your own sentence</label><input type="text" id="about-custom" maxlength="200" value="${esc(state.aboutCustom)}" data-action="about-custom"></div>
    </section>`;
}

function viewGo() {
  const plan = currentPlan();
  if (!plan) return chooserPrompt('Go mode');
  const total = plan.steps.length;
  if (!total) return `<div class="go"><h1 id="view-title" tabindex="-1">Go mode</h1><p class="lead">This plan has no steps yet.</p></div>`;
  if (ui.goIndex >= total) {
    return `
      <div class="go">
        <p class="kicker">${esc(plan.title)}</p>
        <h1 id="view-title" tabindex="-1">That was the last step.</h1>
        <p class="lead">You got through the plan. If something was harder or easier than the forecast, change that step now so the next plan is closer to the truth.</p>
        <div class="row"><button type="button" class="primary" data-action="go" data-view="plan">Adjust the plan</button><button type="button" class="ghost" data-action="go-restart">Start again</button></div>
      </div>`;
  }
  const step = plan.steps[ui.goIndex];
  const f = stepForecast(step, state.profile, state.energy);
  const chosen = plan.supports.map(supportByKey).filter((s) => s && f.hot.concat(f.watch).includes(s.channel));
  const waits = step.load.waiting >= 2;
  return `
    <div class="go">
      <p class="kicker">${esc(plan.title)}</p>
      <h1 id="view-title" tabindex="-1">Step ${ui.goIndex + 1} of ${total}</h1>
      <ol class="progress" aria-hidden="true">${plan.steps.map((_, i) => `<li class="${i < ui.goIndex ? 'done' : i === ui.goIndex ? 'now' : ''}"></li>`).join('')}</ol>
      <div class="go-step">
        ${badge(f.status)}
        <h2 class="go-title">${esc(step.title)}</h2>
        ${step.what ? `<p class="go-what">${esc(step.what)}</p>` : ''}
        <p class="muted">About ${formatMinutes(step.minutes)}.${f.hot.length ? ` Hot spot for ${f.hot.map((id) => channelName[id].toLowerCase()).join(', ')}.` : ''}</p>
        ${chosen.length ? `<h3 style="margin-top:1.5rem">Your plan for this step</h3><ul>${chosen.map((s) => `<li>${s.kind === 'ask' ? 'Ask: ' : ''}${esc(s.text)}</li>`).join('')}</ul>` : ''}
        ${waits ? `
          <div class="card" style="margin-top:1.5rem">
            <p class="muted" style="margin:0">Waiting timer. Expected about ${formatMinutes(step.minutes)}.</p>
            <p class="timer" style="margin:.5rem 0 0"><span id="timer-out">0:00</span> <span class="sr-only">minutes and seconds waited</span></p>
            <div class="row"><button type="button" class="ghost small" data-action="timer" id="timer-btn">${ui.timer ? 'Stop timer' : 'Start timer'}</button></div>
          </div>` : ''}
      </div>
      <div class="row" style="margin-top:2rem">
        <button type="button" class="ghost big" data-action="go-step" data-dir="-1" ${ui.goIndex === 0 ? 'disabled' : ''}>Previous</button>
        <button type="button" class="primary big" data-action="go-step" data-dir="1">${ui.goIndex === total - 1 ? 'Finish' : 'Next step'}</button>
      </div>
      <div class="row">
        <button type="button" class="ghost" data-action="show" data-card="q-break">I need a break</button>
        <button type="button" class="ghost" data-action="show" data-card="q-nospeech">I cannot talk right now</button>
        <button type="button" class="ghost" data-action="show" data-card="requests">My requests</button>
      </div>
    </div>`;
}

// ---------- waiting timer (shown, never announced every second) ----------
function startTimerIfNeeded() {
  if (!ui.timerStart) return;
  tick();
  ui.timer = setInterval(tick, 1000);
}
function tick() {
  const out = $('#timer-out');
  if (!out) return;
  const s = Math.floor((Date.now() - ui.timerStart) / 1000);
  out.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function stopTimer() {
  if (ui.timer) clearInterval(ui.timer);
  ui.timer = null;
}

// ---------- show dialog ----------
function cardLines(id) {
  const plan = currentPlan();
  if (id === 'about') return { title: 'About me', lines: aboutMeLines(state, ABOUT_ME) };
  if (id === 'requests') return { title: 'My requests', lines: requestLines(plan) };
  const q = QUICK_CARDS.find((c) => `q-${c.id}` === id);
  return q ? { title: q.title, lines: [q.text] } : { title: 'Card', lines: [] };
}
let returnFocus = null;
function openShow(title, lines) {
  if (!lines.length) { announce('This card is empty.'); return; }
  returnFocus = document.activeElement;
  $('#show-title').textContent = title;
  $('#show-text').innerHTML = lines.map((l) => `<p>${esc(l)}</p>`).join('');
  ui.showText = lines.join(' ');
  $('#speak-btn').hidden = !('speechSynthesis' in window);
  $('#show').showModal();
  $('#show .primary').focus();
}
function closeShow() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const d = $('#show');
  if (d.open) d.close();
}

// ---------- actions ----------
function mutatePlan(fn) {
  const plan = currentPlan();
  if (!plan) return null;
  fn(plan);
  save();
  return plan;
}

function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const a = el.dataset.action;
  const n = Number(el.dataset.step);
  switch (a) {
    case 'go': goTo(el.dataset.view); break;
    case 'new-plan': {
      const id = newId();
      const plan = el.dataset.template ? planFromTemplate(el.dataset.template, id) : { id, title: 'My visit', place: '', template: '', steps: [blankStep()], supports: [] };
      state.plans.unshift(plan);
      ui.planId = id;
      save();
      goTo('plan');
      announce(`Plan started: ${plan.title}.`);
      break;
    }
    case 'open-plan': ui.planId = el.dataset.plan; goTo('plan'); break;
    case 'delete-plan': {
      const p = state.plans.find((x) => x.id === el.dataset.plan);
      if (!p || !window.confirm(`Delete the plan "${p.title}"? This cannot be undone.`)) return;
      state.plans = state.plans.filter((x) => x.id !== p.id);
      if (ui.planId === p.id) ui.planId = state.plans[0]?.id || null;
      save();
      render({ focus: '#view-title' });
      announce(`Deleted ${p.title}.`);
      break;
    }
    case 'toggle-step':
      ui.openStep = ui.openStep === n ? null : n;
      render({ focus: ui.openStep === n ? `#st-title-${n}` : `#edit-${n}` });
      break;
    case 'move': {
      const dir = Number(el.dataset.dir);
      const to = n + dir;
      mutatePlan((p) => { if (to >= 0 && to < p.steps.length) [p.steps[n], p.steps[to]] = [p.steps[to], p.steps[n]]; });
      ui.openStep = null;
      const plan = currentPlan();
      const target = dir < 0 ? (to === 0 ? `#down-${to}` : `#up-${to}`) : (to === plan.steps.length - 1 ? `#up-${to}` : `#down-${to}`);
      render({ focus: target });
      announce(`Moved to position ${to + 1} of ${plan.steps.length}.`);
      break;
    }
    case 'remove-step': {
      const plan = currentPlan();
      const title = plan?.steps[n]?.title;
      mutatePlan((p) => p.steps.splice(n, 1));
      ui.openStep = null;
      render({ focus: '#fc-h' });
      announce(`Removed ${title}.`);
      break;
    }
    case 'add-step': {
      const plan = mutatePlan((p) => p.steps.push(blankStep()));
      if (!plan) return;
      ui.openStep = plan.steps.length - 1;
      render({ focus: `#st-title-${ui.openStep}` });
      announce('Step added. Editor open.');
      break;
    }
    case 'print': window.print(); break;
    case 'import-open': $('#import-file').click(); break;
    case 'show': { const c = cardLines(el.dataset.card); openShow(c.title, c.lines); break; }
    case 'show-typed': {
      const t = $('#type-text').value.trim();
      if (!t) { announce('Type something first.'); $('#type-text').focus(); return; }
      openShow('Message', [t]);
      break;
    }
    case 'close-show': closeShow(); break;
    case 'speak': {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(ui.showText);
      u.lang = 'en';
      u.rate = 0.9;
      speechSynthesis.speak(u);
      break;
    }
    case 'go-step': {
      ui.goIndex = Math.max(0, ui.goIndex + Number(el.dataset.dir));
      ui.timerStart = 0;
      render({ focus: '#view-title' });
      break;
    }
    case 'go-restart': ui.goIndex = 0; ui.timerStart = 0; render({ focus: '#view-title' }); break;
    case 'timer': {
      if (ui.timer) { stopTimer(); ui.timerStart = 0; el.textContent = 'Start timer'; announce('Timer stopped.'); } else {
        ui.timerStart = Date.now(); startTimerIfNeeded(); el.textContent = 'Stop timer'; announce('Timer started.');
      }
      break;
    }
    case 'open-display': renderDisplayFields(); $('#display').showModal(); break;
    case 'export': {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'previsit-plans.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      announce('Saved to previsit-plans.json.');
      break;
    }
    default: break;
  }
}

function onChange(e) {
  const el = e.target;
  const a = el.dataset.action;
  if (el.dataset.display) {
    display[el.dataset.display] = el.value;
    applyDisplay();
    writeStorage(DISPLAY_KEY, JSON.stringify(display));
    return;
  }
  if (!a) return;
  const n = Number(el.dataset.step);
  switch (a) {
    case 'sense': state.profile[el.dataset.channel] = Number(el.value); save(); break;
    case 'energy': state.energy = el.value; save(); break;
    case 'keep':
      keep = el.checked;
      writeStorage(KEEP_KEY, keep ? '1' : null);
      if (keep) save(); else writeStorage(STORE_KEY, null);
      announce(keep ? 'Your plans will be kept in this browser.' : 'Saved plans deleted from this browser.');
      break;
    case 'plan-field':
      mutatePlan((p) => { p[el.dataset.field] = el.value.trim().slice(0, 80) || (el.dataset.field === 'title' ? 'My visit' : ''); });
      if (el.dataset.field === 'title') { $('#view-title').textContent = currentPlan().title; document.title = `${currentPlan().title} · Previsit`; }
      break;
    case 'step-field': {
      mutatePlan((p) => {
        const s = p.steps[n];
        if (el.dataset.field === 'minutes') s.minutes = Math.min(600, Math.max(0, Number.parseInt(el.value, 10) || 0));
        else s[el.dataset.field] = el.value.trim().slice(0, el.dataset.field === 'what' ? 400 : 80) || (el.dataset.field === 'title' ? 'Step' : '');
      });
      render({ focus: `#${el.id}` });
      break;
    }
    case 'step-load': {
      mutatePlan((p) => { p.steps[n].load[el.dataset.channel] = Number(el.value); });
      const f = stepForecast(currentPlan().steps[n], state.profile, state.energy);
      render({ focus: `#${el.id}` });
      announce(`Step ${n + 1} is now ${STATUS_WORD[f.status]}.`);
      break;
    }
    case 'support': mutatePlan((p) => {
      const set = new Set(p.supports);
      if (el.checked) set.add(el.dataset.key); else set.delete(el.dataset.key);
      p.supports = [...set];
    }); break;
    case 'about': {
      const set = new Set(state.aboutMe);
      if (el.checked) set.add(el.dataset.id); else set.delete(el.dataset.id);
      state.aboutMe = ABOUT_ME.map((s) => s.id).filter((id) => set.has(id));
      save();
      render({ focus: `[data-action="about"][data-id="${el.dataset.id}"]` });
      break;
    }
    case 'about-custom': state.aboutCustom = el.value.trim().slice(0, 200); save(); render({ focus: '#about-custom' }); break;
    case 'import': {
      const file = el.files?.[0];
      if (!file) return;
      if (file.size > 512 * 1024) { announce('That file is too large to be a Previsit file.'); return; }
      file.text().then((text) => {
        let incoming;
        try { incoming = cleanState(JSON.parse(text)); } catch { announce('That file could not be read.'); return; }
        state.profile = incoming.profile;
        state.energy = incoming.energy;
        state.aboutMe = incoming.aboutMe;
        state.aboutCustom = incoming.aboutCustom;
        const ids = new Set(state.plans.map((p) => p.id));
        for (const p of incoming.plans) { if (ids.has(p.id)) p.id = newId(); state.plans.push(p); }
        state = cleanState(state);
        ui.planId = state.plans[0]?.id || null;
        save();
        render({ focus: '#view-title' });
        announce(`Opened ${incoming.plans.length} plan${incoming.plans.length === 1 ? '' : 's'}.`);
      });
      break;
    }
    default: break;
  }
}

document.addEventListener('click', onClick);
document.addEventListener('change', onChange);
$('#show').addEventListener('close', () => {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
});

loadDisplay();
load();
render();
window.__previsit = { getState: () => structuredClone(state), ui };
