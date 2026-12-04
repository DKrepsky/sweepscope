<script module lang="ts">
  import type { Snippet } from 'svelte';
  import type { TooltipAlign, TooltipSide } from './placement';

  export interface TooltipProps {
    /** Plain hint. Give `text` or `content`; neither (or an empty text) means no tooltip. */
    text?: string;
    /** Rich, non-interactive hint. Wins over `text`. */
    content?: Snippet;
    side?: TooltipSide;
    align?: TooltipAlign;
    /** The wrapped element is not focusable: the text is also rendered visually hidden for assistive technology. */
    describe?: boolean;
    /** CSS selector inside the wrapped control of the element to place against (the control by default). */
    anchor?: string;
    children: Snippet;
  }

  /** The tooltip that is open now; opening another one closes it. */
  let openClose: (() => void) | undefined;
</script>

<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { placeTooltip } from './placement';

  let { text, content, side = 'bottom', align = 'start', describe = false, anchor, children }: TooltipProps = $props();

  const id = $props.id();
  const tipId = `${id}-tip`;
  const textId = `${id}-text`;
  const hasHint = $derived(Boolean(content || text));
  /** Hovering shows the tooltip after this many milliseconds; keyboard focus shows it at once. */
  const HOVER_DELAY_MS = 500;

  let host: HTMLElement | undefined = $state();
  let tip: HTMLElement | undefined = $state();
  let visible = $state(false);
  let shownByFocus = false;
  let position = $state({ left: 0, top: 0 });
  let timer: ReturnType<typeof setTimeout> | undefined;

  const shown = $derived(visible && hasHint);
  /** Without the Popover API (jsdom) the tip stays an ordinary element: `[popover]` is hidden until shown. */
  const popover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype ? 'manual' : undefined;

  /** The element of the nearest tooltip host that owns a pointer or focus event; hosts without a hint own nothing. */
  function ownerOf(node: EventTarget | null): Element | null {
    return node instanceof Element ? node.closest('[data-tooltip]') : null;
  }

  function anchorOf(root: Element): Element | null {
    const first = root.firstElementChild;
    if (!first) return null;
    return first.hasAttribute('data-tooltip-host') ? anchorOf(first) : first;
  }

  function cancelPending() {
    clearTimeout(timer);
    timer = undefined;
  }

  function show() {
    cancelPending();
    if (visible || !hasHint) return;
    if (openClose && openClose !== hide) openClose();
    openClose = hide;
    visible = true;
  }

  function hide() {
    cancelPending();
    if (openClose === hide) openClose = undefined;
    visible = false;
    shownByFocus = false;
  }

  function showAfterDelay() {
    cancelPending();
    if (!visible) timer = setTimeout(show, HOVER_DELAY_MS);
  }

  function pointerEnter(event: PointerEvent) {
    if (ownerOf(event.target) === host && ownerOf(event.relatedTarget) !== host) showAfterDelay();
  }

  function pointerLeave(event: PointerEvent) {
    if (ownerOf(event.target) === host && ownerOf(event.relatedTarget) !== host) hide();
  }

  function focusEnter(event: FocusEvent) {
    if (ownerOf(event.target) !== host) return;
    shownByFocus = true;
    show();
  }

  function focusLeave(event: FocusEvent) {
    if (ownerOf(event.target) === host && ownerOf(event.relatedTarget) !== host) hide();
  }

  function hideOnEscape(event: KeyboardEvent) {
    if (shown && event.key === 'Escape') hide();
  }

  function reposition() {
    if (!tip || !host) return;
    const target = (anchor && host.querySelector(anchor)) || anchorOf(host);
    if (!target) return;
    const gap = parseFloat(getComputedStyle(tip).marginTop) || 0;
    const at = placeTooltip(
      target.getBoundingClientRect(),
      { width: tip.offsetWidth, height: tip.offsetHeight },
      { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight },
      side,
      align,
      gap,
    );
    // The margin is the gap, so the margin edge is placed at the border edge minus the gap.
    position = { left: at.left - gap, top: at.top - gap };
  }

  function focusedInside(root: Element): Element | null {
    const focused = document.activeElement;
    return focused && root.contains(focused) && focused !== tip ? focused : null;
  }

  function link(control: Element, token: string) {
    const tokens = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
    control.setAttribute('aria-describedby', [...tokens, token].join(' '));
  }

  function unlink(control: Element, token: string) {
    const tokens = (control.getAttribute('aria-describedby') ?? '').split(' ').filter((t) => t && t !== token);
    if (tokens.length > 0) control.setAttribute('aria-describedby', tokens.join(' '));
    else control.removeAttribute('aria-describedby');
  }

  $effect(() => {
    const token = describe && text ? textId : shown ? tipId : undefined;
    if (!token || !host) return;
    const anchor = anchorOf(host);
    const control = !describe && shownByFocus ? (focusedInside(host) ?? anchor) : anchor;
    if (!control) return;
    link(control, token);
    return () => unlink(control, token);
  });

  // A hint that is removed closes the tooltip and its pending timer: no host owns events any more, so it could not be closed later.
  $effect(() => {
    if (!hasHint) hide();
  });

  // A hint that appears while its own control has focus shows at once, as a focus would. Only the hint and the host are
  // tracked: show() reads `visible`, and tracking it would reopen the tooltip after every Esc or hover elsewhere.
  $effect(() => {
    if (!hasHint || !host || ownerOf(document.activeElement) !== host) return;
    untrack(() => {
      shownByFocus = true;
      show();
    });
  });

  $effect(() => {
    if (!shown || !tip) return;
    tip.showPopover?.();
    reposition();
    // The hint and its placement inputs are read here so that a change re-places an open tooltip.
    void [text, content, side, align];
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  });

  onDestroy(() => {
    cancelPending();
    if (openClose === hide) openClose = undefined;
  });
</script>

<svelte:window onkeydown={hideOnEscape} />

<span
  bind:this={host}
  class="host"
  role="presentation"
  data-tooltip-host
  data-tooltip={hasHint ? '' : undefined}
  onpointerover={pointerEnter}
  onpointerout={pointerLeave}
  onfocusin={focusEnter}
  onfocusout={focusLeave}
>
  {@render children()}
  {#if describe && text}
    <span class="sr-only" id={textId}>{text}</span>
  {/if}
  {#if shown}
    <span
      bind:this={tip}
      id={tipId}
      class="tip"
      class:rich={Boolean(content)}
      {popover}
      role="tooltip"
      style:left="{position.left}px"
      style:top="{position.top}px"
    >
      {#if content}{@render content()}{:else}{text}{/if}
    </span>
  {/if}
</span>

<style>
  .host {
    display: contents;
  }

  .tip {
    position: fixed;
    inset: auto;
    overflow: visible;
    width: max-content;
    max-width: 18rem;
    margin: var(--ss-space-2);
    padding: var(--ss-space-3) var(--ss-space-4);
    background: var(--ss-color-bg-raised);
    border: var(--ss-border-width) solid var(--ss-color-border-strong);
    border-radius: var(--ss-radius-sm);
    box-shadow: var(--ss-shadow-popover);
    color: var(--ss-color-text-primary);
    font-size: var(--ss-font-size-xs);
    font-weight: var(--ss-font-weight-regular);
    line-height: normal;
    letter-spacing: normal;
    text-transform: none;
    text-align: start;
    white-space: normal;
    pointer-events: none;
  }

  /* Rich hints keep the calibration detail's width (21rem, at most 90% of the window), not their content's. */
  .tip.rich {
    inline-size: 21rem;
    max-width: 90vw;
  }

  .sr-only {
    position: absolute;
    width: var(--ss-border-width);
    height: var(--ss-border-width);
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
