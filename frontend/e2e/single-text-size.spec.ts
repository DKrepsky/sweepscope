import { expect, test, type Page } from '@playwright/test';
import { box, openMain, SCOPE_SCREEN, shell, tiers } from './support/app';
import { stubTauri } from './support/tauri-stub';

// QA cases of #64 that go beyond the developer's: other stored values, tab order, the toolbar's right end, live resize.

const toolbar = (page: Page) => page.locator('[data-region="toolbar"]');
const rootFontSize = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).fontSize);

test.describe('stored text size values are ignored', () => {
  const entries = [
    ['100 percent', 1, '{"percent":100}'],
    ['unreadable JSON', 1, '{not json'],
    ['an unknown percent', 1, '{"percent":900}'],
    ['an unknown version', 99, '{"percent":200}'],
  ] as const;
  for (const [name, version, json] of entries) {
    test(`given a stored text size entry with ${name}, when the app starts, then 16 px and no message`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      page.on('pageerror', (error) => errors.push(error.message));
      await stubTauri(page, { 'app.text-scale': { namespace: 'app.text-scale', version, json } });
      await page.goto('/');
      await expect(page.getByTestId('main-window')).toBeVisible();
      await page.waitForTimeout(300);

      expect(await rootFontSize(page)).toBe('16px');
      expect(await page.evaluate(() => document.documentElement.getAttribute('style'))).toBeNull();
      await expect(page.getByRole('alert')).toHaveCount(0);
      await expect(page.locator('.toasts')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('toolbar end after the Settings button is gone', () => {
  const focusInfo = (page: Page) =>
    page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      return {
        label: el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '',
        region: el.closest('[data-region]')?.getAttribute('data-region') ?? null,
      };
    });

  test('given tier w1, when Tab is pressed on Screenshot, then focus leaves the toolbar for the scope screen', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'WebKit does not tab to buttons by default');
    await openMain(page);
    await toolbar(page).getByRole('button', { name: 'Screenshot' }).focus();

    await page.keyboard.press('Tab');

    const next = await focusInfo(page);
    expect(next.region).not.toBe('toolbar');
    expect(next.region).toBe('scope');
  });

  test('given tier w3, when Tab is pressed on Screenshot, then the drawer button is next and last', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'WebKit does not tab to buttons by default');
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    await toolbar(page).getByRole('button', { name: 'Screenshot' }).focus();

    await page.keyboard.press('Tab');
    expect((await focusInfo(page)).label).toBe('Measurements drawer');
    await page.keyboard.press('Tab');
    expect((await focusInfo(page)).region).not.toBe('toolbar');
  });

  for (const [width, height, last] of [
    [1440, 900, 'Screenshot'],
    [1024, 720, 'Measurements drawer'],
    [640, 450, 'Measurements drawer'],
  ] as const) {
    test(`given ${width} x ${height}, when scrolled to the right end, then ${last} ends the toolbar with the normal padding and nothing is sticky`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      await page.locator('.viewport').evaluate((e) => e.scrollTo(e.scrollWidth, 0));

      const bar = await box(page, '[data-region="toolbar"]');
      const button = await toolbar(page).getByRole('button', { name: last }).boundingBox();
      const layout = await toolbar(page).evaluate((e) => ({
        padding: parseFloat(getComputedStyle(e).paddingInlineEnd),
        overflow: e.scrollWidth - e.clientWidth,
        sticky: [...e.querySelectorAll('*')].filter((c) => getComputedStyle(c).position === 'sticky').length,
      }));
      expect(layout.sticky).toBe(0);
      expect(layout.overflow).toBeLessThanOrEqual(0);
      expect(Math.abs(bar.x + bar.width - (button!.x + button!.width) - layout.padding)).toBeLessThanOrEqual(1);
      expect(button!.x + button!.width).toBeLessThanOrEqual(width + 1);
    });
  }
});

test.describe('Escape after the popover component is gone', () => {
  for (const name of [/^Persist/, /^File/]) {
    test(`given the ${name.source.slice(1)} menu open, when Escape is pressed, then it closes`, async ({ page }) => {
      await openMain(page);
      await toolbar(page).getByRole('button', { name }).click();
      await expect(page.getByRole('menu')).toBeVisible();

      await page.keyboard.press('Escape');

      await expect(page.getByRole('menu')).toHaveCount(0);
    });
  }
});

test.describe('live resize (AC-L3)', () => {
  const measure = async (page: Page) => ({
    tiers: await tiers(page),
    screen: await box(page, SCOPE_SCREEN),
    toolbar: await box(page, '[data-region="toolbar"]'),
    status: await box(page, '[data-region="status"]'),
  });
  const sizes = [
    [1920, 1080],
    [1024, 720],
    [1440, 799],
    [900, 600],
    [2560, 1440],
    [1280, 800],
  ] as const;

  test('given one open window, when it is resized across the tiers, then each layout equals a fresh load at that size', async ({
    page,
    context,
  }) => {
    await openMain(page);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(250);
      const fresh = await context.newPage();
      await fresh.setViewportSize({ width, height });
      await openMain(fresh);
      await fresh.waitForTimeout(250);

      expect(await measure(page), `${width} x ${height}`).toEqual(await measure(fresh));
      await expect(shell(page)).toBeVisible();
      await fresh.close();
    }
  });
});

test.describe('Screenshot tooltip at the right end of the toolbar', () => {
  for (const [width, height] of [
    [1440, 900],
    [1024, 720],
  ] as const) {
    test(`given ${width} x ${height}, when Screenshot is hovered, then its tooltip lies inside the window`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      await toolbar(page).getByRole('button', { name: 'Screenshot' }).hover({ force: true });
      const tooltip = page.getByRole('tooltip');
      await expect(tooltip).toBeVisible();

      const tip = (await tooltip.boundingBox())!;

      expect(tip.x + tip.width).toBeLessThanOrEqual(width);
      expect(tip.x).toBeGreaterThanOrEqual(0);
    });

    test(`given ${width} x ${height}, when Screenshot is hovered, then the window does not scroll sideways`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      await toolbar(page).getByRole('button', { name: 'Screenshot' }).hover({ force: true });
      await expect(page.getByRole('tooltip')).toBeVisible();

      const overflows = await page.locator('.viewport').evaluate((e) => e.scrollWidth > e.clientWidth);
      expect(overflows).toBe(false);
    });
  }
});
