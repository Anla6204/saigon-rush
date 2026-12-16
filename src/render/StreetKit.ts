import { streetTreeGeometry } from './StreetTree';
import * as THREE from 'three';

import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const marketModels = new Map<string, THREE.BufferGeometry>();

let mangoSeller: THREE.Group | undefined;

export async function loadMarketModels() {
  const loader = new GLTFLoader().setPath(import.meta.env.BASE_URL + 'assets/models/');
  const [{ scene }, seller] = await Promise.all([
    loader.loadAsync('market.glb'),
    loader.loadAsync('ben-thanh.glb'),
  ]);
  mangoSeller = seller.scene;
  mangoSeller.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.castShadow = node.receiveShadow = true;
      node.material.color.multiplyScalar(0.75);
    }
  });
  scene.traverse(node => {
    if (node instanceof THREE.Mesh) marketModels.set(node.name, node.geometry);
  });
}

type Point = [number, number, number];
const up = new THREE.Vector3(0, 1, 0);

// Bake solid scenery into one vertex-coloured mesh. Labels share one canvas
// atlas, so a railing or a basket of fruit never adds a draw call per part.
export class StreetKit {
  readonly root = new THREE.Group();
  private props: THREE.BufferGeometry[] = [];

  // This textured character belongs only at the east entrance to Bến Thành.
  seller(x: number, z: number) {
    if (!mangoSeller) return;
    const person = mangoSeller.clone();
    person.scale.setScalar(0.94);
    person.rotation.y = -Math.PI / 2 + 0.32;
    person.position.set(x, 0.47, z);
    person.applyMatrix4(this.section);
    this.root.add(person);
  }

  // Preserve Blender's smooth normals and vertex paint, batching every stall in one mesh.
  prop(name: string, x: number, z: number, scale: number, yaw = 0, y = 0) {
    const source = marketModels.get(name);
    if (!source) return;
    const part = source.clone();
    part.scale(scale, scale, scale).rotateY(yaw).translate(x, y, z).applyMatrix4(this.section);
    this.props.push(part);
  }

  private positions: number[] = [];
  private colors: number[] = [];
  private atlas = document.createElement('canvas');
  private ctx = this.atlas.getContext('2d')!;
  private signs: number[] = [];
  private uv: number[] = [];
  private cube = new THREE.BoxGeometry();
  private ball = new THREE.IcosahedronGeometry(1, 0);
  private section = new THREE.Matrix4();
  constructor() {
    this.atlas.width = 1024;
    this.atlas.height = 1024;
  }
  origin(x: number, z: number, yaw = 0) {
    this.section.makeRotationY(yaw).setPosition(x, 0.02, z);
  }
  streetTree(x: number, z: number, height: number, seed: number) {
    const { trunk, foliage } = streetTreeGeometry(seed, true);
    const scale = height / 1.55;
    foliage.translate(0, 1, 0);
    for (const part of [trunk, foliage]) {
      part.scale(scale, scale, scale).rotateY(seed * 1.7).translate(x, 0, z).applyMatrix4(this.section);
      const pos = part.getAttribute('position'), rgb = part.getAttribute('color');
      for (let i = 0; i < pos.count; i++) {
        this.positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        this.colors.push(rgb.getX(i), rgb.getY(i), rgb.getZ(i));
      }
      part.dispose();
    }
  }
  private add(g: THREE.BufferGeometry, c: number, pos: Point, size: Point, rot: THREE.Quaternion) {
    const m = new THREE.Matrix4()
      .compose(new THREE.Vector3(...pos), rot, new THREE.Vector3(...size))
      .premultiply(this.section);
    const v = new THREE.Vector3(),
      color = new THREE.Color(c);
    const a = g.getAttribute('position');
    for (let i = 0; i < (g.index?.count ?? a.count); i++) {
      v.fromBufferAttribute(a, g.index?.getX(i) ?? i).applyMatrix4(m);
      this.positions.push(v.x, v.y, v.z);
      this.colors.push(color.r, color.g, color.b);
    }
    if (g !== this.cube && g !== this.ball) g.dispose();
  }
  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, rz = 0) {
    this.add(this.cube, c, [x, y, z], [w, h, d], new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)));
  }
  orb(c: number, x: number, y: number, z: number, r: number, h = r, d = r) {
    this.add(this.ball, c, [x, y, z], [r, h, d], new THREE.Quaternion());
  }
  drum(c: number, x: number, y: number, z: number, r: number, h: number, top = r, n = 12, tilt = 0) {
    this.add(new THREE.CylinderGeometry(top, r, h, n), c, [x, y, z], [1, 1, 1], new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt));
  }
  rod(c: number, a: Point, b: Point, r: number) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b);
    const delta = end.clone().sub(start);
    this.add(
      new THREE.CylinderGeometry(r, r, delta.length(), r > 0.15 ? 32 : 6),
      c,
      start.lerp(end, 0.5).toArray(),
      [1, 1, 1],
      new THREE.Quaternion().setFromUnitVectors(up, delta.normalize()),
    );
  }
  // Semicircular moulding, or a solid recessed fanlight over the jambs.
  arc(c: number, x: number, y: number, z: number, r: number, thickness: number, depth: number) {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, r, 0, Math.PI, false);
    if (thickness < r) shape.absarc(0, 0, r - thickness, Math.PI, 0, true);
    shape.closePath();
    this.add(
      new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }),
      c,
      [x, y, z],
      [1, 1, 1],
      new THREE.Quaternion(),
    );
  }
  star(x: number, y: number, z: number, r: number) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        size = r * (i % 2 ? 0.45 : 1);
      if (i === 0) shape.moveTo(0, r);
      else shape.lineTo(Math.sin(a) * size, Math.cos(a) * size);
    }
    shape.closePath();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.57, 0, 0));
    this.add(
      new THREE.ExtrudeGeometry(shape, { depth: 0.064, bevelEnabled: false }),
      0xffbb1f,
      [x, y, z],
      [1, 1, 1],
      q,
    );
    this.add(
      new THREE.ExtrudeGeometry(shape, { depth: 0.075, bevelEnabled: false }),
      0xed3214,
      [x, y, z],
      [0.74, 0.74, 1],
      q,
    );
  }
  panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    text: string,
    bg: string,
    fg = '#fff4d1',
    tilt = 0.48,
  ) {
    const ctx = this.ctx,
      i = this.uv.length / 12;
    const ox = (i % 2) * 512,
      oy = Math.floor(i / 2) * 128;
    if (oy >= 1024) throw new Error('Street sign atlas full');
    ctx.save();
    ctx.translate(ox, oy);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = ctx.strokeStyle = fg;
    if (text === '★') {
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const r = j % 2 ? 16 : 42;
        ctx.lineTo(
          256 + (((Math.sin((j * Math.PI) / 5) * r * 512) / 128) * h) / w,
          64 - Math.cos((j * Math.PI) / 5) * r,
        );
      }
      ctx.fill();
    } else {
      ctx.lineWidth = 5;
      ctx.strokeRect(7, 7, 498, 114);
      ctx.font = '800 79px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // The atlas is 4:1. Compensate narrow plaques before mapping to the plane.
      ctx.translate(256, 68);
      const stretch = Math.min(4, Math.max(1, (4 * h) / w));
      ctx.scale(stretch, 1);
      ctx.fillText(text, 0, 0, 452 / stretch);
    }
    ctx.restore();
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      const p = new THREE.Vector3(
        x + (u - 0.5) * w,
        y + (v - 0.5) * h * Math.cos(tilt),
        z - (v - 0.5) * h * Math.sin(tilt),
      ).applyMatrix4(this.section);
      this.signs.push(p.x, p.y, p.z);
      this.uv.push((ox + 2 + 508 * u) / 1024, 1 - (oy + 2 + 124 * (1 - v)) / 1024);
    }
  }
  finish() {
    const solid = new THREE.BufferGeometry();
    solid.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    solid.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    solid.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const mesh = new THREE.Mesh(solid, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
    const props = this.props.length ? mergeGeometries(this.props) : null;
    this.props.length = 0;
    if (props) {
      const stalls = new THREE.Mesh(props, mat);
      stalls.castShadow = stalls.receiveShadow = true;
      this.root.add(stalls);
    }
    const map = new THREE.CanvasTexture(this.atlas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const labels = new THREE.BufferGeometry();
    labels.setAttribute('position', new THREE.Float32BufferAttribute(this.signs, 3));
    labels.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const ink = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
    this.root.add(new THREE.Mesh(labels, ink));
    this.cube.dispose();
    this.ball.dispose();
    return {
      root: this.root,
      dispose: () => {
        props?.dispose();
        solid.dispose();
        mat.dispose();
        map.dispose();
        labels.dispose();
        ink.dispose();
      },
    };
  }
}
