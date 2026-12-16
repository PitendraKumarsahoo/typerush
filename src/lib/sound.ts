export interface RivalPreset {
  id: string;
  label: string;
  wpm: number;
  isPersonalBest?: boolean;
}

export const RIVAL_PRESETS: RivalPreset[] = [
  { id: 'commuter', label: 'Commuter', wpm: 35 },
  { id: 'regional', label: 'Regional', wpm: 50 },
  { id: 'express', label: 'Express', wpm: 68 },
  { id: 'intercity', label: 'Intercity', wpm: 85 },
  { id: 'record', label: 'Record Run', wpm: 105 },
  { id: 'personal-best', label: 'Personal Best', wpm: 20, isPersonalBest: true },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public enabled = true;

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.12);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number,
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private clickBurst(centerFreq: number, q: number, duration: number, volume: number, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  playCountdownBeep(step = 3) {
    const freq = step === 1 ? 660 : step === 2 ? 580 : 500;
    this.tone(freq, 0.14, 'triangle', 0.09);
  }

  playStartHorn() {
    this.tone(523.25, 0.14, 'triangle', 0.09, 0);
    this.tone(783.99, 0.16, 'triangle', 0.1, 0.05);
    this.tone(1046.5, 0.3, 'sawtooth', 0.06, 0.1);
  }

  playKeystroke(isCorrect: boolean, isSpace = false) {
    if (isCorrect) {
      if (isSpace) {
        // Deeper mechanical spacebar stabilizer thock
        this.clickBurst(950, 1.4, 0.032, 0.08);
        this.tone(210, 0.035, 'triangle', 0.045, 0, 130);
      } else {
        // Crisp tactile mechanical switch click + subtle key pitch
        this.clickBurst(2400 + Math.random() * 500, 1.8, 0.02, 0.055);
        this.tone(420 + Math.random() * 75, 0.028, 'sine', 0.028, 0, 260);
      }
    } else {
      // Clear error thud
      this.clickBurst(520, 1.1, 0.045, 0.06);
      this.tone(165, 0.085, 'sawtooth', 0.055, 0, 115);
    }
  }

  playUiClick() {
    this.clickBurst(2800, 2.2, 0.018, 0.045);
    this.tone(620, 0.03, 'sine', 0.035, 0, 480);
  }

  playRivalSelect() {
    this.tone(330, 0.07, 'triangle', 0.05, 0, 520);
    this.tone(660, 0.09, 'sine', 0.045, 0.05);
  }

  playPassageComplete() {
    this.tone(587.33, 0.1, 'triangle', 0.07, 0);
    this.tone(880, 0.18, 'triangle', 0.08, 0.07);
  }

  playReset() {
    this.tone(520, 0.09, 'sine', 0.05, 0, 280);
    this.clickBurst(1800, 1.5, 0.025, 0.04, 0.02);
  }

  playEngineShift(wpm: number) {
    const freq = Math.min(480, 130 + wpm * 2.4);
    this.tone(freq, 0.1, 'triangle', 0.032, 0, freq * 1.25);
  }

  playNitroBoost() {
    this.clickBurst(1600, 0.9, 0.11, 0.085, 0);
    this.tone(240, 0.22, 'sawtooth', 0.055, 0, 760);
    this.tone(523.25, 0.14, 'triangle', 0.08, 0.05);
    this.tone(783.99, 0.2, 'triangle', 0.09, 0.11);
  }

  playOvertake() {
    this.tone(587.33, 0.09, 'triangle', 0.075, 0);
    this.tone(880, 0.14, 'triangle', 0.085, 0.06);
  }

  playVictory() {
    this.tone(523.25, 0.14, 'triangle', 0.09, 0);
    this.tone(659.25, 0.14, 'triangle', 0.09, 0.09);
    this.tone(783.99, 0.18, 'triangle', 0.1, 0.18);
    this.tone(1046.5, 0.36, 'triangle', 0.11, 0.28);
  }

  playDefeat() {
    this.tone(392, 0.18, 'sine', 0.07, 0);
    this.tone(329.63, 0.22, 'sine', 0.07, 0.15);
    this.tone(261.63, 0.32, 'sine', 0.07, 0.32);
  }

  playAchievement() {
    this.tone(587.33, 0.12, 'sine', 0.08, 0);
    this.tone(880, 0.24, 'triangle', 0.09, 0.1);
  }
}

export const soundEngine = new SoundEngine();
