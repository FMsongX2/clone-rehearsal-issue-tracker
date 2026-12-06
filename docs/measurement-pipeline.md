# Measurement pipeline (visual and motion fidelity)

The Finale scores visual and typographic fidelity (35) and motion and interaction feel (25). This is the loop used to hit them without copying target code.

## 1. Layout and type

| Step | Tool | Output |
|---|---|---|
| Capture | Browser screenshots by hand at 1440×900 and 390×844 (DPR 2), saved outside the repo | reference PNGs |
| Measure | DevTools box model and computed styles on the live target: container widths, column proportions, paddings, font size, line height, weight, letter spacing, radii, colours | numbers in a measurement sheet |
| Tokenise | Retype numbers into `src/styles/tokens.css` (spacing on a 4 px grid unless the target breaks it; type scale as named steps) | tokens |
| Font | If the target font is open, self-host it; if commercial, use the closest open face and match size, line height and weight first, then letter spacing | font decision in the sheet |
| Compare | `?overlay` → load the reference PNG, Difference blend at 50 %: misaligned edges light up | visual check per screen |
| Quantify | Take the same screen of the build at the same viewport, run `node scripts/pixeldiff.mjs ref.png build.png diff.png` | mismatch ratio per screen |
| Lock | Add the screen to `tests/e2e.spec.ts` with `toHaveScreenshot` so later changes cannot drift | visual baseline |

Target for each key screen: mismatch ratio under 2 % at both viewports, with the remaining difference explained (font rendering, live data).

## 2. Motion

| Step | Tool | Output |
|---|---|---|
| Record | Screen recording of each transition at 60 fps (panel open, modal open, menu, list insert, drag drop) | video |
| Extract | `ffmpeg -i clip.mov -vf fps=60 frames/%04d.png`, then track one edge (x or opacity) per frame | position or opacity per frame |
| Fit | Duration = frames from first to last change ÷ 60; easing = compare the normalised curve against candidate cubic-béziers and keep the closest | `--dur-*` and `--ease-*` values |
| Apply | Motion tokens in `tokens.css`; components only reference tokens | consistent motion |
| Fallback | `prefers-reduced-motion: reduce` sets every duration to 0 | tested in e2e |

For motion there is also an in-page probe: `scripts/motion-probe.js` can be pasted into DevTools on any page to sample an element's computed transform or opacity every frame, and `scripts/fit-easing.mjs` turns the samples into a duration and the closest `cubic-bezier`. It reads computed styles only.

## 3. Drill on this build (`npm run drill`)

The rehearsal uses its own token values; it is not a measured copy of Linear, whose app needs an account. To know the tools work before the Finale, they were run against this build, where the right answers are known (`scripts/measure-drill.mjs`, results in `docs/drill/results.json`, measured 2026-12-07):

| Check | Known value | Measured |
|---|---|---|
| Panel open duration (3 runs, 43–45 frames each) | `--dur-panel` 240 ms | 239, 242, 239 ms |
| Panel easing | `cubic-bezier(0.25, 1, 0.5, 1)` | `(0.25, 0.95, 0.4, 1)`, `(0.05, 0.95, 0.5, 1)`, `(0.25, 1.05, 0.5, 1)`; RMS error 0.003–0.008 |
| Pixel diff sensitivity | row height changed by 2 px at 1440×900 | 48,394 px differ, ratio 3.7 % (`docs/drill/row-height-diff.png`) |

### Run on an unfamiliar product

The same probe was then pointed at a page this project did not write: the dialog demo in the Radix UI documentation (`scripts/measure-target.mjs`, results in `docs/drill/third-party-dialog.json`, 2026-12-07). Only computed opacity values were sampled.

| Run | Frames | Duration | Fitted curve | RMS error |
|---|---|---|---|---|
| 1 | 52 | 150.1 ms | `cubic-bezier(0.15, 0.7, 0.1, 1.05)` | 0.0043 |
| 2 | 53 | 149.9 ms | `cubic-bezier(0.15, 1, 0.3, 1)` | 0.0045 |
| 3 | 53 | 150.1 ms | `cubic-bezier(0.15, 0.7, 0.1, 1.05)` | 0.0043 |

Duration is stable to 0.2 ms on an unknown target. The fitted control points move between two strong ease-out curves from run to run, which matches what the drill on this build showed: the probe fixes duration and curve family, and the frame method settles exact easing values.

So the probe recovers durations within 2 ms and the easing curve's shape (RMS error under 0.01), though single control points can be off by up to 0.2; exact easing values come from the frame method. A 2 px spacing error already exceeds the 2 % threshold used per screen. The overlay is in `src/ui/MeasureOverlay.tsx`; Playwright baselines guard three screens (list 1440, board 1440, list 390).
