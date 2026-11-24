// Nothing on a screen should be wider than the phone, so the page never scrolls sideways.
const { test, expect } = require('./fixtures');
const { UI_FIXES, SAMPLE, start, tab } = require('./app');

async function sidewaysOverflow(page) {
  return page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const wide = [];
    for (const el of document.querySelectorAll('#root *')) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > W + 2 && getComputedStyle(el).position !== 'fixed') wide.push(`${el.tagName.toLowerCase()} "${(el.innerText || el.placeholder || '').trim().slice(0, 40)}" right edge ${Math.round(r.right)}px`);
    }
    return { pageWidth: document.documentElement.scrollWidth, screenWidth: W, wide: wide.slice(0, 5) };
  });
}

for (const [label, data] of Object.entries({ empty: {}, 'sample data': SAMPLE })) {
  for (const name of ['HOME', 'INCOME', 'BILLS', 'GRAPHS']) {
    test(`no sideways scroll on ${name} (${label})`, async ({ page }) => {
      // Found by this suite on 2026-11-24: with two income sources saved, each
      // income row (label, $ and amount boxes and the ✕) is wider than a 390px phone.
      test.fail(!UI_FIXES && name === 'INCOME' && label === 'sample data', 'Known bug: Income rows overflow the phone width once income sources exist.');
      await start(page, data);
      await tab(page, name);
      await page.waitForTimeout(300);
      const o = await sidewaysOverflow(page);
      expect(o.pageWidth, `page is ${o.pageWidth}px wide on a ${o.screenWidth}px screen: ${o.wide.join('; ')}`).toBeLessThanOrEqual(o.screenWidth);
    });
  }
}
