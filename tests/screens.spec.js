// Every screen opens without an error, with no data and with sample data.
const { test, expect } = require('./fixtures');
const { UI_FIXES, MORE_TOOLS, moreSheetOpen, SAMPLE, start, tab, openSettings, openDataSheet } = require('./app');

const DATASETS = { empty: {}, 'sample data': SAMPLE };

test('the app under test is Budget Life', async ({ page }) => {
  await start(page);
  expect(await page.evaluate(() => window.VICTIS_LIFE_TAB)).toBe(17);
  expect(await page.title()).toMatch(/Budget Life/);
});

for (const [label, data] of Object.entries(DATASETS)) {
  test.describe(`screens (${label})`, () => {
    test('first launch shows the welcome, then the budget', async ({ page, errors }) => {
      const { openApp, seedStorage } = require('./fixtures');
      await seedStorage(page, data);
      if (UI_FIXES) {
        await page.goto('/index.html');
        await expect(page.getByText('Your money, in one place')).toBeVisible();
        await page.getByText("Skip, I'll set one up later").click();
      } else {
        await openApp(page);
        await expect(page.getByText('Your Financial Reality')).toBeVisible();
        await page.getByText("Skip — I'll set one up later").click();
      }
      await expect(page.getByText('This month', { exact: true })).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('bottom tabs: home, income, bills, graphs, more', async ({ page, errors }) => {
      await start(page, data);
      await expect(page.getByText('This month', { exact: true })).toBeVisible();
      await tab(page, 'INCOME');
      await expect(page.getByText('INCOME SOURCES')).toBeVisible();
      await tab(page, 'BILLS');
      await expect(page.getByText('Monthly total')).toBeVisible();
      await page.getByRole('button', { name: '💳 Debts' }).click();
      if (UI_FIXES) await expect(page.getByRole('button', { name: '+ Add a debt' })).toBeVisible();
      else await expect(page.getByText(/Minimum payment estimated/)).toBeVisible();
      await page.getByRole('button', { name: '🏦 Savings' }).click();
      await expect(page.getByText(/savings goal/i).first()).toBeVisible();
      await tab(page, 'GRAPHS');
      await tab(page, 'MORE');
      await moreSheetOpen(page);
      // The More sheet covers the tab bar; tap above it to close.
      await page.mouse.click(195, 250);
      if (UI_FIXES) await expect(page.getByRole('button', { name: /Need cash fast\?/ })).toBeHidden();
      else await expect(page.getByText('MORE TOOLS')).toBeHidden();
      await tab(page, 'HOME');
      await expect(page.getByText('This month', { exact: true })).toBeVisible();
      expect(errors).toEqual([]);
    });

    for (const tool of MORE_TOOLS) {
      test(`more tools: ${tool}`, async ({ page, errors }) => {
        await start(page, data);
        await tab(page, 'MORE');
        await page.locator('button').filter({ hasText: tool }).filter({ hasText: /\n|[a-z]{6,}/ }).last().click();
        await page.waitForTimeout(400);
        expect(errors).toEqual([]);
      });
    }

    test('settings: every section', async ({ page, errors }) => {
      await start(page, data);
      await openSettings(page);
      if (UI_FIXES) {
        for (const b of ['Light', 'Dark', 'Set up a PIN', 'Save a backup', 'Restore a backup', 'Export bills as a spreadsheet']) {
          await expect(page.getByRole('button', { name: b, exact: true })).toBeVisible();
        }
        await page.getByRole('button', { name: 'Privacy policy' }).click();
        await page.waitForTimeout(300);
      } else {
        for (const section of ['👤 General', '🥗 Nutrition', '✂️ Training', '🔒 Privacy', '💾 Data']) {
          await page.getByRole('button', { name: section }).click();
          await page.waitForTimeout(200);
        }
        await expect(page.getByText('Data Management')).toBeVisible();
      }
      expect(errors).toEqual([]);
    });

    test('data sheet: export and import tabs', async ({ page, errors }) => {
      test.skip(UI_FIXES, 'The fixed build has no data sheet: backup and restore are buttons in Settings (backup.spec.js).');
      await start(page, data);
      await openDataSheet(page, 'export');
      await page.getByRole('button', { name: /Import/ }).first().click();
      await expect(page.getByText(/Import from ZIP/)).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('light mode toggle', async ({ page, errors }) => {
      await start(page, data);
      if (UI_FIXES) {
        await openSettings(page);
        await page.getByRole('button', { name: 'Light', exact: true }).click();
        await page.getByRole('button', { name: 'Save', exact: true }).click();
      } else {
        await page.locator('button', { hasText: '☀️' }).first().click();
      }
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('light');
      await tab(page, 'BILLS');
      expect(errors).toEqual([]);
    });
  });
}
