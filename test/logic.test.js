import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tolerance, stepForecast, planForecast, supportsFor, cleanState, planFromTemplate, formatMinutes, requestLines, aboutMeLines, defaultProfile } from '../src/logic.js';
import { TEMPLATES, ABOUT_ME } from '../src/data.js';

const step = (load) => ({ title: 't', what: '', minutes: 5, load: { sound: 0, light: 0, crowd: 0, touch: 0, smell: 0, waiting: 0, talk: 0, ...load } });

test('tolerance follows sensitivity and energy', () => {
  assert.equal(tolerance(0), 3);
  assert.equal(tolerance(3), 0);
  assert.equal(tolerance(1, 'low'), 1);
  assert.equal(tolerance(2, 'good'), 2);
  assert.equal(tolerance(0, 'good'), 3, 'never above 3');
  assert.equal(tolerance(3, 'low'), 0, 'never below 0');
});

test('a load above tolerance is a hot spot, at tolerance from Medium up is watch', () => {
  const profile = { ...defaultProfile(), sound: 2 }; // tolerance 1
  assert.equal(stepForecast(step({ sound: 2 }), profile).status, 'hot');
  assert.equal(stepForecast(step({ sound: 1 }), profile).status, 'calm');
  const p2 = { ...defaultProfile(), sound: 1 }; // tolerance 2
  assert.equal(stepForecast(step({ sound: 2 }), p2).status, 'watch');
  assert.equal(stepForecast(step({}), p2).status, 'calm');
});

test('low energy turns a watch into a hot spot', () => {
  const p = { ...defaultProfile(), touch: 1 };
  assert.equal(stepForecast(step({ touch: 2 }), p, 'usual').status, 'watch');
  assert.equal(stepForecast(step({ touch: 2 }), p, 'low').status, 'hot');
});

test('plan forecast counts and finds the hardest step', () => {
  const plan = planFromTemplate('dentist', 'x');
  const f = planForecast(plan, { ...defaultProfile(), sound: 3, touch: 3 });
  assert.equal(f.steps.length, plan.steps.length);
  assert.equal(f.hot + f.watch + f.calm, plan.steps.length);
  assert.equal(f.peak.step.title, 'Cleaning');
  assert.equal(f.minutes, plan.steps.reduce((s, x) => s + x.minutes, 0));
  const help = supportsFor(f);
  const order = ['sound', 'light', 'crowd', 'touch', 'smell', 'waiting', 'talk'];
  const got = help.map((h) => h.channel);
  assert.deepEqual(got, [...got].sort((a, b) => order.indexOf(a) - order.indexOf(b)), 'help follows channel order');
  assert.ok(got.includes('sound') && got.includes('touch'));
  assert.ok(help.find((h) => h.channel === 'touch').steps.includes(3));
});

test('every template is well formed', () => {
  for (const t of TEMPLATES) {
    assert.ok(t.steps.length >= 4, t.id);
    for (const s of t.steps) {
      assert.equal(Object.keys(s.load).length, 7, `${t.id}: ${s.title}`);
      for (const v of Object.values(s.load)) assert.ok(v >= 0 && v <= 3);
    }
  }
});

test('templates are copied, not shared', () => {
  const a = planFromTemplate('haircut', 'a');
  a.steps[0].load.sound = 0;
  assert.notEqual(TEMPLATES.find((t) => t.id === 'haircut').steps[0].load.sound, 0);
});

test('cleanState drops junk, clamps numbers and cuts text', () => {
  const s = cleanState({
    profile: { sound: 9, light: -4, bogus: 1 },
    energy: 'tired',
    plans: [{ title: 'x'.repeat(500), steps: [{ title: 'a\u0000b', minutes: 99999, load: { sound: 7, touch: 'high' } }, null, 5], supports: ['sound:0', 'nope:1', 'sound:99'] }],
    aboutMe: ['eyes'],
    aboutCustom: 'y'.repeat(900),
    evil: '<script>',
  });
  assert.equal(s.profile.sound, 3);
  assert.equal(s.profile.light, 0);
  assert.equal(s.profile.bogus, undefined);
  assert.equal(s.energy, 'usual');
  assert.equal(s.plans[0].title.length, 80);
  assert.equal(s.plans[0].steps.length, 1);
  assert.equal(s.plans[0].steps[0].title, 'ab');
  assert.equal(s.plans[0].steps[0].minutes, 600);
  assert.equal(s.plans[0].steps[0].load.sound, 3);
  assert.equal(s.plans[0].steps[0].load.touch, 0);
  assert.deepEqual(s.plans[0].supports, ['sound:0']);
  assert.equal(s.aboutCustom.length, 200);
  assert.equal(s.evil, undefined);
});

test('cleanState survives nonsense', () => {
  for (const raw of [null, 3, 'x', [], { plans: 'no' }]) assert.equal(cleanState(raw).plans.length, 0);
});

test('cards contain only what was chosen', () => {
  const st = cleanState({ aboutMe: ['write', 'eyes'], aboutCustom: 'I use a cane.' });
  assert.deepEqual(aboutMeLines(st, ABOUT_ME), ['I may not look at you. I am still listening.', 'Please write important information down.', 'I use a cane.']);
  assert.deepEqual(aboutMeLines(cleanState({}), ABOUT_ME), [], 'nothing chosen by default');
  const plan = { supports: ['sound:0', 'sound:2', 'touch:1'] };
  assert.deepEqual(requestLines(plan), ['Could you tell me before any loud noise starts?', 'Please tell me before you touch me, and what you will do.']);
});

test('minutes read naturally', () => {
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(60), '1 h');
  assert.equal(formatMinutes(75), '1 h 15 min');
});
