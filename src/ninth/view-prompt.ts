export class ViewPrompt {
  private shown = false;
  private remaining = 0;
  private lastElapsed = 0;

  update(canLook: boolean, elapsed: number, dt: number, paused: boolean): boolean {
    if (elapsed < this.lastElapsed) {
      this.shown = false;
      this.remaining = 0;
    }
    this.lastElapsed = elapsed;
    if (paused) return false;
    this.remaining = Math.max(0, this.remaining - dt);
    if (canLook && !this.shown) {
      this.shown = true;
      this.remaining = 3;
    }
    return canLook && this.remaining > 0;
  }
}
