// Breaks found by attacking the app on purpose (bad saved data, bad backup files,
// two tabs, the PIN lock, money math, the bills spreadsheet), each with the test
// that showed it. Every test here failed before its fix.
const fs = require('fs');
const { test, expect, readStorage, openApp, settle } = require('./fixtures');
const { UI_FIXES, SAMPLE, start, tab, openSettings } = require('./app');

test.skip(!UI_FIXES, 'Runs on the build with the UI review fixes.');

const RENT = SAMPLE.ft_finance_bills[0];

async function typePin(page, pin) {
  for (const d of pin) await page.getByRole('button', { name: d, exact: true }).click();
}

async function setPin(page, pin) {
  await page.locator('button', { hasText: '🔓' }).click();
  await page.getByRole('button', { name: 'Set up PIN' }).click();
  await typePin(page, pin);
  await expect(page.getByText('Confirm your PIN')).toBeVisible();
  await typePin(page, pin);
  await settle(page);
}

async function tryRestore(page, testInfo, content) {
  const file = testInfo.outputPath('restore.json');
  fs.writeFileSync(file, content);
  page.on('dialog', (d) => d.accept());
  await openSettings(page);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore a backup' }).click()]);
  await chooser.setFiles(file);
  await settle(page, 900);
}

test('damaged saved data (a list holding an empty entry, a paid log that is empty) still opens the budget', async ({ page, errors }) => {
  // Before: the Home screen read bill.category on the empty entry and crashed on
  // every open, so the person only ever saw "Something went wrong".
  await start(page, { ft_finance_bills: [null, RENT], ft_finance_log: null, ft_finance_debts: null });
  await expect(page.getByText('Something went wrong')).toHaveCount(0);
  await tab(page, 'BILLS');
  await expect(page.getByText('Rent', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Something went wrong')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('restore refuses backups that would break the app', () => {
  test('a bill whose name is not plain text is refused, and nothing changes', async ({ page }, testInfo) => {
    // Before: it was restored, and every open after that crashed on the name.
    await start(page, SAMPLE);
    await tryRestore(page, testInfo, JSON.stringify({
      app: 'Budget Life',
      data: { ft_finance_bills: [{ id: 'b9', name: { text: 'Rent' }, category: 'Housing', amount: 900, dueDay: 1 }] },
    }));
    await expect(page.getByText('That backup looks damaged, so nothing was changed.')).toBeVisible();
    const saved = await readStorage(page, ['ft_finance_bills']);
    expect(saved.ft_finance_bills).toEqual(SAMPLE.ft_finance_bills);
  });

  test('a "backup" whose data is a list wipes nothing', async ({ page }, testInfo) => {
    // Before: a list passed the check, held none of the budget's parts, and the
    // restore deleted every one of them.
    await start(page, SAMPLE);
    await tryRestore(page, testInfo, JSON.stringify({ app: 'Budget Life', data: [] }));
    await expect(page.getByText('That backup looks damaged, so nothing was changed.')).toBeVisible();
    const saved = await readStorage(page, ['ft_finance_bills', 'ft_finance_incomes']);
    expect(saved.ft_finance_bills).toEqual(SAMPLE.ft_finance_bills);
    expect(saved.ft_finance_incomes).toEqual(SAMPLE.ft_finance_incomes);
  });

  test('a restore that cannot finish saving puts the old budget back', async ({ page }, testInfo) => {
    // Before: the bills were already replaced when saving the debts failed, the
    // rest were deleted, and the app still said "Backup restored".
    await start(page, SAMPLE);
    await page.evaluate(() => {
      const set = window.storage.set;
      window.storage.set = async (k, v) => (k === 'ft_finance_debts' ? null : set(k, v));
    });
    await tryRestore(page, testInfo, JSON.stringify({
      app: 'Budget Life',
      data: {
        ft_finance_bills: [{ id: 'b9', name: 'Backup bill', category: 'Other', amount: 9, dueDay: 2 }],
        ft_finance_debts: [{ id: 'd9', name: 'Backup debt', balance: 100, apr: 5, limit: 0, type: 'revolving', minPayment: 25 }],
      },
    }));
    await expect(page.getByText(/The backup couldn't be saved on this phone, so nothing was changed/)).toBeVisible();
    const saved = await readStorage(page, ['ft_finance_bills', 'ft_finance_incomes', 'ft_finance_log']);
    expect(saved.ft_finance_bills).toEqual(SAMPLE.ft_finance_bills);
    expect(saved.ft_finance_incomes).toEqual(SAMPLE.ft_finance_incomes);
    expect(saved.ft_finance_log).toEqual(SAMPLE.ft_finance_log);
  });
});

test('closing and opening the app after five wrong PINs still makes you wait', async ({ page }) => {
  // Before: the wrong-try count and the 30-second wait lived only in memory, so
  // reopening the app gave five fresh tries straight away.
  await start(page, SAMPLE);
  await setPin(page, '2580');
  await page.reload();
  await page.waitForTimeout(800);
  for (let i = 0; i < 5; i++) { await typePin(page, '1111'); await page.waitForTimeout(250); }
  await expect(page.getByText(/Too many wrong tries\. Wait 30 seconds/)).toBeVisible();
  await page.reload();
  await page.waitForTimeout(800);
  await expect(page.getByText(/Too many wrong tries\. Wait 30 seconds/)).toBeVisible();
  await typePin(page, '2580');
  await page.waitForTimeout(400);
  await expect(page.getByText(/2,750/)).toHaveCount(0);
});

test('opening Graphs does not reorder your debts', async ({ page }) => {
  // Before: Graphs sorted the saved list of debts in place (highest rate first),
  // so the Debts list changed order after a look at Graphs.
  const debts = [
    { id: 'debtA', name: 'Car loan', balance: 6000, apr: 5, limit: 0, type: 'good', minPayment: 180 },
    { id: 'debtB', name: 'Store card', balance: 1800, apr: 24.99, limit: 3000, type: 'revolving', minPayment: 36 },
  ];
  await start(page, { ...SAMPLE, ft_finance_debts: debts });
  await tab(page, 'GRAPHS');
  await expect(page.getByText('Debt breakdown')).toBeVisible();
  await tab(page, 'BILLS');
  await page.getByRole('button', { name: '💳 Debts' }).click();
  await expect(page.getByText('Store card', { exact: true }).first()).toBeVisible();
  const text = await page.locator('body').innerText();
  expect(text.indexOf('Car loan')).toBeGreaterThanOrEqual(0);
  expect(text.indexOf('Car loan')).toBeLessThan(text.indexOf('Store card'));
});

test('a minus amount on a savings goal takes money out instead of adding it', async ({ page }) => {
  // The box says "Amount to add or take out". Before: -50 was turned into +50.
  await start(page, { ft_finance_savings_goals: SAMPLE.ft_finance_savings_goals });
  await tab(page, 'BILLS');
  await page.getByRole('button', { name: '🏦 Savings' }).click();
  await page.getByLabel('Amount to add or take out').first().fill('-50');
  await page.getByRole('button', { name: '+ Add', exact: true }).first().click();
  await settle(page);
  const { ft_finance_savings_goals: goals } = await readStorage(page, ['ft_finance_savings_goals']);
  expect(goals[0].saved).toBe(100);
});

test('the bills spreadsheet keeps accents and emoji when Excel opens it', async ({ page }, testInfo) => {
  // Before: no UTF-8 byte-order mark, so Excel read "Café ☕" as "CafÃ© â˜•".
  await start(page, { ft_finance_bills: [{ ...RENT, name: 'Café ☕' }] });
  await openSettings(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export bills as a spreadsheet' }).click(),
  ]);
  const file = testInfo.outputPath('bills.csv');
  await download.saveAs(file);
  const bytes = fs.readFileSync(file);
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  expect(bytes.toString('utf8')).toContain('Café ☕');
});

test('two tabs open at once: marking a bill paid in one is not undone by the other', async ({ page, context }) => {
  // Before: each tab kept its own copy of the paid log and wrote all of it back,
  // so the second tab's save erased what the first tab had just marked paid.
  await start(page, { ...SAMPLE, ft_finance_log: {} });
  const other = await context.newPage();
  await openApp(other);
  await tab(page, 'BILLS');
  await tab(other, 'BILLS');
  await page.getByRole('button', { name: 'Mark paid: Rent' }).click();
  await settle(page, 800);
  await other.getByRole('button', { name: 'Mark paid: Phone' }).click();
  await settle(other, 800);
  const { ft_finance_log: log } = await readStorage(page, ['ft_finance_log']);
  const paid = Object.keys(log || {}).filter((k) => !k.endsWith('_date') && log[k] === true);
  expect(paid.some((k) => k.startsWith('bill1_')), `paid log: ${JSON.stringify(log)}`).toBe(true);
  expect(paid.some((k) => k.startsWith('bill2_')), `paid log: ${JSON.stringify(log)}`).toBe(true);
  await other.close();
});
