import { render, screen } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { describe, expect, it } from 'vitest';
import { createMockMainWindow } from '../../app/main-window';
import MainStatusBar from './MainStatusBar.svelte';

function setup() {
  const model = get(createMockMainWindow());
  const { container } = render(MainStatusBar, {
    props: {
      status: model.status,
      calibration: model.calibration.tag,
      onopencalibration: () => {},
      wrap: false,
      essentialOnly: false,
    },
  });
  return { model, container };
}

describe('MainStatusBar hints', () => {
  it('given the sample rate item, when read, then its description is its tooltip', () => {
    const { model } = setup();
    expect(screen.getByText('Fs').parentElement).toHaveAccessibleDescription(model.status.sampleRate.tooltip);
  });

  it('given the capture item, when read, then its description is its tooltip', () => {
    const { model } = setup();
    expect(screen.getByText('Capture').parentElement).toHaveAccessibleDescription(model.status.capture.tooltip);
  });

  it('given the connection item, when read, then its description is its tooltip', () => {
    const { model, container } = setup();
    expect(container.querySelector('.connection')).toHaveAccessibleDescription(model.status.connection.tooltip);
  });

  it('given no title attribute in the status bar, when rendered, then none of the items has one', () => {
    const { container } = setup();
    expect(container.querySelector('[title]')).toBeNull();
  });
});
