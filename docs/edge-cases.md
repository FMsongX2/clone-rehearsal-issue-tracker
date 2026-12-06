# Edge cases: situation → behaviour → test

| Situation | Behaviour | Test |
|---|---|---|
| Empty or whitespace title on create | Inline error under the field, focus returns to the title, nothing saved | `workspace.test.ts` "rejects an empty title…", e2e "creates an issue from the keyboard…" |
| Title over 255 characters | Same validation message with the limit | `workspace.test.ts` "rejects a title longer than 255 characters, including on rename" |
| Inline rename to an empty title | Error shown, previous title kept | e2e "keeps the old title when an inline rename is emptied" |
| Accidental dialog close while typing | Draft kept in `sessionStorage`, restored on reopen | e2e "keeps an unsent draft when the create dialog is closed by accident" |
| No issues match search or filters | "No issues match these filters" with a Clear button | e2e "filters from the URL, shows the empty state…" |
| Workspace has no issues | "No issues yet" with a Create button | e2e "shows the first-run empty state when the workspace has no issues" |
| Hand-edited URL with unknown filter values | Unknown values dropped, valid ones kept | `keymap.test.ts` "drops unknown filter values…" |
| `?issue=` points to a deleted or mistyped key | Panel shows "Issue not found"; Esc closes it | e2e "shows 'Issue not found' for a deleted or mistyped issue link" |
| Deleting the issue that is open | Panel closes, selection cleared, Undo restores it | `workspace.test.ts` "restores deleted issues…" |
| Corrupted saved data (truncated write) | Restore last good backup with a toast | `workspace.test.ts` "recovers from a corrupted primary copy…" |
| Primary and backup both unreadable | Start from sample data with a toast | `workspace.test.ts`, e2e "recovers when saved data is corrupted" |
| Data saved by a newer app version | Refused, not misread | `workspace.test.ts` "refuses data written by a newer schema…" |
| Storage quota exceeded | Switch to memory mode, toast and sidebar warning, app keeps working | `workspace.test.ts` "switches to memory mode…" |
| Storage blocked (private mode, disabled) | Memory mode from the start | `workspace.test.ts` "keeps working without any storage" |
| Same workspace open in two tabs | Each save is broadcast; the other tab applies it and drops its now-invalid undo history | `workspace.test.ts` "multi-tab sync" |
| Letter shortcut pressed while typing | Ignored; ⌘K and Esc still work | `keymap.test.ts` "ignores letter shortcuts while typing…" |
| Broken key sequence (`g` then `c`) | The second key still runs its own shortcut | `keymap.test.ts` "lets a single-key shortcut start…" |
| Esc with a dialog open | The dialog closes; the panel behind stays open | e2e "Esc closes a dialog first and leaves the issue panel open" |
| Esc in the detail panel | Panel closes and focus returns to the row | e2e "Escape closes the detail panel…" |
| Issue command with nothing focused | Toast "Focus an issue first (J/K)" | e2e "asks for a focused issue before running an issue command" |
| Keyboard drag cancelled with Esc | Card returns, nothing saved, no toast | e2e "keyboard drag: Esc cancels…" |
| Drag into an empty column (filtered board) | Card lands at the top of the empty column; Undo restores it | e2e "a filter that empties board columns still accepts drops by keyboard", "…Undo restores it" |
| Label toggle on a mixed selection | Adds to all first; removes only when all have it | `workspace.test.ts` "toggles a label on a mixed selection…" |
| Undo history grows without bound | Capped at 100 steps | `workspace.test.ts` "keeps at most 100 undo steps" |
| Reduced motion preference | All durations become 0 | e2e "reduced motion turns transition durations to zero" |
| 390 px wide screen | Sidebar becomes a drawer, rows drop labels and dates, no horizontal page overflow | e2e "mobile 390" with a visual baseline |
| Console errors or warnings | Every e2e flow fails on any console error, warning or page error | `boot()` in `tests/e2e.spec.ts` |
| Network goes offline | Everything keeps working (no network needed); sidebar notice while offline | e2e "keeps working offline and says so" |
| First paint before hydration | Skeleton rows, `aria-busy` on main | `ListSkeleton` (no automated test) |
