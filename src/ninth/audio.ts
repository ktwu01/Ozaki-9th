import type { State } from "./simulation";
const guidance: Record<string, string> = {
  airlock: "Door open. Press Space when you’re ready.",
  tumble: "Clear of the ship. Stabilizing. Flight assist is on.",
  reentry:
    "Entering the atmosphere. The glow outside is heated air. Your suit is holding.",
  skip: "Nepal is ahead. Correcting course. Flight assist will handle the turn.",
  cloud:
    "Course set for Nepal. Slowing for descent. The mountains are below the clouds.",
  wingsuit:
    "Himalayas in sight. A / D to steer. Follow the open valley. Landing assist is on.",
  ski: "Skis down. A / D to turn. Hold Space to slow down.",
  ending: "You’re down. Welcome to Earth.",
};
const bands = {
  breath: [190, 900],
  clothing: [600, 2400],
  plasma: [45, 280],
  radio: [900, 2200],
  wind: [180, 1600],
  wing: [70, 600],
  edge: [1700, 5200],
  powder: [350, 2900],
};
export class NinthAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private channels = new Map<string, GainNode>();
  private speech = new Map<string, AudioBuffer>();
  private guideText = "";
  private guideRemaining = 0;
  private voices: AudioBufferSourceNode[] = [];
  private lastStage = "";
  async unlock() {
    if (this.context) {
      await this.context.resume();
      return;
    }
    const c = (this.context = new AudioContext());
    await c.resume();
    this.master = c.createGain();
    this.master.connect(c.destination);
    const buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
      data = buffer.getChannelData(0);
    let seed = 741;
    for (let n = 0; n < data.length; n++) {
      seed = (seed * 16807) % 2147483647;
      data[n] = (seed / 2147483647) * 2 - 1;
    }
    for (const [sound, [low, high]] of Object.entries(bands)) {
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = low;
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = high;
      const gain = c.createGain();
      gain.gain.value = 0;
      source.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(this.master);
      source.start();
      this.channels.set(sound, gain);
    }
    await Promise.all(
      Object.keys(guidance).map(async (name) => {
        const response = await fetch(`audio/guide-${name}.wav`);
        if (!response.ok) throw Error("Voice download failed");
        this.speech.set(
          name,
          await c.decodeAudioData(await response.arrayBuffer()),
        );
      }),
    );
  }

  reset() {
    for (const voice of this.voices) {
      try {
        voice.stop();
      } catch {}
    }
    this.voices = [];
    this.guideText = "";
    this.guideRemaining = 0;
    this.lastStage = "";
  }
  update(s: State, dt: number, paused: boolean, volume: number) {
    const c = this.context;
    if (!c || !this.master) return;
    this.master.gain.setTargetAtTime(paused ? 0 : volume, c.currentTime, 0.04);
    if (paused) {
      if (c.state === "running") void c.suspend();
      return;
    }
    if (c.state === "suspended") void c.resume();
    if (s.stage !== this.lastStage) {
      this.lastStage = s.stage;
      for (const voice of this.voices) {
        try {
          voice.stop();
        } catch {}
      }
      this.voices = [];
      const buffer = this.speech.get(s.stage);
      this.guideText = guidance[s.stage] ?? "";
      this.guideRemaining = buffer ? buffer.duration + 2 : 0;
      if (buffer) {
        const voice = c.createBufferSource();
        voice.buffer = buffer;
        const gain = c.createGain();
        gain.gain.value = 1.6;
        voice.connect(gain);
        gain.connect(this.master);
        voice.start();
        this.voices.push(voice);
      }
    }
    this.guideRemaining = Math.max(0, this.guideRemaining - dt);
    const atmospheric = ["reentry", "skip", "cloud"].includes(s.stage),
      flying = s.stage === "wingsuit",
      ski = s.stage === "ski";
    const levels: Record<string, number> = {
      breath: 0.035 * (0.35 + 0.65 * Math.sin(s.elapsed * 1.6) ** 2),
      clothing: s.stage === "tumble" ? 0.012 : 0.002,
      plasma: atmospheric ? 0.035 : 0,
      radio: s.stage === "skip" ? 0.007 : 0,
      wind: flying ? Math.min(0.07, s.speed * 0.001) : ski ? 0.025 : 0,
      wing: flying ? 0.045 : 0,
      edge: ski ? Math.min(0.08, Math.abs(s.roll) * 0.07 + s.speed * 0.001) : 0,
      powder: ski ? s.speed * 0.001 : 0,
    };
    for (const [name, gain] of this.channels)
      gain.gain.setTargetAtTime(
        s.stage === "black" && name !== "breath" ? 0 : levels[name],
        c.currentTime,
        0.06,
      );
  }
  get subtitle() {
    return this.guideRemaining > 0 ? this.guideText : "";
  }
}
