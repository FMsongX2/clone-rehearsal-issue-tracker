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

## 3. What this rehearsal shows

The rehearsal uses its own token values (it is not a measured copy). The tools above are in place and exercised: the overlay is in `src/ui/MeasureOverlay.tsx`, `scripts/pixeldiff.mjs` runs on the committed screenshots, and three visual baselines (list 1440, board 1440, list 390) guard regressions.
