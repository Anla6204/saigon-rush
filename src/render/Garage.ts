import * as THREE from 'three';
import type { LevelData, RuntimeGarage } from '../core';
import { gridCellToWorld, directionToYaw } from './palette';

// Local +Z points out of the gate. The roof counter always faces the player.
export function garageModel(g: RuntimeGarage, level: LevelData) {
  const root = new THREE.Group();
  root.position.copy(gridCellToWorld(g.x, g.y, level.gridWidth, level.gridHeight));
  root.position.y = 0.06;
  const shell = new THREE.Group();
  shell.rotation.y = directionToYaw(g.direction);
  root.add(shell);
  const count = g.remainingQueue.length;
  const trim = count ? 0xffbb30 : 0xa7b4b0;
  function box(w: number, h: number, d: number, x: number, y: number, z: number, color: number) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    shell.add(mesh);
  }
  box(0.96, 0.08, 0.94, 0, 0.04, 0, 0x4b5b60);
  box(0.86, 0.58, 0.74, 0, 0.35, -0.08, 0x125e64);
  box(0.7, 0.47, 0.05, 0, 0.32, 0.31, 0x172939);
  for (const side of [-1, 1]) {
    box(0.11, 0.61, 0.88, 0.41 * side, 0.33, 0, 0xffecc4);
    box(0.11, 0.14, 0.04, 0.41 * side, 0.16, 0.45, 0xdb553c);
    box(0.11, 0.12, 0.04, 0.41 * side, 0.4, 0.45, 0xdb553c);
  }
  if (!count) for (let i = 0; i < 6; i++) box(0.69, 0.064, 0.05, 0, 0.12 + i * 0.077, 0.35, 0x7c8f93);
  box(0.97, 0.09, 0.96, 0, 0.658, 0, trim);
  box(0.9, 0.05, 0.88, 0, 0.72, 0, 0x08444c);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#08444c';
  ctx.fillRect(0, 0, 192, 192);
  ctx.fillStyle = count ? '#ffda65' : '#d9e1de';
  ctx.textAlign = 'center';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('GARA', 96, 48);
  ctx.font = '900 126px sans-serif';
  ctx.fillStyle = 'white';
  ctx.fillText(String(count), 96, 167, 180);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.84), new THREE.MeshBasicMaterial({ map: tex }));
  sign.rotation.x = -Math.PI / 2;
  sign.position.y = 0.75;
  root.add(sign);
  if (count) {
    const arrow = new THREE.Shape();
    arrow.moveTo(-0.27, 0);
    arrow.lineTo(0.27, 0);
    arrow.lineTo(0, 0.24);
    arrow.closePath();
    const mesh = new THREE.Mesh(
      new THREE.ShapeGeometry(arrow),
      new THREE.MeshBasicMaterial({ color: 0xffce39, side: THREE.DoubleSide }),
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(0, 0.735, 0.43);
    shell.add(mesh);
  }
  return root;
}
export function clearGarages(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      obj.material.map?.dispose();
      obj.material.dispose();
    }
  });
  group.clear();
}
