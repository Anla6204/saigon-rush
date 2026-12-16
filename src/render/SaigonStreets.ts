import { addNeighborhood } from './Neighborhood';
import * as THREE from 'three';
import { StreetKit } from './StreetKit';

const ink = 0x25383a,
  teal = 0x165e56,
  ivory = 0xffedbf,
  gold = 0xeaa444,
  red = 0xbc3321;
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
    k.prop(y > 0 ? 'Balcony' : 'Ixora', x, z, r * 3.7, x * 2.1, y);
    if (flowers) k.prop('PaperFlowers', x, z + r * 0.46, r * 4.2, x, y + r * 1.67);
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
      drum(0xffdfad, x + 0.08 * d, 0.378, z, 0.041, 0.108, 0.054);
      rod(d > 0 ? teal : red, [x + 0.08 * d, 0.431, z], [x + 0.116 * d, 0.532, z], 0.008);
      drum(0x442919, x + 0.08 * d, 0.435, z, 0.043, 0.008);
    }
  }
  function alley() {
    const timber = 0x764136, butter = 0xffdfa1;
    const lane = Math.min(1.52, width * 0.207);
    const wing = (width - lane) / 2;
    const shop = wing * 0.56, home = wing - shop;
    const bakery = -(lane + shop) / 2, coffee = -bakery;
    const west = (home - width) / 2, east = -west;

    // Leave a real gap between the houses. Paving recedes to a smaller door.
    box(0x927968, 0, 0.017, -1.24, lane, 0.034, 2.48);
    for (let i = 0; i < 6; i++) {
      const z = -0.19 - i * 0.386;
      box(i < 2 ? 0xd7bda0 : i < 4 ? 0xbc9f83 : 0xa3846b, 0, 0.036, z, lane - 0.09, 0.015, 0.37);
    }
    box(0xd39656, 0, 1.04, -2.43, lane + 0.18, 2.08, 0.32);
    tiledRoof(0, 2.23, -2.38, lane + 0.22, 0.88);
    shutter(0.06, 0.528, -2.228, lane * 0.52, 0.946, 0x25665a);
    for (const d of [-1, 1]) {
      box(0xdeb27b, d * (lane / 2 + 0.052), 1.02, -1.56, 0.12, 2.04, 1.6);
      box(0x99674f, d * lane * 0.49, 0.15, -1.55, 0.055, 0.3, 1.58);
      box(0x98765d, d * (lane / 2 - 0.081), 0.054, -1.17, 0.11, 0.032, 2.31);
      shrub(d * lane * 0.343, 0.04, d > 0 ? -0.495 : -0.966, d > 0 ? 0.236 : 0.187);
      box(0x365359, d * (lane / 2 - 0.035), 0.651, -0.435, 0.046, 1.302, 0.055);
    }
    box(0x365359, 0, 1.29, -0.435, lane, 0.049, 0.055);
    panel(0, 1.235, -0.377, lane * 0.87, 0.321, 'HẺM 206', '#115798', '#fffcee');
    wire(-lane / 2, lane / 2, 1.76, -1.78, 0.109);
    for (let i = -1; i <= 1; i++) {
      const x = i * lane * 0.244;
      const h = 0.305 + 0.083 * (i + 1);
      box([0xd75f49, 0xfff3d5, 0x408995][i + 1]!, x, 1.665 - h / 2, -1.763, lane * 0.191, h, 0.026, 0.065, i * 0.063);
    }

    // Different setbacks and rooflines for the four narrow houses.
    for (const [x, w, h, front, c] of [
      [west, home, 2.47, -0.54, 0x69b8a3],
      [bakery, shop, 2.87, -0.765, 0xeab455],
      [coffee, shop, 2.27, -0.84, 0xc77451],
      [east, home, 2.85, -0.59, 0xf2ca83],
    ] as const) {
      box(c, x, h / 2, front - 0.77, w, h, 1.54);
      if (x !== east) tiledRoof(x, h + 0.28, front - 0.63, w + 0.063, 1.78);
      for (const d of [-1, 1])
        box(butter, x + d * (w / 2 - 0.039), h / 2, front + 0.013, 0.071, h, 0.084);
    }

    // Mint townhouse with a fanlight and trailing paper flowers.
    const radius = Math.min(0.38, home * 0.3);
    arch(west, 0.647, -0.504, radius, ivory, 0x123f38);
    for (const d of [-1, 1]) {
      box(0x297252, west + d * radius * 0.56, 0.31, -0.466, radius * 0.81, 0.61, 0.055);
      rod(0xc6ae6a, [west, 0.649, -0.441], [west + d * radius * 0.68, 0.65 + radius * 0.7, -0.441], 0.013);
    }
    box(ivory, west, 1.206, -0.392, home, 0.101, 0.455);
    shutter(west, 1.77, -0.493, home * 0.57, 0.812, teal);
    rail(west, 1.26, -0.18, home);
    shrub(west - home * 0.326, 0, -0.19, 0.252);
    for (let j = 0; j < 8; j++) {
      const x = west + home * (0.24 - j * 0.083);
      const y = 1.41 - 0.21 * Math.sin(j * 0.89);
      rod(0x275533, [west, 1.34, -0.21], [x, y, -0.131], 0.018);
      k.prop('PaperFlowers', x, -0.13, 1.38, j * 2.4, y);
    }

    // Bakery cart with a glass cabinet, stacked loaves and striped valance.
    box(0x513526, bakery, 0.546, -0.734, shop * 0.85, 1.09, 0.069);
    box(0xa03522, bakery, 0.166, -0.329, shop * 0.71, 0.312, 0.364);
    for (const d of [-1, 1]) {
      box(butter, bakery + d * shop * 0.342, 0.637, -0.154, 0.036, 0.645, 0.041);
      rod(ink, [bakery + d * shop * 0.256, 0.094, -0.178], [bakery + d * shop * 0.256, 0.094, -0.102], 0.091);
    }
    for (let row = 0; row < 2; row++) {
      const y = 0.321 + row * 0.198;
      box(0x713c20, bakery, y, -0.343, shop * 0.691, 0.029, 0.226);
      for (let j = -1; j <= 1; j++) {
        const x = bakery + j * shop * 0.216;
        orb(row ? 0xf6b146 : 0xf09d2a, x, y + 0.091, -0.189, shop * 0.101, 0.079, 0.094);
        for (const offset of [-0.04, 0.04])
          box(0xffeaad, x + offset * shop, y + 0.148, -0.132, 0.022, 0.06, 0.043, -0.65, -0.47);
      }
    }
    panel(bakery, 0.867, -0.123, shop * 0.76, 0.283, 'BÁNH MÌ', '#ac321e', '#fff2b7');
    shopAwning(bakery, 1.174, -0.348, shop * 0.958, 0xd34822);
    box(ivory, bakery, 1.354, -0.51, shop, 0.09, 0.574);
    rail(bakery, 1.39, -0.235, shop);
    for (const a of [-1, 1]) shutter(bakery + a * shop * 0.202, 1.982, -0.717, shop * 0.288, 0.923, timber);
    flag(bakery - shop * 0.27, 1.446, -0.202, 0.917);
    shrub(bakery + shop * 0.306, 1.396, -0.457, 0.201);

    // Low open café with timber shutters and a rolled bamboo blind.
    box(0x362921, coffee, 0.568, -0.814, shop * 0.921, 1.13, 0.08);
    for (const d of [-1, 1]) {
      shutter(coffee + d * shop * 0.374, 0.498, -0.732, shop * 0.151, 0.896, teal);
      const x = coffee + d * shop * 0.251;
      rod(timber, [x, 1.184, -0.516], [x, 0.604, -0.516], 0.013);
      drum(0xffac39, x, 0.607, -0.516, 0.109, 0.124, 0.048);
    }
    box(0x724027, coffee, 1.192, -0.51, shop, 0.069, 0.759);
    for (let j = 0; j < 5; j++)
      box(j % 2 ? 0xbd833d : 0xdfa75b, coffee, 1.163 - j * 0.051, -0.154, shop * 0.95, 0.049, 0.047);
    panel(coffee, 1.043, -0.089, shop * 0.636, 0.282, 'CÀ PHÊ', '#144d41');
    stools(coffee, -0.221);
    steamOrigins.push(new THREE.Vector3(coffee - 0.08, 0.45, edge - 0.221));
    box(0x293e38, coffee, 1.724, -0.796, shop * 0.796, 0.738, 0.065);
    for (let i = -2; i <= 2; i++) box(butter, coffee + i * shop * 0.166, 1.725, -0.74, 0.045, 0.74, 0.061);
    box(teal, coffee, 1.339, -0.355, shop, 0.233, 0.246);
    for (let i = -1; i <= 1; i++) shrub(coffee + i * shop * 0.315, 1.454, -0.39, 0.215, i !== 0);

    // Folding steel gate and a flat roof with a small shaded terrace.
    box(0x174854, east, 0.529, -0.553, home * 0.812, 1.056, 0.053);
    for (let j = 0; j < 6; j++) {
      const x = east + (j - 2.5) * home * 0.123;
      box(0x4e9792, x, 0.509, -0.498, 0.045, 1.02, 0.047);
      for (const d of [-1, 1])
        rod(0x93c6b3, [x - home * 0.06, 0.51 - d * 0.26, -0.468], [x + home * 0.06, 0.51 + d * 0.26, -0.468], 0.012);
    }
    box(ivory, east, 1.157, -0.429, home, 0.096, 0.406);
    shutter(east, 1.777, -0.557, home * 0.685, 0.793, 0x3d7c75);
    rail(east, 1.204, -0.224, home);
    shrub(east - home * 0.288, 0, -0.195, 0.269);
    box(ivory, east, 2.863, -1.255, home + 0.08, 0.104, 1.72);
    rail(east, 2.91, -0.455, home);
    drum(0x85a9b3, east, 3.162, -1.261, 0.292, 0.49);
    for (const y of [2.973, 3.166, 3.36]) drum(0x456774, east, y, -1.261, 0.303, 0.027);
    const pole = -lane / 2 - shop;
    drum(0x847b6b, pole, 1.28, -0.09, 0.046, 2.56);
    box(ink, pole, 2.335, -0.09, 0.45, 0.054, 0.084);
    for (let j = 0; j < 2; j++) {
      const y = 2.36 - j * 0.108;
      wire(-width / 2, pole, y, -0.09, 0.15);
      wire(pole, width / 2, y, -0.09, 0.215 + j * 0.047);
    }
  }
  // Canvas drops over the front rail. Keep stripes within the shop's own bay.
  function shopAwning(x: number, y: number, z: number, w: number, colour: number) {
    const stripe = w / 9;
    for (let i = -4; i <= 4; i++) {
      const c = i % 2 ? 0xffedc8 : colour;
      box(c, x + i * stripe, y, z, stripe, 0.034, 0.46, 0.41);
      box(c, x + i * stripe, y - 0.126, z + 0.207, stripe, 0.082, 0.032);
    }
  }

  function cafe() {
    const w = width / 5;
    const walnut = 0x754031, cream = 0xffe8bb;
    const walls = [0xe9b460, 0xbd6747, 0xf0cc8a, 0x90b5a1, 0xe99a75];
    const glass = [0x174f49, 0x472e29, 0x193847, 0x234945, 0x593e38];
    box(0xbfa283, 0, 1.94, -1.42, width, 3.88, 0.76);
    // Street level. The building number belongs over the recessed entrance.
    for (let j = 0; j < 5; j++) {
      const x = (j - 2) * w;
      box(walls[j]!, x, 0.55, -0.84, w, 1.1, 0.46);
      box(cream, x - w / 2, 0.55, -0.48, 0.094, 1.1, 0.36);
      if (j === 2) {
        const r = Math.min(0.46, w * 0.29);
        arch(x, 0.54, -0.556, r, ivory, 0x19343b);
        for (let i = -2; i <= 2; i++) {
          const a = i * Math.PI / 6;
          rod(0xdbab5a, [x, 0.54, -0.496], [x + r * Math.sin(a), 0.54 + r * Math.cos(a), -0.496], 0.012);
        }
        for (const d of [-1, 1]) {
          box(walnut, d * r * 0.83, 0.26, -0.46, r * 0.3, 0.52, 0.08);
          shrub(d * w * 0.374, 0, -0.18, 0.19);
        }
        for (let i = 0; i < 3; i++)
          box(i % 2 ? 0xc39366 : cream, x, 0.03 + i * 0.046, -0.1 - i * 0.14, 2 * r, 0.06, 0.148);
        panel(x, 1.12, -0.13, 0.59, 0.37, '42', '#124b57', '#ffe19a');
        continue;
      }
      box(glass[j]!, x, 0.468, -0.583, w * 0.82, 0.92, 0.08);
      for (const d of [-1, 1]) {
        box(cream, x + d * w * 0.39, 0.46, -0.513, 0.05, 0.9, 0.08);
        box(walnut, x + d * w * 0.16, 0.4, -0.52, 0.033, 0.8, 0.052);
      }
      if (j === 0 || j === 4) {
        shopAwning(x, 0.89, -0.34, w * 0.91, j ? 0xd66d48 : 0x167566);
        for (const d of [-1, 1]) shutter(x + d * w * 0.291, 0.36, -0.469, w * 0.15, 0.64, j ? walnut : teal);
        if (j === 0) stools(x, -0.155);
        else {
          // Baguettes on the bakery counter.
          box(0xa25c32, x, 0.168, -0.255, w * 0.64, 0.336, 0.25);
          box(cream, x, 0.344, -0.246, w * 0.67, 0.043, 0.28);
          for (let i = -2; i <= 2; i++) orb(0xe9962b, x + i * w * 0.103, 0.413, -0.245, 0.068, 0.065, 0.127);
        }
      } else if (j === 1) {
        panel(x, 0.875, -0.223, w * 0.85, 0.32, 'CÀ PHÊ VỢT', '#80301d', '#ffedba');
        for (const d of [-1, 1]) {
          const lamp = x + d * w * 0.267;
          rod(ink, [lamp, 0.93, -0.36], [lamp, 0.51, -0.36], 0.012);
          drum(0xffbf51, lamp, 0.515, -0.36, 0.096, 0.106, 0.04);
        }
        stools(x, -0.17);
      } else {
        // An open bookshop with stacked spines under a little fascia.
        panel(x, 0.9, -0.24, w * 0.56, 0.286, 'SÁCH', '#194c41');
        const spines = [0xe6ab48, 0xe58b61, 0xffedc2, 0x4ba297, 0xb8432e];
        for (let row = 0; row < 2; row++) {
          const y = 0.09 + row * 0.265;
          box(walnut, x, y, -0.32, w * 0.68, 0.058, 0.286);
          for (let i = -5; i <= 5; i++) {
            const h = 0.138 + ((i + 5 + row) % 4) * 0.026;
            box(spines[(i + 5 + row * 2) % 5]!, x + i * w * 0.056, y + h / 2 + 0.03, -0.296, w * 0.05, h, 0.132);
          }
        }
      }
    }

    // The repeated concrete frame ties the apartment together. Each tenant
    // has a different window treatment, railing, plants and depth.
    for (let floor = 0; floor < 3; floor++) {
      const y = 1.09 + floor * 0.94;
      for (let j = 0; j < 5; j++) {
        const x = (j - 2) * w;
        const style = (j + floor * 2) % 5;
        const front = style % 2 ? -0.34 : -0.22;
        box(cream, x, y, (front - 1.07) / 2, w, 0.096, 1.07 + front);
        box(walls[style]!, x, y + 0.49, -0.955, w, 0.91, 0.2);
        box(cream, x - w / 2, y + 0.47, -0.62, 0.09, 0.94, 0.78);
        box(glass[style]!, x, y + 0.46, -0.817, w * 0.69, 0.802, 0.1);
        for (const d of [-1, 1]) {
          if (style === 1 || style === 3)
            shutter(x + d * w * 0.264, y + 0.51, -0.748, w * 0.185, 0.62, style === 1 ? teal : walnut);
          else box(cream, x + d * w * 0.15, y + 0.46, -0.746, 0.036, 0.8, 0.047);
        }
        if (style === 1 || style === 4) {
          box(style === 1 ? 0xb25635 : teal, x, y + 0.175, front, w * 0.95, 0.25, 0.066);
          box(cream, x, y + 0.318, front, w, 0.048, 0.104);
        } else rail(x, y + 0.05, front, w, 0x374e48);
        shrub(x + (style % 2 ? -1 : 1) * w * 0.31, y + 0.05, front - 0.157, 0.245, style % 2 === 0);
        if (style === 0 || style === 3)
          k.prop('PaperFlowers', x - w * 0.22, front + 0.04, 1.41, j, y + 0.317);
        if (style === 2) shopAwning(x, y + 0.789, -0.522, w * 0.85, 0xc56a3a);
        if (floor === 2 && j === 2)
          panel(x + 0.09 * w, y + 0.255, front + 0.13, w * 0.63, 0.295, 'GÁC NHỎ', '#21495b');
      }
    }
    box(cream, width / 2, 1.955, -0.62, 0.09, 3.91, 0.78);
    box(cream, 0, 3.94, -0.96, width + 0.15, 0.12, 1.68);
    // Rooftop shade trellis, recessed terrace and water tank visible in portrait.
    box(0x9b654e, 0, 4.01, -0.97, width - 0.18, 0.045, 1.43);
    rail(0, 4.02, -0.196, width - 0.14, teal);
    for (let i = 0; i < 9; i++)
      box(walnut, -w * 1.94 + (i * w) / 6, 4.36, -0.9, 0.068, 0.059, 1.18);
    for (const z of [-0.38, -1.41]) {
      box(walnut, -w * 1.27, 4.306, z, w * 1.47, 0.075, 0.072);
      for (const a of [-1.9, -0.64]) box(walnut, w * a, 4.16, z, 0.069, 0.32, 0.069);
    }
    for (const a of [0.1, 0.48, 1.11, 2.05]) shrub(w * a, 4.036, -0.49, 0.26, a < 1);
    drum(0x99afb5, w * 1.61, 4.294, -1.07, 0.33, 0.52, 0.319, 16);
    for (const y of [4.09, 4.3, 4.54]) drum(0x516971, w * 1.61, y, -1.07, 0.34, 0.036, 0.34, 16);
    flag(-w - 0.27, 1.41, -0.346, 0.88);
    steamOrigins.push(new THREE.Vector3(-w, 0.48, edge - 0.17));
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
      k.prop('Postbox', x, -0.13, 1, -d * 0.17);
    }
  }

  function lantern(x: number, y: number, z: number, r: number, c: number) {
    const honey = c === gold || c === 0xff8e0d || c === 0xffa115;
    k.prop(honey ? 'SilkHoney' : 'SilkRed', x, z, r, x, y);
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
      for (const d of [-1, 1]) {
        const post = x + d * 0.686;
        rod(ink, [post, 0, -1.64], [post, 1.287, -1.64], 0.027);
        rod(ink, [post, 1.182, -1.64], [post, 1.056, -0.894], 0.016);
      }
      k.prop(j % 2 ? 'JadeCanvas' : 'ChilliCanvas', x, 0, 1);
      rod(ink, [x - 0.71, 1.056, -0.894], [x + 0.71, 1.056, -0.894], 0.023);
      const baskets = ['DragonfruitFar', 'MelonsFar', 'MangoesFar', 'OrangesFar'];
      for (let a = -1; a <= 1; a++)
        k.prop(baskets[(a + j + 1) % baskets.length]!, x + a * 0.493, -0.585, 1, j * 0.45);

    } else if (theme === 'cafe') {
      stools(x, -0.724);
      drum(ink, x, 0.588, -1.21, 0.025, 1.175);
      k.prop(j % 2 ? 'CafeSaffron' : 'CafeTeal', x, -1.21, 1, j * 0.64);
      shrub(x - 0.512, 0, -1.866, 0.34);
    } else if (theme === 'downtown') {
      box(0x826456, x, 0.123, -1.256, 1.556, 0.239, 1.19);
      box(0x688633, x, 0.266, -1.256, 1.464, 0.062, 1.112);
      k.streetTree(x, -1.26, 2.18, j + 2);
      for (let a = -1; a <= 1; a++) box(0xb76e32, x, 0.256, -0.401 + 0.103 * a, 0.913, 0.061, 0.078);
      for (const d of [-1, 1]) box(ink, x + d * 0.344, 0.121, -0.401, 0.056, 0.24, 0.27);
    } else {
      const h = 1.674 + 0.47 * (j % 3);
      box(theme === 'sunset' ? 0xe39b5e : [0x7db5ad, 0xeeb864, 0xf2c795][j % 3]!, x, h / 2, -1.492, 1.573, h, 1.242);
      if (j % 3 === 1) {
        box(ivory, x, h, -1.452, 1.624, 0.105, 1.376);
        box(0xa3694e, x, h + 0.064, -1.446, 1.45, 0.038, 1.21);
        rail(x, h + 0.089, -0.84, 1.54);
        shrub(x + 0.39, h + 0.084, -1.155, 0.3, true);
        shrub(x - 0.34, h + 0.084, -1.25, 0.25);
      } else {
        tiledRoof(x, h + 0.259, -1.472, 1.645, 1.491, j % 3 ? 0x7a372a : 0xbd5530);
      }
      shutter(x, 0.583, -0.848, 1.082, 0.938, j % 2 ? 0x793d2f : teal);
      if (j % 3 === 2) {
        box(ivory, x, 1.413, -0.642, 1.571, 0.083, 0.59);
        rail(x, 1.452, -0.366, 1.53);
        for (const d of [-1, 1]) {
          shutter(x + d * 0.341, 1.93, -0.854, 0.469, 0.716, teal);
          shrub(x + d * 0.497, 1.455, -0.61, 0.219, d > 0);
        }
      }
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
        k.prop('Ixora', side + 0.48, z + t * 0.437, 0.91, t * 1.6, 0.11);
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
