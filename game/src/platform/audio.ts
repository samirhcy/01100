/**
 * Synthesized sound effects (Web Audio). No asset files: the signature
 * "node connection tone" (GDD Q37) is built from clean sine partials so it
 * sounds precise rather than warm.
 */
export type Sfx = "connect" | "pickup" | "build" | "error" | "reboot";

class AudioEngine {
  private ctx?: AudioContext;
  private master?: GainNode;
  private lastPickup = 0;
  volume = 0.6;

  /** Browsers only allow audio after a user gesture; call this from one. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
  }

  private tone(freq: number, start: number, dur: number, gain: number, type: OscillatorType = "sine") {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(this.master!);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  play(sfx: Sfx) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    switch (sfx) {
      case "connect":
        // The signature tone: a clean mid-frequency partial, a fifth above, and a
        // barely-audible low partial: "the system registers every connection".
        this.tone(1046.5, t, 0.45, 0.22);
        this.tone(1568, t + 0.01, 0.3, 0.07);
        this.tone(261.6, t, 0.6, 0.035);
        break;
      case "reboot":
        this.tone(523.25, t, 0.25, 0.12);
        this.tone(783.99, t + 0.09, 0.25, 0.12);
        this.tone(1046.5, t + 0.18, 0.6, 0.2);
        this.tone(1568, t + 0.19, 0.45, 0.06);
        this.tone(261.6, t + 0.18, 0.8, 0.04);
        break;
      case "pickup": {
        if (t - this.lastPickup < 0.05) return;
        this.lastPickup = t;
        this.tone(1760 + Math.random() * 120, t, 0.06, 0.05);
        break;
      }
      case "build":
        this.tone(196, t, 0.18, 0.18, "triangle");
        this.tone(392, t + 0.02, 0.12, 0.05);
        break;
      case "error":
        this.tone(110, t, 0.09, 0.15, "square");
        break;
    }
  }
}

export const Audio = new AudioEngine();
