/**
 * SAIGON RUSH — Miniature Saigon Street Diorama & Authentic Static Obstacles Builder
 *
 * Strict Sightline Rule:
 *   - Camera looks from (0, +Y, +Z) toward (0, 0, 0).
 *   - Tall Vietnamese shophouses (nhà phố ống), trees, and power poles sit ONLY on the
 *     far edges (-Z North & -X West) so NOTHING ever occludes playable vehicles!
 *   - Foreground edges (+Z South & +X East) remain low: yellow-black curbs, crosswalks,
 *     and the painted 7-slot Holding Dock Bay along the South (+Z) avenue!
 */

import { CANAL_WIDTH, QUAY_WIDTH } from './Neighborhood';
import { streetTreeGeometry } from './StreetTree';
import { buildStreets } from './SaigonStreets';
import * as THREE from 'three';
import { LevelData, ObstacleData, ObstacleType } from '../core';
import { CELL_SIZE, LIGHTING_THEMES, gridCellToWorld } from './palette';

export interface DockSlotLayout {
  positions: THREE.Vector3[];
  slotMeshes: THREE.Mesh[];
  bayBorderMat: THREE.MeshStandardMaterial;
  dockZ: number;
  width: number;
  frontZ: number;
  perimeterMinX: number;
  perimeterMaxX: number;
  perimeterMinZ: number;
  perimeterMaxZ: number;
}

export interface BuiltDiorama {
  group: THREE.Group;
  dockLayout: DockSlotLayout;
  obstacleMap: Map<string, THREE.Object3D>;
  swayTrees: Array<{ crown: THREE.Object3D; phase: number }>;
  trafficLights: Array<{ red: THREE.MeshBasicMaterial; amber: THREE.MeshBasicMaterial; green: THREE.MeshBasicMaterial; offset: number }>;
  steamOrigins: THREE.Vector3[];
  dispose: () => void;
}

export class DioramaBuilder {
  public build(level: LevelData, editing=false): BuiltDiorama {
    const group = new THREE.Group();
    group.name = 'SaigonDiorama';

    const disposableGeoms: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];
    const disposableTexs: THREE.Texture[] = [];

    const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeoms.push(g);
      return g;
    };
    const trackM = <T extends THREE.Material>(m: T): T => {
      disposableMats.push(m);
      return m;
    };
    const trackT = <T extends THREE.Texture>(t: T): T => {
      disposableTexs.push(t);
      return t;
    };

    const theme = LIGHTING_THEMES[level.theme] ?? LIGHTING_THEMES.morning;
    const boardW = level.gridWidth * CELL_SIZE;
    const boardH = level.gridHeight * CELL_SIZE;
    const roadMargin = 1.35; // Perimeter ring road width so exiting vehicles drive around cleanly!
    const roadTotalW = boardW + roadMargin * 2;
    const roadTotalH = boardH + roadMargin * 2;

    const perimeterMinX = -boardW / 2 - roadMargin * 0.56;
    const perimeterMaxX = boardW / 2 + roadMargin * 0.56;
    const perimeterMinZ = -boardH / 2 - roadMargin * 0.56;
    const perimeterMaxZ = boardH / 2 + roadMargin * 0.56;

    // A continuous street on either bank, with the canal below pavement level.
    const bank = roadTotalW / 2 + QUAY_WIDTH;
    const sidewalkMat = trackM(new THREE.MeshStandardMaterial({ color: theme.sidewalkHex, roughness: 0.85 }));
    const ground = trackG(new THREE.BoxGeometry(256, 0.68, 128));
    for (const x of [bank - 128, bank + CANAL_WIDTH + 128]) {
      const sidewalk = new THREE.Mesh(ground, sidewalkMat);
      sidewalk.position.set(x, -0.325, 0);
      sidewalk.receiveShadow = true;
      group.add(sidewalk);
    }

    // 2. Asphalt Road Surface (top cleanly at Y = +0.036, clearly proud above sidewalk deck!)
    const asphaltMat = trackM(new THREE.MeshStandardMaterial({ color: theme.asphaltHex, roughness: 0.88 }));
    const road = new THREE.Mesh(trackG(new THREE.BoxGeometry(roadTotalW, 0.06, roadTotalH)), asphaltMat);
    road.position.set(0, 0.006, 0);
    road.receiveShadow = true;
    group.add(road);

    // Subtle Parking Grid Pad inside playable zone (top at Y = +0.046)
    const innerPadMat = trackM(
      new THREE.MeshStandardMaterial({ color: theme.asphaltHex + 0x0b0e14, roughness: 0.86 })
    );
    const innerPad = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(boardW + 0.12, 0.016, boardH + 0.12)),
      innerPadMat
    );
    innerPad.position.set(0, 0.038, 0);
    innerPad.receiveShadow = true;
    group.add(innerPad);

    // Crisp tiled lane markings inside the grid (InstancedMesh -> 1 draw call, Y = +0.049!)
    const tileGeom = trackG(new THREE.PlaneGeometry(CELL_SIZE - 0.08, CELL_SIZE - 0.08));
    tileGeom.rotateX(-Math.PI / 2);
    const tileMat = trackM(
      new THREE.MeshStandardMaterial({ color: theme.asphaltHex + 0x151922, roughness: 0.85 })
    );
    const tileInst = new THREE.InstancedMesh(tileGeom, tileMat, level.gridWidth * level.gridHeight);
    tileInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let gy = 0; gy < level.gridHeight; gy++) {
      for (let gx = 0; gx < level.gridWidth; gx++) {
        const p = gridCellToWorld(gx, gy, level.gridWidth, level.gridHeight);
        dummy.position.set(p.x, 0.049, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tileInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    tileInst.instanceMatrix.needsUpdate = true;
    group.add(tileInst);

    // 3. Saigon Zebra Crosswalks on Perimeter Avenue (InstancedMesh -> 1 draw call, Y = +0.043!)
    const stripeGeom = trackG(new THREE.BoxGeometry(0.18, 0.012, 0.65));
    const whitePaintMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 }));
    const stripeCount = 12;
    const crosswalkInst = new THREE.InstancedMesh(stripeGeom, whitePaintMat, stripeCount);
    crosswalkInst.receiveShadow = true;
    let cwIdx = 0;
    for (let i = -2; i <= 3; i++) {
      // North crosswalk
      dummy.position.set(i * 0.42 - 0.2, 0.043, perimeterMinZ);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      crosswalkInst.setMatrixAt(cwIdx++, dummy.matrix);
      // East crosswalk
      dummy.position.set(perimeterMaxX, 0.043, i * 0.42 - 0.2);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      crosswalkInst.setMatrixAt(cwIdx++, dummy.matrix);
    }
    crosswalkInst.instanceMatrix.needsUpdate = true;
    group.add(crosswalkInst);

    // 4. 7-SLOT HOLDING DOCK BAY (Painted Saigon Pickup Bay along foreground South +Z edge!)
    const dockZ = boardH / 2 + roadMargin + 0.85;
    const slotCount = level.dockCapacity;
    // Scale the bay with small grids so its end slots remain visible in portrait.
    const slotSpacing = Math.min(1.06, Math.max(0.68, (boardW + 0.25) / slotCount));
    const dockBayW = slotSpacing * slotCount + 0.24;

    const dockAsphalt = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(dockBayW, 0.06, 1.38)),
      trackM(new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.82 }))
    );
    dockAsphalt.position.set(0, 0.01, dockZ);
    dockAsphalt.receiveShadow = true;
    if(!editing) group.add(dockAsphalt);

    const bayBorderMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0x13867e,
        emissive: 0x005c58,
        emissiveIntensity: 0.35,
        roughness: 0.45,
      })
    );
    const borderFrame = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(dockBayW + 0.14, 0.04, 1.50)),
      bayBorderMat
    );
    borderFrame.position.set(0, 0.0, dockZ);
    borderFrame.receiveShadow = true;
    if(!editing) group.add(borderFrame);

    const dockPositions: THREE.Vector3[] = [];
    const slotMeshes: THREE.Mesh[] = [];
    const slotGeom = trackG(new THREE.BoxGeometry(slotSpacing - 0.12, 0.02, 1.08));
    for (let s = 0; s < slotCount; s++) {
      const sx = (s - (slotCount - 1) / 2) * slotSpacing;
      dockPositions.push(new THREE.Vector3(sx, 0.04, dockZ));
      const sMat = trackM(
        new THREE.MeshStandardMaterial({ color: 0x334657, roughness: 0.86 })
      );
      const slotMesh = new THREE.Mesh(slotGeom, sMat);
      slotMesh.position.set(sx, 0.042, dockZ);
      slotMesh.receiveShadow = true;
      if(!editing) group.add(slotMesh);
      slotMeshes.push(slotMesh);
    }

    const streets = buildStreets(level.theme, roadTotalW, roadTotalH, editing ? [] : dockPositions, slotSpacing);
    group.add(streets.root);
    const { steamOrigins } = streets;

    // 7. SWAYING TROPICAL TREES & WORKING SAIGON TRAFFIC LIGHTS ON CORNERS
    const swayTrees: Array<{ crown: THREE.Object3D; phase: number }> = [];
    const treeSpots: Array<[number, number]> = [
      [-roadTotalW / 2 - 0.45, -roadTotalH / 2 - 0.45],
      [roadTotalW / 2 + 0.55, -roadTotalH / 2 - 0.45],
      [-roadTotalW / 2 - 0.55, roadTotalH / 2 + 0.35],
    ];
    treeSpots.forEach(([tx, tz], ti) => {
      const { tree, crown } = this.buildTropicalTree(ti, trackG, trackM);
      tree.position.set(tx, 0.03, tz);
      tree.rotation.y = ti * 2.25;
      tree.scale.setScalar(ti === 1 ? 0.93 : ti === 2 ? 0.87 : 1);
      group.add(tree);
      swayTrees.push({ crown, phase: ti * 1.9 });
    });

    const trafficLights: BuiltDiorama['trafficLights'] = [];
    const tl1 = this.buildTrafficLight(trackG, trackM, 0);
    tl1.obj.position.set(roadTotalW / 2 + 0.25, 0.03, -roadTotalH / 2 - 0.25);
    tl1.obj.rotation.y = -Math.PI / 4;
    group.add(tl1.obj);
    trafficLights.push(tl1.signals);

    const tl2 = this.buildTrafficLight(trackG, trackM, 3.5);
    tl2.obj.position.set(-roadTotalW / 2 - 0.25, 0.03, roadTotalH / 2 + 0.15);
    tl2.obj.rotation.y = Math.PI * 0.75;
    group.add(tl2.obj);
    trafficLights.push(tl2.signals);

    // 8. SAIGON STATIC OBSTACLES ON THE PLAYABLE GRID
    const obstacleMap = new Map<string, THREE.Object3D>();
    for (const obs of level.obstacles) {
      const obsObj = this.buildSaigonObstacle(obs, trackG, trackM, trackT);
      const pos = gridCellToWorld(obs.x, obs.y, level.gridWidth, level.gridHeight);
      obsObj.position.set(pos.x, 0.035, pos.z);
      group.add(obsObj);
      obstacleMap.set(obs.id, obsObj);
    }

    return {
      group,
      dockLayout: {
        positions: dockPositions,
        slotMeshes,
        bayBorderMat,
        dockZ,
        width: borderFrame.geometry.parameters.width,
        frontZ: dockZ + borderFrame.geometry.parameters.depth / 2,
        perimeterMinX,
        perimeterMaxX,
        perimeterMinZ,
        perimeterMaxZ,
      },
      obstacleMap,
      swayTrees,
      trafficLights,
      steamOrigins,
      dispose: () => {
        tileInst.dispose();
        crosswalkInst.dispose();
        streets.dispose();
        disposableGeoms.forEach((g) => g.dispose());
        disposableMats.forEach((m) => m.dispose());
        disposableTexs.forEach((t) => t.dispose());
      },
    };
  }

  private buildTropicalTree(
    seed: number,
    trackG: <T extends THREE.BufferGeometry>(g: T) => T,
    trackM: <T extends THREE.Material>(m: T) => T
  ): { tree: THREE.Group; crown: THREE.Object3D } {
    const tree = new THREE.Group();
    const geometry = streetTreeGeometry(seed);
    const material = trackM(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.9, side: THREE.DoubleSide,
    }));
    const trunk = new THREE.Mesh(trackG(geometry.trunk), material);
    trunk.castShadow = true;
    tree.add(trunk);
    const crown = new THREE.Mesh(trackG(geometry.foliage), material);
    crown.position.y = 1;
    crown.castShadow = true;
    tree.add(crown);
    return { tree, crown };
  }

  private buildTrafficLight(
    trackG: <T extends THREE.BufferGeometry>(g: T) => T,
    trackM: <T extends THREE.Material>(m: T) => T,
    offset: number
  ) {
    const obj = new THREE.Group();
    const poleMat = trackM(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 }));
    const pole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.04, 0.05, 1.55, 8)), poleMat);
    pole.position.y = 0.77;
    pole.castShadow = true;
    obj.add(pole);

    const box = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 0.46, 0.16)), poleMat);
    box.position.set(0, 1.48, 0);
    box.castShadow = true;
    obj.add(box);

    const lampGeom = trackG(new THREE.SphereGeometry(0.052, 8, 8));
    const red = trackM(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const amber = trackM(new THREE.MeshBasicMaterial({ color: 0x3f3f46 }));
    const green = trackM(new THREE.MeshBasicMaterial({ color: 0x3f3f46 }));

    const rMesh = new THREE.Mesh(lampGeom, red);
    rMesh.position.set(0, 1.61, 0.08);
    const aMesh = new THREE.Mesh(lampGeom, amber);
    aMesh.position.set(0, 1.48, 0.08);
    const gMesh = new THREE.Mesh(lampGeom, green);
    gMesh.position.set(0, 1.35, 0.08);
    obj.add(rMesh, aMesh, gMesh);

    return { obj, signals: { red, amber, green, offset } };
  }

  /**
   * Builds 6 visually distinct Saigon Street Static Obstacles (Rule A2.3) so players
   * NEVER confuse a fixed obstacle with an interactive playable vehicle!
   */
  private buildSaigonObstacle(
    obs: ObstacleData,
    trackG: <T extends THREE.BufferGeometry>(g: T) => T,
    trackM: <T extends THREE.Material>(m: T) => T,
    trackT: <T extends THREE.Texture>(t: T) => T
  ): THREE.Group {
    const g = new THREE.Group();
    g.name = `Obstacle_${obs.id}`;

    // Subtle striped concrete base mat clearly marking non-playable tile!
    const basePad = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(0.90, 0.03, 0.90)),
      trackM(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 }))
    );
    basePad.position.y = 0.015;
    basePad.receiveShadow = true;
    g.add(basePad);

    const type: ObstacleType = obs.type;

    if (type === 'banhmi_cart') {
      // Iconic Saigon Stainless-Steel Glass-Case Bánh Mì Pushcart (`Xe bánh mì Sài Gòn`)!
      const steelMat = trackM(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.78 }));
      const redMat = trackM(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
      const glassMat = trackM(new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.1, transparent: true, opacity: 0.55 }));
      const breadMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 }));

      // Lower steel cabinet
      const body = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.68, 0.42, 0.48)), steelMat);
      body.position.y = 0.28;
      body.castShadow = true;
      g.add(body);

      // Upper glass display case + golden mini baguettes inside!
      const caseBox = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.62, 0.34, 0.42)), glassMat);
      caseBox.position.y = 0.66;
      g.add(caseBox);

      for (let i = -1; i <= 1; i++) {
        const loaf = new THREE.Mesh(trackG(new THREE.CapsuleGeometry(0.045, 0.14, 4, 8)), breadMat);
        loaf.rotation.z = -0.28;
        loaf.position.set(i * 0.16, 0.64, 0.095);
        g.add(loaf);
      }

      // Red-yellow "BÁNH MÌ" canopy banner on top
      const bannerCanvas = document.createElement('canvas');
      bannerCanvas.width = 256;
      // The roof is seen almost from above on phones. Keep lettering on the fascia only.
      bannerCanvas.height = 192;
      const bctx = bannerCanvas.getContext('2d')!;
      bctx.fillStyle = '#b82e19';
      bctx.fillRect(0, 0, 256, 192);
      bctx.fillStyle = '#fff1bf';
      bctx.font = '900 42px "Be Vietnam Pro", sans-serif';
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText('BÁNH MÌ', 128, 35, 232);
      for (let i = 0; i < 8; i++) {
        bctx.fillStyle = i % 2 ? '#ffcf79' : '#fff1c4';
        bctx.fillRect(i * 32, 64, 32, 128);
      }
      bctx.translate(128, 128);
      bctx.rotate(-0.26);
      bctx.fillStyle = '#a33a17';
      bctx.beginPath();
      bctx.roundRect(-97, -39, 194, 78, 39);
      bctx.fill();
      bctx.fillStyle = '#ed8c1b';
      bctx.beginPath();
      bctx.roundRect(-87, -30, 174, 60, 30);
      bctx.fill();
      bctx.lineWidth = 11;
      bctx.lineCap = 'round';
      bctx.strokeStyle = '#fff3bd';
      for (const dx of [-44, 0, 44]) {
        bctx.beginPath();
        bctx.moveTo(dx - 7, -17);
        bctx.lineTo(dx + 7, 4);
        bctx.stroke();
      }
      const bTex = trackT(new THREE.CanvasTexture(bannerCanvas));
      bTex.colorSpace = THREE.SRGBColorSpace;
      bTex.anisotropy = 4;
      const canopy = trackG(new THREE.BoxGeometry(0.77, 0.155, 0.5));
      const uv = canopy.getAttribute('uv');
      const normal = canopy.getAttribute('normal');
      for (let i = 0; i < uv.count; i++) {
        const top = normal.getY(i) > 0;
        uv.setY(i, top ? (1 + uv.getY(i) * 2) / 3 : uv.getY(i) / 3);
      }
      const roof = new THREE.Mesh(
        canopy,
        trackM(new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.4 }))
      );
      roof.position.y = 0.88;
      roof.castShadow = true;
      g.add(roof);

      // Pushcart side wheels
      const wheelMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }));
      const wGeom = trackG(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12));
      wGeom.rotateZ(Math.PI / 2);
      for (const sx of [-0.36, 0.36]) {
        const w = new THREE.Mesh(wGeom, wheelMat);
        w.position.set(sx, 0.11, 0);
        g.add(w);
      }
      // Small red accent stool next to cart
      const accent = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.09, 0.13, 8)), redMat);
      accent.position.set(0.32, 0.08, 0.32);
      g.add(accent);
    } else if (type === 'barrier' || type === 'roadwork') {
      // Saigon Construction Barrier / Lô Cốt with yellow-black hazard stripes + traffic cones!
      const hazCanvas = document.createElement('canvas');
      hazCanvas.width = 256;
      hazCanvas.height = 64;
      const hctx = hazCanvas.getContext('2d')!;
      hctx.fillStyle = '#facc15';
      hctx.fillRect(0, 0, 256, 64);
      hctx.fillStyle = '#18181b';
      for (let i = -2; i < 10; i++) {
        hctx.beginPath();
        hctx.moveTo(i * 36, 0);
        hctx.lineTo(i * 36 + 18, 0);
        hctx.lineTo(i * 36 - 4, 64);
        hctx.lineTo(i * 36 - 22, 64);
        hctx.closePath();
        hctx.fill();
      }
      const hazTex = trackT(new THREE.CanvasTexture(hazCanvas));
      hazTex.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(0.80, 0.24, 0.12)),
        trackM(new THREE.MeshStandardMaterial({ map: hazTex, roughness: 0.5 }))
      );
      board.position.y = 0.44;
      board.castShadow = true;
      g.add(board);

      const legMat = trackM(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
      for (const lx of [-0.30, 0.30]) {
        const leg = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.07, 0.54, 0.24)), legMat);
        leg.position.set(lx, 0.27, 0);
        leg.castShadow = true;
        g.add(leg);
      }

      if (type === 'roadwork') {
        const coneMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
        const cone = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.12, 0.34, 10)), coneMat);
        cone.position.set(0.28, 0.19, 0.26);
        cone.castShadow = true;
        g.add(cone);
      }
    } else if (type === 'planter') {
      // Saigon Urban Concrete Tree/Shrub Planter (`bồn cây xanh`)
      const pot = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(0.76, 0.30, 0.76)),
        trackM(new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 }))
      );
      pot.position.y = 0.17;
      pot.castShadow = true;
      g.add(pot);

      const bushMat = trackM(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 }));
      const bush = new THREE.Mesh(trackG(new THREE.IcosahedronGeometry(0.32, 1)), bushMat);
      bush.position.y = 0.50;
      bush.scale.set(1.1, 0.85, 1.1);
      bush.castShadow = true;
      g.add(bush);
    } else if (type === 'divider') {
      // Concrete Median Road Divider (`dải phân cách`) with red-white painted blocks
      const body = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(0.78, 0.38, 0.34)),
        trackM(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 }))
      );
      body.position.y = 0.21;
      body.castShadow = true;
      g.add(body);
      const stripe = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(0.32, 0.39, 0.36)),
        trackM(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 }))
      );
      stripe.position.y = 0.21;
      g.add(stripe);
    } else {
      // Cluster of Orange Reflective Traffic Cones (`cọc tiêu giao thông`)
      const coneMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 }));
      const bandMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
      for (const [cx, cz] of [
        [-0.20, -0.16],
        [0.20, -0.14],
        [0.0, 0.20],
      ]) {
        const cone = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.12, 0.36, 10)), coneMat);
        cone.position.set(cx!, 0.20, cz!);
        cone.castShadow = true;
        g.add(cone);
        const band = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.065, 0.082, 0.06, 10)), bandMat);
        band.position.set(cx!, 0.24, cz!);
        g.add(band);
      }
    }

    return g;
  }
}
