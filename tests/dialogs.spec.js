// In dark mode, a dialog's backdrop must dim the screen behind it (at least as much
// as the light theme does), so the screen behind does not show through and make the dialog hard to read.
const { test, expect, fullScreenOverlays, alphaOf } = require('./fixtures');
const { UI_FIXES, moreSheetOpen, SAMPLE, start, tab, openSettings, openDataSheet } = require('./app');

const DIALOGS = {
  'settings': (page) => openSettings(page),
  // The fixed build has no separate backup sheet (backup is in Settings).
  ...(UI_FIXES ? {} : { 'backup and restore': (page) => openDataSheet(page, 'export') }),
  'more tools sheet': async (page) => { await tab(page, 'MORE'); await moreSheetOpen(page); },
  'privacy lock': async (page) => { await page.locator('button', { hasText: '🔓' }).click(); await page.getByText(/^🔒 (Privacy Lock|PIN lock)$/).waitFor(); },
};

// Dialogs whose backdrop is see-through today. Each one flips to an unexpected
// pass when it is fixed; remove it from this list then.
// Today every dark-mode backdrop is invisible: the dark theme sets --c-overlay to
// "var(--c-overlay)", which points at itself, so the browser draws nothing.
const SEE_THROUGH = 'Known bug: the dark theme sets --c-overlay to var(--c-overlay) (itself), so the backdrop is transparent. Remove this entry when the fix lands.';
const KNOWN_SEE_THROUGH = {
  'settings': SEE_THROUGH,
  'backup and restore': SEE_THROUGH,
  'more tools sheet': SEE_THROUGH,
};

// The backdrop must dim at least as much as the light theme's own overlay
// (rgba(0,0,0,0.6)). The bug this guards against is no dimming at all (alpha 0).
const MIN_BACKDROP_ALPHA = 0.6;

for (const [name, open] of Object.entries(DIALOGS)) {
  test(`${name} dialog has a dimmed backdrop in dark mode`, async ({ page }) => {
    if (!UI_FIXES && KNOWN_SEE_THROUGH[name]) test.fail(true, KNOWN_SEE_THROUGH[name]);
    await start(page, SAMPLE);
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).not.toBe('light');
    await open(page);
    await page.waitForTimeout(300);
    const overlays = await fullScreenOverlays(page);
    expect(overlays.length, 'no full-screen layer found behind the dialog').toBeGreaterThan(0);
    const most = Math.max(...overlays.map((o) => alphaOf(o.background) * Number(o.opacity)));
    expect(most, `backdrop colors: ${overlays.map((o) => o.background).join(', ')}`).toBeGreaterThanOrEqual(MIN_BACKDROP_ALPHA);
  });
}
