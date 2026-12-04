import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MathModel } from '../../app/main-window';
import { mockChannels } from '../../app/main-window/mock-model';
import scaleStripSource from './ScaleStrip.svelte?raw';
import ScaleStrip from './ScaleStrip.svelte';

describe('ScaleStrip', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('given a math chip, when styled, then its text keeps the ellipsis on one line', () => {
    expect(scaleStripSource).toMatch(/\.chip\.math \.text \{[^}]*text-overflow: ellipsis;[^}]*white-space: nowrap;/);
  });

  it('given a clipped enabled channel, when rendered, then its chip shows the Clip badge', () => {
    const channels = mockChannels().map((channel) => ({ ...channel, enabled: true, clipped: channel.number === 1 }));

    render(ScaleStrip, { props: { channels, cursorSource: 1 } });

    expect(screen.getAllByText('Clip')).toHaveLength(1);
  });

  it('given XY roles, when rendered, then the two chips carry X and Y and the name says so', () => {
    const channels = mockChannels().map((channel) => ({
      ...channel,
      enabled: true,
      ...(channel.number === 1 && { role: 'x' as const }),
      ...(channel.number === 2 && { role: 'y' as const }),
    }));

    render(ScaleStrip, { props: { channels, cursorSource: 1 } });

    expect(screen.getByText('X')).toBeInTheDocument();
    expect(screen.getByText('Y')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^2 .* Y\b.*channel 2 scale$/ })).toBeInTheDocument();
  });

  it('given an alias notice, when rendered, then the chip shows the Alias badge with the message', () => {
    const alias = { short: 'Alias CH1', message: 'Possible aliasing on CH1.' };
    const channels = mockChannels().map((channel) => ({
      ...channel,
      enabled: true,
      ...(channel.number === 1 && { alias }),
    }));

    render(ScaleStrip, { props: { channels, cursorSource: 1 } });

    expect(screen.getAllByText('Alias')).toHaveLength(1);
    expect(screen.getByText('Alias').closest('[role="note"]')).toHaveTextContent('Possible aliasing on CH1.');
  });

  it('given a mixed math model, when rendered, then the M chip shows its text and the Mixed badge', () => {
    const math = {
      chip: 'M  A−B  1 V/div',
      row: { status: 'mixed', statusDetail: 'CH1 500 mV/div, CH2 20 mV/div.' },
    } as MathModel;

    render(ScaleStrip, { props: { channels: mockChannels(), cursorSource: 1, math } });

    expect(screen.getByText('M A−B 1 V/div')).toBeInTheDocument();
    expect(screen.getByText('Mixed')).toBeInTheDocument();
  });

  it('given an unavailable math model, when rendered, then the chip states the reason and is dashed', () => {
    const math = { chip: 'M  A−B  unavailable: CH2 is off', row: { status: 'unavailable' } } as MathModel;

    const { container } = render(ScaleStrip, { props: { channels: mockChannels(), cursorSource: 1, math } });

    expect(screen.getByText('M A−B unavailable: CH2 is off')).toBeInTheDocument();
    expect(container.querySelector('[data-math-chip]')).toHaveClass('unavailable');
  });

  it('given a long unavailable reason, when the chip is hovered, then the full text is the tooltip', async () => {
    const chip = 'M  A−B  unavailable: Roll mode has no captured record to compute from';
    const math = { chip, row: { status: 'unavailable' } } as MathModel;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { container } = render(ScaleStrip, { props: { channels: mockChannels(), cursorSource: 1, math } });

    await user.hover(container.querySelector('[data-math-chip]')!);
    vi.advanceTimersByTime(500);

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'M A−B unavailable: Roll mode has no captured record to compute from',
    );
  });

  it('given a math chip, when rendered, then the chip has no title attribute', () => {
    const math = { chip: 'M  A+B', row: { status: 'ok' } } as MathModel;

    const { container } = render(ScaleStrip, { props: { channels: mockChannels(), cursorSource: 1, math } });

    expect(container.querySelector('[data-math-chip]')).not.toHaveAttribute('title');
  });

  it('given math is off, when rendered, then there is no M chip', () => {
    const math = { chip: '', row: { status: 'ok' } } as MathModel;

    const { container } = render(ScaleStrip, { props: { channels: mockChannels(), cursorSource: 1, math } });

    expect(container.querySelector('[data-math-chip]')).toBeNull();
  });

  it('given no clipped channel, when rendered, then there is no Clip badge', () => {
    render(ScaleStrip, { props: { channels: mockChannels(), cursorSource: 1 } });

    expect(screen.queryByText('Clip')).not.toBeInTheDocument();
  });

  it.each([
    [true, 1],
    [false, 0],
  ])('given persistenceNote %s, when rendered, then the note shows %s times', (persistenceNote, count) => {
    render(ScaleStrip, { props: { channels: mockChannels(), cursorSource: 1, persistenceNote } });

    expect(screen.queryAllByText(/^Persistence builds from successive frames/)).toHaveLength(count);
  });
});
