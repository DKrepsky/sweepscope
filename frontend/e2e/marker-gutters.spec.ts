import { expect, test, type Page } from '@playwright/test';
import { instrumentState } from '../src/app/instrument/test-data';
import { box, openMain, SCOPE_SCREEN, type TextScale } from './support/app';
import { emit } from './support/tauri-stub';

// Handles and labels stay whole in the gutters around the screen (#62). Design: design-spec.md in docs/specs/62-*.

const STAGE_SELECTOR = '[data-region="scope"]';
const REM = (scale: TextScale) => (16 * scale) / 100;

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Measure {
  /** Shape and tag, grown by the focus ring. */
  handle: Rect;
  reason: Rect | null;
  region: Rect;
  screen: Rect;
}

/** Boxes of one handle, read from the DOM in the page so that every rect is taken in the same frame. */
const measure = (page: Page, name: string): Promise<Measure> =>
  page.evaluate((label) => {
    const rectOf = (el: Element): Rect => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    const handle = [...document.querySelectorAll('[role="slider"]')].find(
      (el) => el.getAttribute('aria-label') === label,
    );
    if (!handle) throw new Error(`No handle named ${label}`);
    const parts = [...handle.querySelectorAll('.shape, .tag')].map(rectOf);
    const reasonEl = handle.querySelector('.reason');
    return {
      handle: {
        left: Math.min(...parts.map((r) => r.left)) - 2,
        right: Math.max(...parts.map((r) => r.right)) + 2,
        top: Math.min(...parts.map((r) => r.top)) - 2,
        bottom: Math.max(...parts.map((r) => r.bottom)) + 2,
      },
      reason: reasonEl ? rectOf(reasonEl) : null,
      region: rectOf(document.querySelector('[data-region="scope"]')!),
      screen: rectOf(document.querySelector('[aria-label="Scope screen"]')!),
    };
  }, name);

const inside = (inner: Rect, outer: Rect) =>
  inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom;

const overlaps = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** The handle is whole in the stage and does not cover the screen. */
async function expectWhole(page: Page, name: string): Promise<void> {
  const m = await measure(page, name);
  expect(inside(m.handle, m.region), `${name} inside the stage`).toBe(true);
  expect(overlaps(m.handle, m.screen), `${name} outside the screen`).toBe(false);
}

/** The disabled reason is inside the stage (it may cover the graticule, by design). */
async function expectReasonInside(page: Page, name: string): Promise<void> {
  const m = await measure(page, name);
  expect(m.reason, `${name} shows its reason`).not.toBeNull();
  expect(inside(m.reason!, m.region), `${name} reason inside the stage`).toBe(true);
}

/** Screen is 10:8, at least 32 x 25.6 rem and inside the stage (design 3.3). */
async function expectScreenSized(page: Page, scale: TextScale): Promise<void> {
  const screen = await box(page, SCOPE_SCREEN);
  const stage = await box(page, '[data-region="scope"]');
  expect(Math.abs(screen.width / screen.height - 1.25)).toBeLessThan(0.01);
  expect(screen.width).toBeGreaterThanOrEqual(32 * REM(scale) - 1);
  expect(screen.height).toBeGreaterThanOrEqual(25.6 * REM(scale) - 1);
  expect(screen.y).toBeGreaterThanOrEqual(stage.y - 1);
  expect(screen.y + screen.height).toBeLessThanOrEqual(stage.y + stage.height + 1);
}

let revision = 40;

interface YtTrigger {
  position: number;
  levelDivisions: number;
  levelTag?: string;
  /** Trigger controls disabled with this reason (offline or roll). */
  offline?: string;
  roll?: boolean;
}

/** Yt with the trigger handles at the given values; the stub's snapshot is changed, not the app. */
async function showYt(page: Page, trigger: YtTrigger): Promise<void> {
  const base = instrumentState({ revision: (revision += 1) });
  const controls = trigger.offline
    ? { ...base.controls, trigger: { enabled: false, reason: trigger.offline } }
    : base.controls;
  await emit(page, 'instrument_changed', {
    ...base,
    controls,
    horizontal: {
      ...base.horizontal,
      roll: trigger.roll ?? false,
      triggerPositionFraction: trigger.position,
      triggerPosition: { ...base.horizontal.triggerPosition, value: String(Math.round(trigger.position * 100)) },
    },
    trigger: {
      ...base.trigger,
      levelDivisions: trigger.levelDivisions,
      levelTag: trigger.levelTag ?? base.trigger.levelTag,
      positionTag: `${Math.round(trigger.position * 100)} %`,
    },
  });
  await expect(page.getByRole('slider', { name: 'Trigger position' })).toHaveAttribute(
    'aria-valuenow',
    String(trigger.position),
  );
  // The level tag text is rendered after the level value; wait for it, the handle is measured with the tag.
  await expect(page.locator('[role="slider"][aria-label="Trigger level"] .tag')).toHaveText(
    trigger.levelTag ?? base.trigger.levelTag,
  );
}

/** XY with channel 2 on and channel 1 (the X axis) moved to `groundDivisions`. */
async function showXy(page: Page, groundDivisions: number): Promise<void> {
  const base = instrumentState({ revision: (revision += 1) });
  const channels = base.channels.map((channel) => ({
    ...channel,
    enabled: channel.number <= 2,
    positionDivs: channel.number === 1 ? groundDivisions : channel.positionDivs,
  }));
  await emit(page, 'instrument_changed', { ...base, channels });
  await page.getByRole('button', { name: 'XY', exact: true }).click();
  await expect(page.getByRole('slider', { name: 'Channel 1 ground (X axis)' })).toBeVisible();
}

const YT_SIZES: [number, number, TextScale][] = [
  [1024, 720, 100],
  [1024, 1200, 100],
  [1440, 1400, 100],
  [1536, 1080, 150],
];

test.describe('Yt trigger position handle (top gutter)', () => {
  for (const [width, height, scale] of YT_SIZES) {
    for (const position of [0, 0.5, 1]) {
      test(`given Yt at ${width} x ${height} (${scale} %) and the trigger position at ${position}, when loaded, then the top handle passes`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await openMain(page, scale);
        await showYt(page, { position, levelDivisions: 0 });
        await expectScreenSized(page, scale);
        await expectWhole(page, 'Trigger position');
      });
    }
  }

  test('given Yt at 1024 x 720, when the trigger position handle is focused, then it passes', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    await showYt(page, { position: 0, levelDivisions: 0 });
    await page.getByRole('slider', { name: 'Trigger position' }).focus();
    await expectWhole(page, 'Trigger position');
  });

  test('given Yt at 1024 x 720 and the trigger position at 1, when the handle is held in a drag, then it passes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    await showYt(page, { position: 1, levelDivisions: 0 });
    const handle = await box(page, '[role="slider"][aria-label="Trigger position"]');
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await expect(page.locator('[role="slider"][aria-label="Trigger position"]')).toHaveClass(/dragging/);
    await expectWhole(page, 'Trigger position');
    await page.mouse.up();
  });

  test('given Yt at 1024 x 720 and the trigger offline, when the trigger position is focused at both ends, then its reason stays inside the stage', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    const offline = 'Trigger needs a connected scope.';
    for (const position of [0, 1]) {
      await showYt(page, { position, levelDivisions: 0, offline });
      await page.getByRole('slider', { name: 'Trigger position' }).focus();
      await expectReasonInside(page, 'Trigger position');
    }
  });
});

test.describe('Yt trigger level handle (right gutter)', () => {
  const LONGEST = 'T4 ↘ −12.3 mV';
  for (const [width, height, scale] of YT_SIZES) {
    for (const divisions of [-4, 0, 4]) {
      test(`given Yt at ${width} x ${height} (${scale} %) and the level at ${divisions} div with the longest tag, when loaded, then the level handle passes`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await openMain(page, scale);
        await showYt(page, { position: 0.5, levelDivisions: divisions, levelTag: LONGEST });
        await expectScreenSized(page, scale);
        await expectWhole(page, 'Trigger level');
      });
    }
  }

  test('given Yt at 1024 x 720 and the level at the top limit, when the level handle is focused, then it passes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    await showYt(page, { position: 0.5, levelDivisions: 4, levelTag: LONGEST });
    await page.getByRole('slider', { name: 'Trigger level' }).focus();
    await expectWhole(page, 'Trigger level');
  });

  test('given Yt at 1440 x 1400 and the level at the bottom limit, when the handle is held in a drag, then it passes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1400 });
    await openMain(page);
    await showYt(page, { position: 0.5, levelDivisions: -4, levelTag: LONGEST });
    const handle = await box(page, '[role="slider"][aria-label="Trigger level"]');
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await expect(page.locator('[role="slider"][aria-label="Trigger level"]')).toHaveClass(/dragging/);
    await expectWhole(page, 'Trigger level');
    await page.mouse.up();
  });

  test('given Yt at 1024 x 720 and the trigger offline, when the level is focused at both limits, then its reason stays inside the stage', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    const offline = 'Trigger needs a connected scope.';
    for (const divisions of [-4, 4]) {
      await showYt(page, { position: 0.5, levelDivisions: divisions, offline });
      await page.getByRole('slider', { name: 'Trigger level' }).focus();
      await expectReasonInside(page, 'Trigger level');
    }
  });

  test('given Yt at 1440 x 1400, when the window is width-limited, then the screen is shifted left and 8.5 rem is kept on the right', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1400 });
    await openMain(page);
    await showYt(page, { position: 0.5, levelDivisions: 0 });
    const screen = await box(page, SCOPE_SCREEN);
    const stage = await box(page, '[data-region="scope"]');
    const right = stage.x + stage.width - (screen.x + screen.width);
    expect(Math.abs(right - 8.5 * 16)).toBeLessThanOrEqual(1);
  });

  test('given Yt at 1920 x 1080, when the window is height-limited with room on both sides, then the screen is horizontally centred in the stage', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openMain(page);
    await showYt(page, { position: 0.5, levelDivisions: 0 });
    const screen = await box(page, SCOPE_SCREEN);
    const stage = await box(page, '[data-region="scope"]');
    const left = screen.x - stage.x;
    const right = stage.x + stage.width - (screen.x + screen.width);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
  });

  test('given Yt at 1024 x 1200, when the screen is height-limited and the right side would be under 8.5 rem, then the screen shifts left and keeps 8.5 rem on the right', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 1200 });
    await openMain(page);
    await showYt(page, { position: 0.5, levelDivisions: 0 });
    const screen = await box(page, SCOPE_SCREEN);
    const stage = await box(page, '[data-region="scope"]');
    const right = stage.x + stage.width - (screen.x + screen.width);
    expect(Math.abs(right - 8.5 * 16)).toBeLessThanOrEqual(1);
  });
});

test.describe('XY X-axis ground handle (bottom gutter)', () => {
  const XY_SIZES: [number, number, TextScale][] = [
    [1024, 720, 100],
    [1536, 1080, 150],
  ];
  for (const [width, height, scale] of XY_SIZES) {
    for (const [where, divisions] of [
      ['left', -4],
      ['centre', 0],
      ['right', 4],
    ] as const) {
      test(`given XY at ${width} x ${height} (${scale} %) and the X ground at the ${where}, when loaded, then the marker passes`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await openMain(page, scale);
        await showXy(page, divisions);
        await expectScreenSized(page, scale);
        await expectWhole(page, 'Channel 1 ground (X axis)');
      });
    }
  }

  test('given XY at 1024 x 720 and the X ground at the left, when the marker is focused, then the reason stays inside the stage when disabled', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    await showXy(page, -4);
    const base = instrumentState({ revision: (revision += 1) });
    const reason = 'Vertical controls are not available.';
    await emit(page, 'instrument_changed', {
      ...base,
      controls: { ...base.controls, vertical: { enabled: false, reason } },
    });
    await expect(page.getByRole('slider', { name: 'Channel 1 ground (X axis)' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await page.getByRole('slider', { name: 'Channel 1 ground (X axis)' }).focus();
    await expectReasonInside(page, 'Channel 1 ground (X axis)');
  });
});

test.describe('roll and offline states', () => {
  test('given Yt at 1024 x 720 in roll, when the trigger handles are focused at both ends, then their reasons stay inside the stage', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 720 });
    await openMain(page);
    const roll = 'Trigger is not used in roll.';
    for (const position of [0, 1]) {
      await showYt(page, { position, levelDivisions: 0, offline: roll, roll: true });
      await page.getByRole('slider', { name: 'Trigger position' }).focus();
      await expectReasonInside(page, 'Trigger position');
    }
  });
});

test.describe('FFT stage', () => {
  test('given FFT at 1440 x 1400, when the width limits the screen, then the stage has no hidden horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1400 });
    await openMain(page);
    await showYt(page, { position: 0.5, levelDivisions: 0 });
    await page.getByRole('button', { name: /FFT/ }).click();
    await expect(page.locator(`${STAGE_SELECTOR}.axis-labels`)).toBeVisible();
    const overflow = await page.locator(STAGE_SELECTOR).evaluate((e) => e.scrollWidth - e.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
