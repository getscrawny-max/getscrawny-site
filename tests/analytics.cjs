// Run with Node and Playwright installed. Google requests are mocked, never sent.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const consentKey = 'getscrawny-analytics-consent-v1';

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const tags = [];
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === 'www.googletagmanager.com') {
        tags.push(url.href);
        return route.fulfill({ contentType: 'application/javascript', body: '' });
      }
      if (!['getscrawny.com', 'localhost'].includes(url.hostname)) return route.abort();
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { await route.fulfill({ path: file }); } catch { await route.abort(); }
    });
    await page.goto('https://getscrawny.com/lessons.html?private=test#example');
    await page.waitForLoadState('networkidle');
    assert.equal(tags.length, 0, 'No Google request before consent');
    assert.equal(await page.locator('.analytics-notice').isVisible(), true);

    for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      assert.equal(await page.locator('.analytics-notice').evaluate((el) => el.scrollWidth <= el.clientWidth), true);
      for (const button of await page.locator('.analytics-notice button').all()) {
        const box = await button.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height);
      }
      await page.screenshot({ path: `/private/tmp/analytics-${viewport.width}.png` });
    }
    await page.getByRole('button', { name: 'No thanks', exact: true }).click();
    await page.reload();
    assert.equal(await page.locator('.analytics-notice').isVisible(), false);
    assert.equal(tags.length, 0, 'Declining persists without Google requests');
    await page.getByRole('button', { name: 'Analytics settings', exact: true }).click();
    await page.getByRole('button', { name: 'Allow analytics', exact: true }).click();
    await page.waitForLoadState('networkidle');
    assert.equal(tags.length, 1);
    assert.ok(tags[0].endsWith('gtag/js?id=G-K0P06K8BH9'));
    const commands = await page.evaluate(() => window.dataLayer.map((args) => Array.from(args)));
    assert.equal(commands[0][0], 'consent');
    assert.equal(commands[0][2].ad_storage, 'denied');
    assert.equal(commands[2][1], 'G-K0P06K8BH9');
    assert.equal(commands[2][2].page_location, 'https://getscrawny.com/lessons.html');
    assert.equal(await page.evaluate(() => window['ga-disable-G-K0P06K8BH9']), false);

    // Suppress navigation/downloads, but keep the real delegated click handler.
    await page.evaluate(() => document.addEventListener('click', (event) => event.preventDefault(), { capture: true }));
    await page.locator('.lesson-download-link').first().click();
    await page.locator('.lesson-pdf-link').first().click();
    const events = await page.evaluate(() => window.dataLayer.filter((args) => args[0] === 'event').map((args) => Array.from(args)));
    assert.deepEqual(events.map((event) => event[1]), ['lesson_download', 'lesson_open']);
    assert.ok(events[0][2].file_name.endsWith('.pdf'));
    assert.ok(events[0][2].lesson_title);
    assert.ok(!events[0][2].link_url.includes('?'));
    await page.reload();
    await page.waitForLoadState('networkidle');
    assert.equal(tags.length, 2, 'Returning consenting visitor loads one tag');
    await context.addCookies([{ name: '_ga', value: 'test', domain: '.getscrawny.com', path: '/' }]);
    await page.getByRole('button', { name: 'Analytics settings', exact: true }).click();
    await page.getByRole('button', { name: 'No thanks', exact: true }).click();
    await page.waitForLoadState('networkidle');
    assert.equal(tags.length, 2, 'Withdrawal unloads tracking without reloading the tag');
    assert.equal((await context.cookies()).some((cookie) => cookie.name === '_ga'), false);
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), consentKey), 'denied');

    await page.goto('https://getscrawny.com/index.html');
    assert.equal(tags.length, 2, 'Consent persists across pages');
    await page.goto('http://localhost/lessons.html');
    assert.equal(await page.locator('.analytics-notice').count(), 0);
    assert.equal(tags.length, 2, 'Local previews never load Google');

    const pages = (await fs.readdir(root)).filter((name) => name.endsWith('.html'));
    for (const file of pages) {
      const html = await fs.readFile(path.join(root, file), 'utf8');
      if (/http-equiv="refresh"/i.test(html)) continue;
      assert.equal((html.match(/src="assets\/analytics.js\?v=1"/g) || []).length, 1, file);
    }
    console.log('PASS: page coverage, consent, withdrawal, page configuration, lesson events, local exclusion, desktop/mobile layout.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
