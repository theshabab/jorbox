import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { startFixture } from './fixture.js';

let fixture, browser;
before(async () => {
  fixture = await startFixture();
  browser = await chromium.launch({
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
      (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--no-sandbox'],
  });
});
after(async () => {
  await browser?.close();
  await fixture?.stop();
});

test('a direct deck starts downloading before the game list completes, without a duplicate request', async () => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route('**/api/games', async (route) => {
    await gate;
    await route.continue();
  });
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/games/demo/cards') requests++;
  });
  try {
    const download = page.waitForRequest(
      (request) => new URL(request.url()).pathname === '/api/games/demo/cards',
      { timeout: 5000 },
    );
    await page.goto(`${fixture.origin}/play/demo`, {
      waitUntil: 'domcontentloaded',
    });
    await download;
    assert.equal(await page.locator('.playing-card').count(), 0);
    release();
    await page.locator('.playing-card').waitFor();
    assert.equal(requests, 1);
  } finally {
    release();
    await context.close();
  }
});

test('large-deck navigation saves progress without reading or rewriting the shuffled order', async () => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const cards = Array.from({ length: 6442 }, (_, i) => ({
    id: `demo-${i}`,
    Name: `Prompt ${i}`,
    Description: '',
    Category: '',
    version: 1,
    likes: 0,
    dislikes: 0,
    myVote: 0,
  }));
  try {
    await page.route('**/api/games/demo/cards', (route) =>
      route.fulfill({ json: cards }),
    );
    await page.goto(`${fixture.origin}/play/demo`);
    await page.locator('.playing-card').waitFor();
    await page.evaluate(() => {
      window.largeStorageOperations = [];
      for (const method of ['getItem', 'setItem']) {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (...args) {
          const result = original.apply(this, args);
          if (
            this === sessionStorage &&
            String(args[0]).startsWith('jorbox:deck:')
          )
            window.largeStorageOperations.push({
              key: args[0],
              size: String(method === 'getItem' ? (result ?? '') : args[1])
                .length,
            });
          return result;
        };
      }
    });
    for (let i = 0; i < 20; i++)
      await page.getByRole('button', { name: 'Next', exact: true }).click();
    assert.match(await page.locator('.card-position').textContent(), /^21 \/ /);
    const operations = await page.evaluate(() => window.largeStorageOperations);
    assert.ok(operations.length > 0);
    assert.ok(
      operations.every(
        ({ key, size }) => key !== 'jorbox:deck:demo' && size < 1000,
      ),
    );
    const title = await page.locator('.playing-card h2').textContent();
    await page.reload();
    await page.locator('.playing-card').waitFor();
    assert.equal(await page.locator('.playing-card h2').textContent(), title);
  } finally {
    await context.close();
  }
});
