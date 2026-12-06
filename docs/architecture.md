# Architecture

## Component tree

```text
main.tsx
└─ StoresProvider (workspace store + UI store)
   └─ BrowserRouter
      └─ App ─────────────── one capture-phase keydown listener (useShortcuts → keymap.ts)
         ├─ Sidebar            nav (Issues, Board), New issue, Shortcuts, Reset; drawer below 768px
         ├─ main
         │  ├─ Toolbar          title + count, search (#search, URL ?q=), filter popovers, ⌘K, New issue
         │  ├─ Routes
         │  │  ├─ "/"     ListView   status groups → Row (roving tabindex, checkbox select)
         │  │  └─ "/board" BoardView  Column (droppable) → SortableCard → Card (dnd-kit, keyboard sensor)
         │  └─ attribution     "Clone Hackathon practice build" label
         ├─ IssuePanel          right panel driven by ?issue=KEY (title/description drafts, property pickers)
         ├─ CommandPalette      cmdk dialog: root commands + issue search, or a property picker
         ├─ CreateIssueDialog   Radix dialog, validation, ⌘↵, "create more", session draft
         ├─ HelpDialog          generated from the same SHORTCUTS table the matcher uses
         ├─ Toasts              polite live region, Undo on the newest change
         └─ MeasureOverlay      ?overlay only: reference screenshot over the app for fidelity checks
```

## Routes and URL state

| URL | Meaning |
|---|---|
| `/` | List grouped by status |
| `/board` | Kanban board, drag between columns |
| `?issue=CLN-12` | Detail panel open on that issue (works on both views, survives reload, shareable) |
| `?q=…&status=…&priority=…&assignee=…&label=…` | Filters; unknown values are dropped when parsed (`filtersFromParams`) |
| `?overlay` | Measurement overlay |

Everything a user can share or reload lives in the URL. Ephemeral UI (focus, selection, open menus) lives in the UI store.

## Data model

```ts
Issue     { id, key, title, description, status, priority, assigneeId, labelIds[], createdAt, updatedAt, sortOrder }
Workspace { teamKey, nextNumber, issues: Record<id, Issue>, members: Record<id, Member>, labels: Record<id, Label> }
```

`sortOrder` is a fractional index: moving a card writes one number between its neighbours instead of renumbering a column.

## State machine for changes

Every write is an `Action`. The store runs it through immer's `produceWithPatches`, so each change yields forward and inverse patches.

| Event | Guard | Transition | Side effects |
|---|---|---|---|
| `dispatch(action)` | `applyAction` validates (title required, ≤255 chars, unique id) | `ws → next`, push `{label, patches, inverse}` to `past` (max 100), clear `future` | save, broadcast, toast with Undo |
| `dispatch` rejected | `ValidationError` | none | error toast; no history entry |
| `undo()` | `past` not empty | apply `inverse`, move entry to `future` | save, broadcast, toast |
| `redo()` | `future` not empty | apply `patches`, move entry to `past` | save, broadcast, toast |
| remote message | `tabId` differs | replace `ws`, clear `past`/`future` (old patches target a different tree) | toast "Updated from another tab" |
| `hydrate()` | storage readable | `fresh` / `loaded` / `recovered` (backup) / `reset` (sample data) | toast for recovered or reset |
| save fails | quota or storage error | `storageMode: local → memory` | error toast, sidebar warning; app keeps working |

The same reducer runs in tests (`src/store/workspace.test.ts`) and in the browser.

## Persistence

`localStorage` key `cln.workspace` holds `{ v: 1, savedAt, tabId, data }`. Before each write the previous value is copied to `cln.workspace.backup`, so a truncated or corrupted write can be recovered on next load. Envelopes from a newer schema are refused rather than misread. A `BroadcastChannel` named `cln.sync` carries each saved workspace to other tabs.

## Keyboard layer

`keymap.ts` holds one table of shortcuts. `createMatcher` turns key chords into shortcut ids, supports two-step sequences (`g b`) with a 900 ms window, and ignores single-letter shortcuts while a text field has focus. `useShortcuts` installs one capture-phase listener so a handler can decline a key (return `false`) and leave it to an open dialog. The help dialog and the command menu both render from the same table, so documentation cannot drift from behaviour.

## Reuse for a different Finale target

| Layer | Reused as is | Replaced per target |
|---|---|---|
| Command history, persistence envelope, multi-tab sync | yes | entity types and actions |
| Keymap matcher, help sheet, palette shell | yes | shortcut table |
| Tokens file, motion tokens, reduced-motion rules | structure | every value, from measurements |
| Overlay and pixel-diff scripts, Playwright visual baselines | yes | screens and viewports |
| Views (list, board, panel) | patterns only | layout and components |
