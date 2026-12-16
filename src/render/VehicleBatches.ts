import * as THREE from 'three';

// Camera renders layer 0. The picking ray sees both layers.
export const PICK_ONLY = 1;

// Each opaque GLB primitive has a unique geometry and a shared material, except
// paint and white panels, where each clone can override its colour and flash.
// Retain the source hierarchy for raycasts, steering and suspension.
export class VehicleBatches {
  private changedTransforms = new Set<THREE.InstancedMesh>();
  private changedColors = new Set<THREE.InstancedMesh>();
  private batches = new Map<THREE.BufferGeometry, THREE.InstancedMesh>();

  constructor(private scene: THREE.Scene) {}

  private collect = (node: THREE.Object3D) => {
    if (!(node instanceof THREE.Mesh) || !node.userData.batchPart) return;
    const painted = node.userData.batchPart === 'tint';
    // The stock PBR shader has no per-instance emissive channel. Let only
    // flashing panels draw individually until their highlight has finished.
    const flashing = painted && node.material.emissive.getHex() !== 0 && node.material.emissiveIntensity > 0;
    node.layers.set(flashing ? 0 : PICK_ONLY);
    if (flashing) return;
    let batch = this.batches.get(node.geometry);
    if (!batch || batch.count === batch.instanceMatrix.count) {
      const old = batch;
      const material = old?.material ?? (painted ? node.material.clone() : node.material);
      if (painted) material.color.setHex(0xffffff);
      batch = new THREE.InstancedMesh(node.geometry, material, old ? old.count * 2 : 16);
      batch.castShadow = batch.receiveShadow = true;
      batch.frustumCulled = false; // moving matrices, bounded board
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      batch.count = old?.count ?? 0;
      if (painted) {
        batch.setColorAt(0, node.material.color);
        batch.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      }
      if (old) {
        batch.instanceMatrix.array.set(old.instanceMatrix.array);
        if (old.instanceColor) batch.instanceColor!.array.set(old.instanceColor.array);
        this.scene.remove(old);
        old.dispose();
      }
      this.scene.add(batch);
      this.batches.set(node.geometry, batch);
    }
    const i = batch.count++;
    const matrices = batch.instanceMatrix.array;
    // Static wheels and parked cars need no new GPU upload when idle.
    for (let j = 0; j < 16; j++) {
      if (matrices[16 * i + j] !== Math.fround(node.matrixWorld.elements[j]!)) {
        batch.setMatrixAt(i, node.matrixWorld);
        this.changedTransforms.add(batch);
        break;
      }
    }
    if (painted) {
      const { r, g, b } = node.material.color;
      const colors = batch.instanceColor!.array;
      if (
        colors[i * 3] !== Math.fround(r) ||
        colors[i * 3 + 1] !== Math.fround(g) ||
        colors[i * 3 + 2] !== Math.fround(b)
      ) {
        batch.setColorAt(i, node.material.color);
        this.changedColors.add(batch);
      }
    }
  };

  sync(vehicles: THREE.Group) {
    for (const batch of this.batches.values()) batch.count = 0;
    vehicles.traverseVisible(this.collect);
    for (const batch of this.batches.values()) {
      batch.visible = batch.count > 0;
    }
    for (const batch of this.changedTransforms) batch.instanceMatrix.needsUpdate = true;
    for (const batch of this.changedColors) batch.instanceColor!.needsUpdate = true;
    this.changedTransforms.clear();
    this.changedColors.clear();
  }

  dispose() {
    for (const batch of this.batches.values()) {
      this.scene.remove(batch);
      if (batch.instanceColor) (batch.material as THREE.Material).dispose();
      batch.dispose();
    }
    this.batches.clear();
  }
}
