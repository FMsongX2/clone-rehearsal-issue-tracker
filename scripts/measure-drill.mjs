#!/usr/bin/env node
// Drill for the fidelity pipeline, run against this build (npm run build && npx vite preview --port 4319).
// 1. Motion: samples the issue panel opening with motion-probe.js and fits duration + easing.
//    The fit is checked against the tokens it should recover (--dur-panel, --ease-out).
// 2. Pixels: renders the list at 1440x900, then again with the row height token changed by 2px,
//    and reports the pixel-diff ratio so the sensitivity of the check is known.
// Results are written to docs/drill/results.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { analyse } from './fit-easing.mjs';

const BASE = process.env.DRILL_URL ?? 'http://localhost:4319';
const probe = readFileSync(new URL('./motion-probe.js', import.meta.url), 'utf8');
mkdirSync('docs/drill', { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.clock.setFixedTime(new Date('2026-12-07T09:00:00Z'));
await page.goto(BASE);
await page.waitForSelector('.row');
await page.addScriptTag({ content: probe });

// Motion drill: three runs of the panel opening.
const runs = [];
for (let i = 0; i < 3; i++) {
  const sampling = page.evaluate(() => window.motionProbe('.panel', { property: 'transform', durationMs: 700 }));
  await page.locator('.row-main').nth(i).click();
  const samples = await sampling;
  const { duration, cubicBezier, rmse } = analyse(samples);
  runs.push({ run: i + 1, frames: samples.length, durationMs: +duration.toFixed(1), cubicBezier, rmse });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}
const tokens = await page.evaluate(() => {
  const s = getComputedStyle(document.documentElement);
  return { durPanel: s.getPropertyValue('--dur-panel').trim(), easeOut: s.getPropertyValue('--ease-out').trim() };
});

// Pixel drill.
await page.mouse.move(0, 0);
await page.emulateMedia({ reducedMotion: 'reduce' });
const shot = async () => PNG.sync.read(await page.screenshot());
const base = await shot();
await page.addStyleTag({ content: ':root { --row-h: 38px !important; }' });
const changed = await shot();
const diff = new PNG({ width: base.width, height: base.height });
const mismatched = pixelmatch(base.data, changed.data, diff.data, base.width, base.height, { threshold: 0.1 });
writeFileSync('docs/drill/row-height-diff.png', PNG.sync.write(diff));
await browser.close();

const result = {
  measuredAt: new Date().toISOString(),
  motion: { expected: tokens, runs },
  pixels: {
    change: '--row-h 36px -> 38px',
    viewport: '1440x900',
    mismatchedPixels: mismatched,
    ratio: +(mismatched / (base.width * base.height)).toFixed(4),
  },
};
writeFileSync('docs/drill/results.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
