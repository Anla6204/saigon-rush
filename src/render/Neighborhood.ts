import { StreetKit } from './StreetKit';

// Keep these surfaces in the same batch as the level's original architecture.
// The fixed junction is surrounded by a through street and a canal promenade.
export const QUAY_WIDTH = 1.18;
export const CANAL_WIDTH = 4.6;

export function addNeighborhood(k: StreetKit, width: number, depth: number, theme: string) {
  const box = k.box.bind(k),
    orb = k.orb.bind(k),
    rod = k.rod.bind(k);
  const east = width / 2 + QUAY_WIDTH,
    west = -width / 2 - 2.65;
  const north = -depth / 2 - 2.55,
    south = depth / 2 + 2.39;
  const rail = 0x28505a,
    pale = 0xe1d5b7,
    road = 0x45494f;
  const dusk = theme === 'sunset';
  k.origin(0, 0);

  // A second avenue, with a narrow service lane behind the shop roofs.
  box(road, west - 1.13, 0.003, 0, 2.26, 0.018, 82);
  for (const z of [north, south]) {
    box(road, (west + east - 1.18) / 2, 0.005, z + (z < 0 ? -1 : 1), east - west - 1.18, 0.017, 2);
    for (let x = west + 0.38; x < width / 2 - 0.4; x += 1.28)
      box(0xe7b657, x, 0.02, z + Math.sign(z), 0.66, 0.007, 0.047);
  }
  for (const dx of [0.1, 2.16]) box(pale, west - dx, 0.018, 0, 0.047, 0.008, 56);
  for (let i = -12; i <= 12; i++) {
    if (i !== -2) box(0xe5ac46, west - 1.13, 0.022, i * 1.2, 0.054, 0.008, 0.69);
  }
  for (let i = -3; i <= 3; i++) box(pale, west - 1.13 + i * 0.27, 0.023, -2.4, 0.132, 0.009, 0.72);

  function tree(x: number, z: number, h: number, seed: number) {
    const shade = seed % 2 ? 0x236041 : 0x235746;
    k.drum(0x704734, x, h * 0.35, z, 0.084, h * 0.7, 0.046, 7);
    for (const d of [-1, 1]) {
      rod(0x704734, [x, h * 0.36, z], [x + d * h * 0.16, h * 0.68, z + d * 0.18], 0.042);
      orb(shade, x + d * 0.18, h * 0.7, z + d * 0.12, h * 0.27, h * 0.25, h * 0.27);
    }
    orb(seed % 2 ? 0x4e8c41 : 0x3e8050, x, h * 0.88, z, h * 0.315, h * 0.235, h * 0.29);
    orb(0x78a64a, x + 0.118, h * 0.993, z - 0.063, h * 0.202, h * 0.149, h * 0.19);
  }

  // Continuous roofscape outside the main block. Ridge caps, vents and
  // roof tanks break up the row at the wider intro and victory zooms.
  function roof(x: number, z: number, i: number) {
    const h = 1.35 + (i % 4) * 0.26;
    const tile = [0x99503b, 0x487477, 0xab5835, 0x737e78, 0x8f4530][i % 5]!;
    box(i % 2 ? 0xd8ae73 : 0xb8c8b1, x, h / 2, z, 1.84, h, 1.69);
    for (const d of [-1, 1]) {
      box(tile, x, h + 0.18, z + d * 0.45, 1.92, 0.081, 0.981, d * 0.35);
      for (let j = -3; j <= 3; j++)
        box(0x744937, x + j * 0.259, h + 0.22, z + d * 0.45, 0.023, 0.023, 0.954, d * 0.35);
    }
    box(0x654335, x, h + 0.385, z, 1.976, 0.078, 0.083);
    if (i % 3 === 1) {
      k.drum(0x90adb4, x + 0.41, h + 0.59, z, 0.221, 0.426);
      for (const a of [-0.15, 0, 0.15]) k.drum(0x607882, x + 0.41, h + 0.59 + a, z, 0.23, 0.027);
    }
  }
  for (let i = -6; i <= 6; i++) {
    roof(west - 3.97, i * 1.96, i + 8);
    roof(east + CANAL_WIDTH + 3.22, i * 1.96, i + 9);
    if (i % 2 === 0) tree(west - 2.73, i * 1.96 + 0.22, 1.78, i);
  }
  for (let i = 0; i < Math.floor((east - west) / 1.97); i++) {
    const x = west + 1.01 + i * 1.97;
    roof(x, north - 3.34, i + 1);
    roof(x, south + 3.34, i + 2);
    if (i % 2 === 0) tree(x, north - 0.035, 1.46, i);
  }

  // Canal below street grade, with narrow bands of reflected light.
  const water = dusk ? 0x347679 : 0x267b80;
  box(water, east + CANAL_WIDTH / 2, -0.379, 0, CANAL_WIDTH + 0.012, 0.05, 100);
  for (let i = 0; i < 104; i++) {
    const x = east + 0.14 + ((i * 1.2325) % (CANAL_WIDTH - 0.28));
    const z = -12 + ((i * 2.853) % 24);
    box(
      i % 4 ? 0x449190 : dusk ? 0xf4c383 : 0x91cfbd,
      x,
      -0.348,
      z,
      0.025 + 0.013 * (i % 3),
      0.005,
      0.17 + 0.075 * (i % 6),
    );
  }
  const crossing = -depth * 0.34;
  for (const d of [1, -1]) {
    const x = d === 1 ? east : east + CANAL_WIDTH;
    box(0x73604f, x, -0.197, 0, 0.113, 0.399, 50);
    box(0xa99c83, x, 0.044, 0, 0.166, 0.103, 50);
    for (const y of [0.19, 0.46]) {
      for (const side of [-1, 1]) {
        const end = side * 20,
          start = crossing + side * 0.52;
        box(rail, x, y, (start + end) / 2, 0.043, 0.038, Math.abs(end - start));
      }
    }
    for (let i = -12; i <= 12; i++) {
      const z = i * 1.05;
      for (let j = 1; j < 5; j++)
        if (Math.abs(z + 0.21 * j - crossing) > 0.52) box(rail, x, 0.32, z + 0.21 * j, 0.021, 0.269, 0.021);
      if (Math.abs(z - crossing) < 0.52) continue;
      box(rail, x, 0.267, z, 0.078, 0.493, 0.078);
      box(0x55737a, x, 0.53, z, 0.106, 0.065, 0.106);
      box(0x756453, x + d * 0.064, -0.184, z, 0.146, 0.361, 0.16);
    }
    for (let j = -3; j <= 3; j++) {
      const z = j * 2.94 + (d === 1 ? 0 : 0.8);
      // Leave the planted flower beds and north corner traffic signal clear.
      if (Math.abs(z - crossing) < 1) continue;
      if (d === 1 && j !== 0 && Math.abs(z) < depth / 2 + 1.24) continue;
      const tx = x - d * (d === 1 ? 0.58 : 1.05);
      box(0x82745b, tx, 0.008, z, 0.58, 0.03, 0.68);
      tree(tx, z, d === 1 ? 1.44 : 2.18, j);
    }
  }

  // Small footbridge and its shadow reflected beneath the span.
  const cx = east + CANAL_WIDTH / 2;
  box(0x205d64, cx, -0.337, crossing - 0.12, CANAL_WIDTH, 0.01, 1.12);
  for (let j = -5; j <= 5; j++)
    box(j % 2 ? 0xb57b49 : 0xc98d56, cx, 0.104, crossing + j * 0.097, CANAL_WIDTH + 0.23, 0.106, 0.091);
  for (const d of [-1, 1]) {
    const z = crossing + 0.513 * d;
    box(0x693f30, cx, 0.085, z, CANAL_WIDTH + 0.31, 0.225, 0.067);
    box(0x96432a, cx, 0.564, z, CANAL_WIDTH + 0.32, 0.074, 0.078);
    for (let j = -4; j <= 4; j++) box(0x91402e, cx + j * 0.561, 0.35, z, 0.064, 0.44, 0.055);
  }
  // Floating patches of water hyacinth at the quay.
  for (let n = 0; n < 8; n++) {
    const x = east + (n % 2 ? 0.33 : CANAL_WIDTH - 0.36);
    for (let j = 0; j < 10; j++) {
      const z = n * 1.89 - 6.57 + Math.cos(j * 2.41) * 0.412;
      orb(j % 2 ? 0x488641 : 0x77a545, x + Math.sin(j * 2.41) * 0.18, -0.303, z, 0.126, 0.066, 0.129);
      if (j % 4 === 0) orb(0xb58ad6, x, -0.228, z, 0.057);
    }
  }
}
