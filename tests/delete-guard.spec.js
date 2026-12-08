// Delete protection (victis-delete-guard.js, the shared _kits/delete-guard kit): the optional delete PIN asked
// before anything is deleted, and Recently deleted, which keeps what's deleted for 30 days on this phone.
// Derek, 2026-12-08: "Add it to all apps". Made-up budget data only.
const { test, expect, readStorage, openApp, settle } = require('./fixtures');
const { SAMPLE, start, tab, openSettings } = require('./app');

const APP = 'victis-budget-life';
const TRASH = `victis-delete-guard.${APP}.trash`;

const pinSheet = (page) => page.locator('.vdg-back[data-vdg="pin"]');
const trashItems = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), TRASH);
const ids = (list) => (list || []).map((x) => x.id);

test.beforeEach(async ({ page }) => {
  page.dialogs = [];
  page.on('dialog', (d) => { page.dialogs.push(d.message()); d.accept(); });
});

async function openCard(page) {
  if (await page.locator('#guard-card').isVisible()) return page.locator('#guard-card');
  await openSettings(page);
  await page.locator('#guard-card').scrollIntoViewIfNeeded();
  await expect(page.locator('#guard-card')).toBeVisible();
  return page.locator('#guard-card');
}
async function setPin(page, pin) {
  const card = await openCard(page);
  await card.locator('[data-act="guard-settings"]').click();
  const s = page.locator('.vdg-back[data-vdg="settings"]');
  await s.getByRole('button', { name: 'Set a PIN' }).click();
  const set = page.locator('.vdg-back[data-vdg="set-pin"]');
  await set.locator('input').nth(0).fill(pin);
  await set.locator('input').nth(1).fill(pin);
  await set.getByRole('button', { name: 'Save the PIN' }).click();
  await expect(set).toHaveCount(0);
  await s.getByRole('button', { name: 'Close' }).click();
  await expect(card).toContainText('Delete PIN is on.');
}
async function typePin(page, pin, button = 'Delete') {
  await pinSheet(page).locator('input').fill(pin);
  await pinSheet(page).getByRole('button', { name: button }).click();
}
async function bringBack(page, label) {
  const card = await openCard(page);
  await card.locator('[data-act="guard-trash"]').click();
  const trash = page.locator('.vdg-back[data-vdg="trash"]');
  await trash.getByRole('button', { name: new RegExp('^Bring back ' + label) }).first().click();
  await expect(trash).toContainText('Brought back:');
  await trash.getByRole('button', { name: 'Close' }).click();
  await settle(page);
}

test('Settings has Delete protection; a wrong PIN deletes no bill, the right one does, and Recently deleted brings it back', async ({ page, errors, blocked }) => {
  await start(page, SAMPLE);
  const card = await openCard(page);
  await expect(card).toContainText('An optional PIN before anything is deleted, and Recently deleted keeps what you delete for 30 days, on this phone only.');
  await expect(card).toContainText('Delete PIN is off.');
  await setPin(page, '2580');
  expect(await page.evaluate((k) => localStorage.getItem(k), `victis-delete-guard.${APP}.pin`)).not.toContain('2580');
  await openApp(page);

  await tab(page, 'BILLS');
  await page.getByRole('button', { name: 'Delete bill' }).first().click();
  expect(page.dialogs.length).toBe(1);
  await expect(pinSheet(page)).toContainText('To delete the bill “Rent”, enter the delete PIN.');
  await typePin(page, '0000');
  await expect(pinSheet(page)).toContainText("That PIN isn't right.");
  await pinSheet(page).getByRole('button', { name: 'Cancel' }).click();
  await settle(page);
  expect(ids((await readStorage(page, ['ft_finance_bills'])).ft_finance_bills)).toEqual(['bill1', 'bill2']);
  expect(await trashItems(page)).toEqual([]);

  await page.getByRole('button', { name: 'Delete bill' }).first().click();
  await typePin(page, '2580');
  await settle(page);
  expect(ids((await readStorage(page, ['ft_finance_bills'])).ft_finance_bills)).toEqual(['bill2']);

  await bringBack(page, 'Bill: Rent');
  expect(ids((await readStorage(page, ['ft_finance_bills'])).ft_finance_bills)).toEqual(['bill1', 'bill2']);
  await page.reload();
  await openApp(page);
  await tab(page, 'BILLS');
  await expect(page.getByText('Rent', { exact: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});

test('income, debt, savings goal and savings habit deletes wait in Recently deleted and come back', async ({ page, errors }) => {
  await start(page, SAMPLE);
  await tab(page, 'INCOME');
  await page.getByRole('button', { name: 'Delete income' }).first().click();
  await settle(page);
  await tab(page, 'BILLS');
  await page.getByRole('button', { name: '💳 Debts' }).click();
  await page.getByRole('button', { name: 'Delete debt' }).first().click();
  await settle(page);
  await page.getByRole('button', { name: '🏦 Savings' }).click();
  await page.getByRole('button', { name: 'Delete savings goal' }).first().click();
  await settle(page);
  await page.getByRole('button', { name: 'Delete savings habit' }).first().click();
  await settle(page);
  const gone = await readStorage(page);
  expect(ids(gone.ft_finance_incomes)).toEqual(['inc2']);
  expect(ids(gone.ft_finance_debts)).toEqual([]);
  expect(ids(gone.ft_finance_savings_goals)).toEqual([]);
  expect(ids(gone.ft_finance_floor_goals)).toEqual([]);
  expect(page.dialogs.length).toBe(4);
  const labels = (await trashItems(page)).map((x) => x.label).sort();
  expect(labels).toEqual(['Debt: Store card', 'Income: Warehouse job', 'Savings goal: Emergency fund', 'Savings habit: Pack lunch on work days']);
  for (const label of labels) await bringBack(page, label);
  const after = await readStorage(page);
  expect(ids(after.ft_finance_incomes)).toEqual(['inc1', 'inc2']);
  expect(ids(after.ft_finance_debts)).toEqual(['debt1']);
  expect(ids(after.ft_finance_savings_goals)).toEqual(['goal1']);
  expect(ids(after.ft_finance_floor_goals)).toEqual(['floor1']);
  expect(await trashItems(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await openApp(page);
  await tab(page, 'BILLS');
  await page.getByRole('button', { name: '💳 Debts' }).click();
  await expect(page.getByText('Store card').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("an expense (a list the bottom tabs don't show) also goes through Recently deleted and comes back", async ({ page, errors }) => {
  await start(page, SAMPLE);
  // Drive each delete the way its button does: the kit's keep() then the list change, then bring each back.
  const result = await page.evaluate(async () => {
    const out = [];
    for (const [kind, key] of [['expense', 'ft_finance_expenses']]) {
      const list = JSON.parse(localStorage.getItem(key));
      const item = list[0];
      const gd = await guardDelete('x', kind, kind + ' test', { key, item, index: 0 });
      localStorage.setItem(key, JSON.stringify(list.slice(1)));
      const kept = VictisDeleteGuard.list().find((x) => x.id === gd.id);
      out.push([kind, await vdgRestore(kept), JSON.parse(localStorage.getItem(key)).length === list.length]);
    }
    return out;
  });
  for (const [kind, ok, back] of result) {
    expect(ok, kind).toBe(true);
    expect(back, kind).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('restoring a backup over the budget asks the PIN after its own question, and Recently deleted brings back what was there', async ({ page }, testInfo) => {
  await start(page, SAMPLE);
  await openSettings(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()]);
  const file = testInfo.outputPath('budget-backup.json');
  await download.saveAs(file);
  // Something added after the backup: the restore would replace it.
  await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('ft_finance_bills'));
    b.push({ id: 'bill3', name: 'Example gym', category: 'Other', amount: 20, dueDay: 5 });
    localStorage.setItem('ft_finance_bills', JSON.stringify(b));
  });
  await openApp(page);
  await setPin(page, '1357');
  await page.keyboard.press('Escape');
  await openApp(page);
  await openSettings(page);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore a backup' }).click()]);
  await chooser.setFiles(file);
  await expect(pinSheet(page)).toContainText("what's in Budget Life now (the backup replaces it)");
  expect(page.dialogs.some((m) => /Restoring replaces/.test(m))).toBe(true);
  await typePin(page, '1357', 'Restore');
  await page.waitForTimeout(1500);
  await openApp(page);
  expect(ids((await readStorage(page, ['ft_finance_bills'])).ft_finance_bills)).toEqual(['bill1', 'bill2']);
  await bringBack(page, 'What was in Budget Life before restoring a backup');
  expect(ids((await readStorage(page, ['ft_finance_bills'])).ft_finance_bills)).toEqual(['bill1', 'bill2', 'bill3']);
});

test("when Recently deleted can't keep a copy (phone full), nothing is deleted", async ({ page }) => {
  await start(page, SAMPLE);
  await tab(page, 'BILLS');
  await page.evaluate(() => {
    let i = 0, size = 1 << 20;
    while (size >= 256) { try { localStorage.setItem('junk' + i++, 'x'.repeat(size)); } catch (e) { size >>= 1; } }
  });
  await page.getByRole('button', { name: 'Delete bill' }).first().click();
  await expect(page.getByRole('alert').filter({ hasText: 'nothing was deleted' })).toBeVisible();
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('junk')).forEach((k) => localStorage.removeItem(k)));
  expect(ids((await readStorage(page, ['ft_finance_bills'])).ft_finance_bills)).toEqual(['bill1', 'bill2']);
});

test("Android Back closes the PIN sheet before the app's own screens; the app's PIN lock is untouched", async ({ page, errors }) => {
  await start(page, SAMPLE);
  await setPin(page, '2468');
  await openApp(page);
  await tab(page, 'BILLS');
  await page.getByRole('button', { name: 'Delete bill' }).first().click();
  await expect(pinSheet(page)).toBeVisible();
  expect(await page.evaluate(() => window.budgetLifeBack())).toBe(true);
  await expect(pinSheet(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete bill' }).first()).toBeVisible();
  expect(ids((await readStorage(page, ['ft_finance_bills'])).ft_finance_bills)).toEqual(['bill1', 'bill2']);
  expect(await page.evaluate(() => localStorage.getItem('vs_budget_pin_set'))).toBeNull();
  expect(errors).toEqual([]);
});
