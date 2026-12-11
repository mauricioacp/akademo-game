import type { CharacterId, GameSettings } from "../game/types";

export type SfxId =
  | "footstep_gravel"
  | "footstep_grass"
  | "footstep_wood"
  | "gate_creak"
  | "chispa"
  | "page_turn"
  | "ink_save"
  | "breathe_in"
  | "breathe_out"
  | "reveal_shimmer"
  | "recuerdo"
  | "mask_place"
  | "vine_click"
  | "knot_untie"
  | "bramble_grow"
  | "bramble_retract"
  | "lantern_ignite"
  | "mirror_flip"
  | "shard_splash"
  | "stone_flip"
  | "shadow_merge"
  | "bloom_chime"
  | "stone_throw"
  | "dawn_birds"
  | "ui_select";

const VOICE_PITCH: Record<CharacterId | "narrator", number> = {
  player: 310,
  vera: 265,
  dani: 390,
  joel: 215,
  ainhoa: 430,
  maru: 335,
  leo: 360,
  sombra: 185,
  narrator: 290,
};

// Warm D Dorian / G major garden arpeggio notes (Hz)
const GUITAR_NOTES = [293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63];
const DANI_NOTES = [587.33, 659.25, 783.99, 659.25];
const AINHOA_NOTES = [880.0, 783.99, 659.25, 587.33, 659.25, 783.99];
const MARU_NOTES = [392.0, 440.0, 587.33, 659.25, 587.33, 440.0];

export interface MusicMixState {
  dani: boolean;
  joel: boolean;
  ainhoa: boolean;
  maru: boolean;
  sombra: boolean;
  finale: boolean;
  breathing: boolean;
}

export class GardenAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private mix: MusicMixState = {
    dani: false,
    joel: false,
    ainhoa: false,
    maru: false,
    sombra: false,
    finale: false,
    breathing: false,
  };
  private settings: Pick<GameSettings, "masterVolume" | "musicVolume" | "sfxVolume" | "muted"> = {
    masterVolume: 0.75,
    musicVolume: 0.65,
    sfxVolume: 0.8,
    muted: false,
  };

  unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.musicFilter = this.ctx.createBiquadFilter();
        this.musicFilter.type = "lowpass";
        this.musicFilter.frequency.value = 2600;
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.musicFilter);
        this.musicFilter.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.noiseBuf = this.buildNoiseBuffer(this.ctx);
        this.applyVolumes();
        this.startMusicLoop();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.5;
    }
    return buf;
  }

  applySettings(s: Pick<GameSettings, "masterVolume" | "musicVolume" | "sfxVolume" | "muted">): void {
    this.settings = { ...s };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.24, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.35, now, 0.04);
  }

  setMusicMix(next: Partial<MusicMixState>): void {
    this.mix = { ...this.mix, ...next };
    if (this.ctx && this.musicFilter) {
      const freq = this.mix.breathing ? 440 : this.mix.finale ? 3600 : 2500;
      this.musicFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.25);
    }
  }

  private startMusicLoop(): void {
    if (this.stepTimer !== null) return;
    this.stepTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running" || this.settings.muted) return;
      this.playMusicBeat(this.stepIndex++);
    }, 680);
  }

  private playMusicBeat(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    // 1. Base nylon guitar pluck
    const gFreq = GUITAR_NOTES[step % GUITAR_NOTES.length]!;
    this.pluckNote(gFreq, now, 1.2, 0.32, "triangle", this.musicGain);

    // Warm airy pad every 4 beats
    if (step % 4 === 0) {
      const root = step % 8 === 0 ? 146.83 : 196.0;
      this.padNote(root, now, 2.8, 0.16, this.musicGain);
    }

    // Heartbeat while breathing
    if (this.mix.breathing && step % 2 === 0) {
      this.heartbeat(now);
    }

    // 2. Dani: gentle glockenspiel / whistle
    if ((this.mix.dani || this.mix.finale) && step % 4 === 2) {
      const freq = DANI_NOTES[(step >> 2) % DANI_NOTES.length]!;
      this.pluckNote(freq, now, 0.85, 0.14, "sine", this.musicGain);
    }

    // 3. Joel: warm low cello drone
    if ((this.mix.joel || this.mix.finale) && step % 8 === 0) {
      this.padNote(110.0, now, 4.2, 0.22, this.musicGain);
    }

    // 4. Ainhoa: music-box chimes
    if ((this.mix.ainhoa || this.mix.finale) && step % 2 === 1) {
      const freq = AINHOA_NOTES[step % AINHOA_NOTES.length]!;
      this.pluckNote(freq, now + 0.12, 0.55, 0.1, "sine", this.musicGain);
    }

    // 5. Maru: tiple/charango warm double pluck
    if ((this.mix.maru || this.mix.finale) && step % 3 === 0) {
      const freq = MARU_NOTES[step % MARU_NOTES.length]!;
      this.pluckNote(freq, now, 0.45, 0.15, "triangle", this.musicGain);
      this.pluckNote(freq * 1.5, now + 0.16, 0.35, 0.08, "triangle", this.musicGain);
    }

    // 6. Sombra: reversed-envelope soft swell
    if (this.mix.sombra && !this.mix.finale && step % 4 === 0) {
      const freq = GUITAR_NOTES[(GUITAR_NOTES.length - 1 - (step % GUITAR_NOTES.length))]! * 0.5;
      this.reverseSwell(freq, now, 1.5, 0.18, this.musicGain);
    }
  }

  private pluckNote(
    freq: number,
    time: number,
    dur: number,
    vol: number,
    type: OscillatorType,
    dest: AudioNode,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  private padNote(freq: number, time: number, dur: number, vol: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private reverseSwell(freq: number, time: number, dur: number, vol: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + dur * 0.85);
    g.gain.linearRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  private heartbeat(time: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(64, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.16);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.28, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(time);
    osc.stop(time + 0.25);
  }

  private noiseBurst(dur: number, filterFreq: number, q: number, vol: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(filterFreq, now);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 0.5, dur + 0.05);
  }

  playDialogueTick(speaker: CharacterId | "narrator"): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted || this.ctx.state !== "running") return;
    const base = VOICE_PITCH[speaker] ?? 300;
    const jitter = base * (0.94 + Math.random() * 0.12);
    this.pluckNote(jitter, this.ctx.currentTime, 0.045, 0.14, "triangle", this.sfxGain);
  }

  playSfx(id: SfxId): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    switch (id) {
      case "footstep_gravel":
        this.noiseBurst(0.055, 1600 + Math.random() * 400, 1.5, 0.14);
        break;
      case "footstep_grass":
        this.noiseBurst(0.06, 900 + Math.random() * 250, 1.2, 0.11);
        break;
      case "footstep_wood":
        this.pluckNote(140 + Math.random() * 25, now, 0.06, 0.18, "triangle", this.sfxGain);
        break;
      case "gate_creak":
        this.pluckNote(185, now, 0.35, 0.18, "sawtooth", this.sfxGain);
        this.pluckNote(162, now + 0.14, 0.3, 0.14, "triangle", this.sfxGain);
        break;
      case "chispa":
      case "ui_select":
        this.pluckNote(659.25, now, 0.14, 0.18, "sine", this.sfxGain);
        this.pluckNote(880, now + 0.05, 0.16, 0.12, "sine", this.sfxGain);
        break;
      case "page_turn":
        this.noiseBurst(0.14, 2200, 0.8, 0.2);
        break;
      case "ink_save":
        this.pluckNote(523.25, now, 0.18, 0.2, "sine", this.sfxGain);
        this.pluckNote(659.25, now + 0.07, 0.28, 0.18, "sine", this.sfxGain);
        break;
      case "breathe_in":
        this.noiseBurst(0.9, 520, 0.7, 0.22);
        break;
      case "breathe_out":
        this.noiseBurst(0.7, 380, 0.7, 0.16);
        break;
      case "reveal_shimmer":
        [587.33, 659.25, 880, 1174.66].forEach((f, idx) =>
          this.pluckNote(f, now + idx * 0.06, 0.45, 0.16, "sine", this.sfxGain!),
        );
        break;
      case "recuerdo":
        [440, 523.25, 659.25, 783.99].forEach((f, idx) =>
          this.pluckNote(f, now + idx * 0.09, 0.7, 0.18, "triangle", this.sfxGain!),
        );
        break;
      case "mask_place":
        this.pluckNote(220, now, 0.16, 0.25, "triangle", this.sfxGain);
        this.pluckNote(330, now + 0.08, 0.25, 0.16, "sine", this.sfxGain);
        break;
      case "vine_click":
        this.pluckNote(320 + Math.random() * 40, now, 0.06, 0.22, "triangle", this.sfxGain);
        break;
      case "knot_untie":
        [392, 493.88, 587.33, 783.99].forEach((f, idx) =>
          this.pluckNote(f, now + idx * 0.07, 0.55, 0.2, "sine", this.sfxGain!),
        );
        break;
      case "bramble_grow":
        this.noiseBurst(0.28, 640, 1.0, 0.26);
        this.pluckNote(110, now, 0.25, 0.22, "sawtooth", this.sfxGain);
        break;
      case "bramble_retract":
        this.noiseBurst(0.35, 1100, 0.9, 0.22);
        this.pluckNote(293.66, now + 0.08, 0.4, 0.16, "triangle", this.sfxGain);
        break;
      case "lantern_ignite":
        this.noiseBurst(0.1, 1400, 1.2, 0.18);
        this.pluckNote(523.25, now + 0.03, 0.26, 0.2, "sine", this.sfxGain);
        break;
      case "mirror_flip":
        this.pluckNote(740, now, 0.12, 0.18, "sine", this.sfxGain);
        this.pluckNote(987.77, now + 0.04, 0.14, 0.12, "sine", this.sfxGain);
        break;
      case "shard_splash":
        this.noiseBurst(0.2, 1200, 1.5, 0.22);
        this.pluckNote(587.33, now + 0.05, 0.35, 0.18, "sine", this.sfxGain);
        break;
      case "stone_flip":
        this.pluckNote(246.94, now, 0.14, 0.24, "triangle", this.sfxGain);
        this.pluckNote(392, now + 0.08, 0.26, 0.18, "sine", this.sfxGain);
        break;
      case "shadow_merge":
        this.reverseSwell(220, now, 0.9, 0.24, this.sfxGain);
        this.pluckNote(440, now + 0.45, 0.9, 0.22, "sine", this.sfxGain);
        this.pluckNote(659.25, now + 0.6, 1.1, 0.18, "sine", this.sfxGain);
        break;
      case "bloom_chime":
        [293.66, 440, 587.33, 659.25, 880].forEach((f, idx) =>
          this.pluckNote(f, now + idx * 0.075, 1.1, 0.22, "sine", this.sfxGain!),
        );
        break;
      case "stone_throw":
        this.noiseBurst(0.32, 750, 1.4, 0.28);
        [293.66, 392, 440, 587.33, 783.99, 880].forEach((f, idx) =>
          this.pluckNote(f, now + 0.15 + idx * 0.12, 1.6, 0.22, "sine", this.sfxGain!),
        );
        break;
      case "dawn_birds":
        [1318, 1568, 1760, 1396].forEach((f, idx) =>
          this.pluckNote(f, now + idx * 0.16, 0.14, 0.1, "sine", this.sfxGain!),
        );
        break;
    }
  }

  destroy(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
