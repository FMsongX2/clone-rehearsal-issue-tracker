# Round 1 Dossier: Clone Hackathon (solo entry)

## 01. Proposal title and reference product

**Title:** Keyboard-first issue tracking, rebuilt clean-room: a Linear replication blueprint with a working rehearsal

**Reference product:** Linear, the keyboard-first issue tracker. Its six core interactive behaviours:

1. Command menu (⌘K) that runs every action and searches issues, plus `/` search and `G`-prefixed navigation.
2. List view grouped by status, with J/K focus movement, X selection and single-key property changes (S status, P priority, A assignee, L labels).
3. Board view with drag between status columns that updates status and order in one step.
4. Side panel for an issue that opens from any view, edits inline and closes with Esc back to the same row.
5. Instant, optimistic writes with undo and a toast naming what changed.
6. Filters and search reflected in the view and kept when moving between views.

Live rehearsal: **https://clone-rehearsal.vercel.app** (source: https://github.com/FMsongX2/clone-rehearsal-issue-tracker). It implements these six behaviours, built from scratch under Finale rules, to prove the plan is executable.

## 02. GitHub profile

https://github.com/FMsongX2 (solo builder)

## 03. Best past live work

| Project | Live | Source | What it shows |
|---|---|---|---|
| Clone Rehearsal, a Linear-style issue tracker built for this event | https://clone-rehearsal.vercel.app | https://github.com/FMsongX2/clone-rehearsal-issue-tracker | 23 unit tests, 17 Playwright flows (visual baselines, zero-console-error gate), CI on every push, 19 shortcuts with sequences, 390 px layout. Finale-format rehearsal: undo/redo for every change, versioned local persistence with recovery, multi-tab sync, reduced motion, measured drill of the fidelity tools. AI: built with Claude as a coding agent (README "AI disclosure") |
| Crunch Radar | https://crunch-radar.vercel.app | https://github.com/FMsongX2/crunch-radar | Evaluated on 14 real syllabi (245 hand-labelled items, held-out split fixed before any rule was written); 20 unit tests including an `.ics` round trip through Mozilla's ical.js. Browser-only TypeScript app: parses syllabus PDFs and DOCX in the tab, charts a semester's weekly load, exports `.ics`. AI: Claude coding agent for code, tests and docs (README) |
| Evidence-Linked Promo (grand prize, 5th AI Smartworkthon, track A) | https://evidence-linked-promo.vercel.app | https://github.com/FMsongX2/evidence-linked-promo | Multi-step TypeScript web app where every generated sentence carries a clickable source citation; checking time measured against manual review. AI: runtime models listed in its README |

Direct evidence for the rehearsal: CI runs https://github.com/FMsongX2/clone-rehearsal-issue-tracker/actions · edge-case map with the test for each case https://github.com/FMsongX2/clone-rehearsal-issue-tracker/blob/master/docs/edge-cases.md · end-to-end tests https://github.com/FMsongX2/clone-rehearsal-issue-tracker/blob/master/tests/e2e.spec.ts · fidelity drill results https://github.com/FMsongX2/clone-rehearsal-issue-tracker/blob/master/docs/drill/results.json and https://github.com/FMsongX2/clone-rehearsal-issue-tracker/blob/master/docs/drill/third-party-dialog.json · commit history https://github.com/FMsongX2/clone-rehearsal-issue-tracker/commits/master

## 04. Architecture plan and 72-hour execution breakdown

### 4.1 Visual system and responsive strategy

- **Measure first, then tokenise.** Hour 0–4 produces a measurement sheet for the sealed target at 1440×900 and 390×844: container widths, column proportions, spacing scale, type scale (size, line height, weight, tracking), radii, surface colours, borders and shadows. All values go into one `tokens.css`; components reference tokens only, so a correction is one edit.
- **Grid.** App shell as CSS Grid: `sidebar | main | panel`. In the rehearsal: sidebar 224 px, panel 440 px, 36 px rows, a 4 px spacing grid and a 7-step type scale (11–22 px). Below 768 px the sidebar becomes a drawer, secondary row columns hide, board columns snap at 86 vw, and dialogs become bottom sheets.
- **Typography.** Self-host the target font if it is open; otherwise use the closest open face, matching size, line height and weight before tracking.
- **Checking fidelity.** A built-in overlay (`?overlay`) lays a hand-taken reference screenshot over the build in Difference blend. `scripts/pixeldiff.mjs` reports the mismatched-pixel ratio per screen (goal under 2 % at both viewports). The 2 % figure is a target per screen, not a past result. Playwright `toHaveScreenshot` locks each finished screen so later work cannot drift.
- **Drill, not yet a target measurement.** Linear's app needs an account, so the rehearsal uses its own token values. The fidelity tools were drilled on the rehearsal where the answers are known. A 2 px row-height change at 1440×900 produced a 3.7 % pixel diff (`docs/drill/results.json`), so the 2 % threshold catches spacing errors of that size.

### 4.2 Component tree, routes and data model

```text
App (one capture-phase keyboard listener)
├─ Sidebar (drawer < 768px)
├─ Toolbar: title, search (?q=), filter popovers, ⌘K, New
├─ Routes: "/" ListView → Group → Row | "/board" BoardView → Column → Card
├─ IssuePanel (?issue=KEY)        ├─ CommandPalette (root or property picker)
├─ CreateIssueDialog               ├─ HelpDialog (generated from the shortcut table)
└─ Toasts (Undo)                   └─ MeasureOverlay (?overlay)
```

Anything shareable lives in the URL (`?issue`, `?q`, `status`, `priority`, `assignee`, `label`); unknown values are dropped when parsed. Ephemeral UI (focus, selection, open menus) lives in a separate UI store.

```ts
Issue     { id, key, title, description, status, priority, assigneeId, labelIds[], createdAt, updatedAt, sortOrder }
Workspace { teamKey, nextNumber, issues, members, labels }
```

`sortOrder` is a fractional index, so a drag writes one value instead of renumbering a column.

### 4.3 State machine and persistence

| Event | Guard | Transition | Side effects |
|---|---|---|---|
| dispatch(action) | validation passes | apply via immer, push {label, patches, inverse} (cap 100), clear redo | save, broadcast to other tabs, toast with Undo |
| dispatch rejected | validation error | none | inline/toast error, no history entry |
| undo / redo | stack not empty | apply inverse / forward patches | save, broadcast, toast |
| message from another tab | different tab id | replace workspace, clear history (old patches target another tree) | toast |
| hydrate | storage readable | fresh, loaded, recovered from backup, or reset to sample | toast on recovery or reset |
| save fails | quota or blocked storage | switch to memory mode | warning; app keeps working |

Storage is a versioned envelope `{v, savedAt, tabId, data}` with a last-good backup copied before each write. Newer-schema data is refused rather than misread. If the sealed target needs a server, the action layer gains a transport: actions are applied optimistically and sent to a small REST endpoint (SQLite or Postgres); a rejected request replays the stored inverse patches, the same path as undo, and server changes arrive over Server-Sent Events like other-tab messages do today. Estimated cost: about 6 hours, taken from the 36–52 block.

### 4.4 Shortcuts, motion and accessibility

- One shortcut table feeds the matcher, the help sheet (`?`) and the command menu, so documentation cannot drift. Sequences (`G B`) use a 900 ms window. Letter shortcuts pause while typing; ⌘K and Esc still work. A handler can decline a key so an open dialog keeps it.
- Focus: roving tabindex in lists, focus moves into the panel on open and back to the row on Esc, visible focus rings from a token.
- Motion: durations and easing are tokens; `prefers-reduced-motion` sets every duration to 0 (tested).
- Measuring the target's motion: record each transition at 60 fps, split frames with ffmpeg, count the duration and fit the easing to the tracked edge.
- Quick check without a recording: an in-page probe (`scripts/motion-probe.js`, computed styles only) plus `scripts/fit-easing.mjs`. On the rehearsal's panel it measured 239–242 ms against the 240 ms token and matched the curve's shape (RMS error under 0.01), but single control points were off by up to 0.2, so exact easing values come from the frame method. On a third-party product (the dialog demo in the Radix UI docs) the same probe measured 150.1, 149.9 and 150.1 ms over three runs; the fitted curve varied between two strong ease-out shapes, as expected from this method.

### 4.5 Edge cases and quality checks

| Situation | Behaviour | Automated check in the rehearsal |
|---|---|---|
| Invalid input (empty or 255+ character title, create or rename) | inline error, focus stays, nothing saved | unit + e2e tests |
| Lost work (accidental dialog close) | draft restored from sessionStorage | e2e test |
| Empty states (no matches, empty workspace, bad `?issue=` link) | clear message and one next action | e2e tests (the bad-link test caught a real Esc bug, now fixed) |
| Damaged or unavailable storage (corrupt save, quota, blocked) | backup restored or memory mode, with a visible warning | unit + e2e tests |
| Two tabs open | broadcast sync, stale undo history cleared | unit test |
| Offline | app keeps working, sidebar notice | e2e test |
| Keyboard conflicts (typing, Esc with a dialog over the panel, broken sequences) | letters ignored while typing; Esc closes the top layer only | unit + e2e tests |
| Drag cancelled, or dropped into an empty column | card returns on Esc; empty columns accept drops; Undo restores | e2e tests |
| 390 px | drawer, no horizontal overflow | e2e test + visual baseline |
| Console hygiene | every e2e test fails on any console error or warning | e2e gate |
| First paint | skeleton rows, `aria-busy` | none (component only) |

The rehearsal documents 29 edge cases: 28 have an automated test and the first-paint skeleton is code-only (`docs/edge-cases.md`). Writing these tests found two real bugs before submission: Esc did nothing on a not-found issue link, and keyboard dragging could not leave a column because the tilted drag preview skewed the measured position. Both are fixed.

### 4.6 72-hour plan (solo)

| Hours | Focus | Work |
|---|---|---|
| 0–4 | Study | Use the target, list every flow from the parity checklist, measure both viewports, record transitions, turn the checklist into an ordered task list |
| 4–12 | Systems | Scaffold from the rehearsal template, tokens, shell grid, data model, action layer, persistence |
| 12–36 | Systems → UI | Core workflows end to end (create, edit, filter, search, undo, persistence), keyboard map |
| 36–52 | UI craft | Motion, responsive, empty, loading and error states; overlay and pixel-diff pass per screen |
| 52–64 | Quality | Playwright flows, visual baselines, edge-case table, bug fixing |
| 64–72 | Ship | README, AI disclosure, deploy and check the live URL, 60-second walkthrough video |

Solo role split: systems logic runs first (hours 4–36) and visual craft follows (36–52). A working app exists by hour 36, so every later hour raises fidelity. Sleep is planned as two 6-hour blocks (one inside hours 24–36, one inside 52–64), leaving the last 8 hours awake for shipping. Speed reference: the rehearsal was built in one evening with agent assistance; its commit log (6 Dec 23:48 to 7 Dec 00:56 KST) shows the first working pass and the follow-up fixes. The remaining Finale hours go to measured fidelity, where most of the Round 2 points are.

## 05. Tech stack and AI disclosure plan

| Layer | Choice | Why for 72 hours |
|---|---|---|
| Build | Vite, React 19, TypeScript (strict) | Static deploy, fast reloads, already rehearsed |
| Styling | Hand-written CSS with tokens | Clean-room rule, every value measurable and editable in one file |
| State | zustand as a container, own action layer on immer patches | Undo/redo for every change without extra code per feature |
| Persistence | localStorage envelope + BroadcastChannel; SQLite/Postgres API only if the target needs a server | No backend unless required |
| Primitives | Radix UI (dialog, popover), cmdk, dnd-kit, Lucide icons, all unstyled or icon-only | Accessible focus handling built in; all styling stays custom. Every third-party package is listed with version use and licence in the README, as in the rehearsal |
| Testing | Vitest, Playwright with screenshot baselines | Reliability score and regression safety |
| Deploy | Vercel | Live URL in minutes, stays up through judging |

**AI disclosure plan.** AI coding assistants are used and will be disclosed exactly. The rehearsal was built with Claude (Anthropic) as a coding agent under the builder's direction, and its README says so. For the Finale, the README will list each tool and what it was used for (for example: generating test scaffolds, drafting reducer code that is then covered by tests). Every module is described in the architecture document so each line can be explained.

**Clean-room plan.** No scraping, mirrors, copied bundles or hotlinked assets. Target values are measured in DevTools and retyped as tokens. Reference screenshots stay local, and every screen carries a visible attribution line; in the rehearsal it reads "Clone Hackathon practice build · independent clean-room rehearsal, not affiliated with Linear", and the Finale build will use the same line with the target's name (`docs/clean-room.md` in the rehearsal repository).
