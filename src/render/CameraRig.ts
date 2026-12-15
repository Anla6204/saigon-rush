/**
 * SAIGON RUSH — Responsive 3/4 Orthographic Camera Rig
 * Frames the playable grid inside the HUD across Mobile Portrait (9:16) & Desktop (16:9).
 * Supports purposeful motion beats: smooth intro settle, subtle combo impulse (zero in Reduced Motion),
 * and gentle celebratory pull-back on Victory.
 */

import * as THREE from 'three';
import gsap from 'gsap';
import type { DockSlotLayout } from './DioramaBuilder';
import { CELL_SIZE } from './palette';

export class CameraRig {
  public readonly camera: THREE.OrthographicCamera;
  private baseTarget = new THREE.Vector3(0, 0.25, 0.55);
  private basePosition = new THREE.Vector3(0, 13.8, 12.5);
  private baseFrustumSize = 11;
  private zoomFactor = 1.0;
  private impulseOffset = new THREE.Vector3();
  private reducedMotion = false;
  private activeTween: gsap.core.Tween | null = null;

  constructor(width: number, height: number) {
    const aspect = Math.max(1, width) / Math.max(1, height);
    this.camera = new THREE.OrthographicCamera(
      (-this.baseFrustumSize * aspect) / 2,
      (this.baseFrustumSize * aspect) / 2,
      this.baseFrustumSize / 2,
      -this.baseFrustumSize / 2,
      0.1,
      120,
    );
    this.camera.position.copy(this.basePosition);
    this.camera.lookAt(this.baseTarget);
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.impulseOffset.set(0, 0, 0);
    }
  }

  /** Include the whole pickup bay and keep its corners out from under the HUD. */
  public fitLevel(
    gridH: number,
    dock: Pick<DockSlotLayout, 'width' | 'frontZ' | 'perimeterMaxX'>,
    viewportW: number,
    viewportH: number,
    animateIntro = true,
  ): void {
    const height = Math.max(1, viewportH);
    const aspect = Math.max(1, viewportW) / height;
    const portrait = aspect < 0.85;
    const pitch = portrait ? 0.89 : 0.7;
    const sin = Math.sin(pitch);
    // Orthographic projection, in world units measured down the screen.
    const front = dock.frontZ * sin;
    const back = (-gridH * CELL_SIZE * sin) / 2 - (height <= 540 ? 2.12 : 2.76);
    const span = front - back;
    const minWidth = Math.max(2 * (dock.perimeterMaxX + 0.19), dock.width + 0.4);
    const sideControls = aspect >= 1.3 && viewportW >= 760;
    const safeBottom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom')) || 0;
    const footer = 82 + safeBottom;
    const fitAbove = span / Math.max(0.48, 1 - footer / height);
    // On wide screens the bay can sit alongside the lower-left controls.
    const gap = viewportW - 2 * 396;
    const fitBetween =
      sideControls && gap > 0 ? Math.max(span / (1 - 28 / height), (dock.width * height) / gap) : Infinity;
    const bottom = fitBetween < fitAbove ? 28 : footer;
    this.baseFrustumSize = Math.max(minWidth / aspect, Math.min(fitAbove, fitBetween));
    const target = (front + back + (bottom * this.baseFrustumSize) / height) / 2;
    this.baseTarget.set(0, 0, target / sin);
    this.basePosition.copy(this.baseTarget).add(new THREE.Vector3(0, 15 * Math.tan(pitch), 15));

    if (this.activeTween) {
      this.activeTween.kill();
      this.activeTween = null;
    }

    if (animateIntro && !this.reducedMotion) {
      this.zoomFactor = 1.14;
      this.applyProjection(viewportW, viewportH);
      const proxy = { z: this.zoomFactor };
      this.activeTween = gsap.to(proxy, {
        z: 1.0,
        duration: 0.72,
        ease: 'power3.out',
        onUpdate: () => {
          this.zoomFactor = proxy.z;
          this.applyProjection(viewportW, viewportH);
        },
      });
    } else {
      this.zoomFactor = 1.0;
      this.applyProjection(viewportW, viewportH);
    }
  }

  /** Keep the road between the map selector and the editor's parking strip. */
  public fitEditor(w: number, h: number, top: number, bottom: number) {
    this.activeTween?.kill();
    this.activeTween = null;
    this.impulseOffset.set(0, 0, 0);
    this.zoomFactor = 1;
    const pitch = 1.02,
      sin = Math.sin(pitch);
    const available = matchMedia('(max-height:550px) and (min-width:700px)').matches ? innerWidth - 440 : innerWidth;
    const scale = Math.min(
      available / (w * CELL_SIZE + 1.2),
      Math.max(100, bottom - top) / (h * CELL_SIZE * sin + 1.25),
    );
    // Leave more of the landmark in frame when portrait width limits the grid.
    const spare = Math.max(0, bottom - top - (h * CELL_SIZE * sin + 1.25) * scale);
    top += spare * 0.55;
    this.baseFrustumSize = innerHeight / scale;
    this.baseTarget.set(0, 0.05, (innerHeight - top - bottom) / (2 * scale * sin));
    this.basePosition.copy(this.baseTarget).add(new THREE.Vector3(0, 15 * Math.tan(pitch), 15));
    this.applyProjection(innerWidth, innerHeight);
    this.camera.updateMatrixWorld();
    const width = w * CELL_SIZE * scale,
      height = h * CELL_SIZE * scale * sin;
    return { width, height, left: (innerWidth - width) / 2, top: (top + bottom - height) / 2 };
  }

  public resize(viewportW: number, viewportH: number): void {
    this.applyProjection(viewportW, viewportH);
  }

  private applyProjection(viewportW: number, viewportH: number): void {
    const aspect = Math.max(1, viewportW) / Math.max(1, viewportH);
    const halfH = (this.baseFrustumSize * this.zoomFactor) / 2;
    const halfW = halfH * aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
    this.updatePose();
  }

  /** Subtle bounded impulse on Match-3 combo (never hides next action, 0 in Reduced Motion). */
  public triggerComboImpulse(strength = 0.08): void {
    if (this.reducedMotion) return;
    const s = Math.min(0.11, strength);
    this.impulseOffset.set((Math.random() - 0.5) * s, -s * 0.6, (Math.random() - 0.5) * s);
  }

  /** Gentle celebratory pull-back on Victory to admire the cleared Saigon intersection! */
  public triggerVictoryPullback(viewportW: number, viewportH: number): void {
    if (this.reducedMotion) return;
    if (this.activeTween) this.activeTween.kill();
    const proxy = { z: this.zoomFactor };
    this.activeTween = gsap.to(proxy, {
      z: 1.12,
      duration: 1.1,
      ease: 'power2.out',
      onUpdate: () => {
        this.zoomFactor = proxy.z;
        this.applyProjection(viewportW, viewportH);
      },
    });
  }

  public update(dt: number): void {
    if (this.impulseOffset.lengthSq() > 1e-6) {
      this.impulseOffset.multiplyScalar(Math.exp(-12 * dt));
      if (this.impulseOffset.lengthSq() < 1e-6) {
        this.impulseOffset.set(0, 0, 0);
      }
      this.updatePose();
    }
  }

  private updatePose(): void {
    this.camera.position.copy(this.basePosition).add(this.impulseOffset);
    this.camera.lookAt(this.baseTarget.clone().add(this.impulseOffset));
  }

  public dispose(): void {
    if (this.activeTween) {
      this.activeTween.kill();
      this.activeTween = null;
    }
  }
}
