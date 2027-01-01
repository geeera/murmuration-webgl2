const SLOW_FRAME = 1 / 40;
const SAMPLE_SIZE = 45;
const MIN_BIRDS = 20_000;

/** Lowers the number of birds until the device keeps up. It never raises it again, to avoid flicker. */
export class QualityGovernor {
  private elapsed = 0;
  private frames = 0;

  constructor(private count: number) {}

  get birdCount(): number {
    return this.count;
  }

  addFrame(seconds: number): void {
    // Frames after a hidden tab say nothing about the speed of the device.
    if (seconds > 0.5) return;
    this.elapsed += seconds;
    this.frames += 1;
    if (this.frames < SAMPLE_SIZE) return;
    if (this.elapsed / this.frames > SLOW_FRAME) this.count = Math.max(MIN_BIRDS, Math.round(this.count * 0.7));
    this.elapsed = 0;
    this.frames = 0;
  }
}
