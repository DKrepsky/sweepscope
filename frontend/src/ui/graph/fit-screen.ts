export interface Size {
  width: number;
  height: number;
}

/** Design 3.3: the screen never gets smaller than 32 x 25.6 rem (16 px each), rounded up to whole pixels. */
export const SCREEN_MINIMUM_PX: Size = { width: 512, height: 410 };

const ASPECT = 1.25;

export function fitScreen(stage: Size): Size {
  const width = Math.min(stage.width, ASPECT * stage.height);
  const height = width / ASPECT;
  if (width < SCREEN_MINIMUM_PX.width || height < SCREEN_MINIMUM_PX.height) return { ...SCREEN_MINIMUM_PX };
  return { width: Math.floor(width), height: Math.floor(height) };
}
