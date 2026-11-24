// Every screen opens without an error, with no data and with sample data.
const { test, expect } = require('./fixtures');
const { SAMPLE, start, tab, openSettings, openDataSheet } = require('./app');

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
      await openApp(page);
      await expect(page.getByText('Your Financial Reality')).toBeVisible();
      await page.getByText("Skip — I'll set one up later").click();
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
      await expect(page.getByText(/Minimum payment estimated/)).toBeVisible();
      await page.getByRole('button', { name: '🏦 Savings' }).click();
      await expect(page.getByText(/savings goal/i).first()).toBeVisible();
      await tab(page, 'GRAPHS');
      await tab(page, 'MORE');
      await expect(page.getByText('MORE TOOLS')).toBeVisible();
      // The More sheet covers the tab bar; tap above it to close.
      await page.mouse.click(195, 250);
      await expect(page.getByText('MORE TOOLS')).toBeHidden();
      await tab(page, 'HOME');
      await expect(page.getByText('This month', { exact: true })).toBeVisible();
      expect(errors).toEqual([]);
    });

    for (const tool of ['Credit & Interest', 'Gig Library', 'Savings']) {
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
      for (const section of ['👤 General', '🥗 Nutrition', '✂️ Training', '🔒 Privacy', '💾 Data']) {
        await page.getByRole('button', { name: section }).click();
        await page.waitForTimeout(200);
      }
      await expect(page.getByText('Data Management')).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('data sheet: export and import tabs', async ({ page, errors }) => {
      await start(page, data);
      await openDataSheet(page, 'export');
      await page.getByRole('button', { name: /Import/ }).first().click();
      await expect(page.getByText(/Import from ZIP/)).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('light mode toggle', async ({ page, errors }) => {
      await start(page, data);
      await page.locator('button', { hasText: '☀️' }).first().click();
      await page.waitForTimeout(300);
      await tab(page, 'BILLS');
      expect(errors).toEqual([]);
    });
  });
}
