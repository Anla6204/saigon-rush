/**
 * SAIGON RUSH — Lightweight Pooled Gameplay VFX Manager
 * Clean, purposeful visual feedback:
 *   - Expanding ring + sparkle burst on Match-3 clear
 *   - Red pulse shock ring on Blocked vehicle bump
 *   - Subtle dust/exhaust puff on vehicle launch
 *   - Rising warm steam wisps over Saigon sidewalk phở/cà phê stalls
 *   - Saigon celebratory confetti shower on Victory
 */

import * as THREE from 'three';

interface ActiveParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  life: number;
  gravity: number;
  startScale: number;
  endScale: number;
}

interface ActiveRing {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  maxScale: number;
}

export class VfxManager {
  private group = new THREE.Group();
  private particles: ActiveParticle[] = [];
  private rings: ActiveRing[] = [];
  private boxGeom = new THREE.BoxGeometry(0.11, 0.11, 0.03);
  private sphereGeom = new THREE.SphereGeometry(0.08, 8, 6);
  private ringGeom = new THREE.RingGeometry(0.28, 0.42, 24);
  private reducedMotion = false;

  constructor(scene: THREE.Scene) {
    this.ringGeom.rotateX(-Math.PI / 2);
    this.group.name = 'VfxLayer';
    scene.add(this.group);
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  public spawnRing(pos: THREE.Vector3, colorHex: number, maxScale = 1.9, life = 0.45): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeom, mat);
    mesh.position.set(pos.x, 0.05, pos.z);
    mesh.scale.setScalar(0.35);
    this.group.add(mesh);
    this.rings.push({ mesh, age: 0, life, maxScale });
  }

  public spawnLaunchPuff(pos: THREE.Vector3, backwardDir: THREE.Vector3): void {
    if (this.reducedMotion) return;
    const count = 4;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf1f5f9,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sphereGeom, mat);
      mesh.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.16, (Math.random() - 0.5) * 0.2));
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: backwardDir
          .clone()
          .multiplyScalar(0.6 + Math.random() * 0.7)
          .add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4)),
        rotVel: new THREE.Vector3(),
        age: 0,
        life: 0.36 + Math.random() * 0.18,
        gravity: -0.4,
        startScale: 0.6,
        endScale: 1.7,
      });
    }
  }

  public spawnMatchBurst(pos: THREE.Vector3, colorHex: number): void {
    this.spawnRing(pos, colorHex, 2.2, 0.5);
    const count = this.reducedMotion ? 6 : 16;
    const palette = [colorHex, 0xffe066, 0xffffff];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(this.boxGeom, mat);
      mesh.position.set(pos.x, 0.45, pos.z);
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 1.6 + Math.random() * 1.9;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 2.4 + Math.random() * 1.8, Math.sin(ang) * spd),
        rotVel: new THREE.Vector3(Math.random() * 7, Math.random() * 7, Math.random() * 7),
        age: 0,
        life: 0.62 + Math.random() * 0.25,
        gravity: 6.5,
        startScale: 1.0,
        endScale: 0.1,
      });
    }
  }

  public spawnVictoryConfetti(center: THREE.Vector3): void {
    const count = this.reducedMotion ? 16 : 48;
    const colors = [0x00b8b0, 0xf59e0b, 0x16a34a, 0xe11d48, 0xf97316, 0xffe066];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(this.boxGeom, mat);
      mesh.position.set(
        center.x + (Math.random() - 0.5) * 4.5,
        1.2 + Math.random() * 1.5,
        center.z + (Math.random() - 0.5) * 4.5
      );
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 3.0, 2.6 + Math.random() * 2.4, (Math.random() - 0.5) * 3.0),
        rotVel: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        age: 0,
        life: 1.5 + Math.random() * 0.8,
        gravity: 4.2,
        startScale: 1.2,
        endScale: 0.35,
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.age += dt;
      if (p.age >= p.life) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.setScalar(sc);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1.0 - t * t;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]!;
      r.age += dt;
      if (r.age >= r.life) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.life;
      const ease = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(0.35, r.maxScale, ease));
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }
  }

  public clear(): void {
    for (const p of this.particles) {
      this.group.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    for (const r of this.rings) {
      this.group.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.rings = [];
  }

  public dispose(): void {
    this.clear();
    this.boxGeom.dispose();
    this.sphereGeom.dispose();
    this.ringGeom.dispose();
  }
}
