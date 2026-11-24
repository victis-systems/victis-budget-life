// What you enter is still there after the app is closed and opened again.
const { test, expect, readStorage, openApp, settle, contains } = require('./fixtures');
const { UI_FIXES, SAMPLE, BUDGET_KEYS, start, tab } = require('./app');

test('income source and bill entered by hand survive a reload', async ({ page, errors }) => {
  await start(page);
  await tab(page, 'INCOME');
  await page.getByPlaceholder(UI_FIXES ? 'Name (for example Part-time job or Tips)' : 'Label (e.g. Part-time, Tips)').fill('Warehouse job');
  await page.getByPlaceholder(UI_FIXES ? 'About how much a month' : 'Estimated monthly take-home').fill('2400');
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await tab(page, 'BILLS');
  await page.getByText('+ Add a bill').click();
  await page.getByPlaceholder('Bill name').fill('Rent');
  await page.getByPlaceholder('0.00').fill('1100');
  await page.getByPlaceholder(/^(e\.g\.|For example) 15$/).fill('1');
  await page.getByRole('button', { name: 'Add bill' }).click();
  await settle(page);

  await page.reload();
  await openApp(page);
  const saved = await readStorage(page);
  expect(contains(saved.ft_finance_incomes, [{ label: 'Warehouse job', amount: 2400 }])).toBe(true);
  expect(contains(saved.ft_finance_bills, [{ name: 'Rent', amount: 1100, dueDay: 1 }])).toBe(true);

  await tab(page, 'INCOME');
  await expect(page.locator('input[value="Warehouse job"]')).toBeVisible();
  await tab(page, 'BILLS');
  await expect(page.getByText('Rent').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('saved budget is unchanged after opening every screen and reloading', async ({ page, errors }) => {
  await start(page, SAMPLE);
  for (const name of ['INCOME', 'BILLS', 'GRAPHS', 'HOME']) await tab(page, name);
  await settle(page);
  await page.reload();
  await openApp(page);
  const saved = await readStorage(page, BUDGET_KEYS);
  for (const key of BUDGET_KEYS) {
    expect(contains(saved[key], SAMPLE[key]), `${key} changed: ${JSON.stringify(saved[key])}`).toBe(true);
  }
  await expect(page.getByText(/\$2,750|2,750/).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('debt and savings goal entered by hand survive a reload', async ({ page, errors }) => {
  await start(page);
  await tab(page, 'BILLS');
  await page.getByRole('button', { name: '💳 Debts' }).click();
  await page.getByText('+ Add a debt').click();
  await page.getByPlaceholder(/^Debt name/).fill('Store card');
  await page.getByPlaceholder('0.00').fill('1800');
  await page.getByPlaceholder(/^(e\.g\.|For example) 24\.99$/).fill('24.99');
  await page.getByPlaceholder(/^(e\.g\.|For example) 5000$/).fill('3000');
  await page.getByRole('button', { name: 'Add debt' }).click();

  await page.getByRole('button', { name: '🏦 Savings' }).click();
  await page.getByText('+ Add a savings goal').click();
  await page.getByPlaceholder(/What are you saving for/).fill('Emergency fund');
  await page.getByPlaceholder('Target amount ($)').fill('1000');
  await page.getByRole('button', { name: 'Add goal' }).click();
  await settle(page);

  await page.reload();
  await openApp(page);
  const saved = await readStorage(page);
  expect(contains(saved.ft_finance_debts, [{ name: 'Store card', balance: 1800, apr: 24.99, limit: 3000 }]), JSON.stringify(saved.ft_finance_debts)).toBe(true);
  expect(contains(saved.ft_finance_savings_goals, [{ name: 'Emergency fund', target: 1000 }]), JSON.stringify(saved.ft_finance_savings_goals)).toBe(true);

  await tab(page, 'BILLS');
  await page.getByRole('button', { name: '💳 Debts' }).click();
  await expect(page.getByText('Store card').first()).toBeVisible();
  await page.getByRole('button', { name: '🏦 Savings' }).click();
  await expect(page.getByText('Emergency fund').first()).toBeVisible();
  expect(errors).toEqual([]);
});
