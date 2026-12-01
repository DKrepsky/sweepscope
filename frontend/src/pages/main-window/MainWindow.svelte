<script lang="ts">
  import type { Readable } from 'svelte/store';
  import { heightCollapse, screenMinimumPx, type LayoutTier } from '../../app/layout';
  import type { Notification } from '../../app/notifications';
  import type { MainWindowActions, MainWindowModel } from '../../app/main-window';
  import type { TextScalePercent } from '../../app/text-scale';
  import Banner from '../../ui/banner/Banner.svelte';
  import Button from '../../ui/button/Button.svelte';
  import Toast from '../../ui/toast/Toast.svelte';
  import CalibrationDialog from './CalibrationDialog.svelte';
  import FrontPanelDock from './FrontPanelDock.svelte';
  import HorizontalReadout from './HorizontalReadout.svelte';
  import MainStatusBar from './MainStatusBar.svelte';
  import ScaleStrip from './ScaleStrip.svelte';
  import ScopeStage from './ScopeStage.svelte';
  import { handleShortcut } from './shortcuts';
  import Sidebar from './Sidebar.svelte';
  import Toolbar from './Toolbar.svelte';

  interface Props {
    model: Readable<MainWindowModel>;
    actions: MainWindowActions;
    tier: Readable<LayoutTier>;
    textScale: Readable<TextScalePercent>;
    notifications: Readable<Notification[]>;
    onnotificationdismiss: (id: number) => void;
    ontextscale: (percent: TextScalePercent) => void;
  }

  const {
    model: modelStore,
    actions: windowActions,
    tier: tierStore,
    textScale: textScaleStore,
    notifications: notificationsStore,
    onnotificationdismiss,
    ontextscale,
  }: Props = $props();

  const MAX_BANNERS = 2;

  const model = $derived($modelStore);
  const tier = $derived($tierStore);
  const textScale = $derived($textScaleStore);
  const notifications = $derived($notificationsStore);
  const collapse = $derived(heightCollapse(tier.height));
  // Gutters above and below the screen are 2 + 1.5 rem (design #62, tokens size-gutter-marker and -bottom).
  const stageMinimumPx = $derived(screenMinimumPx(tier.rootFontPx).height + 3.5 * tier.rootFontPx);

  const compact = $derived(tier.width === 'w3' || tier.width === 'scroll');
  let drawerRequested = $state(false);
  const drawerOpen = $derived(compact && drawerRequested);
  let drawer = $state<HTMLElement>();

  $effect(() => {
    if (drawerOpen) drawer?.focus();
  });

  function onkeydown(event: KeyboardEvent) {
    if (model.calibration.dialog) return;
    if (event.key === 'Escape' && drawerOpen) drawerRequested = false;
    handleShortcut(event, windowActions);
  }

  const triggerSummary = $derived(
    `Trigger CH${model.trigger.source} ${model.trigger.type} ${model.trigger.slope} ${model.trigger.level.value} ${model.trigger.level.unit}`,
  );
  const shownBanners = $derived([...model.banners].reverse().slice(0, MAX_BANNERS));
</script>

<svelte:window {onkeydown} />

<div class="viewport">
  <div
    class="shell"
    data-testid="main-window"
    data-width-tier={tier.width}
    data-height-tier={tier.height}
    style:--stage-min-block="{stageMinimumPx}px"
  >
    <Toolbar
      toolbar={model.toolbar}
      views={model.views}
      persistence={model.persistence}
      autoset={model.autoset}
      recording={model.recording}
      toolLabels={tier.width === 'w1'}
      runLabels={!compact}
      drawerButton={compact}
      {drawerOpen}
      {textScale}
      ontogglerun={windowActions.toggleRun}
      onforce={windowActions.forceTrigger}
      onarmsingle={windowActions.armSingle}
      onautoset={windowActions.startAutoset}
      onsetview={windowActions.setView}
      onsetpersistence={windowActions.setPersistence}
      onclearpersistence={windowActions.clearPersistence}
      ontogglemath={() => windowActions.setMathEnabled(!model.toolbar.tools.math)}
      onstartrecording={windowActions.startRecording}
      onstoprecording={windowActions.stopRecording}
      ontogglecursors={windowActions.toggleCursors}
      ontoggledrawer={() => (drawerRequested = !drawerRequested)}
      {ontextscale}
      onfile={(action) => windowActions[action]()}
    />
    <div class="content" data-region="content">
      {#each shownBanners as banner (banner.id)}
        <Banner kind={banner.kind}>
          {#snippet text()}{banner.text}{/snippet}
          {#snippet actions()}
            {#each banner.actions as action (action.id)}
              <Button onclick={() => windowActions.bannerAction(action.id)}>{action.label}</Button>
            {/each}
          {/snippet}
        </Banner>
      {/each}
      <div class="floor">
        <div class="body">
          <main class="left">
            <HorizontalReadout
              horizontal={model.horizontal}
              views={model.views}
              roll={model.roll}
              persistence={model.persistence}
              recording={model.recording}
              showOverview={collapse.recordOverview}
            />
            <ScopeStage
              rootFontPx={tier.rootFontPx}
              graph={model.graph}
              channels={model.channels}
              trigger={model.trigger}
              cursors={model.cursors}
              views={model.views}
              peak={model.peak}
              roll={model.roll}
              dots={model.horizontal.interpolation === 'dots'}
              interpolation={model.horizontal.interpolation}
              actions={windowActions}
            />
            <ScaleStrip
              channels={model.channels}
              cursorSource={model.cursors.source}
              math={model.math}
              persistenceNote={model.graph.persistence !== undefined}
              triggerSummary={collapse.groupTabs ? triggerSummary : undefined}
            />
            <FrontPanelDock
              channels={model.channels}
              horizontal={model.horizontal}
              views={model.views}
              trigger={model.trigger}
              math={model.math}
              actions={windowActions}
              wrapped={compact}
              smallRows={collapse.smallRows}
              channelTabs={collapse.channelTabs}
              groupTabs={collapse.groupTabs}
            />
          </main>
          {#if !compact}
            <div class="slot">
              <Sidebar
                view={model.views.tab}
                cursors={model.cursors}
                measurements={model.measurements}
                peak={model.peak}
                onclearcursors={windowActions.clearCursors}
                onpin={windowActions.setMeasurementPinned}
                onpeakmode={windowActions.setPeakMode}
              />
            </div>
          {:else if drawerOpen}
            <div
              class="slot drawer"
              tabindex="-1"
              bind:this={drawer}
              aria-label="Cursors and measurements drawer"
              role="region"
            >
              <Sidebar
                view={model.views.tab}
                cursors={model.cursors}
                measurements={model.measurements}
                peak={model.peak}
                onclearcursors={windowActions.clearCursors}
                onpin={windowActions.setMeasurementPinned}
                onpeakmode={windowActions.setPeakMode}
              />
            </div>
          {/if}
        </div>
      </div>
    </div>
    <MainStatusBar
      status={model.status}
      calibration={model.calibration.tag}
      onopencalibration={windowActions.openCalibration}
      wrap={compact}
      essentialOnly={collapse.essentialStatusOnly}
    />
  </div>
  {#if model.calibration.dialog}
    <CalibrationDialog
      dialog={model.calibration.dialog}
      onstart={windowActions.startCalibration}
      oncalibrate={windowActions.calibrateChannel}
      oncontinue={windowActions.continueChannel}
      onclose={windowActions.closeCalibration}
    />
  {/if}
  {#if notifications.length > 0}
    <div class="toasts">
      {#each notifications as notification (notification.id)}
        <Toast kind={notification.kind} ondismiss={() => onnotificationdismiss(notification.id)}>
          {#snippet text()}{notification.text}{/snippet}
          {#snippet actions()}
            {@const action = notification.action}
            {#if action}
              <Button
                onclick={() => {
                  action.run();
                  onnotificationdismiss(notification.id);
                }}
              >
                {action.label}
              </Button>
            {/if}
          {/snippet}
        </Toast>
      {/each}
    </div>
  {/if}
</div>

<style>
  .toasts {
    position: fixed;
    display: flex;
    flex-direction: column;
    gap: var(--ss-space-3);
    inset-block-end: var(--ss-space-6);
    inset-inline-start: 50%;
    transform: translateX(-50%);
    z-index: var(--ss-z-toast);
  }
  /* Horizontal scroll moves the whole window content; vertical scroll is inside `.content` (design 3.2). */
  .viewport {
    block-size: 100vh;
    overflow-x: auto;
    overflow-y: hidden;
  }
  .shell {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr) auto;
    min-inline-size: 64rem;
    block-size: 100%;
  }
  .content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    overflow-x: hidden;
    overflow-y: auto;
    min-block-size: 0;
  }
  /* The floor is 45 rem for the window: what is left after the pinned toolbar and a one-line status bar. */
  .floor {
    grid-row: 2;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    min-block-size: calc(45rem - var(--ss-size-toolbar) - var(--ss-size-statusbar));
  }
  .body {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    min-block-size: 0;
  }
  .shell[data-width-tier='w3'] .body,
  .shell[data-width-tier='scroll'] .body {
    grid-template-columns: minmax(0, 1fr);
  }
  .left {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(var(--stage-min-block), 1fr) auto auto;
    min-inline-size: 0;
    min-block-size: 0;
  }
  .slot {
    display: grid;
    min-block-size: 0;
    inline-size: var(--ss-size-sidebar);
  }
  .drawer {
    position: absolute;
    inset-block: 0;
    inset-inline-end: 0;
    z-index: var(--ss-z-overlay);
    box-shadow: var(--ss-shadow-popover);
  }
  .drawer:focus,
  .drawer:focus-visible {
    outline: none;
  }
</style>
