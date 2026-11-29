<script module lang="ts">
  import type { AxisLabel } from './axis-label';

  export interface AxisLabelsProps {
    /** Side of the graph the labels sit on. */
    edge: 'left' | 'bottom';
    labels: readonly AxisLabel[];
  }
</script>

<script lang="ts">
  import { bottomAnchor } from './axis-label';

  const { edge, labels }: AxisLabelsProps = $props();
</script>

<!-- Hidden from assistive technology: the host states range, scale and unit in readable text. -->
<div class="axis" data-edge={edge} aria-hidden="true">
  {#each labels as { at, text } (at)}
    {#if edge === 'left'}
      <span class="label ss-num left" style:inset-block-end="{at * 100}%">{text}</span>
    {:else}
      <span class="label ss-num bottom {bottomAnchor(at)}" style:inset-inline-start="{at * 100}%">{text}</span>
    {/if}
  {/each}
</div>

<style>
  .axis {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .label {
    position: absolute;
    font-size: var(--ss-font-size-xs);
    line-height: var(--ss-line-height-tight);
    color: var(--ss-color-text-muted);
  }
  .left {
    inset-inline-end: var(--ss-space-4);
    transform: translateY(50%);
  }
  .bottom {
    inset-block-start: var(--ss-space-1);
  }
  .center {
    transform: translateX(-50%);
  }
  .end {
    transform: translateX(-100%);
  }
</style>
