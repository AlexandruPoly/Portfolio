import { test, expect } from '@playwright/test';

// Validates that in the world scene, holding movement and moving the mouse changes camera yaw (pointer-lock + mouse-look).
test('world scene camera rotates while moving', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto('/', { waitUntil: 'domcontentloaded' });

  // Switch to world scene via the UI select
  await page.getByLabel('Scene').selectOption('world');
  const canvas = page.locator('canvas');
  await canvas.waitFor({ state: 'visible' });

  // Click to focus/lock, then move and hold 'w'. Pointer lock requires a gesture.
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Canvas bounding box missing');

  await canvas.click({ position: { x: Math.round(box.width / 2), y: Math.round(box.height / 2) } });

  // Ensure pointer lock is granted for mouse-look.
  await page.evaluate(() => {
    const c = document.querySelector('canvas') as HTMLCanvasElement | null;
    c?.requestPointerLock?.();
  });

  await expect.poll(async () => {
    return await page.evaluate(() => document.pointerLockElement !== null);
  }, { message: 'pointer lock should be acquired' }).toBe(true);

  const readYaw = async () => {
    return await page.evaluate(() => {
      const cam: any = (window as any).__r3fCamera;
      if (!cam) return null;
      return cam.rotation.y as number;
    });
  };

  const yawBefore = await readYaw();
  if (yawBefore === null) throw new Error('Camera not exposed for test');

  // Establish a pressed pointer to keep pointer capture paths happy.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down({ button: 'left' });

  await page.keyboard.down('w');
  // Move mouse to induce yaw change (synthetic movementX to satisfy pointer-lock listeners)
  await page.evaluate(() => {
    const fireMove = (dx: number, dy: number) => {
      const evt = new MouseEvent('mousemove', {
        movementX: dx,
        movementY: dy,
        bubbles: true,
        cancelable: true,
        buttons: 1,
      });
      document.dispatchEvent(evt);
      window.dispatchEvent(evt);
      const el = document.querySelector('canvas');
      el?.dispatchEvent(evt);
    };
    fireMove(300, 0);
    fireMove(300, 0);
  });
  await page.waitForTimeout(200);
  await page.keyboard.up('w');
  await page.mouse.up({ button: 'left' });

  const yawAfter = await readYaw();
  if (yawAfter === null) throw new Error('Camera not exposed after move');

  expect(Math.abs(yawAfter - yawBefore)).toBeGreaterThan(0.01);

  expect(pageErrors, `Page errors:\n${pageErrors.join('\n')}`).toEqual([]);
  expect(consoleErrors, `Console errors:\n${consoleErrors.join('\n')}`).toEqual([]);
});
