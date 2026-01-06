import { test } from '@playwright/test';

test('capture console and page errors in world scene', async ({ page }) => {
  const consoleLogs: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
  });

  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Scene').selectOption('world');
  await page.waitForSelector('canvas', { state: 'visible', timeout: 15000 });
  const box = await page.$eval('canvas', (c) => {
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1000);

  if (consoleLogs.length) {
    console.log('--- Console ---');
    for (const l of consoleLogs) console.log(l);
  }
  if (pageErrors.length) {
    console.log('--- PageErrors ---');
    for (const e of pageErrors) console.log(e);
  }
});
