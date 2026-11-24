// Something done in the evening in a US time zone belongs to that local day and
// month, not to the next one (which is where UTC already is).
const { test, expect, readStorage, settle } = require('./fixtures');
const { UI_FIXES, SAMPLE, start, tab } = require('./app');

// 8:30 PM on Monday, November 30 in Los Angeles is already December 1 in UTC.
const EVENING_LAST_DAY = new Date('2026-12-01T04:30:00Z');

test.use({ timezoneId: 'America/Los_Angeles' });

test('the test browser really is on Pacific time', async ({ page }) => {
  await page.clock.install({ time: EVENING_LAST_DAY });
  await page.goto('/manifest.json');
  expect(await page.evaluate(() => new Date().getDate())).toBe(30);
});

test('a bill marked paid on the evening of Nov 30 counts as paid for November', async ({ page }) => {
  test.fail(!UI_FIXES, 'Known bug: the paid month comes from toISOString() (UTC), so this lands in December. Remove this line when the fix lands.');
  await page.clock.install({ time: EVENING_LAST_DAY });
  await start(page, { ft_finance_bills: SAMPLE.ft_finance_bills });
  await tab(page, 'BILLS');
  await page.getByRole('button', { name: 'Mark paid' }).first().click();
  await settle(page);
  const { ft_finance_log: log } = await readStorage(page, ['ft_finance_log']);
  const keys = Object.keys(log || {});
  expect(keys, `paid log keys: ${keys.join(', ')}`).toContain('bill1_2026-11');
  expect(keys.some((k) => k.includes('2026-12'))).toBe(false);
});

test('a bill paid in November shows as paid on the evening of Nov 30', async ({ page }) => {
  test.fail(!UI_FIXES, 'Known bug: the screen reads this month from UTC, so on Nov 30 evening it already shows December as unpaid. Remove this line when the fix lands.');
  await page.clock.install({ time: EVENING_LAST_DAY });
  await start(page, { ft_finance_bills: [SAMPLE.ft_finance_bills[0]], ft_finance_log: { 'bill1_2026-11': true, 'bill1_2026-11_date': '2026-11-01' } });
  await tab(page, 'BILLS');
  await expect(page.getByRole('button', { name: 'Mark paid' })).toHaveCount(0);
});

test('a weekly paycheck logged on Nov 30 evening is dated Nov 30', async ({ page }) => {
  await page.clock.install({ time: EVENING_LAST_DAY });
  await start(page, { ft_finance_incomes: SAMPLE.ft_finance_incomes });
  await tab(page, 'INCOME');
  await page.getByRole('button', { name: /Log this week's pay/ }).click();
  const amounts = page.locator('input[type=number]');
  const n = await amounts.count();
  // The two income boxes at the top are the sources; the new boxes are this week's pay.
  for (let i = n - 1; i >= Math.max(0, n - 2); i--) await amounts.nth(i).fill('300');
  await page.getByRole('button', { name: /^(Save|Log|Add|Done)/ }).last().click();
  await settle(page);
  const { ft_finance_weekly_pay: pay } = await readStorage(page, ['ft_finance_weekly_pay']);
  expect(pay && pay.length, 'no paycheck was saved').toBeTruthy();
  expect(pay[pay.length - 1].date).toBe('2026-11-30');
});
