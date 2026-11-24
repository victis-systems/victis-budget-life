// What the UI review fixes add or repair, checked on the fixed build only (the
// old build's screens are different, so these are skipped there; the old bugs
// themselves are covered as expected failures in timezone.spec.js and backup.spec.js).
const fs = require('fs');
const { test, expect, readStorage, seedStorage, openApp, settle } = require('./fixtures');
const { UI_FIXES, SAMPLE, RAW, start, tab, openSettings } = require('./app');

test.skip(!UI_FIXES, 'Runs on the build with the UI review fixes.');

const RENT = SAMPLE.ft_finance_bills[0]; // due the 1st
const PHONE = SAMPLE.ft_finance_bills[1]; // due the 15th

/** Noon in Los Angeles on the given day, so only the date matters. */
const noonPT = (ymd) => new Date(`${ymd}T20:00:00Z`);

test.describe('months on the last day of a month', () => {
  test('on the evening of Oct 31 a bill paid every month shows 12 of the last 12', async ({ page }) => {
    // 8:30 PM Pacific on Oct 31 is already Nov 1 in UTC, and the 31st is where
    // stepping back a month used to skip or repeat one.
    await page.clock.install({ time: new Date('2026-11-01T03:30:00Z') });
    const log = {};
    for (let i = 0; i < 12; i++) {
      const d = new Date(2025, 10 + i, 1); // Nov 2025 .. Oct 2026
      log[`${RENT.id}_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`] = true;
    }
    await start(page, { ft_finance_bills: [RENT], ft_finance_log: log });
    await tab(page, 'BILLS');
    await expect(page.getByText(/paid 12 of the last 12 months/)).toBeVisible();
  });

  test('a savings-habit break taken on Jan 31 ends in February, not March', async ({ page }) => {
    await page.clock.install({ time: noonPT('2027-01-31') });
    await start(page, { ft_finance_floor_goals: SAMPLE.ft_finance_floor_goals });
    await tab(page, 'BILLS');
    await page.getByRole('button', { name: '🏦 Savings' }).click();
    await page.getByRole('button', { name: 'Need a break this month?' }).click();
    await page.getByRole('button', { name: 'Take a break until next month' }).click();
    await settle(page);
    const { ft_finance_floor_goals: goals } = await readStorage(page, ['ft_finance_floor_goals']);
    expect(goals[0].paused).toBe(true);
    expect(goals[0].pauseUntil).toBe('2027-02');
  });

  test('a savings-habit break ends when its month arrives', async ({ page }) => {
    await page.clock.install({ time: noonPT('2026-11-24') });
    const goal = { ...SAMPLE.ft_finance_floor_goals[0], paused: true, pauseUntil: '2026-11' };
    await start(page, { ft_finance_floor_goals: [goal] });
    await tab(page, 'BILLS');
    await page.getByRole('button', { name: '🏦 Savings' }).click();
    await settle(page);
    const { ft_finance_floor_goals: goals } = await readStorage(page, ['ft_finance_floor_goals']);
    expect(goals[0].paused).toBe(false);
  });
});

test.describe('next bill and overdue bills', () => {
  test('a bill due on the 31st is due on Feb 28 in February', async ({ page }) => {
    await page.clock.install({ time: noonPT('2027-02-20') });
    const car = { ...PHONE, id: 'bill31', name: 'Car payment', amount: 300, dueDay: 31 };
    await start(page, { ft_finance_bills: [car] });
    await expect(page.getByText('Next bill due: Car payment, $300 in 8 days.')).toBeVisible();
  });

  test('an unpaid bill past its due day says it is overdue', async ({ page }) => {
    await page.clock.install({ time: noonPT('2026-11-24') });
    await start(page, { ft_finance_bills: [PHONE] });
    await expect(page.getByText(/Phone \(\$45\) was due 9 days ago and isn't marked paid yet\./)).toBeVisible();
  });
});

test('logging this week\'s pay twice keeps one entry for the week', async ({ page }) => {
  await page.clock.install({ time: noonPT('2026-11-24') });
  await start(page, { ft_finance_incomes: SAMPLE.ft_finance_incomes });
  await tab(page, 'INCOME');
  for (const amount of ['300', '320']) {
    await page.getByRole('button', { name: /Log this week's pay/ }).click();
    const boxes = page.locator('input[type=number]');
    const n = await boxes.count();
    for (let i = n - 1; i >= Math.max(0, n - 2); i--) await boxes.nth(i).fill(amount);
    await page.getByRole('button', { name: /^(Save|Log|Add|Done)/ }).last().click();
    await settle(page);
  }
  const { ft_finance_weekly_pay: pay } = await readStorage(page, ['ft_finance_weekly_pay']);
  expect(pay, JSON.stringify(pay)).toHaveLength(1);
  expect(pay[0].total).toBe(640);
});

test.describe('PIN lock', () => {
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

  test('the PIN is asked for every time the app opens', async ({ page, errors }) => {
    await start(page, SAMPLE);
    await setPin(page, '2580');
    await page.reload();
    await page.waitForTimeout(800);
    await expect(page.getByText(/2,750/)).toHaveCount(0);
    await typePin(page, '2580');
    await expect(page.getByText(/2,750/).first()).toBeVisible();
    // And again on the next open: there is no unlock window.
    await page.reload();
    await page.waitForTimeout(800);
    await expect(page.getByText(/2,750/)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('five wrong tries make you wait before trying again', async ({ page }) => {
    await start(page, SAMPLE);
    await setPin(page, '2580');
    await page.reload();
    await page.waitForTimeout(800);
    for (let i = 0; i < 5; i++) { await typePin(page, '1111'); await page.waitForTimeout(250); }
    await expect(page.getByText(/Too many wrong tries\. Wait 30 seconds/)).toBeVisible();
    await expect(page.getByText(/2,750/)).toHaveCount(0);
  });
});

test.describe('restore refuses files that are not good backups', () => {
  async function tryRestore(page, testInfo, content) {
    const file = testInfo.outputPath('restore.json');
    fs.writeFileSync(file, content);
    page.on('dialog', (d) => d.accept());
    await openSettings(page);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore a backup' }).click()]);
    await chooser.setFiles(file);
    await settle(page, 900);
  }

  test('a file from another app changes nothing', async ({ page }, testInfo) => {
    await start(page, SAMPLE);
    await tryRestore(page, testInfo, JSON.stringify({ app: 'Something else', data: { ft_finance_bills: [] } }));
    await expect(page.getByText("That file isn't a Budget Life backup.")).toBeVisible();
    const saved = await readStorage(page, ['ft_finance_bills']);
    expect(saved.ft_finance_bills).toEqual(SAMPLE.ft_finance_bills);
  });

  test('a damaged backup changes nothing', async ({ page }, testInfo) => {
    await start(page, SAMPLE);
    await tryRestore(page, testInfo, JSON.stringify({ app: 'Budget Life', data: { ft_finance_bills: 'not a list' } }));
    await expect(page.getByText('That backup looks damaged, so nothing was changed.')).toBeVisible();
    const saved = await readStorage(page, ['ft_finance_bills']);
    expect(saved.ft_finance_bills).toEqual(SAMPLE.ft_finance_bills);
  });

  test('a file that is not JSON changes nothing', async ({ page }, testInfo) => {
    await start(page, SAMPLE);
    await tryRestore(page, testInfo, 'this is not a backup');
    await expect(page.getByText(/That file couldn't be read/)).toBeVisible();
    const saved = await readStorage(page, ['ft_finance_bills']);
    expect(saved.ft_finance_bills).toEqual(SAMPLE.ft_finance_bills);
  });
});

test.describe('backup reminders', () => {
  test('saving a backup records the day, and Settings shows it', async ({ page, errors }) => {
    await page.clock.install({ time: noonPT('2026-11-24') });
    await start(page, SAMPLE);
    await openSettings(page);
    await expect(page.getByText('No backup made on this phone yet.')).toBeVisible();
    await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()]);
    await settle(page);
    const { vs_budget_last_backup: last } = await readStorage(page, ['vs_budget_last_backup']);
    expect(String(last)).toContain('2026-11-24');
    await expect(page.getByText('Last backup made on November 24, 2026.')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('Home reminds you when the last backup is more than 30 days old', async ({ page }) => {
    await page.clock.install({ time: noonPT('2026-11-24') });
    // The app keeps this one as a plain date string, not JSON.
    await seedStorage(page, SAMPLE, { ...RAW, vs_budget_last_backup: '2026-10-01' });
    await openApp(page);
    const more = page.getByRole('button', { name: /^Show (\d+ )?more/ });
    if (await more.count()) await more.first().click();
    await expect(page.getByText(/Your last backup is 54 days old\./)).toBeVisible();
  });
});

test('the Income tab says how much a month you are short when bills cost more than you make', async ({ page, errors }) => {
  await page.clock.install({ time: noonPT('2026-11-24') });
  await start(page, { ft_finance_incomes: [{ id: 'inc1', label: 'Part-time job', amount: '1000' }], ft_finance_bills: SAMPLE.ft_finance_bills });
  await tab(page, 'INCOME');
  await expect(page.getByText('$145 a month short')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Home warns when a minimum payment never lowers the balance', async ({ page, errors }) => {
  await page.clock.install({ time: noonPT('2026-11-24') });
  // $1,800 at 24.99% a year is about $37 of interest a month, more than the $36 minimum.
  await start(page, { ...SAMPLE, ft_finance_debts: SAMPLE.ft_finance_debts });
  const more = page.getByRole('button', { name: /^Show (\d+ )?more/ });
  if (await more.count()) await more.first().click();
  await expect(page.getByText(/Store card: the minimum payment only covers the interest, so the balance won't go down\./)).toBeVisible();
  expect(errors).toEqual([]);
});

test('no such warning when the minimum pays the balance down', async ({ page }) => {
  await page.clock.install({ time: noonPT('2026-11-24') });
  const debt = { ...SAMPLE.ft_finance_debts[0], minPayment: 90 };
  await start(page, { ...SAMPLE, ft_finance_debts: [debt] });
  const more = page.getByRole('button', { name: /^Show (\d+ )?more/ });
  if (await more.count()) await more.first().click();
  await expect(page.getByText('Worth knowing')).toBeVisible();
  await expect(page.getByText(/only covers the interest/)).toHaveCount(0);
});
