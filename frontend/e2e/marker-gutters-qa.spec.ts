import { expect, test, type Page } from '@playwright/test';
import { instrumentState } from '../src/app/instrument/test-data';
import { box, openMain, SCOPE_SCREEN, type TextScale } from './support/app';
import { emit, type IpcCall } from './support/tauri-stub';

// QA cases for #62 that marker-gutters.spec.ts does not cover: pointer drags, the Y ground handle, the backend's real
// disabled reasons, FFT and XY geometry, fallback monospace fonts and a disconnect during a drag.

const STAGE = '[data-region="scope"]';
const LONGEST = 'T4 ↘ −12.3 mV';
// Texts of backend/features/acquisition/src/domain/view.rs.
const ROLL = 'Trigger is not available in roll mode (500 ms/div and slower). Use a faster time base to trigger.';
const OFFLINE = 'No scope connected';

const slider = (name: string) => `[role="slider"][aria-label="${name}"]`;
const POSITION = 'Trigger position';
const LEVEL = 'Trigger level';
const Y_GROUND = 'Channel 1 ground';
const X_GROUND = 'Channel 1 ground (X axis)';

interface Setup {
  position?: number;
  levelDivisions?: number;
  groundDivisions?: number;
  disabled?: string;
}

let revision = 100;

async function show(page: Page, setup: Setup = {}): Promise<void> {
  const base = instrumentState({ revision: (revision += 1) });
  const off = { enabled: false, reason: setup.disabled ?? null };
  const position = setup.position ?? 0.5;
  await emit(page, 'instrument_changed', {
    ...base,
    channels: base.channels.map((channel) => ({
      ...channel,
      enabled: channel.number <= 2,
      positionDivs: channel.number === 1 ? (setup.groundDivisions ?? 0) : channel.positionDivs,
    })),
    controls: setup.disabled ? { ...base.controls, trigger: off, vertical: off } : base.controls,
    horizontal: { ...base.horizontal, triggerPositionFraction: position },
    trigger: {
      ...base.trigger,
      levelDivisions: setup.levelDivisions ?? 0,
      levelTag: LONGEST,
      positionTag: '100 %',
    },
  });
}

/** Handle (shape and tag grown by the 2 px ring), reason, stage and screen, read in one frame. */
const rects = (page: Page, name: string) =>
  page.evaluate(
    ([selector, stage, screen]) => {
      const rect = (el: Element) => {
        const { left, right, top, bottom } = el.getBoundingClientRect();
        return { left, right, top, bottom };
      };
      const handle = document.querySelector(selector!)!;
      const parts = [...handle.querySelectorAll('.shape, .tag')].map(rect);
      const reason = handle.querySelector('.reason');
      return {
        handle: {
          left: Math.min(...parts.map((r) => r.left)) - 2,
          right: Math.max(...parts.map((r) => r.right)) + 2,
          top: Math.min(...parts.map((r) => r.top)) - 2,
          bottom: Math.max(...parts.map((r) => r.bottom)) + 2,
        },
        reason: reason ? rect(reason) : null,
        stage: rect(document.querySelector(stage!)!),
        screen: rect(document.querySelector(screen!)!),
      };
    },
    [slider(name), STAGE, SCOPE_SCREEN],
  );

type Rect = Awaited<ReturnType<typeof rects>>['stage'];
const inside = (a: Rect, b: Rect) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
const overlaps = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

async function expectWhole(page: Page, name: string): Promise<void> {
  const m = await rects(page, name);
  expect(inside(m.handle, m.stage), `${name} inside the stage ${JSON.stringify(m)}`).toBe(true);
  expect(overlaps(m.handle, m.screen), `${name} outside the screen`).toBe(false);
}

const calls = (page: Page, command: string) =>
  page.evaluate(
    (wanted) => (window as unknown as { __ipcLog: IpcCall[] }).__ipcLog.filter((c) => c.command === wanted),
    command,
  );

/** Drags a handle to a point and returns while the button is still held. */
async function hold(page: Page, name: string, to: { x: number; y: number }): Promise<void> {
  // A drag selects page text (seen on main too, not part of #62); a left-over selection turns the next press into a
  // native drag and cancels the pointer. Each drag here starts clean.
  await page.evaluate(() => getSelection()?.removeAllRanges());
  const shape = await box(page, `${slider(name)} .shape`);
  await page.mouse.move(shape.x + shape.width / 2, shape.y + shape.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 4 });
}

async function openAt(page: Page, width: number, height: number, scale: TextScale = 100): Promise<void> {
  await page.setViewportSize({ width, height });
  await openMain(page, scale);
}

async function selectView(page: Page, name: 'Yt' | 'XY' | 'FFT'): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
}

interface Drag {
  name: string;
  view: 'Yt' | 'XY';
  command: string;
  axis: 'x' | 'y';
}

const DRAGS: Drag[] = [
  { name: POSITION, view: 'Yt', command: 'set_trigger_position', axis: 'x' },
  { name: LEVEL, view: 'Yt', command: 'set_trigger_level', axis: 'y' },
  { name: Y_GROUND, view: 'Yt', command: 'set_channel', axis: 'y' },
  { name: X_GROUND, view: 'XY', command: 'set_channel', axis: 'x' },
];

/** The number the command carries (the only numeric argument besides the channel). */
function sentValue(args: unknown): number {
  const found: number[] = [];
  const walk = (value: unknown, key: string) => {
    if (typeof value === 'number' && key !== 'channel') found.push(value);
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, k);
  };
  walk(args, '');
  return found[0]!;
}

for (const [width, height] of [
  [1024, 720],
  [1440, 1400],
] as const) {
  test.describe(`pointer drag of every handle at ${width} x ${height}`, () => {
    for (const drag of DRAGS) {
      test(`given ${drag.name} at ${width} x ${height}, when dragged far past both ends and to a quarter, then it stays whole and the value follows the screen`, async ({
        page,
      }) => {
        await openAt(page, width, height);
        await show(page);
        if (drag.view === 'XY') await selectView(page, 'XY');
        const values: number[] = [];
        for (const fraction of [-0.5, 1.5, 0.25]) {
          const screen = await box(page, SCOPE_SCREEN);
          const to =
            drag.axis === 'x'
              ? { x: Math.min(width - 1, Math.max(0, screen.x + fraction * screen.width)), y: screen.y - 10 }
              : { x: screen.x + 10, y: Math.min(height - 1, Math.max(0, screen.y + fraction * screen.height)) };
          await hold(page, drag.name, to);
          await expectWhole(page, drag.name);
          const before = (await calls(page, drag.command)).length;
          await page.mouse.up();
          await expect.poll(async () => (await calls(page, drag.command)).length).toBeGreaterThan(before);
          values.push(sentValue((await calls(page, drag.command)).at(-1)!.args));
        }
        const [first, second, quarter] = values as [number, number, number];
        // Position is a fraction of the screen; level and Y ground are divisions (+4 top, -4 bottom); X ground +-4.
        if (drag.name === POSITION) {
          expect([first, second]).toEqual([0, 1]);
          expect(quarter).toBeCloseTo(0.25, 2);
        } else if (drag.axis === 'y') {
          expect([first, second]).toEqual([4, -4]);
          expect(quarter).toBeCloseTo(2, 1);
        } else {
          expect(first).toBeLessThan(0);
          expect(second).toBeGreaterThan(0);
          expect(quarter).toBeLessThan(0);
        }
      });
    }
  });
}

test.describe('Y ground handle (left gutter)', () => {
  for (const [width, height, scale] of [
    [1024, 720, 100],
    [1440, 1400, 100],
    [1536, 1080, 150],
  ] as const) {
    test(`given Yt at ${width} x ${height} (${scale} %), when CH1 ground is at bottom, centre and top and focused, then it passes`, async ({
      page,
    }) => {
      await openAt(page, width, height, scale);
      for (const groundDivisions of [-4, 0, 4]) {
        await show(page, { groundDivisions });
        await page.locator(slider(Y_GROUND)).focus();
        await expectWhole(page, Y_GROUND);
      }
    });
  }
});

test.describe('disabled reasons with the backend texts', () => {
  const ENDS = [
    { position: 0, levelDivisions: -4, groundDivisions: -4 },
    { position: 0.5, levelDivisions: 0, groundDivisions: 0 },
    { position: 1, levelDivisions: 4, groundDivisions: 4 },
  ];
  for (const [width, height, scale] of [
    [1024, 720, 100],
    [1440, 1400, 100],
    [1536, 1080, 150],
  ] as const) {
    for (const reason of [ROLL, OFFLINE]) {
      test(`given ${width} x ${height} (${scale} %) and the reason "${reason.slice(0, 20)}", when every handle is focused at both ends and the middle, then each reason is inside the stage`, async ({
        page,
      }) => {
        await openAt(page, width, height, scale);
        for (const view of ['Yt', 'XY'] as const) {
          for (const end of ENDS) {
            await show(page, { ...end, disabled: reason });
            if (view === 'XY') await selectView(page, 'XY');
            const names = view === 'Yt' ? [POSITION, LEVEL, Y_GROUND] : [X_GROUND];
            for (const name of names) {
              await page.locator(slider(name)).focus();
              await expect(page.locator(`${slider(name)} .reason`)).toBeVisible();
              const m = await rects(page, name);
              expect(inside(m.reason!, m.stage), `${view} ${name} ${JSON.stringify(end)} ${JSON.stringify(m)}`).toBe(
                true,
              );
              await page.locator(slider(name)).blur();
            }
          }
        }
      });
    }
  }
});

const expectNoSidewaysOverflow = (page: Page) =>
  expect.poll(() => page.locator(STAGE).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);

test.describe('view geometry', () => {
  for (const [width, height] of [
    [1024, 720],
    [1024, 1200],
    [1440, 1400],
    [1920, 1080],
  ] as const) {
    test(`given ${width} x ${height}, when Yt, XY and Yt are shown, then the graticule does not move`, async ({
      page,
    }) => {
      await openAt(page, width, height);
      await show(page);
      const yt = await box(page, SCOPE_SCREEN);
      await selectView(page, 'XY');
      await expect(page.locator(slider(X_GROUND))).toBeVisible();
      expect(await box(page, SCOPE_SCREEN)).toEqual(yt);
      await selectView(page, 'Yt');
      expect(await box(page, SCOPE_SCREEN)).toEqual(yt);
    });

    test(`given ${width} x ${height}, when FFT is shown, then the screen is centred with 4 rem or more on both sides and the stage cannot be scrolled sideways into view`, async ({
      page,
    }) => {
      await openAt(page, width, height);
      await show(page);
      await selectView(page, 'FFT');
      await expect(page.locator(`${STAGE}.axis-labels`)).toBeVisible();
      await expect
        .poll(async () => {
          const screen = await box(page, SCOPE_SCREEN);
          const stage = await box(page, STAGE);
          return Math.abs(screen.x - stage.x - (stage.x + stage.width - screen.x - screen.width));
        })
        .toBeLessThanOrEqual(1);
      const screen = await box(page, SCOPE_SCREEN);
      const stage = await box(page, STAGE);
      expect(screen.x - stage.x).toBeGreaterThanOrEqual(64 - 1);
      expect(screen.y - stage.y).toBeGreaterThanOrEqual(32 - 1);
      expect(stage.y + stage.height - screen.y - screen.height).toBeGreaterThanOrEqual(24 - 1);
      expect(await page.locator(STAGE).evaluate((el) => el.scrollLeft)).toBe(0);
      await expectNoSidewaysOverflow(page);
    });
  }

  for (const [width, height, scale] of [
    [1024, 720, 100],
    [1440, 1400, 100],
    [1536, 1580, 150],
    [2880, 2800, 200],
  ] as const) {
    test(`given ${width} x ${height} (${scale} %), when Yt, FFT, XY and Yt are shown in turn, then no view has hidden sideways overflow and the level handle returns whole`, async ({
      page,
    }) => {
      await openAt(page, width, height, scale);
      await show(page, { levelDivisions: 4 });
      for (const view of ['Yt', 'FFT', 'XY', 'Yt'] as const) {
        await selectView(page, view);
        await expectNoSidewaysOverflow(page);
      }
      await expectWhole(page, LEVEL);
    });
  }
});

test.describe('longest level label with fallback monospace fonts', () => {
  const FONTS = [
    "'DejaVu Sans Mono'",
    "'Liberation Mono'",
    "'Noto Sans Mono'",
    "'Courier New'",
    'ui-monospace',
    'monospace',
  ];
  for (const [width, height, scale] of [
    [1440, 1400, 100],
    [1800, 1750, 125],
    [2160, 2100, 150],
    [2880, 2800, 200],
  ] as const) {
    test(`given a width-limited ${width} x ${height} (${scale} %), when each fallback font draws the longest level label, then it is whole with its ring`, async ({
      page,
    }, info) => {
      await openAt(page, width, height, scale);
      await show(page, { levelDivisions: 4 });
      const spare: string[] = [];
      for (const font of FONTS) {
        await page.evaluate((value) => document.documentElement.style.setProperty('--ss-font-mono', value), font);
        const m = await rects(page, LEVEL);
        spare.push(`${font}: ${(m.stage.right - m.handle.right).toFixed(1)}`);
        await expectWhole(page, LEVEL);
      }
      info.annotations.push({ type: 'spare px beyond the ring', description: spare.join(', ') });
      console.log(`${info.project.name} ${scale} % spare px beyond the ring: ${spare.join(', ')}`);
    });
  }
});

test.describe('disconnect during a drag', () => {
  for (const drag of DRAGS.filter((d) => d.view === 'Yt')) {
    test(`given ${drag.name} held in a drag, when the scope disconnects and the button is released, then the handle is whole and disabled`, async ({
      page,
    }) => {
      await openAt(page, 1024, 720);
      await show(page);
      const screen = await box(page, SCOPE_SCREEN);
      await hold(page, drag.name, { x: screen.x + screen.width, y: screen.y });
      await show(page, { disabled: OFFLINE });
      await expectWhole(page, drag.name);
      await page.mouse.up();
      await expect(page.locator(slider(drag.name))).toHaveAttribute('aria-disabled', 'true');
      await expect(page.locator(slider(drag.name))).not.toHaveClass(/dragging/);
      await expectWhole(page, drag.name);
    });
  }
});

test.describe('resize and keyboard', () => {
  test('given the position at 1 and the level at the top, when the window is resized between tiers, then both handles stay whole', async ({
    page,
  }) => {
    await openAt(page, 1440, 900);
    await show(page, { position: 1, levelDivisions: 4 });
    for (const [width, height] of [
      [1024, 720],
      [1024, 820],
      [1280, 800],
      [1440, 1400],
      [2560, 1080],
      [1024, 1020],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(async () => {
        await expectWhole(page, POSITION);
        await expectWhole(page, LEVEL);
        await expectWhole(page, Y_GROUND);
      }).toPass();
    }
  });

  test('given the trigger position at 0.5, when nudged with Alt and the arrows past the middle and back, then the label changes side and stays whole', async ({
    page,
  }) => {
    await openAt(page, 1024, 720);
    await show(page);
    const handle = page.locator(slider(POSITION));
    await handle.focus();
    await page.keyboard.press('Alt+ArrowRight');
    await expect(handle).toHaveClass(/flipped/);
    const right = await rects(page, POSITION);
    const shapeRight = await box(page, `${slider(POSITION)} .shape`);
    const tagRight = await box(page, `${slider(POSITION)} .tag`);
    expect(tagRight.x + tagRight.width).toBeLessThan(shapeRight.x);
    expect(inside(right.handle, right.stage)).toBe(true);
    await page.keyboard.press('Alt+ArrowLeft');
    await page.keyboard.press('Alt+ArrowLeft');
    await expect(handle).not.toHaveClass(/flipped/);
    const shapeLeft = await box(page, `${slider(POSITION)} .shape`);
    const tagLeft = await box(page, `${slider(POSITION)} .tag`);
    expect(tagLeft.x).toBeGreaterThan(shapeLeft.x + shapeLeft.width);
    await expectWhole(page, POSITION);
  });
});

test.describe('smallest window with large text (content scrolls)', () => {
  for (const scale of [125, 150, 200] as const) {
    test(`given 1024 x 720 at ${scale} % text, when every handle is at its ends, then each is whole in the stage`, async ({
      page,
    }) => {
      await openAt(page, 1024, 720, scale);
      for (const end of [-1, 1]) {
        await show(page, { position: (end + 1) / 2, levelDivisions: 4 * end, groundDivisions: 4 * end });
        for (const name of [POSITION, LEVEL, Y_GROUND]) await expectWhole(page, name);
      }
      await selectView(page, 'XY');
      await expect(page.locator(slider(X_GROUND))).toBeVisible();
      await expectWhole(page, X_GROUND);
    });
  }
});
