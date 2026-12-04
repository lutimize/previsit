// Pure functions: the forecast and the import check. No DOM here, so they run in node --test.
import { CHANNELS, SUPPORTS, TEMPLATES } from './data.js';

export const CHANNEL_IDS = CHANNELS.map((c) => c.id);
export const STATUS = { calm: 'calm', watch: 'watch', hot: 'hot' };
const LIMITS = { title: 80, what: 400, place: 80, custom: 200, steps: 30, plans: 20, minutes: 600 };

const clampInt = (v, lo, hi, dflt) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};
const cleanText = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim().slice(0, max);

// How much of a channel the person can take today, 0..3.
// Sensitivity 0 (rarely bothered) -> 3, 3 (almost always) -> 0. Low energy takes one level off, good energy adds one.
export function tolerance(sensitivity, energy = 'usual') {
  const base = 3 - clampInt(sensitivity, 0, 3, 1);
  const shift = energy === 'low' ? -1 : energy === 'good' ? 1 : 0;
  return Math.min(3, Math.max(0, base + shift));
}

// One step against the profile. A channel is a hot spot when the step asks more than the person can take,
// and worth watching when it asks exactly the limit at Medium or above.
export function stepForecast(step, profile, energy = 'usual') {
  const channels = CHANNEL_IDS.map((id) => {
    const load = clampInt(step.load?.[id], 0, 3, 0);
    const tol = tolerance(profile?.[id], energy);
    const excess = load - tol;
    const status = load > 0 && excess > 0 ? STATUS.hot : load >= 2 && excess === 0 ? STATUS.watch : STATUS.calm;
    return { id, load, tolerance: tol, excess, status };
  });
  const hot = channels.filter((c) => c.status === STATUS.hot);
  const watch = channels.filter((c) => c.status === STATUS.watch);
  const status = hot.length ? STATUS.hot : watch.length ? STATUS.watch : STATUS.calm;
  const strain = channels.reduce((s, c) => s + Math.max(0, c.excess), 0);
  return { status, channels, hot: hot.map((c) => c.id), watch: watch.map((c) => c.id), strain };
}

export function planForecast(plan, profile, energy = 'usual') {
  const steps = (plan?.steps || []).map((step, index) => ({ index, step, ...stepForecast(step, profile, energy) }));
  const count = (s) => steps.filter((x) => x.status === s).length;
  const minutes = steps.reduce((s, x) => s + clampInt(x.step.minutes, 0, LIMITS.minutes, 0), 0);
  let peak = null;
  for (const x of steps) if (x.strain > 0 && (!peak || x.strain > peak.strain)) peak = x;
  return { steps, hot: count(STATUS.hot), watch: count(STATUS.watch), calm: count(STATUS.calm), minutes, peak };
}

// Channels that are hot somewhere in the plan, with the steps where they are hot and the supports for them.
export function supportsFor(forecast) {
  const byChannel = new Map();
  for (const s of forecast.steps) {
    for (const id of s.hot) {
      if (!byChannel.has(id)) byChannel.set(id, []);
      byChannel.get(id).push(s.index);
    }
  }
  return CHANNEL_IDS.filter((id) => byChannel.has(id)).map((id) => ({
    channel: id,
    steps: byChannel.get(id),
    supports: SUPPORTS[id].map((sup, i) => ({ ...sup, key: `${id}:${i}` })),
  }));
}

export function supportByKey(key) {
  const [id, i] = String(key).split(':');
  const sup = SUPPORTS[id]?.[Number(i)];
  return sup ? { ...sup, channel: id, key } : null;
}

export function formatMinutes(min) {
  const m = clampInt(min, 0, 100000, 0);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function planFromTemplate(templateId, newId) {
  const t = TEMPLATES.find((x) => x.id === templateId);
  if (!t) return null;
  return {
    id: newId,
    title: t.title,
    place: t.place,
    template: t.id,
    steps: t.steps.map((s) => ({ ...s, load: { ...s.load } })),
    supports: [],
  };
}

export function blankStep() {
  return { title: 'New step', what: '', minutes: 5, load: Object.fromEntries(CHANNEL_IDS.map((id) => [id, 0])) };
}

export function defaultProfile() {
  return Object.fromEntries(CHANNEL_IDS.map((id) => [id, 1]));
}

// Clean a plan or a whole saved state that came from a file or from localStorage.
// Unknown keys are dropped, numbers are clamped, text is cut to fixed lengths.
export function cleanPlan(raw, id) {
  if (!raw || typeof raw !== 'object') return null;
  const steps = Array.isArray(raw.steps) ? raw.steps.slice(0, LIMITS.steps) : [];
  return {
    id: cleanText(raw.id || id, 40) || id,
    title: cleanText(raw.title, LIMITS.title) || 'Untitled visit',
    place: cleanText(raw.place, LIMITS.place),
    template: cleanText(raw.template, 40),
    steps: steps.filter((s) => s && typeof s === 'object').map((s) => ({
      title: cleanText(s.title, LIMITS.title) || 'Step',
      what: cleanText(s.what, LIMITS.what),
      minutes: clampInt(s.minutes, 0, LIMITS.minutes, 5),
      load: Object.fromEntries(CHANNEL_IDS.map((c) => [c, clampInt(s.load?.[c], 0, 3, 0)])),
    })),
    supports: (Array.isArray(raw.supports) ? raw.supports : []).map(String).filter((k) => supportByKey(k)).slice(0, 40),
  };
}

export function cleanState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const profile = defaultProfile();
  for (const id of CHANNEL_IDS) profile[id] = clampInt(src.profile?.[id], 0, 3, profile[id]);
  const plans = (Array.isArray(src.plans) ? src.plans : []).slice(0, LIMITS.plans)
    .map((p, i) => cleanPlan(p, `p${i + 1}`)).filter(Boolean);
  const ids = new Set();
  for (const p of plans) { while (ids.has(p.id)) p.id += 'x'; ids.add(p.id); }
  return {
    version: 1,
    profile,
    energy: ['low', 'usual', 'good'].includes(src.energy) ? src.energy : 'usual',
    plans,
    aboutMe: (Array.isArray(src.aboutMe) ? src.aboutMe : []).map(String).slice(0, 20),
    aboutCustom: cleanText(src.aboutCustom, LIMITS.custom),
  };
}

// Text for the About me card, in the order the statements are listed.
export function aboutMeLines(state, statements) {
  const chosen = new Set(state.aboutMe);
  const lines = statements.filter((s) => chosen.has(s.id)).map((s) => s.text);
  if (state.aboutCustom) lines.push(state.aboutCustom);
  return lines;
}

export function requestLines(plan) {
  return (plan?.supports || []).map(supportByKey).filter((s) => s && s.kind === 'ask').map((s) => s.text);
}

export function todoLines(plan) {
  return (plan?.supports || []).map(supportByKey).filter((s) => s && s.kind === 'do').map((s) => s.text);
}
