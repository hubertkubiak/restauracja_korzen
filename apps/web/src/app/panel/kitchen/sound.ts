/** Short two-tone chime via Web Audio (no audio files). Browsers require a user gesture first. */
export class Chime {
  private ctx: AudioContext | null = null;

  enable(): void {
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
    this.play();
  }

  get enabled(): boolean {
    return this.ctx?.state === 'running';
  }

  play(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.35, now + i * 0.18 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.18 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.18);
      osc.stop(now + i * 0.18 + 0.4);
    });
  }
}
