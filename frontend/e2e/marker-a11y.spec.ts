import { expect, test, type Locator } from '@playwright/test';
import { openMain } from './support/app';

const value = async (marker: Locator) => Number(await marker.getAttribute('aria-valuenow'));

test.describe('Marker value for assistive technology (BUG-41)', () => {
  test('given a trigger level marker, when it is dragged, then aria-valuenow follows the pointer before release', async ({
    page,
  }) => {
    await openMain(page);
    const marker = page.getByRole('slider', { name: 'Trigger level' });
    const before = await value(marker);
    const box = (await marker.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 60, { steps: 4 });
    expect(await value(marker)).toBeGreaterThan(before);
    await page.mouse.up();
  });

  test('given a focused trigger level marker, when Alt+ArrowUp is pressed, then aria-valuenow increases at once', async ({
    page,
  }) => {
    await openMain(page);
    const marker = page.getByRole('slider', { name: 'Trigger level' });
    const before = await value(marker);
    await marker.focus();
    await page.keyboard.press('Alt+ArrowUp');
    expect(await value(marker)).toBeGreaterThan(before);
  });

  test('given a moved marker, when it is read, then aria-valuetext is a percentage', async ({ page }) => {
    await openMain(page);
    const marker = page.getByRole('slider', { name: 'Trigger level' });
    await marker.focus();
    await page.keyboard.press('Alt+ArrowDown');
    await expect(marker).toHaveAttribute('aria-valuetext', /^\d+ %$/);
  });
});

test.describe('Segmented options stay on one line (BUG-42)', () => {
  /** A wrapped label adds a whole line (about 22 px); the 2 px allowance is the SW badge on the FFT option. */
  async function expectOneLineOptions(group: Locator) {
    const heights: number[] = [];
    const options = group.locator('button[aria-pressed]');
    expect(await options.count()).toBeGreaterThan(1);
    for (const option of await options.all()) {
      heights.push((await option.boundingBox())!.height);
      await expect(option).toHaveCSS('white-space', 'nowrap');
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(2);
  }

  test('given the View group at 1024 x 720, when shown, then every option is one line high', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    await expectOneLineOptions(page.getByRole('group', { name: 'View', exact: true }));
  });

  test('given the Trigger type group at 1024 x 720, when its tab is shown, then every option is one line high', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    await page.getByRole('button', { name: 'Trigger' }).click();
    await expectOneLineOptions(page.getByRole('group', { name: 'Trigger type', exact: true }));
  });
});
