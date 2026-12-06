#!/usr/bin/env node
// Fits a CSS cubic-bezier to sampled motion.
// Usage: node scripts/fit-easing.mjs samples.json
// samples.json: [{ "t": ms, "value": number }] from scripts/motion-probe.js.
// Prints the measured duration (first to last change), the best-fitting cubic-bezier and the RMS error.
import { readFileSync } from 'node:fs';

export function analyse(samples) {
  const from = samples[0].value;
  const to = samples.at(-1).value;
  const span = to - from;
  if (span === 0) throw new Error('No movement in samples');
  const moving = samples.findIndex((s) => s.value !== from);
  const startT = samples[Math.max(0, moving - 1)].t;
  const lastChange = samples.findLastIndex((s, i) => i > 0 && s.value !== samples[i - 1].value);
  const endT = samples[lastChange].t;
  const duration = endT - startT;
  const points = samples
    .filter((s) => s.t >= startT && s.t <= endT)
    .map((s) => ({ x: (s.t - startT) / duration, y: (s.value - from) / span }));
  return { duration, points, ...fit(points) };
}

function bezier(p1, p2, u) {
  const a = 1 - u;
  return 3 * a * a * u * p1 + 3 * a * u * u * p2 + u * u * u;
}

function solveX(x1, x2, x) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (bezier(x1, x2, mid) < x) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function error(points, [x1, y1, x2, y2]) {
  let sum = 0;
  for (const p of points) {
    const u = solveX(x1, x2, p.x);
    const d = bezier(y1, y2, u) - p.y;
    sum += d * d;
  }
  return Math.sqrt(sum / points.length);
}

function fit(points) {
  let best = { curve: [0, 0, 1, 1], rmse: Infinity };
  const steps = Array.from({ length: 21 }, (_, i) => i / 20);
  const ySteps = Array.from({ length: 27 }, (_, i) => -0.1 + i * 0.05);
  for (const x1 of steps)
    for (const x2 of steps)
      for (const y1 of ySteps)
        for (const y2 of ySteps) {
          const e = error(points, [x1, y1, x2, y2]);
          if (e < best.rmse) best = { curve: [x1, y1, x2, y2], rmse: e };
        }
  return { cubicBezier: `cubic-bezier(${best.curve.map((v) => +v.toFixed(2)).join(', ')})`, rmse: +best.rmse.toFixed(4) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const samples = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const { duration, cubicBezier, rmse } = analyse(samples);
  console.log(JSON.stringify({ durationMs: +duration.toFixed(1), cubicBezier, rmse }));
}
