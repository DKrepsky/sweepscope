import { expect, test, type Page } from '@playwright/test';
import { box, openMain, SCOPE_SCREEN, shell, tiers } from './support/app';
import { emit } from './support/tauri-stub';

// Rows of the design 3.2 example table: window width in CSS px and the expected width tier, at 100 %.
const table: [number, string][] = [
  [3840, 'w1'],
  [1707, 'w1'],
  [1638, 'w1'],
  [1365, 'w2'],
  [1024, 'w3'],
  [1920, 'w1'],
  [1536, 'w1'],
  [1229, 'w3'],
  [768, 'scroll'],
  [1280, 'w2'],
  [853, 'scroll'],
  [960, 'scroll'],
];

test.describe('width tiers (design 3.2)', () => {
  for (const [width, expected] of table) {
    test(`given ${width} px, when loaded, then the width tier is ${expected}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1440 });
      await openMain(page);
      expect((await tiers(page)).width).toBe(expected);
    });
  }
});

test.describe('height tiers (design 3.2)', () => {
  // Calibrated thresholds (layout-calibration.md, #62), wide column at 1440 px: h1 from 51.25 rem (820 px), h2 from 50 rem (800 px), h4 from the floor.
  const heights: [number, string][] = [
    [900, 'h1'],
    [820, 'h1'],
    [819, 'h2'],
    [800, 'h2'],
    [799, 'h4'],
    [720, 'h4'],
    [576, 'scroll'],
  ];
  for (const [height, expected] of heights) {
    test(`given a wide window ${height} px high, when loaded, then the height tier is ${expected}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height });
      await openMain(page);
      expect((await tiers(page)).height).toBe(expected);
    });
  }
});

test.describe('layout per width tier', () => {
  test('given tier w1, when checked, then tool labels show, the sidebar is in the flow and there is no drawer button', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await openMain(page);
    await expect(page.getByRole('button', { name: 'Cursors' })).toHaveText(/Cursors/);
    await expect(page.locator('[data-region="sidebar"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Measurements drawer' })).toHaveCount(0);
  });

  test('given tier w2, when checked, then the secondary tools lose their text but keep an accessible name and the sidebar stays', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openMain(page);
    expect((await tiers(page)).width).toBe('w2');
    const cursors = page.getByRole('button', { name: 'Cursors' });
    await expect(cursors).toBeVisible();
    await expect(cursors).not.toHaveText(/Cursors/);
    await expect(page.locator('[data-region="sidebar"]')).toBeVisible();
  });

  test('given tier w3, when the drawer button is pressed, then the sidebar shows over the screen and Escape closes it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    expect((await tiers(page)).width).toBe('w3');
    await expect(page.locator('[data-region="sidebar"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Measurements drawer' }).click();
    await expect(page.locator('[data-region="sidebar"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-region="sidebar"]')).toHaveCount(0);
  });

  test('given tier w3, when checked, then the status bar keeps connection and sample rate visible and wraps the rest to a second row', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 1040 });
    await openMain(page);
    expect((await tiers(page)).width).toBe('w3');
    for (const item of ['connection', 'sample-rate']) await expect(page.locator(`[data-item="${item}"]`)).toBeVisible();
    const first = await box(page, '[data-item="connection"]');
    const wrapped = await box(page, '[data-item="renderer"]');
    expect(wrapped.y).toBeGreaterThan(first.y + first.height - 1);
    const tag = await box(page, '[data-item="calibration"]');
    expect(tag.y).toBeLessThan(first.y + first.height);
    const viewport = page.viewportSize()!;
    for (const item of ['connection', 'sample-rate', 'record', 'capture', 'renderer', 'calibration']) {
      const b = await box(page, `[data-item="${item}"]`);
      expect(b.x + b.width).toBeLessThanOrEqual(viewport.width + 1);
    }
  });

  for (const [width, height] of [
    [3840, 900],
    [1440, 900],
    [1280, 900],
    [1024, 720],
    [960, 900],
    [768, 450],
  ] as const) {
    test(`given ${width} x ${height}, when checked, then connection and sample rate are visible in the status bar`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      await expect(page.locator('[data-item="connection"]')).toBeVisible();
      await expect(page.locator('[data-item="sample-rate"]')).toBeVisible();
    });
  }

  test('given tier h2, when checked, then the record overview is hidden; given h1, it is shown', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openMain(page);
    const overview = page.locator('[data-region="readout"] .overview');
    const before = await overview.count();
    await page.setViewportSize({ width: 1440, height: 810 });
    await expect(shell(page)).toHaveAttribute('data-height-tier', 'h2');
    expect(before).toBeGreaterThan(0);
    await expect(overview).toHaveCount(0);
  });

  test('given tier h3, when checked, then the Vertical group shows channel tabs and one channel row', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await openMain(page);
    await expect(shell(page)).toHaveAttribute('data-height-tier', 'h3');
    await expect(page.getByRole('group', { name: 'Channel tabs' }).getByRole('button')).toHaveCount(5);
  });
});

test.describe('scope screen sizing (design 3.3)', () => {
  const sizes: [number, number][] = [
    [3840, 2160],
    [2560, 1440],
    [1920, 1080],
    [1440, 900],
    [1280, 800],
    [1280, 720],
    [2560, 1080],
    [1024, 720],
  ];
  for (const [width, height] of sizes) {
    test(`given ${width} x ${height}, when checked, then the scope screen is 10:8 and at least 512 x 409.6 px and fully inside the stage`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      await page.waitForTimeout(150);
      const screen = await box(page, SCOPE_SCREEN);
      expect(Math.abs(screen.width / screen.height - 1.25)).toBeLessThan(0.01);
      expect(screen.width).toBeGreaterThanOrEqual(512 - 1);
      expect(screen.height).toBeGreaterThanOrEqual(409.6 - 1);
      const stage = await box(page, '[data-region="scope"]');
      expect(screen.y + screen.height).toBeLessThanOrEqual(stage.y + stage.height + 1);
    });
  }
});

/** Run control, scale strip, connection and sample rate are inside the viewport without scrolling (AC-L1). */
async function expectEssentialsVisible(page: Page) {
  const viewport = page.viewportSize()!;
  for (const selector of [
    '[aria-label="Run control"]',
    '[data-region="scale-strip"]',
    '[data-item="connection"]',
    '[data-item="sample-rate"]',
  ]) {
    const b = await box(page, selector);
    expect(b.y, selector).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height, selector).toBeLessThanOrEqual(viewport.height + 1);
  }
}

const contentScrolls = (page: Page) =>
  page.locator('[data-region="content"]').evaluate((e) => e.scrollHeight > e.clientHeight + 1);

test.describe('content floor (AC-L1 to AC-L3)', () => {
  const atOrAboveFloor: [number, number][] = [
    [1024, 720],
    [1024, 800],
    [1280, 720],
    [1366, 768],
    [1440, 900],
  ];
  for (const [width, height] of atOrAboveFloor) {
    test(`given ${width} x ${height}, when loaded, then the screen is 10:8, at least 512 x 409.6 px, inside the stage and nothing needs scrolling (AC-L1)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      await page.waitForTimeout(150);
      const screen = await box(page, SCOPE_SCREEN);
      const stage = await box(page, '[data-region="scope"]');
      expect(Math.abs(screen.width / screen.height - 1.25)).toBeLessThan(0.01);
      expect(screen.width).toBeGreaterThanOrEqual(512 - 1);
      expect(screen.height).toBeGreaterThanOrEqual(409.6 - 1);
      expect(screen.y).toBeGreaterThanOrEqual(stage.y - 1);
      expect(screen.y + screen.height).toBeLessThanOrEqual(stage.y + stage.height + 1);
      expect(await contentScrolls(page)).toBe(false);
      await expectEssentialsVisible(page);
    });
  }

  for (const [width, height] of [
    [1024, 576],
    [640, 450],
  ] as const) {
    test(`given ${width} x ${height} (below the floor), when the content is scrolled, then toolbar and status bar stay pinned and the screen keeps its minimum (AC-L2)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      await page.waitForTimeout(150);
      const toolbarBefore = await box(page, '[data-region="toolbar"]');
      const statusBefore = await box(page, '[data-region="status"]');
      expect(await contentScrolls(page)).toBe(true);

      await page.locator('[data-region="content"]').evaluate((e) => e.scrollTo(0, e.scrollHeight));

      expect(await box(page, '[data-region="toolbar"]')).toEqual(toolbarBefore);
      expect(await box(page, '[data-region="status"]')).toEqual(statusBefore);
      expect(statusBefore.y + statusBefore.height).toBeLessThanOrEqual(height + 1);
      const screen = await box(page, SCOPE_SCREEN);
      expect(screen.width).toBeGreaterThanOrEqual(512 - 1);
      expect(screen.height).toBeGreaterThanOrEqual(409.6 - 1);
    });
  }

  test('given a window narrower than the floor, when checked, then the whole content scrolls horizontally and keeps 64 rem', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    await openMain(page);
    const shellBox = await box(page, '[data-testid="main-window"]');
    expect(shellBox.width).toBeGreaterThanOrEqual(1024 - 1);
    const scrolls = await page.locator('.viewport').evaluate((e) => e.scrollWidth > e.clientWidth);
    expect(scrolls).toBe(true);
  });

  test('given the window height is reduced, when it crosses a threshold, then the collapse is re-evaluated without reload and the screen stays whole (AC-L3)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 1050 });
    await openMain(page);
    await expect(shell(page)).toHaveAttribute('data-height-tier', 'h1');

    await page.setViewportSize({ width: 1024, height: 720 });

    await expect(shell(page)).toHaveAttribute('data-height-tier', 'h4');
    await page.waitForTimeout(150);
    const screen = await box(page, SCOPE_SCREEN);
    expect(screen.height).toBeGreaterThanOrEqual(409);
    expect(await contentScrolls(page)).toBe(false);
  });

  test('given tier h4, when the Trigger tab is chosen, then the Trigger group shows and the scale strip carries its summary', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    await expect(page.locator('[data-region="trigger"]')).toHaveCount(0);
    await expect(page.locator('[data-trigger-summary]')).toBeVisible();

    await page.getByRole('button', { name: 'Trigger' }).click();

    await expect(page.locator('[data-region="trigger"]')).toBeVisible();
  });
});

test.describe('AC-L1 at every calibrated height threshold and one pixel below it', () => {
  // [width, height in px, expected height tier]; rem thresholds from layout-calibration.md, px = rem x 16.
  const rows: [number, number, string][] = [
    // wide column (1440 px, W1): h1 51.25 rem, h2 50 rem, h4 from the floor 45 rem.
    [1440, 820, 'h1'],
    [1440, 819, 'h2'],
    [1440, 800, 'h2'],
    [1440, 799, 'h4'],
    [1440, 720, 'h4'],
    // narrow column (1024 px, W3): h1 63.75 rem, h2 61.25 rem, h3 54 rem, h4 from the floor.
    [1024, 1020, 'h1'],
    [1024, 1019, 'h2'],
    [1024, 980, 'h2'],
    [1024, 979, 'h3'],
    [1024, 864, 'h3'],
    [1024, 863, 'h4'],
    [1024, 720, 'h4'],
  ];
  for (const [width, height, expected] of rows) {
    test(`given ${width} x ${height}, when loaded, then the tier is ${expected} and AC-L1 holds (whole screen, no scrolling, essentials visible)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      await page.waitForTimeout(150);
      expect((await tiers(page)).height).toBe(expected);
      const screen = await box(page, SCOPE_SCREEN);
      const stage = await box(page, '[data-region="scope"]');
      expect(Math.abs(screen.width / screen.height - 1.25)).toBeLessThan(0.01);
      expect(screen.width).toBeGreaterThanOrEqual(512 - 1);
      expect(screen.height).toBeGreaterThanOrEqual(409.6 - 1);
      expect(screen.y).toBeGreaterThanOrEqual(stage.y - 1);
      expect(screen.y + screen.height).toBeLessThanOrEqual(stage.y + stage.height + 1);
      expect(await contentScrolls(page)).toBe(false);
      await expectEssentialsVisible(page);
    });
  }

  test('given 1024 x 719 (one pixel under the floor), when loaded, then the tier is scroll and the screen keeps its minimum', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 719 });
    await openMain(page);
    expect((await tiers(page)).height).toBe('scroll');
    const screen = await box(page, SCOPE_SCREEN);
    expect(screen.width).toBeGreaterThanOrEqual(512 - 1);
    expect(screen.height).toBeGreaterThanOrEqual(409.6 - 1);
  });

  test('given a window resized from above the floor to below it, when the change lands, then the tier becomes scroll without reload, content scrolls and the screen keeps its minimum (AC-L2, AC-L3)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openMain(page);
    await expect(shell(page)).toHaveAttribute('data-height-tier', 'h1');
    expect(await contentScrolls(page)).toBe(false);

    await page.setViewportSize({ width: 640, height: 450 });

    await expect(shell(page)).toHaveAttribute('data-height-tier', 'scroll');
    await page.waitForTimeout(150);
    expect(await contentScrolls(page)).toBe(true);
    const screen = await box(page, SCOPE_SCREEN);
    expect(screen.width).toBeGreaterThanOrEqual(512 - 1);
    expect(screen.height).toBeGreaterThanOrEqual(409.6 - 1);
  });
});

type Snapshot = { instrument: { revision: number; trigger: object } };

/** The stub snapshot with the Pulse trigger layout, the tallest Trigger group the thresholds are calibrated for. */
async function showPulseTrigger(page: Page) {
  const snapshot = await page.evaluate(() =>
    (
      window as unknown as { __TAURI_INTERNALS__: { invoke: (c: string, a: object) => Promise<Snapshot> } }
    ).__TAURI_INTERNALS__.invoke('get_snapshot', {}),
  );
  const pulse = { condition: 'greater', width: { value: 500, text: '500', unit: 'µs' }, verified: true };
  const trigger = { ...snapshot.instrument.trigger, kind: 'pulse', pulse };
  await emit(page, 'instrument_changed', { ...snapshot.instrument, revision: 99, trigger });
  await page.getByRole('textbox', { name: 'Pulse width' }).waitFor();
}

test.describe('AC-L1 with the Pulse trigger layout', () => {
  const rows: [number, number, string][] = [
    [1440, 820, 'h1'],
    [1440, 800, 'h2'],
    [1024, 1020, 'h1'],
    [1024, 980, 'h2'],
    [1024, 864, 'h3'],
  ];
  for (const [width, height, expected] of rows) {
    test(`given the Pulse layout at ${width} x ${height}, when loaded, then the tier is ${expected} and nothing scrolls`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      await showPulseTrigger(page);
      await page.waitForTimeout(150);
      expect((await tiers(page)).height).toBe(expected);
      expect(await contentScrolls(page)).toBe(false);
    });
  }

  test('given a rejected width, when the message shows, then the Trigger group does not change height', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openMain(page, { commands: { set_trigger: { error: 'Invalid width' } } });
    await showPulseTrigger(page);
    const before = (await box(page, '[data-region="trigger"]')).height;

    const field = page.getByRole('textbox', { name: 'Pulse width' });
    await field.fill('abc');
    await field.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Invalid width.' })).toBeVisible();

    expect((await box(page, '[data-region="trigger"]')).height).toBe(before);
  });
});

test.describe('row M stays one line', () => {
  const rows: [number, number][] = [
    [1440, 900],
    [1440, 810],
    [1024, 1000],
    [1920, 1080],
  ];
  for (const [width, height] of rows) {
    test(`given ${width} x ${height}, when loaded, then row M is as high as a channel row`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openMain(page);
      const math = await box(page, '[data-math]');
      const channel = await box(page, '[data-channel="1"]');
      expect(math.height).toBeLessThanOrEqual(channel.height + 1);
    });
  }
});
