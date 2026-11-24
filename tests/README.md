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
| `dialogs.spec.js` | Dialogs in dark mode have an opaque backdrop |
| `layout.spec.js` | No screen is wider than the phone |
| `pin.spec.js` | The privacy PIN is stored only as a hash and hides the budget until the right PIN is entered |

`app.js` holds the sample data and the small helpers for moving around the app.
`fixtures.js` holds the shared setup (network block, error collection, storage helpers).

## Known bugs

Tests that hit a bug nobody has fixed yet are marked `test.fail(...)` with a note
saying what is wrong. They count as passing while the bug is there. When a fix lands,
that test reports "passed unexpectedly" and the run goes red: delete its
`test.fail(...)` line (or its entry in the list at the top of the file) in the same
pull request as the fix.
