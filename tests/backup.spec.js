// Back up, wipe the phone, restore: everything must come back.
const { test, expect, seedStorage, readStorage, openApp, settle, missing } = require('./fixtures');
const { UI_FIXES, SAMPLE, BUDGET_KEYS, RAW, start, openSettings, openDataSheet } = require('./app');

/** Make a backup through the app's own Backup button and return the file's path. */
async function makeBackup(page, testInfo) {
  if (UI_FIXES) await openSettings(page);
  else await openDataSheet(page, 'export');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    UI_FIXES ? page.getByRole('button', { name: 'Save a backup' }).click() : page.getByText(/Backup as ZIP/).first().click(),
  ]);
  const file = testInfo.outputPath(download.suggestedFilename() || 'backup.zip');
  await download.saveAs(file);
  return file;
}

/** Open the restore picker and choose `file` (the fixed build asks before replacing; say yes). */
async function pickRestoreFile(page, file) {
  if (UI_FIXES) {
    page.once('dialog', (d) => d.accept());
    await openSettings(page);
  } else {
    await openDataSheet(page, 'import');
  }
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    UI_FIXES ? page.getByRole('button', { name: 'Restore a backup' }).click() : page.getByText(/Import from ZIP/).first().click(),
  ]);
  await chooser.setFiles(file);
}

/** Start from an empty app (like a new phone) and restore `file` through the app's Restore button. */
async function restoreInto(page, file) {
  await seedStorage(page, {}, RAW);
  await openApp(page);
  await pickRestoreFile(page, file);
  await expect(page.getByText(/imported|restored|✓/i).first()).toBeVisible();
  await settle(page, 900);
  // Reload so we check what was saved, not just what is on screen.
  await page.reload();
  await openApp(page);
  return readStorage(page);
}

test('backup downloads a file and restore reads it without errors', async ({ page, errors }, testInfo) => {
  await start(page, SAMPLE);
  const file = await makeBackup(page, testInfo);
  expect(require('fs').statSync(file).size).toBeGreaterThan(100);
  await restoreInto(page, file);
  expect(errors).toEqual([]);
});

test('backup then restore brings back the whole budget', async ({ page }, testInfo) => {
  test.fail(!UI_FIXES, 'Known bug: the backup ZIP has no budget files (incomes, bills, debts, savings, pay log), so restore brings none of it back. Remove this line when the fix lands.');
  await start(page, SAMPLE);
  const file = await makeBackup(page, testInfo);
  const restored = await restoreInto(page, file);
  const problems = BUDGET_KEYS.flatMap((key) => missing(restored[key], SAMPLE[key], key));
  expect(problems, problems.join('\n')).toEqual([]);
});

test('restoring a backup twice does not duplicate anything', async ({ page }, testInfo) => {
  await start(page, SAMPLE);
  const file = await makeBackup(page, testInfo);
  const once = await restoreInto(page, file);
  await pickRestoreFile(page, file);
  await settle(page, 1200);
  if (UI_FIXES) await openApp(page); // the fixed build reloads itself after a restore
  const twice = await readStorage(page);
  for (const key of Object.keys(once)) {
    if (Array.isArray(once[key])) expect(twice[key].length, `${key} grew on a second restore`).toBe(once[key].length);
  }
});
