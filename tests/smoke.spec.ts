import { test, expect } from '@playwright/test';

test('app loads without runtime errors', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });

  // The app is a WebGL canvas; this ensures React mounted.
  await page.waitForSelector('canvas', { state: 'attached' });

  // Give a brief moment for initial asset/wasm loads to throw if broken.
  await page.waitForTimeout(500);

  expect(pageErrors, `Page errors:\n${pageErrors.join('\n')}`).toEqual([]);
  expect(consoleErrors, `Console errors:\n${consoleErrors.join('\n')}`).toEqual([]);
});
