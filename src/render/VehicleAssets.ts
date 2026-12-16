/**
 * SAIGON RUSH — Blender GLB Vehicle Asset Cache & Instantiation Factory
 * Loads our 5 verified Vietnam Blender GLBs ONCE, clones cleanly, swaps `VehiclePaint`
 * + brand-authentic Canvas door liveries, attaches colorblind roof emblems, direction chevrons,
 * and removable striped Vietnam canvas tarps for Mystery Vehicles.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ColorGroup, VehicleLength, VehicleType } from '../core';
import { COLOR_PALETTE } from './palette';

export interface VehicleRig {
  root: THREE.Group;
  model: THREE.Group;
  chassis: THREE.Object3D;
  wheels: THREE.Object3D[];
  steerPivots: THREE.Object3D[];
  wheelRadius: number;
  directionArrow: THREE.Mesh;
  colorblindBadge: THREE.Sprite;
  mysteryTarp: THREE.Group | null;
  highlightMeshes: THREE.MeshStandardMaterial[];
  baseEmissiveHex: number[];
}

const MODEL_PATHS: Record<VehicleType, string> = {
  motorbike: './assets/models/saigon_motorbike.glb',
  delivery_bike: './assets/models/saigon_delivery_bike.glb',
  taxi: './assets/models/saigon_taxi.glb',
  pickup_truck: './assets/models/saigon_pickup.glb',
  city_bus: './assets/models/saigon_bus.glb',
};

const WHEEL_RADII: Record<VehicleType, number> = {
  motorbike: 0.145,
  delivery_bike: 0.145,
  taxi: 0.153,
  pickup_truck: 0.165,
  city_bus: 0.185,
};

export class VehicleAssets {
  private templates = new Map<VehicleType, THREE.Group>();
  private liveryTextures = new Map<ColorGroup, THREE.CanvasTexture>();
  private badgeTextures = new Map<ColorGroup, THREE.CanvasTexture>();
  private arrowGeom: THREE.ShapeGeometry;
  private tarpStripeTex: THREE.CanvasTexture;
  private loaded = false;

  constructor() {
    // Crisp flat chevron arrow under vehicle nose so direction reads in 0.2s
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.20);
    shape.lineTo(0.16, -0.06);
    shape.lineTo(0.06, -0.06);
    shape.lineTo(0.06, -0.16);
    shape.lineTo(-0.06, -0.16);
    shape.lineTo(-0.06, -0.06);
    shape.lineTo(-0.16, -0.06);
    shape.closePath();
    this.arrowGeom = new THREE.ShapeGeometry(shape);
    this.arrowGeom.rotateX(Math.PI / 2);

    this.tarpStripeTex = this.createVietnamTarpTexture();
  }

  public async loadAll(): Promise<void> {
    if (this.loaded) return;
    const loader = new GLTFLoader();
    const entries = Object.entries(MODEL_PATHS) as Array<[VehicleType, string]>;
    await Promise.all(
      entries.map(async ([type, url]) => {
        const gltf = await loader.loadAsync(url);
        this.templates.set(type, gltf.scene);
      })
    );
    this.loaded = true;
  }

  /**
   * Generates authentic Vietnamese taxi door livery CanvasTexture per color group:
   * - `ivory` gets classic Vinasun-inspired red & green side stripes ("VINA SG / 38 27 27 27")!
   * - `cyan`, `emerald`, `amber`, `orange`, `ruby` get crisp white modern branding + hotline!
   */
  private getDoorLiveryTexture(color: ColorGroup): THREE.CanvasTexture {
    const cached = this.liveryTextures.get(color);
    if (cached) return cached;

    const vis = COLOR_PALETTE[color];
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 128);

    if (vis.isLightBody) {
      // Classic Saigon Vinasun-inspired red & emerald horizontal stripes on white body!
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(14, 92, 484, 14);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(14, 108, 484, 10);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 42px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(vis.brandTitle, 260, 56);
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText(vis.hotline, 260, 84);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(18, 96, 476, 8);
      ctx.fillStyle = vis.accentHex;
      ctx.fillRect(72, 108, 422, 5);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 42px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${vis.symbol} ${vis.brandTitle}`, 256, 56);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = 'bold 23px system-ui, sans-serif';
      ctx.fillText(vis.hotline, 256, 86);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false; // glTF UV convention!
    tex.needsUpdate = true;
    this.liveryTextures.set(color, tex);
    return tex;
  }

  /** Colorblind accessibility badge sprite showing crisp high-contrast symbol above roof. */
  private getBadgeTexture(color: ColorGroup): THREE.CanvasTexture {
    const cached = this.badgeTextures.get(color);
    if (cached) return cached;

    const vis = COLOR_PALETTE[color];
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fillStyle = vis.cssHex;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = vis.isLightBody || color === 'amber' ? '#0f172a' : '#ffffff';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(vis.symbol, 64, 67);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.badgeTextures.set(color, tex);
    return tex;
  }

  /** Authentic Vietnamese blue-and-orange striped canvas tarp (`bạt phủ sọc xanh cam`) for Mystery vehicles! */
  private createVietnamTarpTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const stripes = ['#1d4ed8', '#f97316', '#f8fafc', '#1d4ed8', '#f97316', '#f8fafc'];
    const sw = 256 / stripes.length;
    stripes.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i * sw, 0, sw + 1, 256);
    });
    // Subtle question mark emblem in center of tarp
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.arc(128, 128, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 128, 132);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public createVehicleInstance(
    vehicleId: string,
    type: VehicleType,
    color: ColorGroup,
    length: VehicleLength,
    isMysteryHidden: boolean,
    showColorblindBadge: boolean
  ): VehicleRig {
    const template = this.templates.get(type);
    if (!template) {
      throw new Error(`Vehicle model "${type}" not loaded yet.`);
    }

    const root = new THREE.Group();
    root.name = `Vehicle_${vehicleId}`;
    root.userData.vehicleId = vehicleId;

    const modelClone = template.clone(true);
    const vis = COLOR_PALETTE[color];
    const wheels: THREE.Object3D[] = [];
    const steerPivots: THREE.Object3D[] = [];
    let chassis: THREE.Object3D = modelClone;
    const highlightMeshes: THREE.MeshStandardMaterial[] = [];
    const baseEmissiveHex: number[] = [];

    modelClone.traverse((node) => {
      node.userData.vehicleId = vehicleId;
      if (node.name.startsWith('Wheel_')) {
        wheels.push(node);
      } else if (node.name.startsWith('SteerPivot_')) {
        steerPivots.push(node);
      } else if (node.name === 'ChassisGroup') {
        chassis = node;
      }

      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;

        const adaptMat = (m: THREE.Material): THREE.Material => {
          if (m instanceof THREE.MeshStandardMaterial) {
            if (m.name === 'VehiclePaint') {
              const cloned = m.clone();
              cloned.color.setHex(vis.hex);
              highlightMeshes.push(cloned);
              baseEmissiveHex.push(cloned.emissive.getHex());
              return cloned;
            }
            if (m.name === 'SaigonDoorLivery') {
              const cloned = m.clone();
              cloned.map = this.getDoorLiveryTexture(color);
              cloned.transparent = true;
              cloned.depthWrite = false;
              cloned.needsUpdate = true;
              return cloned;
            }
            if (m.name === 'BodyWhite') {
              const cloned = m.clone();
              highlightMeshes.push(cloned);
              baseEmissiveHex.push(cloned.emissive.getHex());
              return cloned;
            }
          }
          return m;
        };

        if (Array.isArray(node.material)) {
          node.material = node.material.map(adaptMat);
        } else if (node.material) {
          const original = node.material;
          node.material = adaptMat(original);
          if (!node.material.transparent) {
            node.userData.batchPart = node.material === original ? 'shared' : 'tint';
          }
        }
      }
    });

    // Keep the GLB off the scene graph until reveal. Neither its paint nor its
    // shadow or raycast targets should protrude through the animated cover.
    if (!isMysteryHidden) root.add(modelClone);

    // Subtle directional chevron right in front of nose (clear visual affordance of heading!)
    const arrowMat = new THREE.MeshBasicMaterial({
      color: vis.isLightBody ? 0xf8fafc : vis.hex,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    arrowMat.forceSinglePass = true;
    const directionArrow = new THREE.Mesh(this.arrowGeom, arrowMat);
    const noseOffsetZ = length === 3 ? 1.48 : length === 2 ? 0.92 : 0.48;
    directionArrow.position.set(0, 0.045, noseOffsetZ + 0.055);
    root.add(directionArrow);

    // Tight low-profile fallback tap collider (only used if pointer misses visible mesh!)
    const hitW = 0.78;
    const hitL = length * 0.84;
    const hitH = type === 'city_bus' ? 0.76 : 0.56;
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(hitW, hitH, hitL),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitBox.position.set(0, hitH / 2, 0);
    hitBox.userData.vehicleId = vehicleId;
    hitBox.userData.isTapCollider = true;
    hitBox.visible = false; // raycasting still works without drawing transparent boxes
    root.add(hitBox);

    // Optional Colorblind Accessibility Roof Symbol Sprite
    const badgeMat = new THREE.SpriteMaterial({
      map: this.getBadgeTexture(color),
      transparent: true,
      depthTest: false,
    });
    const colorblindBadge = new THREE.Sprite(badgeMat);
    colorblindBadge.scale.set(0.38, 0.38, 1);
    colorblindBadge.position.set(0, type === 'city_bus' ? 1.32 : 1.08, 0);
    colorblindBadge.visible = showColorblindBadge && !isMysteryHidden;
    root.add(colorblindBadge);

    // Optional Vietnam Striped Canvas Tarp for Mystery Vehicles (`mystery: true`)
    let mysteryTarp: THREE.Group | null = null;
    if (isMysteryHidden) {
      mysteryTarp = this.buildMysteryTarp(length, type);
      mysteryTarp.traverse((node) => { node.userData.vehicleId = vehicleId; });
      root.add(mysteryTarp);
      // Hide directional color leak while tarp is active (keep neutral warm chevron!)
      arrowMat.color.setHex(0xe2e8f0);
    }

    return {
      root,
      model: modelClone,
      chassis,
      wheels,
      steerPivots,
      wheelRadius: WHEEL_RADII[type],
      directionArrow,
      colorblindBadge,
      mysteryTarp,
      highlightMeshes,
      baseEmissiveHex,
    };
  }

  private buildMysteryTarp(length: VehicleLength, type: VehicleType): THREE.Group {
    const group = new THREE.Group();
    const w = type === 'motorbike' || type === 'delivery_bike' ? 0.68 : 0.92;
    const h = type === 'city_bus' ? 1.02 : 0.86;
    const l = length === 3 ? 2.68 : length === 2 ? 1.66 : 0.90;

    const geom = new THREE.BoxGeometry(w, h, l, 4, 2, 4);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Soft draped cloth taper toward top + subtle fabric sag
      const tTop = (vy + h / 2) / h;
      const taper = 1.0 - 0.14 * tTop;
      const drape = Math.sin(vz * 4.0) * 0.015 * (1.0 - tTop);
      pos.setXYZ(i, vx * taper + drape, vy + h / 2 + 0.08, vz * taper);
    }
    geom.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: this.tarpStripeTex,
      roughness: 0.78,
      metalness: 0.02,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return group;
  }

  public dispose(): void {
    for (const template of this.templates.values()) {
      template.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        node.geometry.dispose();
        for (const mat of Array.isArray(node.material) ? node.material : [node.material]) mat.dispose();
      });
    }
    this.templates.clear();
    this.arrowGeom.dispose();
    this.tarpStripeTex.dispose();
    for (const tex of this.liveryTextures.values()) tex.dispose();
    for (const tex of this.badgeTextures.values()) tex.dispose();
    this.liveryTextures.clear();
    this.badgeTextures.clear();
  }
}
