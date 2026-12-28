/**
 * Keeps the piece smooth on modest machines by choosing how many pixels the 3D
 * scene gets. The final CRT pass stays at display resolution (within reason).
 */
const MAX_SCENE_PIXELS = 2_000_000; // bounds graphics memory on 4K and 5K displays
const MAX_DISPLAY_PIXELS = 6_000_000;
const MAX_PIXEL_RATIO = 2;
const STEPS = [1, 0.85, 0.7, 0.55, 0.42] as const;
const SLOW_FRAME_MS = 21; // sustained below ~48 fps
const WINDOW_FRAMES = 60;
const RECOVERY_WINDOWS = 8; // smooth windows in a row before trying more detail
const MIN_IMPROVEMENT = 0.92;

/** Canvas pixels per CSS pixel. */
export function displayRatio(cssWidth: number, cssHeight: number, devicePixelRatio: number): number {
  return Math.min(devicePixelRatio, MAX_PIXEL_RATIO, Math.sqrt(MAX_DISPLAY_PIXELS / (cssWidth * cssHeight)));
}

export class Quality {
  private step = 0;
  private frames = 0;
  private elapsed = 0;
  private fullDetailMs = 0;
  private settled = false;
  private smoothWindows = 0;
  private retriesLeft = 3; // bounded, so a slow machine does not flip-flop

  sceneScale(width: number, height: number): number {
    return Math.min(1, Math.sqrt(MAX_SCENE_PIXELS / (width * height))) * STEPS[this.step];
  }

  /** From 1 down to 0.42: how much of the finest geometry to draw, since that costs the same at any resolution. */
  get detail(): number {
    return STEPS[this.step];
  }

  /** Feed the real time between frames. Gaps from a hidden tab are ignored. */
  record(frameMs: number): void {
    if (this.settled || frameMs > 250) return;
    this.elapsed += frameMs;
    if (++this.frames < WINDOW_FRAMES) return;
    const average = this.elapsed / this.frames;
    this.frames = this.elapsed = 0;

    if (this.step === 0) this.fullDetailMs = average;
    if (average <= SLOW_FRAME_MS) {
      this.recover();
      return;
    }
    this.smoothWindows = 0;
    if (this.step < STEPS.length - 1) {
      this.step++;
      return;
    }
    // Still slow at the lowest step. If shedding pixels made no difference then
    // something else caps the frame rate (battery saver, 30 Hz display), so
    // restore full detail rather than look worse for nothing.
    if (average > this.fullDetailMs * MIN_IMPROVEMENT) this.step = 0;
    this.settled = true;
  }

  /** The slowdown may have been another app, so cautiously step back up. */
  private recover(): void {
    if (this.step === 0 || this.retriesLeft === 0 || ++this.smoothWindows < RECOVERY_WINDOWS) return;
    this.smoothWindows = 0;
    this.retriesLeft--;
    this.step--;
  }
}
