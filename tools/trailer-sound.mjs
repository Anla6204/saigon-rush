import fs from 'node:fs';
import { mixOpening } from './opening-sound.mjs';

// Cue sounds from the actual rendered events. Match audio follows arrival,
// even when the cinematic clock slows down for the last vehicle.
export function mixTrailer(dir) {
  const events = JSON.parse(fs.readFileSync(dir + '/events.json'));
  mixOpening(dir, ({ rate, pcm, add, note, sweep, clip }) => {
    const stem = pcm.slice();
    pcm.fill(0);
    clip('Bustling Market Street', 4.71, 12, 40.29, 0.6, 2.4);
    const ramp = (x) => Math.min(1, Math.max(0, x));
    const dip = (t, a, b, d) => 1 - d * ramp((t - a) / 0.21) * ramp((b - t) / 0.34);
    for (let i = 0; i < pcm.length; i++) {
      const t = i / (rate * 2);
      pcm[i] =
        stem[i] +
        pcm[i] * dip(t, 15.36, 18.04, 0.55) * dip(t, 27.58, 30.34, 0.99) * dip(t, 38.13, 39.46, 0.8);
    }
    clip('street/market', 15.72, 0.02, 2.26, 0.46, 0.32);
    clip('street/drums', 20.86, 0.3, 2.69, 0.32, 0.47);
    for (const t of [5.76, 7.85, 9.34, 16.88, 20.86, 23.28, 24.58, 29.23, 41.2]) {
      sweep(t, 0.51, 0.21, (u) => -0.55 + u * 2);
    }
    for (const [frame, event] of events) {
      const t = frame / 30;
      switch (event) {
        case 'playVehicleLaunch': {
          note(t, 700, 350, 0.084, 0.123);
          note(t, 163, 63, 0.23, 0.22);
          const length = t < 10 || t > 38 || (t > 30 && t < 31) ? 1.27 : 0.72;
          const pan = (u) => 0.43 * Math.sin((t + u * 2) * 3.3);
          sweep(t, length, 0.17, pan);
          note(t + 0.044, 97, 224, length, 0.064, pan, 1.9);
          break;
        }
        case 'playDockSettle':
          note(t, 390, 151, 0.142, 0.17);
          note(t + 0.025, 740, 610, 0.11, 0.055);
          break;
        case 'GARAGE_SPAWNED':
          note(t + 0.18, 165, 330, 0.28, 0.153, 0.45);
          note(t + 0.25, 248, 495, 0.28, 0.09, 0.45);
          break;
        case 'playMatchClear':
          for (const [i, hz] of [523.25, 659.25, 784, 1046.5].entries()) {
            note(t + 0.06 * i, hz, hz, 0.38, 0.105, i * 0.15 - 0.22);
            note(t + 0.17 + 0.06 * i, hz, hz, 0.5, 0.035, 0.22 - i * 0.15);
          }
          note(t, 130.81, 130.81, 0.54, 0.163);
          break;
      }
    }
    for (const t of [27.03, 27.19]) note(t, 740, 740, 0.15, 0.097, 0.37);
    note(28.44, 293, 180, 0.39, 0.21);
    note(28.64, 195, 91, 0.51, 0.19);
    note(29.43, 405, 810, 0.25, 0.095);
    sweep(30.06, 1.41, 0.23, (t) => -0.56 + t * 0.74);
    note(38.42, 142, 46, 0.35, 0.23);
    for (const [i, hz] of [261.63, 329.63, 392, 523.25].entries()) {
      note(41.48 + i * 0.087, hz, hz, 1.65, 0.112, i * 0.2 - 0.32);
      note(41.64 + i * 0.087, hz * 2, hz * 2, 1.47, 0.038, 0.32 - i * 0.2);
    }
    note(41.47, 120, 54, 0.67, 0.29);
    sweep(43.1, 1.8, 0.088, (t) => -0.7 + t * 0.72);
  });
}
