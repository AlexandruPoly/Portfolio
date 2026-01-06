import { test, expect } from '@playwright/test';

test('world: move forward and rotate camera', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Scene').selectOption('world');

  await page.waitForSelector('canvas', { state: 'visible' });

  // Click center to focus/lock
  const box = await page.$eval('canvas', (c) => {
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  // Request pointer lock from within the page to be sure.
  await page.evaluate(() => {
    const c = document.querySelector('canvas') as HTMLCanvasElement | null;
    c?.requestPointerLock?.();
  });

  await expect.poll(async () => {
    return await page.evaluate(() => document.pointerLockElement !== null);
  }).toBe(true);

  const readState = async () => {
    return await page.evaluate(() => {
      const dbg: any = (window as any).__r3fDebug;
      return dbg ? { player: dbg.player, camera: dbg.camera, yaw: (window as any).__r3fCamera?.rotation.y } : null;
    });
  };

  const before = await readState();
  if (!before || !before.player) throw new Error('No debug state');

  await page.keyboard.down('w');
  // Synthetic relative moves to ensure movementX/Y fire under pointer lock in headless.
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
  await page.waitForTimeout(800);
  await page.keyboard.up('w');

  const after = await readState();
  if (!after || !after.player) throw new Error('No debug state after');

  const dz = after.player.z - before.player.z;
  expect(Math.abs(dz)).toBeGreaterThan(0.1);
  expect(Math.abs((after.yaw ?? 0) - (before.yaw ?? 0))).toBeGreaterThan(0.01);
});
