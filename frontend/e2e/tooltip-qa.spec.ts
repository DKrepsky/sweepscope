import { expect, test, type Locator, type Page } from '@playwright/test';
import { connectionSnapshot, instrumentState } from '../src/app/instrument/test-data';
import { openMain } from './support/app';
import { sine, wireFrame } from './support/frames';
import { emit, ipcLog, sendFrame, tooltipFor, zeroStub, type StubOptions } from './support/tauri-stub';

/**
 * #66 tooltips, written by QA: every state of the window, keyboard use, one tooltip at a time, menus and the
 * calibration dialog, handles, resize and disconnect while a tooltip is open. Test plan:
 * docs/specs/66-tooltips-run-off-the-bottom-of-the-window-and-come-in-two-styles/test-plan.md.
 */

const COMMANDS: StubOptions = {
  commands: Object.fromEntries(
    ['set_spectrum', 'set_math', 'set_persistence', 'open_spectrum_stream', 'close_spectrum_stream'].map((name) => [
      name,
      { result: null },
    ]),
  ),
};
const VIEWS_REASON = 'XY, FFT, persistence, math and cursors need a captured record; not available in roll mode.';
const MIXED = 'CH1 500 mV/div, CH2 200 mV/div. The math trace has its own scale, 500 mV/div.';

const tips = (page: Page) => page.getByRole('tooltip');
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });
const calibrationTag = (page: Page) => page.locator('[data-region="status"] .caltag');
/**
 * Moves the page's own clock (installed before the app loads) past the 500 ms hover delay, so that "no tooltip" is
 * asserted after any pending timer has run, without sleeping on real time.
 */
const pastHoverDelay = (page: Page) => page.clock.runFor(700);

let revision = 300;

async function ready(page: Page, options: StubOptions = COMMANDS): Promise<void> {
  await openMain(page, options);
  await expect.poll(async () => (await ipcLog(page)).some((c) => c.command === 'open_frame_stream')).toBe(true);
  await sendFrame(page, wireFrame({ mask: 0b0111, count: 2501, value: sine }));
}

type Instrument = ReturnType<typeof instrumentState>;
async function instrument(page: Page, patch: (base: Instrument) => Partial<Instrument>): Promise<void> {
  const base = instrumentState({ revision: (revision += 1) });
  const three = { ...base, channels: base.channels.map((c) => ({ ...c, enabled: c.number < 4 })) };
  await emit(page, 'instrument_changed', { ...three, ...patch(three) });
}

async function disconnect(page: Page): Promise<void> {
  const gone = { enabled: false, reason: 'No device' };
  await instrument(page, (base) => ({
    channels: base.channels.map((c) => ({ ...c, enable: gone })),
    controls: Object.fromEntries(Object.keys(base.controls).map((k) => [k, gone])) as Instrument['controls'],
  }));
  await emit(
    page,
    'connection_changed',
    connectionSnapshot({ revision: 9, state: 'disconnected', source: null, identity: null, simulatorActive: false }),
  );
}

async function addCursors(page: Page): Promise<void> {
  // The key does nothing until the first frame has been taken over, so it is pressed again until cursors exist.
  const cursor = page.getByRole('slider', { name: /^Cursor/ }).first();
  await expect(async () => {
    if (!(await cursor.isVisible())) await page.keyboard.press('c');
    await expect(cursor).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
}

/** Cursors are off only without a waveform (a frame with no channel); the trigger and views are off by their reason. */
async function disableHandles(page: Page): Promise<void> {
  await sendFrame(page, wireFrame({ mask: 0, count: 2501, value: sine }));
  await instrument(page, (base) => ({
    controls: {
      ...base.controls,
      frameViews: { enabled: false, reason: VIEWS_REASON },
      trigger: { enabled: false, reason: VIEWS_REASON },
    },
  }));
}

const STATES: Record<string, (page: Page) => Promise<void>> = {
  'pulse trigger': (page) =>
    instrument(page, (base) => ({
      trigger: {
        ...base.trigger,
        kind: 'pulse',
        pulse: { condition: 'greater', width: { value: 5e-4, text: '500', unit: 'µs' }, verified: false },
      },
    })),
  'mixed math': (page) =>
    instrument(page, (base) => ({ math: { ...base.math, enabled: true, status: { kind: 'mixed', detail: MIXED } } })),
  'unavailable math': (page) =>
    instrument(page, (base) => ({
      math: { ...base.math, enabled: true, status: { kind: 'unavailable', reason: VIEWS_REASON } },
    })),
  'disabled cursors and handles': async (page) => {
    await addCursors(page);
    await disableHandles(page);
    await expect(page.getByRole('slider', { name: 'Cursor X1' })).toHaveAttribute('aria-disabled', 'true');
  },
  disconnected: disconnect,
};

/** Show every dock tab and channel tab that exists at this size, running `check` in each. */
async function eachTab(page: Page, check: () => Promise<void>): Promise<void> {
  await check();
  const groups = page.getByRole('group', { name: 'Dock groups' });
  for (const name of ['Horizontal', 'Trigger', 'Vertical']) {
    const tab = groups.getByRole('button', { name, exact: true });
    if (!(await tab.isVisible())) continue;
    await tab.click();
    await check();
  }
  for (const name of ['2', '4', 'M']) {
    const tab = page.getByRole('group', { name: 'Channel tabs' }).getByRole('button', { name, exact: true });
    if (!(await tab.isVisible())) continue;
    await tab.click();
    await check();
  }
}

/** A point of the control that really hits it (cursor lines cross each other and the graph). */
const hitPoint = (control: Locator) =>
  control.evaluate((node) => {
    const r = node.getBoundingClientRect();
    for (const [fx, fy] of [
      [0.5, 0.5],
      [0.5, 0.2],
      [0.2, 0.5],
      [0.5, 0.8],
      [0.8, 0.5],
    ]) {
      const x = r.left + r.width * fx!;
      const y = r.top + r.height * fy!;
      const hit = document.elementFromPoint(x, y);
      if (hit && node.contains(hit)) return { x, y };
    }
    return null;
  });

/** Geometry and layering of the one open tooltip against the window and the control it belongs to. */
const measure = (page: Page, control: Locator) =>
  control.evaluate((node) => {
    const tip = document.querySelector('[role="tooltip"]') as HTMLElement;
    const t = tip.getBoundingClientRect();
    const c = node.getBoundingClientRect();
    const style = getComputedStyle(tip);
    const root = document.documentElement;
    return {
      inside: t.left >= 0 && t.top >= 0 && t.right <= root.clientWidth + 0.5 && t.bottom <= root.clientHeight + 0.5,
      clipped: tip.scrollWidth > tip.clientWidth || tip.scrollHeight > tip.clientHeight,
      scrollbar: root.scrollWidth > root.clientWidth || root.scrollHeight > root.clientHeight,
      covers: t.left < c.right && c.left < t.right && t.top < c.bottom && c.top < t.bottom,
      topLayer: tip.matches(':popover-open'),
      background: style.backgroundColor,
      below: t.top >= c.bottom,
      above: t.bottom <= c.top,
      roomBelow: root.clientHeight - c.bottom,
      height: t.height,
      slider: node.getAttribute('role') === 'slider',
      preferTop: node.matches('.caltag, .marker'),
    };
  });

/** A control already hovered at the same place (toolbar and status bar in every dock tab) is not hovered again. */
const placeOf = (control: Locator) =>
  control.evaluate((n) => {
    const r = n.getBoundingClientRect();
    return `${n.getAttribute('aria-label') ?? n.textContent} ${Math.round(r.x)},${Math.round(r.y)}`;
  });

/** Hovers each new hint of the current page state and checks the tooltip; returns the number checked. */
async function checkEveryHint(page: Page, done: Set<string>): Promise<number> {
  const hosts = page.locator('[data-tooltip]');
  const gray = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('div'));
    probe.style.background = 'var(--ss-color-bg-raised)';
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  });
  let checked = 0;
  for (let i = 0; i < (await hosts.count()); i += 1) {
    const control = hosts.nth(i).locator('xpath=./*[1]');
    if (!(await control.isVisible())) continue;
    const place = await placeOf(control);
    if (done.has(place)) continue;
    const point = await hitPoint(control);
    if (!point) continue;
    done.add(place);
    await page.mouse.move(point.x, point.y);
    const label = await control.evaluate((n) => n.getAttribute('aria-label') ?? n.textContent!.trim());
    await expect(tips(page), `one tooltip for ${label}`).toHaveCount(1);
    const m = await measure(page, control);
    expect(m, `tooltip of ${label}`).toMatchObject({
      inside: true,
      clipped: false,
      scrollbar: false,
      topLayer: true,
      background: gray,
    });
    // A nested hint (Mixed badge inside the Math chip) may sit at the centre of the outer one.
    if (!m.slider) {
      expect(m.covers, `tooltip of ${label} leaves its control free`).toBe(false);
      if (!m.preferTop && m.roomBelow >= m.height + 16) expect(m.below, `${label}: room below, opens below`).toBe(true);
      if (!m.preferTop && m.roomBelow < m.height) expect(m.above, `${label}: no room below, opens above`).toBe(true);
    }
    await page.mouse.move(0, 0);
    await expect(tips(page)).toHaveCount(0);
    checked += 1;
  }
  return checked;
}

for (const [width, height] of [
  [1024, 720],
  [1920, 1080],
] as const) {
  test.describe(`#66 every window state at ${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    for (const [name, setUp] of Object.entries(STATES)) {
      test(`given the ${name} state, when every hint is hovered, then one gray tooltip shows whole, inside the window, and no title exists`, async ({
        page,
      }) => {
        test.setTimeout(300_000);
        await ready(page);
        await setUp(page);
        let checked = 0;
        const done = new Set<string>();
        await eachTab(page, async () => {
          expect(await page.locator('[title]').count()).toBe(0);
          checked += await checkEveryHint(page, done);
        });
        expect(checked).toBeGreaterThan(0);
      });
    }
  });
}

test.describe('#66 keyboard', () => {
  test.use({ viewport: { width: 1024, height: 720 } });

  for (const state of ['pulse trigger', 'disabled cursors and handles', 'disconnected']) {
    test(`given the ${state} state, when the window is tabbed through, then each hint shows at once, describes the control and Escape closes it`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(300_000);
      await ready(page);
      await STATES[state]!(page);
      // WebKit moves focus to buttons with Alt+Tab.
      const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
      const seen: string[] = [];
      for (let i = 0; i < 80; i += 1) {
        await page.keyboard.press(tab);
        const focus = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          const host = el?.closest('[data-tooltip-host][data-tooltip]');
          return {
            name: el.getAttribute('aria-label') ?? el.textContent!.trim().slice(0, 30),
            hinted: Boolean(host),
          };
        });
        if (!focus.hinted) {
          await expect(tips(page), `no tooltip while ${focus.name} has focus`).toHaveCount(0, { timeout: 200 });
          continue;
        }
        await expect(tips(page), `tooltip for focused ${focus.name}`).toHaveCount(1, { timeout: 200 });
        const described = await page.evaluate(() => {
          const tip = document.querySelector('[role="tooltip"]')!;
          return (document.activeElement!.getAttribute('aria-describedby') ?? '').split(' ').includes(tip.id);
        });
        expect(described, `${focus.name} is described by its tooltip`).toBe(true);
        await page.keyboard.press('Escape');
        await expect(tips(page), `Escape closes the tooltip of ${focus.name}`).toHaveCount(0);
        seen.push(focus.name);
      }
      expect(seen.length).toBeGreaterThan(5);
      test.info().annotations.push({ type: 'focused hints', description: seen.join(' | ') });
    });
  }
});

test.describe('#66 one tooltip at a time and nested hints', () => {
  test('given a tooltip open by keyboard focus, when another control is hovered, then only the new one shows', async ({
    page,
  }) => {
    await ready(page);
    await button(page, 'Screenshot').focus();
    await expect(tips(page)).toHaveText('Screenshot to PNG (Ctrl+P)');
    await button(page, 'Force').hover();
    await expect(tips(page)).toHaveText('Force one capture now (F)');
    await expect(tips(page)).toHaveCount(1);
  });

  test('given the Math chip with a Mixed badge, when the badge and then the chip are hovered, then only the one under the pointer shows', async ({
    page,
  }) => {
    await ready(page);
    await STATES['mixed math']!(page);
    const chip = page.locator('[data-math-chip]');
    const badge = chip.getByText('Mixed');
    await badge.hover();
    await expect(tips(page)).toHaveText(MIXED);
    await chip.locator('.text').hover();
    await expect(tips(page)).toHaveCount(1);
    await expect(tips(page)).toHaveText((await chip.locator('.text').textContent())!.trim());
    await badge.hover();
    await expect(tips(page)).toHaveText(MIXED);
    await expect(tips(page)).toHaveCount(1);
  });
});

test.describe('#66 menus and the calibration dialog', () => {
  test.use({ viewport: { width: 1024, height: 720 } });
  test.beforeEach(({ page }) => page.clock.install());

  for (const name of ['File', /Persist/] as const) {
    test(`given the ${String(name)} button, when it is clicked and the pointer stays, then no tooltip lies over its menu`, async ({
      page,
    }) => {
      await ready(page);
      await button(page, name).click();
      await expect(page.getByRole('menu')).toBeVisible();
      await pastHoverDelay(page);
      await expect(tips(page)).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menu')).toHaveCount(0);
    });
  }

  test('given the calibration tag, when clicked, then no tooltip stays over the dialog and one Escape closes the dialog', async ({
    page,
  }) => {
    await ready(page);
    await calibrationTag(page).click();
    const dialog = page.getByRole('dialog', { name: 'Zero calibration' });
    await expect(dialog).toBeVisible();
    await pastHoverDelay(page);
    await expect(tips(page)).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect((await ipcLog(page)).filter((c) => c.command === 'close_zero_calibration')).toHaveLength(1);
  });

  for (const [label, calibrated] of [
    ['not calibrated', false],
    ['calibrated', true],
  ] as const) {
    test(`given a ${label} unit, when the tag is focused, then one tooltip is above it, right edges aligned, and Escape closes it`, async ({
      page,
    }) => {
      await ready(page, {
        ...COMMANDS,
        zero: calibrated
          ? { unit: { calibrated: true, storedAtUtc: '2026-11-24T14:05:00Z', tooltip: tooltipFor(true) } }
          : {},
      });
      await calibrationTag(page).focus();
      await expect(tips(page)).toHaveCount(1);
      const tip = (await tips(page).boundingBox())!;
      const tag = (await calibrationTag(page).boundingBox())!;
      expect(tip.y + tip.height).toBeLessThanOrEqual(tag.y);
      expect(Math.abs(tip.x + tip.width - (tag.x + tag.width))).toBeLessThan(1);
      await page.keyboard.press('Escape');
      await expect(tips(page)).toHaveCount(0);
    });
  }

  test('given a disconnected scope, when the unavailable tag takes focus and Enter is pressed, then its reason shows and no dialog opens', async ({
    page,
  }) => {
    await ready(page);
    await zeroStub.loseDevice(page);
    const tag = calibrationTag(page);
    await expect(tag).toHaveAttribute('aria-disabled', 'true');
    await tag.focus();
    await expect(tips(page)).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect((await ipcLog(page)).filter((c) => c.command === 'open_zero_calibration')).toHaveLength(0);
  });
});

test.describe('#66 graph handles', () => {
  test.use({ viewport: { width: 1024, height: 720 } });
  test.beforeEach(({ page }) => page.clock.install());

  test('given disabled cursors, when hovered, then the tip is beside the vertical lines and below or above the horizontal ones, centred on the line', async ({
    page,
  }) => {
    await ready(page);
    await STATES['disabled cursors and handles']!(page);
    const cursors = page.getByRole('slider', { name: /^Cursor/ });
    await expect(cursors).toHaveCount(4);
    for (let i = 0; i < 4; i += 1) {
      const cursor = cursors.nth(i);
      await cursor.focus();
      await expect(tips(page)).toHaveText('No waveform');
      const tip = (await tips(page).boundingBox())!;
      const line = (await cursor.locator('.line').boundingBox())!;
      if ((await cursor.getAttribute('aria-orientation')) === 'horizontal') {
        const right = tip.x - (line.x + line.width);
        const left = line.x - (tip.x + tip.width);
        expect(Math.max(right, left)).toBeGreaterThan(0);
        expect(Math.max(right, left)).toBeLessThan(8);
        expect(Math.abs(tip.y + tip.height / 2 - (line.y + line.height / 2))).toBeLessThan(1.5);
      } else {
        const below = tip.y - (line.y + line.height);
        const above = line.y - (tip.y + tip.height);
        expect(Math.max(below, above)).toBeGreaterThan(0);
        expect(Math.max(below, above)).toBeLessThan(8);
        expect(Math.abs(tip.x + tip.width / 2 - (line.x + line.width / 2))).toBeLessThan(1.5);
      }
      await page.keyboard.press('Escape');
      await expect(tips(page)).toHaveCount(0);
      await cursor.blur();
    }
  });

  test('given an enabled marker and cursor, when focused or hovered, then no tooltip shows and a drag still moves them', async ({
    page,
  }) => {
    await ready(page);
    await addCursors(page);
    for (const handle of [
      page.getByRole('slider', { name: 'Trigger level' }),
      page.getByRole('slider', { name: 'Cursor X1' }),
    ]) {
      // A drag selects page text and the next press can then be cancelled (existing, handed off at #62).
      await page.evaluate(() => getSelection()?.removeAllRanges());
      await handle.focus();
      await handle.hover({ force: true });
      await pastHoverDelay(page);
      await expect(tips(page)).toHaveCount(0);
      const before = Number(await handle.getAttribute('aria-valuenow'));
      const start = (await hitPoint(handle))!;
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x - 60, start.y - 60, { steps: 5 });
      const during = Number(await handle.getAttribute('aria-valuenow'));
      await page.mouse.up();
      expect(Math.abs(during - before), (await handle.getAttribute('aria-label')) ?? '').toBeGreaterThan(0.05);
    }
  });
});

test.describe('#66 readout line and state changes while open', () => {
  test.use({ viewport: { width: 1024, height: 720 } });
  test.beforeEach(({ page }) => page.clock.install());

  for (const view of ['XY', 'FFT'] as const) {
    test(`given the ${view} view, when the readout line under Horizontal is hovered, then no tooltip appears`, async ({
      page,
    }) => {
      await ready(page);
      await button(page, new RegExp(`^${view}(\\s|$)`))
        .first()
        .click();
      const groups = page.getByRole('group', { name: 'Dock groups' });
      await groups.getByRole('button', { name: 'Horizontal', exact: true }).click();
      const line = page.locator('[data-region="horizontal"] .note').last();
      await line.hover({ force: true });
      await pastHoverDelay(page);
      await expect(tips(page)).toHaveCount(0);
      expect(await line.evaluate((n) => n.closest('[title]'))).toBeNull();
    });
  }

  test('given a tooltip open, when the window is resized, then it stays inside the window beside its control', async ({
    page,
  }) => {
    await ready(page);
    await button(page, 'Screenshot').focus();
    await expect(tips(page)).toHaveCount(1);
    for (const [width, height] of [
      [1920, 1080],
      [800, 500],
      [1024, 720],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(async () => {
          const box = await tips(page).boundingBox();
          return box !== null && box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height;
        })
        .toBe(true);
    }
  });

  test('given the tooltip of Force is open, when the scope disconnects, then one tooltip shows the new reason and Escape closes it', async ({
    page,
  }) => {
    await ready(page);
    await button(page, 'Force').focus();
    await expect(tips(page)).toHaveText('Force one capture now (F)');
    await disconnect(page);
    await expect(tips(page)).toHaveText('No device');
    await expect(tips(page)).toHaveCount(1);
    await expect(button(page, 'Force')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(tips(page)).toHaveCount(0);
  });

  test('given a window below the minimum size, when it is scrolled and hints are hovered, then each tooltip is inside the window', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 800, height: 500 });
    await ready(page);
    for (const name of ['Force', 'Screenshot', 'M, math channel enabled', 'CH1 enabled']) {
      const control = button(page, name);
      if (!(await control.count())) continue;
      await control.scrollIntoViewIfNeeded();
      if (!(await control.isVisible())) continue;
      await control.hover();
      await expect(tips(page)).toHaveCount(1);
      const box = (await tips(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(800);
      expect(box.y + box.height).toBeLessThanOrEqual(500);
      await page.mouse.move(0, 0);
    }
  });
});

test.describe('#66 one style', () => {
  test.use({ viewport: { width: 1024, height: 720 } });

  test('given every plain-text hint of the Yt window, when their tooltips are read, then they all have the same style', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await ready(page);
    await STATES['disabled cursors and handles']!(page);
    const styles = new Map<string, string[]>();
    const done = new Set<string>();
    await eachTab(page, async () => {
      const hosts = page.locator('[data-tooltip]');
      for (let i = 0; i < (await hosts.count()); i += 1) {
        const control = hosts.nth(i).locator('xpath=./*[1]');
        if (!(await control.isVisible())) continue;
        const place = await placeOf(control);
        if (done.has(place)) continue;
        const point = await hitPoint(control);
        if (!point) continue;
        done.add(place);
        await page.mouse.move(point.x, point.y);
        await expect(tips(page)).toHaveCount(1);
        const style = await tips(page).evaluate((tip) => {
          const s = getComputedStyle(tip);
          return [
            s.backgroundColor,
            s.color,
            s.borderTopColor,
            s.borderTopWidth,
            s.borderTopLeftRadius,
            s.boxShadow,
            s.fontFamily,
            s.fontSize,
            s.fontWeight,
            s.fontStyle,
            s.fontVariantNumeric,
            s.lineHeight,
            s.letterSpacing,
            s.wordSpacing,
            s.textTransform,
            s.textAlign,
            s.paddingTop,
            s.paddingLeft,
            s.opacity,
          ].join(' | ');
        });
        const name = await control.evaluate((n) => n.getAttribute('aria-label') ?? n.textContent!.trim().slice(0, 30));
        styles.set(style, [...(styles.get(style) ?? []), name]);
        await page.mouse.move(0, 0);
        await expect(tips(page)).toHaveCount(0);
      }
    });
    expect([...styles.keys()].length, JSON.stringify(Object.fromEntries(styles), null, 1)).toBe(1);
  });
});

/** Code review finding 1 on #66: a hint emptied while shown or pending must not come back by itself. */
test.describe('#66 a hint that goes away', () => {
  test.use({ viewport: { width: 1024, height: 720 } });
  test.beforeEach(({ page }) => page.clock.install());

  const triggerOff = (page: Page, off: boolean) =>
    instrument(page, (base) => ({
      controls: { ...base.controls, trigger: off ? { enabled: false, reason: VIEWS_REASON } : base.controls.trigger },
    }));

  for (const [when, wait] of [
    ['shown', 700],
    ['pending', 100],
  ] as const) {
    test(`given a ${when} tooltip whose hint is removed, when the pointer has left and the hint returns, then no tooltip appears`, async ({
      page,
    }) => {
      await ready(page);
      await triggerOff(page, true);
      const marker = page.getByRole('slider', { name: 'Trigger level' });
      await expect(marker).toHaveAttribute('aria-disabled', 'true');
      const point = (await hitPoint(marker))!;
      await page.mouse.move(point.x, point.y);
      await page.clock.runFor(wait);
      await triggerOff(page, false);
      await expect(marker).toHaveAttribute('aria-disabled', 'false');
      await expect(tips(page)).toHaveCount(0);
      await page.mouse.move(400, 300);
      await triggerOff(page, true);
      await expect(marker).toHaveAttribute('aria-disabled', 'true');
      await pastHoverDelay(page);
      await expect(tips(page)).toHaveCount(0, { timeout: 100 });
    });
  }

  /** Keyboard focus on the trigger level marker while it has no hint, then the hint appears under the focus. */
  async function hintUnderFocus(page: Page): Promise<void> {
    await ready(page);
    await triggerOff(page, false);
    const marker = page.getByRole('slider', { name: 'Trigger level' });
    await marker.focus();
    await expect(tips(page)).toHaveCount(0);
    await triggerOff(page, true);
    await expect(tips(page)).toHaveText(VIEWS_REASON);
  }

  test('given a hint that appeared under focus, when Esc is pressed, then the tooltip closes and stays closed', async ({
    page,
  }) => {
    await hintUnderFocus(page);
    await page.keyboard.press('Escape');
    await pastHoverDelay(page);
    await expect(tips(page)).toHaveCount(0, { timeout: 100 });
  });

  test('given a hint that appeared under focus, when another hint is hovered, then only the hovered one shows', async ({
    page,
  }) => {
    await hintUnderFocus(page);
    await page.locator('[data-region="status"] .caltag').first().hover();
    await pastHoverDelay(page);
    await expect(tips(page)).toHaveCount(1);
    await expect(tips(page)).not.toHaveText(VIEWS_REASON, { timeout: 100 });
  });

  test('given a hint that appeared under focus, when focus leaves, then the tooltip closes', async ({ page }) => {
    await hintUnderFocus(page);
    await page.getByRole('slider', { name: 'Trigger level' }).blur();
    await expect(tips(page)).toHaveCount(0);
  });

  test('given a hint that appeared under focus and was closed with Esc, when it is removed and returns, then it shows once more and Esc closes it again', async ({
    page,
  }) => {
    await hintUnderFocus(page);
    await page.keyboard.press('Escape');
    await expect(tips(page)).toHaveCount(0);
    await triggerOff(page, false);
    await expect(page.getByRole('slider', { name: 'Trigger level' })).toHaveAttribute('aria-disabled', 'false');
    await pastHoverDelay(page);
    await expect(tips(page)).toHaveCount(0, { timeout: 100 });
    await triggerOff(page, true);
    await expect(tips(page)).toHaveText(VIEWS_REASON);
    await page.keyboard.press('Escape');
    await pastHoverDelay(page);
    await expect(tips(page)).toHaveCount(0, { timeout: 100 });
  });
});
