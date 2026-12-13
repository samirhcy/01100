/**
 * Synthesized sound effects (Web Audio). No asset files: the signature
 * "node connection tone" (GDD Q37) is built from clean sine partials so it
 * sounds precise rather than warm.
 */
export type Sfx = "connect" | "pickup" | "build" | "error" | "reboot" | "purge" | "kill" | "sever" | "chew";

class AudioEngine {
  private ctx?: AudioContext;
  private master?: GainNode;
  private lastPickup = 0;
  private lastChew = 0;
  private noiseBuf?: AudioBuffer;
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

  /** Short filtered noise burst (purge whoosh, chew crackle). */
  private noise(start: number, dur: number, gain: number, freq: number, q = 1) {
    const ctx = this.ctx!;
    if (!this.noiseBuf) {
      this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(freq, start);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(start);
    src.stop(start + dur + 0.02);
    return f;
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
      case "purge": {
        const f = this.noise(t, 0.35, 0.35, 2400, 0.7);
        f.frequency.exponentialRampToValueAtTime(300, t + 0.3);
        this.tone(140, t, 0.25, 0.12, "sine");
        break;
      }
      case "kill":
        this.tone(880, t, 0.05, 0.08, "square");
        this.tone(440, t + 0.04, 0.06, 0.07, "square");
        this.tone(220, t + 0.08, 0.12, 0.06, "square");
        break;
      case "sever":
        this.tone(523.25, t, 0.2, 0.12);
        this.tone(392, t + 0.12, 0.25, 0.12);
        this.tone(261.6, t + 0.26, 0.5, 0.14);
        break;
      case "chew": {
        if (t - this.lastChew < 0.2) return;
        this.lastChew = t;
        this.noise(t, 0.05, 0.06, 3200 + Math.random() * 1500, 4);
        break;
      }
      case "error":
        this.tone(110, t, 0.09, 0.15, "square");
        break;
    }
  }
}

export const Audio = new AudioEngine();
