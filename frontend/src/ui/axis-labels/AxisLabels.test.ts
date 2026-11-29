import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { bottomAnchor } from './axis-label';
import AxisLabels from './AxisLabels.svelte';
import source from './AxisLabels.svelte?raw';

const labels = [
  { at: 0, text: 'low' },
  { at: 0.5, text: 'middle' },
  { at: 1, text: 'high' },
];

const rendered = (edge: 'left' | 'bottom') => {
  const { container } = render(AxisLabels, { props: { edge, labels } });
  return [...container.querySelectorAll<HTMLElement>('.label')];
};

describe('AxisLabels', () => {
  it('given labels on the left edge, when rendered, then each sits at its fraction from the bottom', () => {
    const spans = rendered('left');
    expect(spans.map((s) => s.textContent)).toEqual(['low', 'middle', 'high']);
    expect(spans.map((s) => s.style.getPropertyValue('inset-block-end'))).toEqual(['0%', '50%', '100%']);
  });

  it('given labels on the bottom edge, when rendered, then each sits at its fraction from the left', () => {
    const spans = rendered('bottom');
    expect(spans.map((s) => s.style.getPropertyValue('inset-inline-start'))).toEqual(['0%', '50%', '100%']);
  });

  it('given labels on the bottom edge, when rendered, then the end labels are anchored inward', () => {
    const spans = rendered('bottom');
    const anchors = spans.map((s) => ['start', 'center', 'end'].filter((name) => s.classList.contains(name)));
    expect(anchors).toEqual([['start'], ['center'], ['end']]);
  });

  it('given a position along the bottom, when anchored, then only 0 starts and only 1 ends at the position', () => {
    expect([0, 0.2, 0.8, 1].map(bottomAnchor)).toEqual(['start', 'center', 'center', 'end']);
  });

  it('given labels on the left edge, when styled, then every label is centred on its line, the end ones included', () => {
    expect(source).toMatch(/\.left \{[^}]*transform: translateY\(50%\);/);
  });

  it('given labels, when rendered, then they are hidden from assistive technology', () => {
    const { container } = render(AxisLabels, { props: { edge: 'left', labels } });
    expect(container.querySelector('.axis')).toHaveAttribute('aria-hidden', 'true');
  });

  it('given no labels, when rendered, then nothing is written', () => {
    const { container } = render(AxisLabels, { props: { edge: 'bottom', labels: [] } });
    expect(container.textContent).toBe('');
  });
});
