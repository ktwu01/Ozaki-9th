export class ViewPrompt {
  private stage: string | null = null;
  private activeSeconds = 0;
  private lastElapsed = 0;

  get fading(): boolean {
    return this.activeSeconds >= 7;
  }

  update(stage: string | null, elapsed: number, dt: number, paused: boolean): boolean {
    if (elapsed < this.lastElapsed) this.stage = null;
    this.lastElapsed = elapsed;
    if (paused) return false;
    if (stage !== this.stage) {
      this.stage = stage;
      this.activeSeconds = 0;
    } else if (stage !== null) {
      this.activeSeconds += dt;
    }
    return stage !== null && this.activeSeconds < 8;
  }
}
