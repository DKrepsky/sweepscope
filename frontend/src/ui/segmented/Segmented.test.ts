import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Segmented from './Segmented.svelte';
import source from './Segmented.svelte?raw';

const options = [
  { id: 'edge', label: 'Edge' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'single', label: 'Single', disabled: true, disabledReason: 'Not available' },
];

const setup = (extra = {}) => {
  const onchange = vi.fn();
  render(Segmented, { value: 'edge', options, onchange, ariaLabel: 'Trigger type', ...extra });
  return onchange;
};

describe('Segmented', () => {
  it('AC-S1: given 3 options, when ArrowRight is pressed, then focus moves to the next enabled option', async () => {
    setup();
    screen.getByRole('button', { name: 'Edge' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Pulse' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Pulse' })).toHaveFocus();
  });

  it('AC-S1: given focus on an option, when Enter is pressed, then onchange fires with its id', async () => {
    const onchange = setup();
    screen.getByRole('button', { name: 'Pulse' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onchange).toHaveBeenCalledExactlyOnceWith('pulse');
  });

  it('AC-S1: given a value, when rendered, then exactly one item has aria-pressed true', () => {
    setup({ value: 'pulse' });
    const pressed = screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true');
    expect(pressed).toHaveLength(1);
    expect(pressed[0]).toHaveTextContent('Pulse');
  });

  it('AC-S1: given a disabled option, when selected by Enter, then onchange is not called', async () => {
    const onchange = setup();
    screen.getByRole('button', { name: 'Single' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onchange).not.toHaveBeenCalled();
  });

  it('AC-S1: given a disabled option, when focused, then its reason shows', async () => {
    setup();
    screen.getByRole('button', { name: 'Single' }).focus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Not available');
  });

  it('given an enabled option with a tooltip, when focused, then the tooltip shows', async () => {
    render(Segmented, {
      value: 'edge',
      options: [{ id: 'edge', label: 'Edge', tooltip: 'Rising edge trigger' }, ...options.slice(1)],
      onchange: vi.fn(),
      ariaLabel: 'Trigger type',
    });
    screen.getByRole('button', { name: 'Edge' }).focus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Rising edge trigger');
  });

  it('given a disabled option with a reason and a tooltip, when focused, then the reason shows instead', async () => {
    render(Segmented, {
      value: 'edge',
      options: [
        { id: 'single', label: 'Single', disabled: true, disabledReason: 'Not available', tooltip: 'Arm once' },
      ],
      onchange: vi.fn(),
      ariaLabel: 'Trigger type',
    });
    screen.getByRole('button', { name: 'Single' }).focus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Not available');
  });

  it('given an option without a hint, when focused, then no tooltip shows', async () => {
    setup();
    screen.getByRole('button', { name: 'Edge' }).focus();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('given the option button style, when read, then white-space is nowrap (jsdom has no component CSS, e2e checks the layout)', () => {
    const rule = /\n {2}button \{([^}]*)\}/.exec(source)?.[1] ?? '';
    expect(rule).toMatch(/white-space:\s*nowrap/);
  });
});
