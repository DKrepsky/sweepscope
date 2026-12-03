import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Tooltip from './Tooltip.svelte';

const child = createRawSnippet(() => ({ render: () => '<button>target</button>' }));
const text = 'Volts per division, 2 mV to 5 V';

/** A Tooltip whose wrapped control is itself wrapped by an inner Tooltip, mounted into the outer one. Its outer hint can be set later. */
function renderNested(outerText: string, innerText: string) {
  const inner = createRawSnippet(() => ({ render: () => '<button>inner</button>' }));
  const outer = createRawSnippet(() => ({
    render: () => '<span class="slot"></span>',
    setup: (element: Element) => {
      const nested = mount(Tooltip, { target: element, props: { text: innerText, children: inner } });
      return () => unmount(nested);
    },
  }));
  const rendered = render(Tooltip, { text: outerText, children: outer });
  return { ...rendered, showOuterHint: (text: string) => rendered.rerender({ text, children: outer }) };
}

describe('Tooltip', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('given hover for 500 ms, when time passes, then the tooltip shows its text', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(Tooltip, { text, children: child });
    await user.hover(screen.getByRole('button'));
    vi.advanceTimersByTime(499);
    expect(screen.queryByRole('tooltip')).toBeNull();
    vi.advanceTimersByTime(1);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
  });

  it('given the pointer leaves before the delay, when time passes, then the tooltip never shows', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(Tooltip, { text, children: child });
    await user.hover(screen.getByRole('button'));
    await user.unhover(screen.getByRole('button'));
    vi.advanceTimersByTime(1000);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('given keyboard focus, when the control is focused, then the tooltip shows at once', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(Tooltip, { text, children: child });
    await user.tab();
    expect(screen.getByRole('tooltip')).toHaveTextContent(text);
  });

  it('given a shown tooltip, when Escape is pressed, then it hides', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(Tooltip, { text, children: child });
    await user.tab();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('given a shown tooltip, when the control is inspected, then aria-describedby points at the tooltip', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(Tooltip, { text, children: child });
    await user.tab();
    const tipId = screen.getByRole('tooltip').id;
    expect(screen.getByRole('button')).toHaveAttribute('aria-describedby', tipId);
  });

  it('given a hidden tooltip, when the control is inspected, then it has no aria-describedby', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(Tooltip, { text, children: child });
    await user.tab();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-describedby');
  });

  it('given no text and no content, when the control is focused, then no tooltip shows', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(Tooltip, { text: '', children: child });
    await user.tab();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('given rich content, when the control is focused, then the content snippet shows instead of the text', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const content = createRawSnippet(() => ({ render: () => '<b>Heading</b>' }));
    render(Tooltip, { text, content, children: child });
    await user.tab();
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('Heading');
    expect(tip).not.toHaveTextContent(text);
  });

  it('given one tooltip open, when another control gets focus, then only the new tooltip shows', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(Tooltip, { text: 'First hint', children: child });
    render(Tooltip, { text: 'Second hint', children: child });
    await user.tab();
    expect(screen.getAllByRole('tooltip')).toHaveLength(1);
    await user.tab();
    const shown = screen.getAllByRole('tooltip');
    expect(shown).toHaveLength(1);
    expect(shown[0]).toHaveTextContent('Second hint');
  });

  it('given nested hints, when focus is on the inner control, then only the inner tooltip shows', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderNested('Outer hint', 'Inner hint');
    await user.tab();
    const shown = screen.getAllByRole('tooltip');
    expect(shown).toHaveLength(1);
    expect(shown[0]).toHaveTextContent('Inner hint');
  });

  it('given nested hints and an inner control without a hint, when focus is on it, then the outer tooltip shows', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderNested('Outer hint', '');
    await user.tab();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Outer hint');
  });

  it('given a hint that appears while the control is focused, when it appears, then the control keeps focus and stays the same node', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { rerender } = render(Tooltip, { text: '', children: child });
    await user.tab();
    const control = screen.getByRole('button');
    await rerender({ text, children: child });
    expect(screen.getByRole('button')).toBe(control);
    expect(document.activeElement).toBe(control);
  });

  it('given a focused control without a hint, when the hint appears, then the tooltip shows at once', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { rerender } = render(Tooltip, { text: '', children: child });
    await user.tab();
    await rerender({ text, children: child });
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
    expect(screen.getByRole('button')).toHaveAttribute('aria-describedby', screen.getByRole('tooltip').id);
  });

  it('given a focused control whose hint appears, when Escape is pressed, then the tooltip closes and stays closed', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { rerender } = render(Tooltip, { text: '', children: child });
    await user.tab();
    await rerender({ text, children: child });
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
    await user.keyboard('{Escape}');
    await tick();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('given a hint that appeared under focus and is shown, when another control is hovered, then the hovered one replaces it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const first = render(Tooltip, { text: '', children: child });
    render(Tooltip, { text: 'Second hint', children: child });
    await user.tab();
    await first.rerender({ text: 'First hint', children: child });
    expect(await screen.findByRole('tooltip')).toHaveTextContent('First hint');
    await user.hover(screen.getAllByRole('button')[1]!);
    vi.advanceTimersByTime(500);
    await tick();
    const shown = screen.getAllByRole('tooltip');
    expect(shown).toHaveLength(1);
    expect(shown[0]).toHaveTextContent('Second hint');
  });

  it('given the inner control of nested hints focused, when the outer hint appears, then only the inner tooltip shows', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const nested = renderNested('', 'Inner hint');
    await user.tab();
    await nested.showOuterHint('Outer hint');
    await tick();
    const shown = screen.getAllByRole('tooltip');
    expect(shown).toHaveLength(1);
    expect(shown[0]).toHaveTextContent('Inner hint');
  });

  it('given a shown tooltip, when its hint is removed and the hint returns after the pointer left, then no tooltip appears', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { rerender } = render(Tooltip, { text, children: child });
    await user.hover(screen.getByRole('button'));
    vi.advanceTimersByTime(500);
    expect(await screen.findByRole('tooltip')).toBeInTheDocument();
    await rerender({ text: undefined, children: child });
    await user.unhover(screen.getByRole('button'));
    await rerender({ text, children: child });
    vi.advanceTimersByTime(1000);
    await tick();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('given a pending hover, when its hint is removed and the hint returns before the delay ends, then no tooltip appears', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { rerender } = render(Tooltip, { text, children: child });
    await user.hover(screen.getByRole('button'));
    vi.advanceTimersByTime(100);
    await rerender({ text: undefined, children: child });
    await rerender({ text, children: child });
    vi.advanceTimersByTime(1000);
    await tick();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('given an anchor selector, when the tooltip is shown, then it is placed against the element it names', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const rectOf = (left: number, top: number, width: number, height: number) =>
      ({
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        x: left,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.classList.contains('target') ? rectOf(300, 100, 10, 20) : rectOf(0, 0, 50, 40);
    });
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1000, configurable: true });
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 500, configurable: true });
    const withTarget = createRawSnippet(() => ({
      render: () => '<span><button>target</button><i class="target"></i></span>',
    }));
    try {
      render(Tooltip, { props: { text, side: 'right', anchor: '.target', children: withTarget } });
      await user.tab();
      const tip = screen.getByRole('tooltip');
      expect(tip.style.left).toBe('310px');
      expect(tip.style.top).toBe('110px');
    } finally {
      vi.restoreAllMocks();
      delete (document.documentElement as { clientWidth?: number }).clientWidth;
      delete (document.documentElement as { clientHeight?: number }).clientHeight;
    }
  });

  it('given a described control that is not focusable, when rendered, then the text is in the DOM for assistive technology', () => {
    render(Tooltip, { text, describe: true, children: child });
    const control = screen.getByRole('button');
    const description = document.getElementById(control.getAttribute('aria-describedby') ?? '');
    expect(description).toHaveTextContent(text);
    expect(description).toHaveClass('sr-only');
  });
});
