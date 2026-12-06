# Clone Rehearsal: keyboard-first issue tracker

**A clean-room practice build for the [haX.baby Clone Hackathon](https://hax.baby/clone).** It rehearses the Finale format on a Linear-style issue tracker: real workflows, undoable state, local persistence, keyboard control, motion and edge cases, written from scratch.

**Live:** https://clone-rehearsal.vercel.app · no sign-in, data stays in your browser.

> Clone Hackathon practice build. Independent clean-room rehearsal, not affiliated with or endorsed by Linear. No target code, styles or assets were used ([docs/clean-room.md](docs/clean-room.md)).

| List (1440) | Board (1440) | Mobile list and drawer (390) |
|---|---|---|
| ![List view](docs/screenshots/list-1440.png) | ![Board view](docs/screenshots/board-1440.png) | ![Mobile list](docs/screenshots/list-390.png) |

## Try it in one minute

1. Press `J` twice, then `S`, type `done`, press `Enter`. The toast names the change; click **Undo**.
2. Press `C`, press `⌘↵` with an empty title to see validation, type a title, press `⌘↵` again. The new issue opens in the side panel; reload and it is still there.
3. Press `G` then `B` for the board and drag a card (or focus it with `Tab`, press `Space`, move with the arrow keys, `Space` to drop).
4. Open the app in a second tab, change something, and watch the first tab update.
5. Press `?` for every shortcut, `⌘K` for the command menu.

## What works

- **Workflows:** create, rename, describe, change status, priority, assignee and labels, delete, bulk select (`X`, checkbox, ⌘-click), drag between board columns, search by title or key (`CLN-12`), filters for status, priority, assignee and label.
- **State:** every change is an action with forward and inverse patches, so all of them undo and redo (`⌘Z`, `⌘⇧Z`, toast button). History is capped at 100 steps.
- **Persistence:** versioned `localStorage` envelope with a last-good backup, recovery from corrupted writes, memory mode when storage is full or blocked, `BroadcastChannel` sync across tabs.
- **URL state:** filters, search and the open issue live in the URL, so views are shareable and survive reloads.
- **Keyboard:** one shortcut table drives the matcher, the help sheet and the command menu. Two-step sequences (`G B`), no letter shortcuts while typing, focus returns to the row when a panel closes.
- **Motion:** tokenised durations and easing (`src/styles/tokens.css`), panel slide, dialog and popover entrances, drag overlay, all off under `prefers-reduced-motion`.
- **Offline:** nothing needs the network; a sidebar notice appears while offline.
- **Responsive:** sidebar becomes a drawer below 768 px, rows drop secondary columns, board columns snap, dialogs become bottom sheets.
- **Edge cases:** 29 handled situations; 28 have an automated test, the first-paint skeleton is code-only ([docs/edge-cases.md](docs/edge-cases.md)).

## Architecture

Component tree, routes, data model, the state-machine table and what carries over to a different Finale target: [docs/architecture.md](docs/architecture.md).

```text
src/model   types, actions (validation + reducer), query (filters, grouping, URL parsing), seed data
src/store   workspace store (command history, persistence, sync), UI store, React context
src/keys    shortcut table and sequence matcher
src/ui      App, Sidebar, Toolbar, ListView, BoardView, IssuePanel, CommandPalette, dialogs, toasts, overlay
src/styles  tokens.css (all measurable values), app.css
```

## Fidelity tooling

[docs/measurement-pipeline.md](docs/measurement-pipeline.md) describes the measure → tokenise → overlay → pixel-diff → lock loop and the frame-by-frame motion measurement used in a Finale. In this repo: `?overlay` loads a hand-taken reference screenshot over the app, `node scripts/pixeldiff.mjs a.png b.png diff.png` reports the mismatch ratio, `scripts/motion-probe.js` + `scripts/fit-easing.mjs` measure transition duration and easing, and Playwright `toHaveScreenshot` baselines guard three screens. A drill on this build (`npm run drill`) recovered the panel's 240 ms duration within 2 ms and showed a 2 px row-height change produces a 3.7 % pixel diff; on a third-party dialog (Radix UI docs) the probe measured 150 ms in three runs within 0.2 ms (`docs/drill/third-party-dialog.json`).

## Run and test

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # 23 Vitest unit tests: history, persistence, sync, keymap, URL parsing
npx playwright install chromium
npm run test:e2e     # 17 Playwright flows at 1440 and 390, visual baselines, zero console errors
npm run drill        # fidelity-tool drill (needs `npx vite preview --port 4319` running)
npm run build        # type-check and production build
```

CI runs lint, unit tests and the production build on every push (`.github/workflows/ci.yml`). Requires Node 22 or later. Visual baselines were recorded on macOS; on other systems run `npx playwright test --update-snapshots` once.

## Open-source acknowledgements

| Package | License | Used for |
|---|---|---|
| React, React DOM | MIT | UI |
| Vite, TypeScript | MIT, Apache-2.0 | build and types |
| Inter (@fontsource-variable/inter) | OFL-1.1 | self-hosted interface font |
| react-router | MIT | routes and URL state |
| zustand | MIT | store container (state logic is our own) |
| immer | MIT | immutable updates and patches for undo |
| cmdk | MIT | command menu list behaviour (unstyled) |
| radix-ui | MIT | dialog and popover focus management (unstyled) |
| @dnd-kit/core, @dnd-kit/sortable | MIT | board drag and drop, keyboard dragging |
| lucide-react | ISC | interface icons |
| Vitest, Testing Library, Playwright | MIT, MIT, Apache-2.0 | tests |
| pixelmatch, pngjs | ISC, MIT | screenshot diff script |

All styling, tokens, glyphs for status and priority, the command history, persistence, sync and keymap are written for this project.

## AI disclosure

Code, tests and documents in this repository were produced with Claude (Anthropic) working as an AI coding agent under the builder's direction. Library choices were checked against an open-source review before writing code. Behaviour is pinned by the unit and end-to-end tests above.

## Work log

| Time (KST) | Step |
|---|---|
| 2026-12-06 23:48 | Data model, command history, persistence, keymap, list, board, panel, palette, dialogs |
| 2026-12-06 23:50 | 22 unit tests, 8 Playwright flows with 1440/390 visual baselines |
| 2026-12-06 23:53 | Measurement overlay, pixel-diff script, docs, first production deploy |
| 2026-12-07 00:45–00:47 | Self-hosted font, fix for Esc on a missing issue link (found by a new e2e test), motion probe and easing fit, measurement drill |
| 2026-12-07 00:56 | Offline notice, tests for the remaining edge cases (27 cases, 26 automated) |

| 2026-12-07 00:58 | CI workflow (lint, unit tests, build on every push) |
| 2026-12-07 01:07 | Fix: keyboard drag between board columns (rotated drag overlay skewed measurement); drag e2e tests; motion probe run on a third-party product |

The full history is in the commit log.

## License

MIT
