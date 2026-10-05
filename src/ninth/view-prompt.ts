export class ViewPrompt {
  private activeSeconds = 0;
  private used = false;
  private fadeSeconds = 0;
  private lastElapsed = 0;

  get prominent(): boolean {
    return this.activeSeconds < 8;
  }

  get fading(): boolean {
    return this.used;
  }

  acknowledge(): void {
    this.used = true;
  }

  update(canLook: boolean, elapsed: number, dt: number, paused: boolean): boolean {
    if (elapsed < this.lastElapsed) {
      this.activeSeconds = 0;
      this.used = false;
      this.fadeSeconds = 0;
    }
    this.lastElapsed = elapsed;
    if (paused || !canLook) return false;
    this.activeSeconds += dt;
    if (this.used) this.fadeSeconds += dt;
    return !this.used || this.fadeSeconds < 1;
  }
}
