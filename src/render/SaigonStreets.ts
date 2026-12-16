import { addNeighborhood } from './Neighborhood';
import * as THREE from 'three';
import { StreetKit } from './StreetKit';

const ink = 0x25383a,
  teal = 0x165e56,
  ivory = 0xffedbf,
  gold = 0xeaa444,
  red = 0xbc3321;
const leaves = [0x145c49, 0x318358, 0x81ae46];
export function buildStreets(
  theme: string, width: number, depth: number, slots: THREE.Vector3[], spacing: number
) {
  const k = new StreetKit();
  const box = k.box.bind(k),
    drum = k.drum.bind(k),
    orb = k.orb.bind(k),
    rod = k.rod.bind(k);
  const panel = k.panel.bind(k),
    arc = k.arc.bind(k);
  const steamOrigins: THREE.Vector3[] = [];
  const edge = -depth / 2;
  k.origin(0, edge);

  function flag(x: number, y: number, z: number, s = 1) {
    rod(ink, [x, y, z], [x, y + 0.78 * s, z + 0.29 * s], 0.015);
    panel(x + 0.32 * s, y + 0.54 * s, z + 0.31 * s, 0.64 * s, 0.43 * s, '★', '#e11f17', '#ffdf15', 0.42);
  }
  function shrub(x: number, y: number, z: number, r: number, flowers = false) {
    drum(0xb55532, x, y + r * 0.41, z, r * 0.47, r * 0.82, r * 0.63, 8);
    drum(0xf3ad66, x, y + r * 0.69, z, r * 0.66, r * 0.15, r * 0.68, 8);
    for (let j = 0; j < 5; j++) {
      const ax = x + Math.cos(j * 2.5) * r * 0.42,
        ay = y + r * (1.04 + j * 0.12);
      orb(leaves[j % 3]!, ax, ay, z + Math.sin(j * 2.5) * r * 0.37, r * 0.61, r * 0.55, r * 0.65);
      if (flowers) orb(j % 2 ? 0xff5798 : 0xd21861, ax, ay + 0.04, z + r * 0.44, r * 0.33);
    }
  }
  function clock(x: number, y: number, z: number, r: number) {
    rod(0xb77632, [x, y, z - 0.021], [x, y, z + 0.015], r * 1.086);
    rod(teal, [x, y, z], [x, y, z + 0.05], r);
    rod(ivory, [x, y, z + 0.05], [x, y, z + 0.069], r * 0.868);
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      box(ink, x + Math.sin(a) * r * 0.7, y + Math.cos(a) * r * 0.7, z + 0.08, 0.018, r * 0.16, 0.018, 0, -a);
    }
    orb(red, x, y, z + 0.117, r * 0.09);
    rod(ink, [x, y, z + 0.096], [x + r * 0.45, y + r * 0.31, z + 0.096], 0.019);
    rod(ink, [x, y, z + 0.096], [x - r * 0.21, y + r * 0.42, z + 0.096], 0.022);
  }
  function arch(x: number, y: number, z: number, r: number, trim: number, glass = ink) {
    box(glass, x, y / 2, z, r * 2, y, 0.04);
    arc(glass, x, y, z - 0.02, r, r, 0.04);
    arc(trim, x, y, z + 0.025, r + 0.07, 0.07, 0.06);
    for (const d of [-1, 1]) {
      box(trim, x + d * (r + 0.035), y / 2, z + 0.05, 0.07, y, 0.07);
      box(trim, x + d * (r + 0.035), y, z + 0.05, 0.135, 0.07, 0.12);
    }
  }
  function tiledRoof(x: number, y: number, z: number, w: number, d: number, c = 0xb74729) {
    box(c, x, y, z, w, 0.09, d, 0.37);
    for (let j = 0; j < Math.floor(w / 0.115); j++)
      box(j % 3 ? 0xd65c30 : 0xe3733e, x - w / 2 + 0.06 + j * 0.115, y + 0.05, z, 0.036, 0.034, d, 0.37);
    box(0x853526, x, y + d * 0.18 + 0.035, z - d * 0.46, w + 0.08, 0.09, 0.09);
  }
  function market() {
    box(0xf2be74, 0, 0.52, -1.17, width, 1.04, 1.13);
    tiledRoof(0, 1.297, -1.12, width + 0.1, 1.47);
    const bay = (width - 2.6) / 6;
    for (const d of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const x = d * (1.3 + (j + 0.5) * bay);
        arch(x, 0.48, -0.578, bay * 0.38, ivory, teal);
        box(0x462f28, x, 0.24, -0.525, bay * 0.54, 0.48, 0.04);
        box(0xef9a45, x, 0.43, -0.494, bay * 0.49, 0.054, 0.036);
        for (const side of [-1, 1]) {
          const sx = x + side * bay * 0.29;
          box(0x18584d, sx, 0.269, -0.484, bay * 0.135, 0.536, 0.041);
          for (let i = 1; i <= 5; i++) box(0x41876a, sx, i * 0.085, -0.455, bay * 0.115, 0.026, 0.028);
        }
      }
      box(0xf3c084, d * 1.04, 0.7, -0.98, 0.72, 1.403, 1.02);
      box(ivory, d * 1.04, 1.458, -0.98, 0.78, 0.09, 1.13);
      box(teal, d * 1.04, 0.36, -0.45, 0.55, 0.72, 0.05);
      for (let j = 0; j < 4; j++) box(0xa2582d, d * 1.04 + (j - 1.5) * 0.113, 0.89, -0.445, 0.07, 0.11, 0.05);
      k.prop('Ixora', d * 0.86, -0.182, 0.77, d);
      k.prop('Ixora', d * 2.966, -0.268, 1.14, -d);
      if (d > 0) k.seller(2.43, -0.18);
      else k.prop('DragonfruitSeller', -2.405, -0.2, 0.93, 0.26);
      k.prop(d > 0 ? 'Melons' : 'Oranges', d * 1.387, -0.21, 1.02, 0.15);
      k.prop(d > 0 ? 'Mangoes' : 'Dragonfruit', d * 1.88, -0.19, 1, -0.2);
    }
    // Ribbed eaves and a terracotta drip edge above the arcade.
    box(0x94432a, 0, 1.018, -0.429, width + 0.09, 0.057, 0.11);
    for (let i = 0; i < Math.floor(width / 0.115); i++) {
      const x = -width / 2 + 0.06 + i * 0.115;
      if (Math.abs(x) > 1.4) rod(0xcd6035, [x, 1.054, -0.49], [x, 1.035, -0.388], 0.043);
    }
    box(0xf3be83, 0, 1.13, -0.91, 1.47, 2.26, 1.09);
    for (const d of [-1, 1]) box(ivory, d * 0.683, 1.09, -0.35, 0.09, 2.18, 0.085);
    arch(0, 0.6, -0.323, 0.48, ivory, 0x18272d);
    box(ivory, 0, 1.195, -0.345, 1.49, 0.095, 0.14);
    // A recessed arcade with timber doors, brass fanlight and a lit passage.
    for (const side of [-1, 1]) {
      box(0x80462b, side * 0.35, 0.313, -0.279, 0.212, 0.623, 0.047);
      box(0xb96b36, side * 0.35, 0.344, -0.246, 0.16, 0.46, 0.037);
      for (const dx of [-0.05, 0, 0.05]) box(0x713725, side * 0.35 + dx, 0.35, -0.221, 0.018, 0.42, 0.016);
      orb(gold, side * 0.281, 0.309, -0.205, 0.026);
    }
    for (let j = -3; j <= 3; j++) {
      const a = j * Math.PI / 8;
      rod(0xc88743, [0, 0.624, -0.263], [0.46 * Math.sin(a), 0.624 + 0.46 * Math.cos(a), -0.263], 0.012);
    }
    box(0x90522b, 0, 0.62, -0.245, 0.95, 0.054, 0.057);
    rod(ink, [0, 0.6, -0.24], [0, 0.49, -0.24], 0.01);
    orb(0xffbf54, 0, 0.46, -0.236, 0.061);
    box(0xc78656, 0, 0.035, -0.17, 1.04, 0.06, 0.239);
    box(ivory, 0, 0.065, -0.19, 1.06, 0.026, 0.195);
    panel(0, 1.36, -0.196, 1.76, 0.37, 'CHỢ BẾN THÀNH', '#982e20', '#ffecb1');
    clock(0, 1.862, -0.336, 0.334);
    box(0x994b31, 0, 2.24, -0.92, 1.64, 0.11, 1.26);
    box(ivory, 0, 2.32, -0.92, 1.77, 0.084, 1.35);
    tiledRoof(0, 2.611, -0.92, 1.72, 1.31);
    flag(-0.28, 2.62, -0.72, 0.9);
  }

  function rail(x: number, y: number, z: number, w: number, c = ink) {
    for (const h of [0.055, 0.285]) box(c, x, y + h, z, w, 0.033, 0.04);
    const count = Math.ceil(w / 0.143);
    for (let j = 0; j <= count; j++) box(c, x - w / 2 + (w * j) / count, y + 0.15, z, 0.021, 0.29, 0.023);
  }
  function shutter(x: number, y: number, z: number, w: number, h: number, c: number) {
    box(ink, x, y, z, w + 0.05, h + 0.05, 0.06);
    box(c, x, y, z + 0.046, w, h, 0.048);
    for (let j = 1; j < 6; j++) box(c, x, y - h * 0.5 + (j * h) / 6, z + 0.084, w, 0.025, 0.054, 0.44);
    box(ink, x, y, z + 0.078, 0.027, h, 0.04);
  }
  function wire(x: number, to: number, y: number, z: number, sag: number) {
    const height = (u: number) => y - 4 * sag * u * (1 - u);
    for (let j = 0; j < 12; j++)
      rod(
        ink,
        [x + ((to - x) * j) / 12, height(j / 12), z],
        [x + ((to - x) * (j + 1)) / 12, height((j + 1) / 12), z],
        0.011,
      );
  }
  function stools(x: number, z: number) {
    drum(0x9a6244, x, 0.14, z, 0.076, 0.28);
    drum(0xdbac65, x, 0.3, z, 0.22, 0.046);
    for (const d of [-1, 1]) {
      box(red, x + d * 0.33, 0.163, z, 0.2, 0.045, 0.2);
      for (const a of [-1, 1]) box(red, x + d * 0.33 + a * 0.073, 0.084, z, 0.037, 0.16, 0.17);
      drum(0xebecd2, x + 0.08 * d, 0.378, z, 0.051, 0.108);
      drum(0x442919, x + 0.08 * d, 0.435, z, 0.043, 0.008);
    }
  }
  function alley() {
    const colors = [0x68b9bb, 0xe7ae56, 0xe88665, 0x8ccdc3, 0xf6d688];
    const doors = [0x30774a, 0x62533a, 0x275d78, 0x713d32, teal];
    const spans = [0.18, 0.225, 0.196, 0.24, 0.159];
    let left = -width / 2;
    spans.forEach((s, i) => {
      const w = s * width,
        x = left + w / 2,
        c = colors[i]!,
        door = doors[i]!;
      left += w;
      const h = [2.44, 2.78, 2.63, 2.32, 2.94][i]!;
      box(c, x, h / 2, -1.33, w, h, 1.11);
      tiledRoof(x, h + 0.244, -1.31, w + 0.03, 1.42, i === 3 ? 0x497277 : 0xad4933);
      box(0x8e7664, x, 1.115, -0.555, w, 0.116, 0.63);
      box(ivory, x, 1.16, -0.555, w, 0.056, 0.67);
      for (const a of [-1, 1]) {
        box(ivory, x + a * w * 0.46, 0.555, -0.725, 0.087, 1.11, 0.13);
        box(c, x + a * w * 0.47, 1.79, -0.735, 0.082, 1.23, 0.12);
      }
      if (i % 2) {
        box(0x40312a, x, 0.446, -0.75, w * 0.89, 0.88, 0.07);
        for (let j = 0; j < 4; j++)
          box(j % 2 ? 0xc79454 : 0x7b462a, x + (j - 1.5) * 0.21, 0.28, -0.64, 0.16, 0.55, 0.135);
        panel(x, 0.93, -0.181, w * 0.89, 0.248, i === 1 ? 'BÁNH MÌ' : 'CÀ PHÊ', i === 1 ? '#bf351c' : '#165146');
      } else {
        shutter(x, 0.455, -0.733, w * 0.65, 0.84, door);
        box(ivory, x, 0.965, -0.71, w * 0.79, 0.08, 0.18);
      }
      shutter(x, 1.707, -0.731, w * 0.56, 0.898, door);
      for (const a of [-1, 1]) box(ivory, x + a * w * 0.307, 1.7, -0.681, 0.045, 0.965, 0.07);
      rail(x, 1.18, -0.24, w);
      if (i === 1 || i === 4) flag(x - 0.47, 1.33, -0.224, 1.13);
      else shrub(x + 0.25, 1.18, -0.425, 0.235, true);
      if (i === 0 || i === 4) shrub(x - 0.31, 0, -0.24, 0.24);
    });
    panel(0.03, 1.338, -0.191, 1.32, 0.325, 'HẺM 206', '#114ca1', '#ffffff', 0.49);
    stools(-1.24, -0.22);
    stools(1.31, -0.17);
    steamOrigins.push(new THREE.Vector3(-1.65, 0.62, edge - 0.42));
    const pole = -width * 0.29;
    drum(0x847b6b, pole, 1.28, -0.09, 0.055, 2.56);
    box(ink, pole, 2.335, -0.09, 0.69, 0.054, 0.084);
    for (let j = 0; j < 3; j++) {
      const y = 2.32 - j * 0.086;
      wire(-width / 2, pole, y, -0.09, 0.15);
      wire(pole, width / 2, y, -0.09, 0.215 + j * 0.047);
    }
    // Bougainvillea cascading over the shared gallery.
    for (let j = 0; j < 12; j++) {
      const x = -width * 0.38 + Math.sin(j * 1.45) * 0.39;
      const y = 1.22 + Math.cos(j * 2.31) * 0.21;
      orb(leaves[j % 3]!, x, y, -0.21, 0.19);
      orb(j % 2 ? 0xf32573 : 0xef639d, x, y + 0.068, -0.09, 0.117);
    }
  }
  function cafe() {
    const w = width / 5;
    box(0xd7b894, 0, 1.913, -1.375, width, 3.826, 0.78);
    const signs = ['MỘC', 'CÀ PHÊ', '42', 'TRÀ SỮA', 'BÁNH NGỌT', 'GÁC NHỎ', 'CÀ PHÊ VỢT', 'MÂY', 'SÁCH', 'LÁ'];
    const colors = ['#305545', '#aa361e', '#17485a', '#8d3950', '#5a3425'];
    for (let floor = 0; floor < 4; floor++) {
      const y = floor * 0.945;
      box(ivory, 0, y + 0.022, -0.637, width + 0.07, 0.088, 0.735);
      for (let j = 0; j < 5; j++) {
        const x = (j - 2) * w,
          n = floor * 5 + j;
        const glass = [0x294751, 0x3e392e, 0x486365, 0x272830, 0x386556][(j + floor * 2) % 5]!;
        box(glass, x, y + 0.5, -0.762, w - 0.1, 0.868, 0.412);
        for (const a of [-1, 1]) {
          box(0xcbab79, x + a * w * 0.19, y + 0.485, -0.539, 0.041, 0.87, 0.043);
          if ((n + 1) % 3) box(0xffc567, x + a * 0.33, y + 0.65, -0.498, 0.11, 0.092, 0.08);
        }
        box(ivory, x - w * 0.5, y + 0.492, -0.612, 0.083, 0.95, 0.731);
        if (floor > 0) rail(x, y + 0.05, -0.236, w, 0x435754);
        if (floor === 0) {
          panel(x, 0.62, -0.151, w - 0.086, 0.366, signs[j]!, colors[j]!);
          if (j % 2 === 0) shrub(x + 0.5, 0.06, -0.412, 0.25);
          if (j !== 2) stools(x, -0.145);
        } else {
          if (floor === 1)
            panel(
              x,
              y + 0.41,
              -0.174,
              w * 0.78,
              0.277,
              signs[n]!,
              colors[(j + 2) % 5]!,
              j % 2 ? '#ffdc84' : '#fff5da',
            );
          for (const a of [-1, 1]) shrub(x + a * w * 0.32, y + 0.07, -0.42, 0.175 + (n % 3) * 0.035, n % 3 === 1);
          if (n % 3 === 0) box(0xb8512e, x, y + 0.795, -0.383, w * 0.91, 0.055, 0.391, 0.42);
        }
      }
    }
    box(ivory, width / 2, 1.91, -0.632, 0.1, 3.82, 0.76);
    box(ivory, 0, 3.84, -0.96, width + 0.15, 0.1, 1.68);
    for (const d of [-1, 1]) {
      flag(d * 2.43 - 0.26, 1.58, -0.282, 0.87);
      steamOrigins.push(new THREE.Vector3(d * w, 0.48, edge - 0.16));
    }
  }
  function postOffice() {
    const ochre = 0xe3a441;
    box(ochre, 0, 1.06, -1.24, width, 2.12, 1.12);
    const bay = (width / 2 - 1.36) / 4;
    for (const d of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const x = d * (1.36 + (j + 0.5) * bay);
        shutter(x, 0.507, -0.634, bay * 0.56, 0.679, teal);
        arch(x, 1.53, -0.64, bay * 0.28, ivory, teal);
        box(ochre, x, 1.024, -0.571, bay, 0.17, 0.22);
        box(ivory, x, 1.04, -0.465, bay, 0.081, 0.079);
        box(ivory, x + d * bay * 0.45, 0.995, -0.562, 0.076, 1.986, 0.16);
        box(ivory, x, 0.159, -0.57, bay * 0.74, 0.075, 0.256);
        box(0x86643b, x, 1.526, -0.533, 0.028, 0.406, 0.06);
        if (j % 2) shrub(x, 0, -0.24, 0.267);
      }
    }
    for (const y of [1.974, 2.111]) box(ivory, 0, y, -1.166, width + 0.13, 0.092, 1.448);
    box(ochre, 0, 1.278, -0.941, 2.78, 2.556, 1.036);
    box(0x493729, 0, 0.421, -0.393, 1.664, 0.842, 0.109);
    arc(0x1c4851, 0, 0.818, -0.409, 0.843, 0.843, 0.076);
    arc(ivory, 0, 0.818, -0.319, 0.945, 0.101, 0.113);
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.334;
      rod(0xd79945, [0, 0.822, -0.282], [0.819 * Math.sin(a), 0.822 + 0.819 * Math.cos(a), -0.282], 0.023);
    }
    for (let i = -2; i <= 2; i++) {
      box(0xb88142, i * 0.294, 0.337, -0.318, 0.041, 0.664, 0.06);
      shutter(i * 0.465, 2.172, -0.377, 0.294, 0.364, teal);
    }
    for (const d of [-1, 1]) {
      for (const x of [0.989, 1.311]) {
        box(ivory, d * x, 0.976, -0.37, 0.104, 1.948, 0.174);
        for (const y of [0.203, 1.044, 1.826]) box(ivory, d * x, y, -0.342, 0.184, 0.095, 0.235);
      }
      box(teal, d * 1.15, 0.59, -0.339, 0.166, 0.582, 0.08);
      flag(d * 1.53 - 0.29, 1.07, -0.435, 0.92);
    }
    clock(0, 1.754, -0.22, 0.257);
    box(ivory, 0, 2.505, -0.947, 2.982, 0.093, 1.405);
    box(0xc86732, 0, 2.619, -0.947, 3.062, 0.11, 1.472);
    for (const d of [-1, 1]) {
      box(0x78684a, d * 2.95, 2.194, -1.21, 3.016, 0.098, 1.046);
      for (let j = 0; j < 7; j++) box(0x9f9d83, d * 2.95, 2.25, -1.681 + j * 0.154, 3.016, 0.037, 0.052);
    }
    flag(-0.32, 2.692, -0.745, 0.95);
    panel(0, 0.727, -0.109, 1.883, 0.31, 'BƯU ĐIỆN', '#0c4a47', '#ffdc81');
    for (const d of [-1, 1]) {
      const x = d * 1.22;
      box(red, x, 0.307, -0.12, 0.333, 0.61, 0.294);
      box(0xe24a28, x, 0.642, -0.12, 0.384, 0.085, 0.333);
      box(ink, x, 0.49, 0.034, 0.212, 0.056, 0.018);
      box(ivory, x, 0.327, 0.038, 0.199, 0.102, 0.012);
    }
  }

  function lantern(x: number, y: number, z: number, r: number, c: number) {
    drum(gold, x, y, z, r * 0.365, r * 2.29);
    orb(c, x, y, z, r, r * 1.22, r);
    drum(0xffb32b, x, y - r * 1.51, z, 0.024, 0.14);
    orb(0xffac3b, x - r * 0.225, y + r * 0.41, z + r * 0.685, r * 0.225);
  }
  function choLon() {
    const w = width / 4;
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * w;
      const h = [2.38, 2.88, 2.24, 2.61][i]!;
      box([0xc48054, 0xe8ad5b, 0x9a3f32, 0xe5ba87][i]!, x, h / 2, -1.273, w, h, 1.067);
      tiledRoof(x, h + 0.237, -1.255, w + 0.056, 1.434, 0x812e28);
      box(0x522423, x, 0.504, -0.709, w - 0.176, 1.008, 0.09);
      for (const a of [-1, 1]) {
        shutter(x + a * w * 0.196, 1.872, -0.683, w * 0.32, 0.672, i % 2 ? teal : 0x803633);
        box(red, x + a * w * 0.435, 0.684, -0.591, 0.106, 1.368, 0.141);
        box(gold, x + a * w * 0.435, 0.196, -0.594, 0.147, 0.082, 0.16);
      }
      box(0x812523, x, 1.16, -0.456, w, 0.099, 0.629, 0.25);
      panel(
        x,
        1.32,
        -0.353,
        w * 0.874,
        0.375,
        ['ĐÈN SAO', 'LỒNG ĐÈN', 'BÁNH TRUNG THU', 'TIỆM TRÀ'][i]!,
        i % 2 ? '#8f1719' : '#12544e',
        '#ffdd81',
      );
      box(0xa82b20, x, 0.242, -0.375, w * 0.81, 0.46, 0.344);
      for (let j = 0; j < 5; j++) {
        const px = x + (j - 2) * 0.334;
        lantern(px, 0.81 - (j % 2) * 0.08, -0.414, 0.155, j % 2 ? 0xea2d18 : 0xff8e0d);
        box(j % 2 ? red : gold, px, 0.513, -0.33, 0.262, 0.117, 0.302);
      }
      if (i % 2 === 0) lantern(x + 0.53, 0.43, -0.075, 0.225, gold);
      else k.star(x - 0.32, 0.68, -0.069, 0.375);
    }
    wire(-width / 2, width / 2, 2.87, -0.116, 0.523);
    for (let j = -7; j <= 7; j++) {
      const x = (j * width) / 16;
      const y = 2.347 + 0.523 * (j / 8) ** 2;
      const r = j % 2 ? 0.18 : 0.125;
      lantern(x, y - r, -0.116, r, j % 2 ? 0xef1915 : 0xffa115);
    }
  }
  switch (theme) {
    case 'market':
      market();
      break;
    case 'cafe':
      cafe();
      break;
    case 'downtown':
      postOffice();
      break;
    case 'sunset':
      choLon();
      break;
    default:
      alley();
  }

  // West footpath. Local +Z points toward the roadway, facing east.
  k.origin(-width / 2, 0, Math.PI / 2);
  const count = Math.floor(depth / 1.77);
  for (let j = 0; j < count; j++) {
    const x = (j - (count - 1) / 2) * 1.65;
    if (theme === 'market') {
      box(0x98633d, x, 0.254, -1.352, 1.521, 0.489, 0.85);
      for (const d of [-1, 1]) rod(ink, [x + d * 0.686, 0, -1.64], [x + d * 0.686, 1.456, -1.64], 0.027);
      for (let a = 0; a < 7; a++) {
        const cloth = a % 2 ? ivory : j % 2 ? 0x087766 : 0xd53325;
        const stripe = x + (a - 3) * 0.22;
        box(cloth, stripe, 1.273, -1.44, 0.22, 0.067, 1.252, 0.33);
        box(cloth, stripe, 1.017, -0.851, 0.22, 0.128, 0.046);
        orb(cloth, stripe, 0.958, -0.851, 0.115, 0.084, 0.026);
      }
      const baskets = ['DragonfruitFar', 'MelonsFar', 'MangoesFar', 'OrangesFar'];
      for (let a = -1; a <= 1; a++)
        k.prop(baskets[(a + j + 1) % baskets.length]!, x + a * 0.493, -0.585, 1, j * 0.45);

    } else if (theme === 'cafe') {
      stools(x, -0.724);
      drum(ink, x, 0.588, -1.21, 0.025, 1.175);
      drum(j % 2 ? 0xe78638 : teal, x, 1.258, -1.21, 0.736, 0.363, 0.061, 8);
      drum(ivory, x, 1.35, -1.21, 0.411, 0.186, 0.058, 8);
      shrub(x - 0.512, 0, -1.866, 0.34);
    } else if (theme === 'downtown') {
      box(0x826456, x, 0.123, -1.256, 1.556, 0.239, 1.19);
      box(0x688633, x, 0.266, -1.256, 1.464, 0.062, 1.112);
      drum(0x63422a, x, 0.866, -1.26, 0.098, 1.41);
      for (let a = 0; a < 8; a++)
        orb(
          leaves[a % 3]!,
          x + 0.298 * Math.cos(a * 2.4),
          1.323 + 0.077 * a,
          -1.26 + 0.326 * Math.sin(a * 2.4),
          0.51,
          0.44,
          0.49,
        );
      for (let a = -1; a <= 1; a++) box(0xb76e32, x, 0.256, -0.401 + 0.103 * a, 0.913, 0.061, 0.078);
      for (const d of [-1, 1]) box(ink, x + d * 0.344, 0.121, -0.401, 0.056, 0.24, 0.27);
    } else {
      const h = 1.674 + 0.47 * (j % 3);
      box(theme === 'sunset' ? 0xe39b5e : [0x7db5ad, 0xeeb864, 0xf2c795][j % 3]!, x, h / 2, -1.492, 1.573, h, 1.242);
      tiledRoof(x, h + 0.259, -1.472, 1.645, 1.491);
      shutter(x, 0.583, -0.848, 1.082, 0.938, teal);
      if (theme === 'sunset') {
        for (const a of [-1, 0, 1]) lantern(x + a * 0.46, 1.252, -0.534, 0.218, a ? red : gold);
      } else {
        if (j % 2) stools(x, -0.39);
        else flag(x - 0.37, 1.142, -0.751);
      }
      shrub(x - 0.587, 0, -0.591, 0.24, true);
    }
  }

  // Tile seams, storm drains and short yellow road-edge markings
  k.origin(0, 0);
  for (const d of [-1, 1]) {
    const side = (width * d) / 2,
      span = d < 0 ? 2.49 : 0.91;
    for (let j = 0; j < depth; j++) {
      box(0xb2a38f, side + (d * span) / 2, 0.006, -depth / 2 + j, span, 0.006, 0.018);
      if (j % 3 === 1) {
        box(ink, side - d * 0.115, 0.021, -depth / 2 + j, 0.164, 0.015, 0.364);
        for (let a = -2; a <= 2; a++)
          box(0x87918b, side - d * 0.115, 0.03, -depth / 2 + j + a * 0.057, 0.154, 0.01, 0.02);
      }
      if (j > 0) box(0xeeb34b, side - d * 0.266, 0.021, -depth / 2 + j, 0.046, 0.007, 0.48);
    }
    box(0xc2b39c, side + d * 0.057, 0.043, 0, 0.113, 0.081, depth);
    if (d === 1) {
      const z = depth * 0.287;
      box(0x866553, side + 0.48, 0.115, z, 0.546, 0.222, 1.37);
      for (let t = -1; t <= 1; t++) {
        orb(leaves[t + 1]!, side + 0.48, 0.31, z + t * 0.437, 0.29, 0.256, 0.34);
        for (let a = -1; a <= 1; a++)
          orb(
            theme === 'sunset' ? 0xff7d25 : 0xf85984,
            side + 0.48 + 0.109 * a,
            0.521,
            z + t * 0.437 + a * 0.068,
            0.085,
          );
      }
    }
  }
  // Fold curb stones, wheel stops and painted bay corners into the street mesh.
  for (const { x, z } of slots) {
    const inset = spacing * 0.5 - 0.105;
    for (const side of [-1, 1]) {
      const px = x + side * inset;
      box(0xd8e5d7, px, 0.04, z - 0.415, 0.024, 0.006, 0.15);
      box(0xd8e5d7, px - side * 0.053, 0.04, z - 0.48, 0.128, 0.006, 0.024);
    }
    box(0x152734, x, 0.057, z + 0.451, spacing * 0.64, 0.054, 0.092);
    for (const side of [-1, 1])
      box(0xf7b242, x + side * spacing * 0.168, 0.086, z + 0.451, spacing * 0.17, 0.011, 0.092);
  }
  for (const d of [-1, 1]) {
    const count = Math.ceil(width / 0.64);
    const w = width / count;
    for (let i = 0; i < count; i++) {
      const x = -width / 2 + (i + 0.5) * w;
      if (d > 0 && Math.abs(x) < slots.length * spacing / 2 + w * 0.5) continue;
      box(0xcdb79a, x, 0.019, d * (depth / 2 + 0.038), w - 0.018, 0.05, 0.084);
    }
  }
  addNeighborhood(k, width, depth, theme);
  return { ...k.finish(), steamOrigins };
}
