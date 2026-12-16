import type { LightingTheme } from '../core';

const streetClips = { morning: 'scrap', market: 'market', cafe: 'corn', downtown: 'eggs', sunset: 'drums' };
// Per-recording trims for similar perceived call levels. Keep festival drums further back.
const callVolume = { morning: 0.17, market: 0.22, cafe: 0.12, downtown: 0.16, sunset: 0.085 };
const sampleRate = 24000;

// One reusable motor pass. Single-cylinder four-stroke exhaust pulses excite
// the muffler; the pulse interval follows the throttle and a gear change.
function streetBuffers(ctx: AudioContext) {
  const road = ctx.createBuffer(1, sampleRate * 4, sampleRate);
  const motor = ctx.createBuffer(1, sampleRate * 3, sampleRate);
  const air = road.getChannelData(0);
  const engine = motor.getChannelData(0);
  let rumble = 0,
    phase = 0,
    pipe = 0;
  for (let i = 0; i < air.length; ++i) {
    const t = i / sampleRate;
    const noise = Math.random() * 2 - 1;
    rumble += (noise - rumble) * 0.065;
    air[i] = (rumble + noise * 0.035) * Math.min(1, 15 * t, 15 * (4 - t));
    if (i >= engine.length) continue;
    const rpm =
      3150 + 2500 * Math.min(1, t / 1.3) - 1300 / (1 + Math.exp(-50 * (t - 1.3))) + 630 * Math.sin(3 * t);
    phase += (rpm + 40 * Math.sin(t * 43) + noise * 140) / (120 * sampleRate);
    const pulse = phase % 1;
    const exhaust = Math.exp(-pulse * 6) * (Math.sin(pulse * 21) + 0.35 * Math.sin(pulse * 47));
    pipe += (exhaust - pipe) * 0.13;
    engine[i] = (pipe + 0.24 * rumble + noise * 0.016) * Math.sin((Math.PI * t) / 3) ** 2;
  }
  return { road, motor };
}

export class StreetAudio {
  private buffers?: ReturnType<typeof streetBuffers>;
  private voices = new Map<string, Promise<AudioBuffer>>();
  private lastCall = -Infinity;
  private lastClip?: string;
  private stopScene?: () => void;
  private theme?: LightingTheme;

  stop() {
    this.stopScene?.();
    this.stopScene = undefined;
    this.theme = undefined;
  }

  start(ctx: AudioContext, theme: LightingTheme, output: GainNode, onCall: (duration: number) => void) {
    if (this.theme === theme) return;
    this.stop();
    this.theme = theme;
    const { road, motor } = (this.buffers ??= streetBuffers(ctx));
    const bus = ctx.createGain();
    bus.connect(output);
    bus.gain.setValueAtTime(0, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.36);
    const sources = new Set<AudioScheduledSourceNode>();
    const timers = new Set<number>();
    let live = true;
    const later = (seconds: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (live) fn();
      }, seconds * 1000);
      timers.add(id);
    };
    const route = (source: AudioScheduledSourceNode, volume: number, pan: number) => {
      const gain = ctx.createGain(),
        stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      gain.gain.value = volume;
      source.connect(gain).connect(stereo).connect(bus);
      sources.add(source);
      source.onended = () => sources.delete(source);
      return { gain: gain.gain, pan: stereo.pan };
    };
    const play = (buffer: AudioBuffer, volume: number, pan: number, rate = 1, loop = false) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = loop;
      source.playbackRate.value = rate;
      const mix = route(source, volume, pan);
      source.start();
      return mix;
    };
    const chime = (hz: number, end: number, volume: number, delay: number, duration: number, side: number) => {
      const osc = ctx.createOscillator();
      const { gain } = route(osc, 0, side);
      const at = ctx.currentTime + delay;
      osc.frequency.setValueAtTime(hz, at);
      osc.frequency.exponentialRampToValueAtTime(end, at + duration);
      gain.setValueAtTime(0, at);
      gain.linearRampToValueAtTime(volume, at + 0.012);
      gain.exponentialRampToValueAtTime(0.00001, at + duration);
      osc.start(at);
      osc.stop(at + duration);
    };
    const passing = () => {
      const side = Math.random() < 0.5 ? -0.73 : 0.73;
      const rate = 0.9 + Math.random() * 0.3;
      const { pan } = play(motor, 0.16, side, rate);
      pan.setValueAtTime(side, ctx.currentTime);
      pan.linearRampToValueAtTime(-side, ctx.currentTime + 3 / rate);
      later((theme === 'downtown' || theme === 'sunset' ? 6 : 9) + Math.random() * 6, passing);
    };
    const details = () => {
      if (theme === 'morning') {
        chime(2450, 3900, 0.008, 0, 0.15, -0.35);
        chime(3400, 2140, 0.007, 0.17, 0.23, -0.35);
      } else if (theme === 'cafe') {
        for (const t of [0, 0.19, 0.48]) {
          chime(2130, 2130, 0.012, t, 0.24, 0.45);
          chime(3210, 3210, 0.004, t, 0.13, 0.45);
        }
      } else {
        for (const t of [0, 0.16]) {
          chime(418, 406, 0.011, t, 0.22, -0.62);
          chime(517, 505, 0.008, t, 0.22, -0.62);
        }
      }
      later(12 + Math.random() * 12, details);
    };
    const call = async () => {
      const key = streetClips[theme];
      if (ctx.currentTime - this.lastCall >= (this.lastClip === key ? 28 : 12) && ctx.state === 'running') {
        let buffer = this.voices.get(key);
        if (!buffer) {
          buffer = fetch(import.meta.env.BASE_URL + 'audio/street/' + key + '.mp3')
            .then((r) => r.arrayBuffer())
            .then((data) => ctx.decodeAudioData(data));
          this.voices.set(key, buffer);
        }
        try {
          const voice = await buffer;
          if (!live) return;
          const volume = callVolume[theme];
          onCall(voice.duration);
          const { gain, pan } = play(voice, volume, -0.28);
          const now = ctx.currentTime;
          const end = now + voice.duration;
          pan.setValueAtTime(-0.28, now);
          pan.linearRampToValueAtTime(0.26, end);
          gain.setValueAtTime(volume * 0.55, now);
          gain.linearRampToValueAtTime(volume, now + voice.duration * 0.3);
          gain.linearRampToValueAtTime(volume * 0.75, end - 0.25);
          gain.linearRampToValueAtTime(0, end);
          this.lastClip = key;
          this.lastCall = ctx.currentTime;
        } catch {
          this.voices.delete(key);
        }
      }
      if (live) later(34 + Math.random() * 12, call);
    };
    play(road, theme === 'morning' ? 0.032 : 0.046, 0.1, 1, true);
    later(0.12, passing);
    later(1.65, () => void call());
    later(7, details);
    this.stopScene = () => {
      live = false;
      timers.forEach((id) => window.clearTimeout(id));
      const now = ctx.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setTargetAtTime(0, now, 0.018);
      sources.forEach((source) => source.stop(now + 0.1));
      window.setTimeout(() => bus.disconnect(), 140);
    };
  }
}
