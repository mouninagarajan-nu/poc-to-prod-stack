// pnpm theme:check: resolves every token in every theme x mode in Chromium and enforces WCAG contrast (text 4.5:1, UI 3:1).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '../src/theme/');
const themeFiles = fs
  .readdirSync(T + 'themes')
  .filter((f) => f.endsWith('.css'))
  .map((f) => 'themes/' + f);
const css = ['contract.css', ...themeFiles].map((f) => fs.readFileSync(T + f, 'utf8')).join('\n');
const TEXT = [
  ['foreground', 'background'],
  ['foreground', 'surface'],
  ['foreground', 'surface-raised'],
  ['foreground-subtle', 'surface'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'surface'],
  ['heading', 'background'],
  ['primary-foreground', 'primary'],
  ['primary-foreground', 'primary-hover'],
  ['accent-foreground', 'accent'],
  ['accent-ink', 'background'],
  ['accent-ink', 'surface'],
  ['link', 'background'],
  ['link', 'surface'],
  ['secondary-foreground', 'background'],
  ['brand-foreground', 'brand'],
  ['dialog-foreground', 'dialog'],
  ['inverse-foreground', 'inverse'],
  ['foreground', 'subtle-fill'],
  ['foreground', 'subtle-fill-strong'],
  ['success-foreground', 'success'],
  ['warning-foreground', 'warning'],
  ['info-foreground', 'info'],
  ['danger-foreground', 'danger'],
  ['success-ink', 'background'],
  ['warning-ink', 'background'],
  ['info-ink', 'background'],
  ['danger-ink', 'background'],
  ['foreground', 'danger-subtle'],
  ['foreground', 'warning-subtle'],
  ['sidebar-foreground', 'sidebar'],
  ['sidebar-muted-foreground', 'sidebar'],
  ['sidebar-active-foreground', 'sidebar-active'],
  ['paper-foreground', 'paper'],
  ['paper-muted-foreground', 'paper'],
  ['paper-link', 'paper'],
];
const UI = [
  ['input', 'background'],
  ['input', 'surface'],
  ['secondary-border', 'background'],
  ['ring', 'background'],
  ['ring', 'surface'],
];
(async () => {
  // PLAYWRIGHT_CHROMIUM_PATH lets sandboxes with a preinstalled Chromium reuse it (same as the E2E config).
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
  const b = await chromium.launch(executablePath ? { executablePath } : {});
  const p = await b.newPage();
  await p.setContent(
    `<html><head><style>${css}</style></head><body><div id=probe></div><canvas id=c width=1 height=1></canvas></body></html>`,
  );
  // Quotes may be ' or " (Prettier rewrites them). Dedupe: a theme can appear in several selectors.
  const found = [...css.matchAll(/data-theme=["']([^"']+)["']\](\.dark)?/g)].map(
    (m) => `${m[1]}|${m[2] ? 1 : 0}`,
  );
  const combos = [...new Set(found)].map((k) => [k.split('|')[0], k.endsWith('|1')]);
  // Never pass silently: zero themes found means the check itself is broken.
  if (combos.length === 0) {
    console.error('theme:check found no [data-theme] selectors. The parser is out of date.');
    process.exit(1);
  }
  let failed = 0;
  for (const [theme, dark] of combos) {
    const res = await p.evaluate(
      ({ theme, dark, TEXT, UI }) => {
        const h = document.documentElement;
        h.dataset.theme = theme;
        h.classList.toggle('dark', dark);
        const pr = document.getElementById('probe');
        const ctx = document.getElementById('c').getContext('2d', { willReadFrequently: true });
        const rgba = (tok) => {
          pr.style.color = `var(--${tok})`;
          const c = getComputedStyle(pr).color;
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = c;
          ctx.fillRect(0, 0, 1, 1);
          const d = ctx.getImageData(0, 0, 1, 1).data;
          return [d[0], d[1], d[2], d[3] / 255];
        };
        const over = (f, bg) => f.slice(0, 3).map((v, i) => v * f[3] + bg[i] * (1 - f[3]));
        const lum = (c) => {
          const l = c
            .map((v) => v / 255)
            .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
          return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
        };
        const ratio = (f, b) => {
          const bg = over(b, [255, 255, 255]);
          const fg = over(f, bg);
          const [x, y] = [lum(fg), lum(bg)].sort((a, b) => b - a);
          return (x + 0.05) / (y + 0.05);
        };
        const out = [];
        for (const [set, min] of [
          [TEXT, 4.5],
          [UI, 3],
        ])
          for (const [f, bk] of set) {
            const r = ratio(rgba(f), rgba(bk));
            out.push([f, bk, r.toFixed(2), r >= min ? 'ok' : 'FAIL']);
          }
        return out;
      },
      { theme, dark, TEXT, UI },
    );
    const fails = res.filter((r) => r[3] === 'FAIL');
    console.log(`\n== ${theme} ${dark ? 'dark' : 'base'}: ${res.length - fails.length}/${res.length} pass`);
    failed += fails.length;
    for (const r of fails) console.log('  FAIL', r[0], 'on', r[1], r[2]);
    console.log('  min:', res.reduce((m, r) => Math.min(m, +r[2]), 99).toFixed(2));
  }
  await b.close();
  if (failed) {
    console.error(`\n${failed} contrast failure(s)`);
    process.exit(1);
  }
})();
