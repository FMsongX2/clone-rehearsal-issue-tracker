# Clean-room protocol

This repository is a practice build for the haX.baby Clone Hackathon. The reference product (Linear) was studied only through its public documentation and the publicly described behaviour of its keyboard-first workflow. No account, no target page source and no target assets were used.

## What was used

- Public behaviour descriptions: a command menu on ⌘K, `/` to search, `G` then a letter to navigate, `?` for the shortcut list (Linear's public "Navigating Linear" guide).
- General product patterns common to issue trackers: status groups, priorities, assignees, labels, a board view.

## What was not used

- No scraping, mirroring (HTTrack, curl, wget) or saved pages of the reference product.
- No copied CSS, JavaScript, fonts, icons, logos or images from the reference product. Status and priority glyphs are drawn in `src/ui/glyphs.tsx`; other icons come from Lucide (ISC).
- No forks or code from public "Linear clone" repositories. They were reviewed only to decide not to use them (unclear asset provenance, copied templates).
- No hotlinked assets of any kind; the build is self-contained.

## How a Finale target is measured without copying

1. Use the target as a normal user in a browser. Take screenshots by hand at 1440×900 and 390×844 for local comparison only. Reference screenshots are never committed.
2. Read sizes, spacing, colours and durations with DevTools and write them down as numbers in `src/styles/tokens.css`. Values are retyped, not copied stylesheets.
3. Compare with the overlay (`?overlay`) and `scripts/pixeldiff.mjs`, then adjust tokens (see `measurement-pipeline.md`).

## Labelling

Every screen carries "Clone Hackathon practice build · independent clean-room rehearsal, not affiliated with Linear". The app has no sign-in screen.
