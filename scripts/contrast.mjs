// Contrast ratios of the colour tokens in styles.css for all three themes (WCAG 2.x formula).
//   node scripts/contrast.mjs        exits 1 if any pair is below its minimum
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const block = (sel) => {
  const i = css.indexOf(sel);
  return css.slice(i, css.indexOf('}', i));
};
const tokens = (text) => Object.fromEntries([...text.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const themes = {
  light: tokens(block(':root, [data-theme="light"]')),
  dim: tokens(block('[data-theme="dim"]')),
  contrast: tokens(block('[data-theme="contrast"]')),
};

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// [foreground, background, minimum, where]
const pairs = [
  ['ink', 'bg', 4.5, 'body text'], ['ink', 'surface', 4.5, 'card text'],
  ['muted', 'bg', 4.5, 'secondary text'], ['muted', 'surface', 4.5, 'secondary text on cards'],
  ['accent', 'surface', 4.5, 'links'], ['accent', 'bg', 4.5, 'links on page'], ['accent', 'accent-soft', 4.5, 'Ask tag'],
  ['muted', 'bg', 4.5, 'Do tag'],
  ['hot-ink', 'hot-bg', 4.5, 'hot spot badge'], ['watch-ink', 'watch-bg', 4.5, 'watch badge'], ['calm-ink', 'calm-bg', 4.5, 'calm badge'],
  ['hot-ink', 'surface', 4.5, 'delete link, hot border'],
  ['primary-ink', 'primary-bg', 4.5, 'primary button'], ['primary-ink', 'primary-hover', 4.5, 'primary button hover'],
  ['control', 'surface', 3, 'input and button borders (1.4.11)'], ['control', 'bg', 3, 'borders on page (1.4.11)'],
  ['focus', 'bg', 3, 'focus ring on page'], ['focus', 'surface', 3, 'focus ring on cards'],
  ['surface', 'hot-ink', 4.5, 'timeline hot label'], ['watch-ink', 'surface', 4.5, 'timeline watch label on stripes'], ['calm-ink', 'calm-bg', 4.5, 'timeline calm label'],
  ['hot-ink', 'surface', 3, 'hot step left border (1.4.11)'], ['watch-ink', 'surface', 3, 'watch step left border (1.4.11)'],
];

let bad = 0;
for (const [name, t] of Object.entries(themes)) {
  console.log(`\n${name}`);
  for (const [fg, bg, min, what] of pairs) {
    const r = ratio(t[fg], t[bg]);
    const ok = r >= min;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.toFixed(2).padStart(5)} >= ${min}  ${fg} on ${bg}  (${what})`);
  }
}
console.log(bad ? `\n${bad} pair(s) below minimum` : '\nall pairs pass');
process.exit(bad ? 1 : 0);
