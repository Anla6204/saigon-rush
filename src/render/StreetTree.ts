import * as THREE from 'three';

// Branches and folded leaf fans share one mesh per moving part.
export function streetTreeGeometry(seed: number, distant = false) {
  const positions: number[] = [], colors: number[] = [];
  const V = THREE.Vector3;
  function triangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: number) {
    positions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    const rgb = new THREE.Color(color).toArray();
    colors.push(...rgb, ...rgb, ...rgb);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    positions.length = colors.length = 0;
    return g;
  }
  function branch(...stations: [number, number, number, number][]) {
    let last: THREE.Vector3[] = [];
    for (const [x, y, z, r] of stations) {
      const row = Array.from({ length: 7 }, (_, j) => {
        const a = j * Math.PI * 2 / 7;
        return new V(x + r * Math.cos(a), y, z + r * Math.sin(a));
      });
      if (last.length) row.forEach((v, i) => {
        const j = (i + 1) % row.length;
        const bark = i % 3 === 0 ? 0x815439 : 0x644334;
        triangle(last[i]!, v, row[j]!, bark);
        triangle(last[i]!, row[j]!, last[j]!, bark);
      });
      last = row;
    }
  }
  branch([0,0,0,.14], [.014,.12,0,.089], [-.04,.52,.02,.068], [.02,.92,0,.048], [.105,1.32,0,.021]);
  const tips = Array.from({length: 6}, (_, i) => {
    const a = i * 2.4 + seed;
    const x = .31 * Math.cos(a), z = .29 * Math.sin(a);
    const y = .98 + i * .062;
    branch([-.026,.5 + i * .067,0,.042], [x*.61,y-.15,z*.52,.032], [x,y,z,.014]);
    return new V(x,y-1,z);
  });
  const trunk = finish();
  tips.push(new V(.09,.36,0), new V(-.08,.49,.035));
  const palette = [0x135745,0x1c7652,0x328552,0x519943,0x86ac43];
  tips.forEach((tip, i) => {
    for (let j = 0; j < 15; j += distant ? 2 : 1) {
      const a = j * 2.4 + i;
      const radial = new V(Math.cos(a),0,Math.sin(a));
      const side = new V(-radial.z,0,radial.x);
      const length = (.29 + .041 * Math.cos(4*a)) * (1 - j*.034);
      const edge = tip.clone().addScaledVector(radial, length*.56);
      edge.y += .015*j + .047;
      const peak = edge.clone();
      peak.y += .058;
      const end = tip.clone().addScaledVector(radial,length);
      end.y += .021*j - .105;
      const left = edge.clone().addScaledVector(side,-length*.39);
      const right = edge.clone().addScaledVector(side,length*.39);
      const tone = Math.floor((j + i*1.5)/7);
      triangle(tip, peak, left, palette[tone]!);
      triangle(peak, end, left, palette[tone]!);
      triangle(tip, right, peak, palette[tone+1]!);
      triangle(peak, right, end, palette[tone+1]!);
    }
  });
  return { trunk, foliage: finish() };
}
