// Budget Life specifics: how to open it, how to move around, and sample data.
const fs = require('fs');
const path = require('path');
const { openApp, seedStorage } = require('./fixtures');

// The UI review fixes (PR "Budget Life: UI review fixes, full-app PIN lock, date
// and backup bugs") rebuild much of the app: one header with lock and settings
// buttons, a Settings sheet that only covers this app, a one-file JSON backup,
// local-time months and a PIN that locks the whole app. The tests run against
// either build of index.html: UI_FIXES says which one this is. Helpers follow it,
// known-bug notes are test.fail(!UI_FIXES, ...), and fixes.spec.js covers what the
// fixed build adds (it is skipped on the old build).
const UI_FIXES = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').includes('Saved only on this phone');

// Storage keys that hold the user's budget. These are what a backup must keep.
const BUDGET_KEYS = [
  'ft_finance_incomes', 'ft_finance_bills', 'ft_finance_debts', 'ft_finance_savings_goals',
  'ft_finance_weekly_pay', 'ft_finance_log', 'ft_finance_floor_goals', 'ft_finance_expenses',
];

// A realistic month of budget data, in the shapes the app itself saves.
const SAMPLE = {
  ft_finance_incomes: [
    { id: 'inc1', label: 'Warehouse job', amount: '2400' },
    { id: 'inc2', label: 'Tips', amount: '350' },
  ],
  ft_finance_bills: [
    { id: 'bill1', name: 'Rent', category: 'Housing', amount: 1100, dueDay: 1 },
    { id: 'bill2', name: 'Phone', category: 'Subscriptions', amount: 45, dueDay: 15 },
  ],
  ft_finance_debts: [
    { id: 'debt1', name: 'Store card', balance: 1800, apr: 24.99, limit: 3000, type: 'revolving', minPayment: 36 },
  ],
  ft_finance_savings_goals: [
    { id: 'goal1', name: 'Emergency fund', target: 1000, saved: 150 },
  ],
  ft_finance_weekly_pay: [
    { date: '2026-11-09', amounts: { inc1: 560, inc2: 80 }, total: 640 },
    { date: '2026-11-16', amounts: { inc1: 610, inc2: 95 }, total: 705 },
  ],
  ft_finance_log: { 'bill1_2026-11': true, 'bill1_2026-11_date': '2026-11-01' },
  ft_finance_floor_goals: [
    { id: 'floor1', text: 'Pack lunch on work days', consequence: '', paused: false, completed: false, created: '2026-11-02' },
  ],
  ft_finance_expenses: [
    { id: 1794000000000, amount: 42.5, label: 'Groceries', category: 'Food & Dining', note: '', date: '2026-11-20', month: '2026-11' },
  ],
};

// Skips the one-time PIN welcome so tests land on the budget itself.
const RAW = { vs_budget_first_launch_done: '1', vs_welcome_seen: '1' };

async function start(page, data = {}) {
  await seedStorage(page, data, RAW);
  await openApp(page);
}

/** Tap a bottom tab of the budget screen: HOME, INCOME, BILLS, GRAPHS or MORE. */
async function tab(page, name) {
  // dispatchEvent rather than click(): on some screens the page is wider than
  // the phone (see layout.spec.js) and Playwright's scroll-into-view never settles.
  await page.locator('button').filter({ hasText: new RegExp(`^[^A-Za-z]*${name}$`, 'i') }).first().dispatchEvent('click');
  await page.waitForTimeout(250);
}

/** Open the profile and settings sheet (the first gear in the header). */
async function openSettings(page) {
  await page.locator('button', { hasText: '⚙' }).first().click();
  if (UI_FIXES) await page.getByRole('button', { name: 'Save a backup' }).waitFor();
  else await page.getByText('Your Profile').waitFor();
}

/** Open the Data sheet from settings (backup, restore and CSV files). */
async function openDataSheet(page, which = 'export') {
  await openSettings(page);
  await page.getByRole('button', { name: '💾 Data' }).click();
  await page.getByRole('button', { name: which === 'import' ? /Restore from Backup/ : /Backup Now/ }).click();
  await page.getByText(which === 'import' ? /Import from ZIP/ : /Backup as ZIP/).first().waitFor();
}

/** The tools listed in the More sheet. */
const MORE_TOOLS = UI_FIXES ? ['Credit & Interest', 'Gig Library', 'Need cash fast?'] : ['Credit & Interest', 'Gig Library', 'Savings'];

/** Wait for the More sheet to be open. */
async function moreSheetOpen(page) {
  if (UI_FIXES) await page.getByRole('button', { name: /Need cash fast\?/ }).waitFor();
  else await page.getByText('MORE TOOLS').waitFor();
}

module.exports = { MORE_TOOLS, moreSheetOpen, UI_FIXES, BUDGET_KEYS, SAMPLE, RAW, start, tab, openSettings, openDataSheet };
