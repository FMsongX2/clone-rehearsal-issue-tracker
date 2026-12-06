#!/usr/bin/env node
// Measures one transition on a live third-party page with motion-probe.js (computed styles only;
// nothing from the page is saved except the sampled numbers).
// Usage: node scripts/measure-target.mjs <url> <trigger selector> <element selector> <property> [runs=3]
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { analyse } from './fit-easing.mjs';

const [url, trigger, target, property = 'opacity', runsArg = '3'] = process.argv.slice(2);
if (!url || !trigger || !target) {
  console.error('usage: node scripts/measure-target.mjs <url> <trigger> <element> <property> [runs]');
  process.exit(2);
}
const probe = readFileSync(new URL('./motion-probe.js', import.meta.url), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url, { waitUntil: 'networkidle' });
const runs = [];
for (let i = 0; i < Number(runsArg); i++) {
  await page.addScriptTag({ content: probe });
  const sampling = page.evaluate(
    ([sel, prop]) => window.motionProbe(sel, { property: prop, durationMs: 900 }),
    [target, property],
  );
  await page.locator(trigger).first().click();
  const samples = await sampling;
  const { duration, cubicBezier, rmse } = analyse(samples);
  runs.push({ run: i + 1, frames: samples.length, durationMs: +duration.toFixed(1), cubicBezier, rmse });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
}
await browser.close();
console.log(JSON.stringify({ url, trigger, target, property, measuredAt: new Date().toISOString(), runs }, null, 2));
