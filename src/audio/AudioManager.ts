import { StreetAudio } from './StreetAudio';
import type { VehicleType, LightingTheme } from '../core';

const defaults = { music: 55, sfx: 85, street: 65 };
type Channel = keyof typeof defaults;
// FFmpeg EBU R128 measurements. Match the quieter recording without boosting peaks.
const playlist = [
  { file: 'Sunlit_Street_Stall.mp3', trim: 10 ** (-2 / 20) },
  { file: 'Bustling Market Street.mp3', trim: 1 },
];
const levels = { music: 0.38, sfx: 1.45, street: 2.3 };

export class AudioManager {
  private ctx: AudioContext | null = null;
  private enabled = { music: true, sfx: true, street: true };
  private volume = { ...defaults };
  private buses!: Record<Channel, GainNode>;
  private street = new StreetAudio();
  private theme?: LightingTheme;
  private player?: HTMLAudioElement;
  private track = 0;
  private failures = 0;
  private duckGain!: GainNode;
  private duckUntil = 0;

  constructor() {
    try {
      for (const channel of Object.keys(defaults) as Channel[]) {
        const key = 'saigon_rush_' + channel;
        this.enabled[channel] = localStorage.getItem(key) !== '0';
        const saved = localStorage.getItem(key + '_volume');
        if (saved && /^\d{1,3}$/.test(saved) && Number(saved) <= 100) this.volume[channel] = Number(saved);
      }
    } catch { /* Storage can be unavailable in private mode. */ }
  }

  public settings(channel: Channel) {
    return { enabled: this.enabled[channel], volume: this.volume[channel] };
  }

  public configure(channel: Channel, enabled: boolean, volume: number) {
    this.volume[channel] = Math.min(100, Math.max(0, Math.round(volume)));
    this.enabled[channel] = enabled;
    try {
      const key = 'saigon_rush_' + channel;
      localStorage.setItem(key, enabled ? '1' : '0');
      localStorage.setItem(key + '_volume', String(this.volume[channel]));
    } catch { /* The current session still uses the new mix. */ }
    if (!this.ctx) return;
    this.buses[channel].gain.setTargetAtTime(this.level(channel), this.ctx.currentTime, 0.018);
    if (channel === 'music') this.syncMusic();
    if (channel === 'street') this.setStreetTheme(this.theme);
  }

  private level(channel: Channel) {
    if (!this.enabled[channel]) return 0;
    const trim = channel === 'music' ? playlist[this.track]!.trim : 1;
    return levels[channel] * (this.volume[channel] / 100) ** 2 * trim;
  }

  public setStreetTheme(theme?: LightingTheme) {
    this.theme = theme;
    if (theme && this.ctx && this.level('street') && !document.hidden) {
      this.street.start(this.ctx, theme, this.buses.street, duration => this.duck(duration));
    } else this.street.stop();
  }

  // Keep long music files streaming. Reuse the same element across song and screen changes.
  private syncMusic() {
    if (!this.ctx) return;
    if (!this.level('music') || document.hidden) {
      this.player?.pause();
      return;
    }
    if (!this.player) {
      const player = this.player = new Audio();
      this.ctx.createMediaElementSource(player).connect(this.buses.music);
      player.onplaying = () => { this.failures = 0; };
      player.onended = () => this.advance();
      player.onerror = () => {
        if (++this.failures < playlist.length) this.advance();
      };
    }
    const player = this.player;
    if (!player.src) player.src = import.meta.env.BASE_URL + 'audio/' + playlist[this.track]!.file;
    if (player.paused && !player.error) {
      // A browser may require another gesture after backgrounding.
      void player.play().catch(() => {});
    }
  }

  private advance() {
    if (!this.player || !this.ctx) return;
    this.track = (this.track + 1) % playlist.length;
    this.buses.music.gain.setValueAtTime(this.level('music'), this.ctx.currentTime);
    this.player.src = import.meta.env.BASE_URL + 'audio/' + playlist[this.track]!.file;
    this.syncMusic();
  }

  private duck(seconds: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.duckUntil = Math.max(this.duckUntil, now + seconds);
    const gain = this.duckGain.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0.6, now, 0.045);
    gain.setTargetAtTime(1, this.duckUntil, 0.22);
  }

  public visibilityChanged() {
    if (!this.ctx) return;
    if (document.hidden) {
      this.player?.pause();
      void this.ctx.suspend();
    } else this.unlock();
  }

  public unlock(): void {
    if (document.hidden) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = this.ctx = new AudioCtx();
      const master = ctx.createDynamicsCompressor();
      master.threshold.value = -6;
      master.knee.value = 4;
      master.ratio.value = 12;
      master.connect(ctx.destination);
      this.duckGain = ctx.createGain();
      this.duckGain.connect(master);
      this.buses = { music: ctx.createGain(), sfx: ctx.createGain(), street: ctx.createGain() };
      for (const channel of Object.keys(defaults) as Channel[]) {
        const bus = this.buses[channel];
        bus.gain.value = this.level(channel);
        bus.connect(channel === 'music' ? this.duckGain : master);
      }
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
    this.syncMusic();
  }

  private getContext(): AudioContext | null {
    if (!this.level('sfx')) return null;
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
    osc.connect(gain).connect(this.buses.sfx);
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

    osc.connect(filter).connect(gain).connect(this.buses.sfx);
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
      filter.connect(gain).connect(this.buses.sfx);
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
    osc.connect(gain).connect(this.buses.sfx);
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
      osc.connect(gain).connect(this.buses.sfx);
      osc.start(t);
      osc.stop(t + 0.30);
    });
  }

  public playDockWarning(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.duck(0.3);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(370, now + 0.08);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(this.buses.sfx);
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
    osc.connect(gain).connect(this.buses.sfx);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playVictory(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.duck(0.85);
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
      osc.connect(gain).connect(this.buses.sfx);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playDefeat(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.duck(0.85);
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
      osc.connect(filter).connect(gain).connect(this.buses.sfx);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public dispose(): void {
    this.street.stop();
    if (this.player) {
      this.player.onended = this.player.onerror = this.player.onplaying = null;
      this.player.pause();
      this.player.removeAttribute('src');
      this.player.load();
      this.player = undefined;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
