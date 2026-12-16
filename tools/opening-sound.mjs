import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

// Offline stereo score. Time is in seconds on the 30 fps edit, independent of GPU speed.
export function mixOpening(dir, continuation) {
  const rate = 48000,
    pcm = new Float32Array((continuation ? 45 : 6) * rate * 2);
  function add(start, duration, signal, pan = 0) {
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate,
        p = typeof pan === 'function' ? pan(t) : pan;
      const k = 2 * (Math.round(start * rate) + i),
        v = signal(t);
      if (k >= pcm.length) break;
      pcm[k] += v * Math.sqrt(1 - p);
      pcm[k + 1] += v * Math.sqrt(1 + p);
    }
  }
  function note(s, hz, end, len, amp, pan = 0, decay = 4) {
    add(
      s,
      len,
      (t) => {
        const u = t / len,
          phi = 2 * Math.PI * (hz * t + ((end - hz) * t * u) / 2);
        return (
          amp *
          Math.min(1, t / 0.006, (len - t) / 0.035) *
          Math.exp(-decay * u) *
          (Math.sin(phi) + 0.23 * Math.sin(2 * phi) + 0.11 * Math.sin(3 * phi))
        );
      },
      pan,
    );
  }
  let seed = 42;
  function sweep(s, len, amp, pan) {
    let low = 0,
      base = 0;
    add(
      s,
      len,
      (t) => {
        const u = t / len;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        low += (seed / 2147483648 - 1 - low) * (0.04 + 0.15 * u);
        base += (low - base) * 0.018;
        return (low - base) * amp * Math.sin(Math.PI * u) ** 2;
      },
      pan,
    );
  }
  function clip(name, start, offset, duration, volume, fade) {
    const r = spawnSync(
      process.env.FFMPEG || 'ffmpeg',
      [
        '-loglevel',
        'error',
        '-ss',
        String(offset),
        '-i',
        'public/audio/' + name + '.mp3',
        '-t',
        String(duration),
        '-f',
        'f32le',
        '-ac',
        '2',
        '-ar',
        String(rate),
        '-',
      ],
      { maxBuffer: 20000000 },
    );
    if (r.status !== 0) throw Error(String(r.stderr));
    const a = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length / 4);
    for (let i = 0; i < a.length; i++) {
      const t = i / (rate * 2);
      pcm[i + Math.round(start * rate) * 2] += a[i] * volume * Math.min(1, t / 0.04, (duration - t) / fade);
    }
  }
  clip('street/drums', 0, 0.4, 2.56, 0.52, 0.46);
  sweep(0.07, 0.94, 0.21, (t) => 0.4 - t);
  for (const t of [0.08, 1.06, 1.72, 2.29]) {
    note(t, 138, 45, 0.29, 0.26);
    note(t + 0.01, 830, 510, 0.091, 0.079);
  }
  note(1.08, 740, 740, 0.28, 0.09, 0.35);
  note(1.24, 740, 740, 0.28, 0.072, 0.35);
  note(2.92, 1080, 410, 0.12, 0.14);
  note(3, 165, 59, 0.38, 0.34);
  sweep(3.02, 1.65, 0.29, (t) => -0.59 + 0.65 * t);
  note(3.05, 103, 293, 1.16, 0.095, (t) => -0.34 - 0.25 * t, 1.4);
  note(3.69, 139, 78, 0.84, 0.11, (t) => -0.55 + t, 1.1);
  if (!continuation) clip('Bustling Market Street', 4.71, 12, 1.29, 0.65, 0.17);
  const match = 142 / 30;
  note(match, 310, 98, 0.15, 0.25);
  for (const [i, hz] of [523.25, 659.25, 784, 1046.5].entries()) {
    note(match + i * 0.067, hz, hz, 0.54, 0.146, i * 0.19 - 0.3);
    note(match + 0.17 + i * 0.067, hz, hz, 0.59, 0.041, 0.29 - i * 0.19);
  }
  note(5.03, 130.81, 130.81, 0.91, 0.165);
  note(5.04, 196, 196, 0.84, 0.086);
  sweep(4.83, 0.73, 0.14, 0);
  continuation?.({rate,pcm,add,note,sweep,clip});
  fs.writeFileSync(dir + '/mix.f32', Buffer.from(pcm.buffer));
}
