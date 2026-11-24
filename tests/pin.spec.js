// The privacy PIN keeps the budget hidden until the right PIN is entered.
const { test, expect, readStorage, openApp, settle } = require('./fixtures');
const { SAMPLE, start } = require('./app');

async function typePin(page, pin) {
  for (const d of pin) await page.getByRole('button', { name: d, exact: true }).click();
}

async function setPin(page, pin) {
  await page.locator('button', { hasText: '🔓' }).click();
  await page.getByRole('button', { name: 'Set up PIN' }).click();
  await expect(page.getByText('Create your PIN')).toBeVisible();
  await typePin(page, pin);
  await expect(page.getByText('Confirm your PIN')).toBeVisible();
  await typePin(page, pin);
  await expect(page.getByText('Income', { exact: true }).first()).toBeVisible();
  await settle(page);
}

/** Pretend the 30-minute unlock window has run out, then open the app again. */
async function relock(page) {
  await page.evaluate(() => localStorage.setItem('vs_budget_unlocked_until', '0'));
  await page.reload();
  await page.waitForFunction(() => !document.body.innerText.includes('Loading…'));
  await page.waitForTimeout(400);
}

test('a PIN is stored only as a hash, never as the digits', async ({ page }) => {
  await start(page, SAMPLE);
  await setPin(page, '2580');
  const saved = await readStorage(page);
  expect(saved.vs_budget_pin_set).toBeTruthy();
  for (const [key, value] of Object.entries(saved)) {
    expect(JSON.stringify(value), `${key} holds the PIN in plain text`).not.toContain('2580');
  }
});

test('after the lock kicks in, the budget is hidden until the right PIN', async ({ page, errors }) => {
  await start(page, SAMPLE);
  await setPin(page, '2580');
  await relock(page);
  await expect(page.getByText('Warehouse job')).toHaveCount(0);
  await expect(page.getByText(/2,750/)).toHaveCount(0);

  await typePin(page, '1111');
  await page.waitForTimeout(400);
  await expect(page.getByText(/2,750/)).toHaveCount(0);

  // Clear whatever the wrong attempt left, then enter the right PIN.
  for (let i = 0; i < 4; i++) await page.locator('button', { hasText: '⌫' }).click({ timeout: 2000 }).catch(() => {});
  await typePin(page, '2580');
  await expect(page.getByText(/2,750/).first()).toBeVisible();
  expect(errors).toEqual([]);
});
