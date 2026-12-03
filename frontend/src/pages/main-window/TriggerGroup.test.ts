import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { get } from 'svelte/store';
import { describe, expect, it } from 'vitest';
import { createMockMainWindow, type TriggerModel } from '../../app/main-window';
import TriggerGroup from './TriggerGroup.svelte';
import { spyActions } from './test-support';

const pulse = (change: Partial<NonNullable<TriggerModel['pulse']>> = {}): Partial<TriggerModel> => ({
  type: 'pulse',
  pulse: { condition: 'greater', width: { value: '500', unit: 'µs' }, ...change },
});

function setup(change: Partial<TriggerModel> = {}) {
  const { trigger, channels } = get(createMockMainWindow());
  const actions = spyActions();
  render(TriggerGroup, { props: { trigger: { ...trigger, ...change }, channels, actions } });
  return { actions, user: userEvent.setup() };
}

describe('TriggerGroup pulse', () => {
  it('given an edge trigger, when rendered, then there is no width row', () => {
    setup();

    expect(screen.queryByRole('textbox', { name: 'Pulse width' })).toBeNull();
  });

  it('given an edge trigger, when Pulse is chosen, then the kind is pulse', async () => {
    const { actions, user } = setup();

    await user.click(screen.getByRole('button', { name: 'Pulse' }));

    expect(actions.setTriggerKind).toHaveBeenCalledExactlyOnceWith('pulse');
  });

  it('given a pulse trigger, when rendered, then the polarity options are named positive and negative pulse', () => {
    setup(pulse());

    expect(screen.getByRole('button', { name: 'Positive pulse' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Negative pulse' })).toBeInTheDocument();
  });

  it('given a pulse trigger, when the shorter condition is chosen, then the condition is less', async () => {
    const { actions, user } = setup(pulse());

    await user.click(screen.getByRole('button', { name: 'Shorter than' }));

    expect(actions.setPulseCondition).toHaveBeenCalledExactlyOnceWith('less');
  });

  it('given a pulse trigger, when a width is typed and committed, then the text goes to the backend as typed', async () => {
    const { actions, user } = setup(pulse());
    const field = screen.getByRole('textbox', { name: 'Pulse width' });

    await user.clear(field);
    await user.type(field, '0.5 ms{Enter}');

    expect(actions.commitPulseWidth).toHaveBeenCalledExactlyOnceWith('0.5 ms');
  });

  it('given a rejected width, when rendered, then the field is invalid and the message shows in the reserved slot', () => {
    setup(pulse({ error: 'Invalid width. Enter a time such as 500 µs. Applied: 500 µs.' }));

    expect(screen.getByRole('textbox', { name: 'Pulse width' })).toBeInvalid();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Invalid width. Enter a time such as 500 µs. Applied: 500 µs.',
    );
  });

  it('given a shown error, when Escape is pressed in the field, then the error is cleared', async () => {
    const { actions, user } = setup(pulse({ error: 'Invalid width.' }));

    await user.type(screen.getByRole('textbox', { name: 'Pulse width' }), 'x{Escape}');

    expect(actions.clearPulseWidthError).toHaveBeenCalled();
  });

  it('given a pulse trigger, when rendered, then no question badge shows beside the width', () => {
    setup(pulse());

    expect(screen.queryByText('?')).not.toBeInTheDocument();
  });

  it('given a pulse trigger without error, when rendered, then the two-line slot is still present and empty', () => {
    setup(pulse());

    expect(screen.getByRole('status').textContent?.trim()).toBe('');
  });

  it('given the trigger blocked in roll, when rendered, then the reason line shows the backend text', () => {
    const reason = 'Trigger is not available in roll mode (500 ms/div and slower). Use a faster time base to trigger.';
    setup({ availability: { enabled: false, reason } });

    expect(screen.getByTestId('trigger-reason')).toHaveTextContent(reason);
  });

  it('given a trigger that is available, when rendered, then there is no reason line', () => {
    setup();

    expect(screen.queryByTestId('trigger-reason')).toBeNull();
  });

  it('given an edge trigger, when Pulse is focused and Enter is pressed, then the kind is pulse', async () => {
    const { actions, user } = setup({ type: 'edge' });
    screen.getByRole('button', { name: 'Pulse' }).focus();

    await user.keyboard('{Enter}');

    expect(actions.setTriggerKind).toHaveBeenCalledExactlyOnceWith('pulse');
  });

  it('given a pulse trigger, when Edge is clicked, then the kind is edge', async () => {
    const { actions, user } = setup(pulse());

    await user.click(screen.getByRole('button', { name: 'Edge' }));

    expect(actions.setTriggerKind).toHaveBeenCalledExactlyOnceWith('edge');
  });
});

describe('TriggerGroup type options', () => {
  const blocked = { availability: { enabled: false, reason: 'Trigger is not available in roll mode.' } };
  const typeOptions = () =>
    within(screen.getByRole('group', { name: 'Trigger type' }))
      .getAllByRole('button')
      .map((button) => button.textContent?.trim());

  it('given an edge trigger, when rendered, then the type options are Edge and Pulse only', () => {
    setup({ type: 'edge' });

    expect(typeOptions()).toEqual(['Edge', 'Pulse']);
  });

  it('given a pulse trigger, when rendered, then the type options are Edge and Pulse only', () => {
    setup(pulse());

    expect(typeOptions()).toEqual(['Edge', 'Pulse']);
  });

  it('given an edge trigger that is blocked, when rendered, then the type options are Edge and Pulse only', () => {
    setup({ type: 'edge', ...blocked });

    expect(typeOptions()).toEqual(['Edge', 'Pulse']);
  });

  it('given a pulse trigger that is blocked, when rendered, then the type options are Edge and Pulse only', () => {
    setup({ ...pulse(), ...blocked });

    expect(typeOptions()).toEqual(['Edge', 'Pulse']);
  });

  it('given an available edge trigger, when rendered, then no Exp badge or experimental text shows', () => {
    setup({ type: 'edge' });

    expect(screen.queryByText('Exp')).toBeNull();
    expect(screen.queryByText(/experimental/i)).toBeNull();
  });
});

describe('TriggerGroup hints', () => {
  const accuracyNote = () => get(createMockMainWindow()).trigger.accuracyNote;
  const blockedReason = 'Trigger is not available in roll mode.';

  it('given a pulse trigger, when the Type control is focused, then its tooltip is the accuracy note', async () => {
    setup(pulse());
    screen.getByRole('button', { name: 'Pulse' }).focus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(accuracyNote());
  });

  it('given an edge trigger, when the Type control is focused, then no tooltip shows', () => {
    setup({ type: 'edge' });
    screen.getByRole('button', { name: 'Edge' }).focus();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('given a blocked pulse trigger, when Pulse is focused, then its disabled reason wins over the accuracy note', async () => {
    setup({ ...pulse(), availability: { enabled: false, reason: blockedReason } });
    screen.getByRole('button', { name: 'Pulse' }).focus();
    const tip = await screen.findByRole('tooltip');
    expect(tip).toHaveTextContent(blockedReason);
    expect(tip).not.toHaveTextContent(accuracyNote());
  });

  it('given a pulse trigger, when a width condition is focused, then its tooltip is its name', async () => {
    setup(pulse());
    screen.getByRole('button', { name: 'Shorter than' }).focus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Shorter than');
  });

  it('given a pulse trigger, when rendered, then no element has a title attribute', () => {
    setup(pulse());
    expect(document.querySelector('[title]')).toBeNull();
  });
});
