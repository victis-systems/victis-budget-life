# Tests

Browser tests for this app. They open the real `index.html` in headless Chromium at
phone width (390 px), in the America/Los_Angeles time zone, and never touch the
internet: every request that is not to the local test server is blocked. The app
downloads JSZip from cdnjs for backups, so the tests hand it the copy in
`node_modules` instead.

Nothing here ships with the app. GitHub runs these on every pull request
(`.github/workflows/tests.yml`).

## Run them

```
npm ci
npx playwright install chromium
npx playwright test
```

`npx playwright test --ui` shows each step in a browser window.

## What is covered

| File | What it checks |
| --- | --- |
| `screens.spec.js` | Every screen and settings section opens with no console errors, empty and with sample data |
| `persistence.spec.js` | What you enter is still there after a reload |
| `backup.spec.js` | Backup, then restore on an empty app, brings everything back, and a second restore adds no duplicates |
| `timezone.spec.js` | Something done at 8:30 PM Pacific on Nov 30 lands on Nov 30 and November, not on December 1 (UTC) |
| `dialogs.spec.js` | Dialogs in dark mode dim the screen behind them (backdrop at least 60% opaque) |
| `layout.spec.js` | No screen is wider than the phone |
| `pin.spec.js` | The privacy PIN is stored only as a hash and hides the budget until the right PIN is entered |
| `fixes.spec.js` | What the UI review fixes add: month-end and 31-day months, the savings-habit break, overdue and next-bill wording, weekly pay logged once a week, the PIN on every open and after 5 wrong tries, restore refusing bad files, the last-backup date and the 30-day backup reminder, and the Income tab's "a month short" line. Runs on the fixed build only |
| `break-fix.spec.js` | Breaks found by attacking the app on purpose: damaged saved data, backups that would crash or wipe the app, a restore that fails halfway, the PIN wait surviving a reopen, Graphs reordering debts, taking money out of a savings goal, accents and emoji in the bills spreadsheet, and two tabs open at once. Runs on the fixed build only |
| `report-bug.spec.js` | Report a bug (Settings) sends only the words, the app name and its version; a report made offline waits on the phone and sends when back online; the privacy policy says what it sends. The bug intake is faked: nothing reaches bugs.victis.systems |
| `footer.spec.js` | The bottom of Home has a plain "Created by Victis Systems" link to https://victis.systems (no query string, no referrer) that opens a new tab and leaves the app where it was, with nothing covering it. The site is faked: nothing reaches victis.systems |
| `fonts.spec.js` | The text is drawn in Inter, loaded from the app's own `fonts/` folder (no Google font, no font from outside); the Report a bug sheet is in Inter too, and no request leaves the test server |

`app.js` holds the sample data and the small helpers for moving around the app.
`fixtures.js` holds the shared setup (network block, error collection, storage helpers).

## Two builds of the app

The UI review fixes change some screens (welcome, Settings, button wording). `app.js`
reads `index.html` and sets `UI_FIXES` when it finds the fixed build, and the helpers
follow whichever build is there. So the suite passes on today's `main` and on the
build with the fixes, and the known-bug tests below turn into ordinary tests when
the fixes merge.

## Known bugs

Tests that hit a bug nobody has fixed yet are marked `test.fail(...)` with a note
saying what is wrong. They count as passing while the bug is there. When a fix lands,
that test reports "passed unexpectedly" and the run goes red: delete its
`test.fail(...)` line (or its entry in the list at the top of the file) in the same
pull request as the fix.
