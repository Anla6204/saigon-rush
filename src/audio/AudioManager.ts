/**
 * SAIGON RUSH — Procedural Web Audio Synthesizer
 * Local street calls and synthesized effects, unlocked on first user interaction,
 * crisp tactile casual puzzle SFX + gentle Saigon pentatonic chill background groove.
 */

import { StreetAudio } from './StreetAudio';
import { VehicleType, LightingTheme } from '../core';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private streetEnabled = true;
  private street = new StreetAudio();

  public isStreetEnabled() { return this.streetEnabled; }

  public setStreetEnabled(enabled: boolean) {
    this.streetEnabled = enabled;
    try {
      localStorage.setItem('saigon_rush_street', enabled ? '1' : '0');
    } catch { /* Preferences are optional. */ }
    if (!enabled) this.street.stop();
  }

  public setStreetTheme(theme?: LightingTheme) {
    if (theme && this.ctx && this.streetEnabled && !document.hidden) this.street.start(this.ctx, theme);
    else this.street.stop();
  }

  constructor() {
    try {
      this.streetEnabled = localStorage.getItem('saigon_rush_street') !== '0';
      const savedSfx = localStorage.getItem('saigon_rush_sfx');
      const savedMusic = localStorage.getItem('saigon_rush_music');
      if (savedSfx !== null) this.sfxEnabled = savedSfx === '1';
      if (savedMusic !== null) this.musicEnabled = savedMusic === '1';
    } catch {
      // Ignore storage access errors in private contexts
    }
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    try {
      localStorage.setItem('saigon_rush_sfx', enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    try {
      localStorage.setItem('saigon_rush_music', enabled ? '1' : '0');
    } catch {
      // ignore
    }
    if (enabled) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  /** Must be called from a pointer/key gesture to unlock AudioContext cleanly. */
  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.musicEnabled) {
      this.startMusicLoop();
    }
  }

  private getContext(): AudioContext | null {
    if (!this.sfxEnabled) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playUiClick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.055);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playVehicleLaunch(type: VehicleType): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Tactile pop + soft motor acceleration sweep tuned by vehicle class
    const baseFreq = type === 'city_bus' ? 115 : type === 'motorbike' || type === 'delivery_bike' ? 280 : 185;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type === 'taxi' ? 'sine' : 'sawtooth'; // EV taxi has sleek futuristic hum!
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.95, now + 0.22);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Authentic friendly Saigon double-beep horn ("bíp bíp!") + short brake chirp when blocked. */
  public playBlockedHorn(type: VehicleType): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const pitch = type === 'city_bus' ? 240 : type === 'motorbike' || type === 'delivery_bike' ? 560 : 410;
    const beeps = type === 'city_bus' ? [0] : [0, 0.115];

    for (const offset of beeps) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(pitch, now + offset);
      osc2.frequency.setValueAtTime(pitch * 1.24, now + offset); // classic dual-tone horn interval

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(pitch * 2.1, now + offset);
      filter.Q.setValueAtTime(1.6, now + offset);

      const dur = type === 'city_bus' ? 0.20 : 0.085;
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.09, now + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(ctx.destination);
      osc1.start(now + offset);
      osc2.start(now + offset);
      osc1.stop(now + offset + dur + 0.02);
      osc2.stop(now + offset + dur + 0.02);
    }
  }

  public playDockSettle(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.06);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Satisfying Vietnamese pentatonic arpeggio rising in pitch with combo chains! */
  public playMatchClear(comboCount: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // C-D-E-G-A pentatonic frequencies, shifted up slightly per combo
    const semitoneShift = Math.min(comboCount - 1, 5) * 2;
    const mult = Math.pow(2, semitoneShift / 12);
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * mult, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.30);
    });
  }

  public playDockWarning(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(370, now + 0.08);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playUndo(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playVictory(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((f, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playDefeat(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(650, t);
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Gentle warm Saigon lo-fi pentatonic pluck every 420ms (never loud or distracting)
    const melody = [261.63, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66, 392.0, 440.0, 329.63];
    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const freq = melody[this.musicStep % melody.length]!;
      this.musicStep++;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.018, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.36);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    }, 420);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public dispose(): void {
    this.street.stop();
    this.stopMusicLoop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
