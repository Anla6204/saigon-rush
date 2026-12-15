import * as THREE from 'three';
import { ColorGroup, Direction, LightingTheme, VehicleLength } from '../core';

export interface ColorGroupVisual {
  id: ColorGroup;
  hex: number;
  cssHex: string;
  labelVi: string;
  brandTitle: string;
  hotline: string;
  /** High-contrast colorblind symbol (rendered on roof badge & UI dock pill). */
  symbol: string;
  /** Accent color for stripes/badges. */
  accentHex: string;
  isLightBody?: boolean;
}

export const COLOR_PALETTE: Record<ColorGroup, ColorGroupVisual> = {
  cyan: {
    id: 'cyan',
    hex: 0x00b8b0,
    cssHex: '#00b8b0',
    labelVi: 'Xanh Ngọc',
    brandTitle: 'XANH SG',
    hotline: '1900 8868',
    symbol: '◆',
    accentHex: '#ffe066',
  },
  emerald: {
    id: 'emerald',
    hex: 0x16a34a,
    cssHex: '#16a34a',
    labelVi: 'Xanh Lá',
    brandTitle: 'SAIGON GO',
    hotline: '1900 6868',
    symbol: '●',
    accentHex: '#fef08a',
  },
  amber: {
    id: 'amber',
    hex: 0xf59e0b,
    cssHex: '#f59e0b',
    labelVi: 'Vàng Nghệ',
    brandTitle: 'BE SAIGON',
    hotline: '1900 2345',
    symbol: '▲',
    accentHex: '#1e293b',
  },
  orange: {
    id: 'orange',
    hex: 0xf97316,
    cssHex: '#f97316',
    labelVi: 'Cam San Hô',
    brandTitle: 'SHIP SG',
    hotline: '1900 5588',
    symbol: '■',
    accentHex: '#ffffff',
  },
  ruby: {
    id: 'ruby',
    hex: 0xe11d48,
    cssHex: '#e11d48',
    labelVi: 'Đỏ Đô',
    brandTitle: 'CHO LON',
    hotline: '1900 3939',
    symbol: '★',
    accentHex: '#fde047',
  },
  ivory: {
    id: 'ivory',
    hex: 0xf1f5f9,
    cssHex: '#f1f5f9',
    labelVi: 'Trắng Sọc',
    brandTitle: 'VINA SG',
    hotline: '38 27 27 27',
    symbol: '✦',
    accentHex: '#dc2626',
    isLightBody: true,
  },
};

export interface ThemeLightingConfig {
  skyHex: number;
  fogHex: number;
  sunHex: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  asphaltHex: number;
  sidewalkHex: number;
  labelVi: string;
}

export const LIGHTING_THEMES: Record<LightingTheme, ThemeLightingConfig> = {
  morning: {
    skyHex: 0xdbeeff,
    fogHex: 0xdbeeff,
    sunHex: 0xfff5e0,
    sunIntensity: 2.2,
    sunPos: [8, 15, 7],
    hemiSkyHex: 0xf0f8ff,
    hemiGroundHex: 0x8a7d6c,
    hemiIntensity: 0.9,
    asphaltHex: 0x3b414c,
    sidewalkHex: 0xd9cbb8,
    labelVi: 'Buổi Sáng Trong Lành',
  },
  market: {
    skyHex: 0xe6f2ff,
    fogHex: 0xe6f2ff,
    sunHex: 0xfff8e6,
    sunIntensity: 2.35,
    sunPos: [10, 16, 6],
    hemiSkyHex: 0xffffff,
    hemiGroundHex: 0x91806d,
    hemiIntensity: 0.95,
    asphaltHex: 0x3f4550,
    sidewalkHex: 0xdfd0ba,
    labelVi: 'Nắng Chợ Sớm',
  },
  cafe: {
    skyHex: 0xeef2f7,
    fogHex: 0xeef2f7,
    sunHex: 0xffefd2,
    sunIntensity: 2.25,
    sunPos: [7, 17, 9],
    hemiSkyHex: 0xf6faff,
    hemiGroundHex: 0x867462,
    hemiIntensity: 0.9,
    asphaltHex: 0x383e48,
    sidewalkHex: 0xd4c3ae,
    labelVi: 'Trưa Phố Cà Phê',
  },
  downtown: {
    skyHex: 0xffe9cc,
    fogHex: 0xffe9cc,
    sunHex: 0xffd79c,
    sunIntensity: 2.4,
    sunPos: [12, 13, 6],
    hemiSkyHex: 0xfff1dc,
    hemiGroundHex: 0x7a6658,
    hemiIntensity: 0.85,
    asphaltHex: 0x343942,
    sidewalkHex: 0xcfc0ad,
    labelVi: 'Chiều Nắng Quận 1',
  },
  sunset: {
    skyHex: 0xfbc69b,
    fogHex: 0xf8be92,
    sunHex: 0xff9f59,
    sunIntensity: 2.55,
    sunPos: [14, 9.5, 5],
    hemiSkyHex: 0xffd4b3,
    hemiGroundHex: 0x61464d,
    hemiIntensity: 0.85,
    asphaltHex: 0x2f3340,
    sidewalkHex: 0xcab4a2,
    labelVi: 'Hoàng Hôn Giờ Tan Tầm',
  },
};

export const CELL_SIZE = 1.05;

/** Maps discrete grid `(gx, gy)` to world `(x, 0, z)` centered around `(0, 0, 0)`. */
export function gridCellToWorld(gx: number, gy: number, gridW: number, gridH: number): THREE.Vector3 {
  const x = (gx - (gridW - 1) / 2) * CELL_SIZE;
  const z = (gy - (gridH - 1) / 2) * CELL_SIZE;
  return new THREE.Vector3(x, 0, z);
}

/**
 * Computes exact world center for a vehicle anchored at tail `(x, y)` extending `length` cells
 * along `direction`.
 */
export function vehicleAnchorToWorldCenter(
  x: number,
  y: number,
  direction: Direction,
  length: VehicleLength,
  gridW: number,
  gridH: number
): THREE.Vector3 {
  const dx = direction === 'E' ? 1 : direction === 'W' ? -1 : 0;
  const dy = direction === 'S' ? 1 : direction === 'N' ? -1 : 0;
  const cx = x + (dx * (length - 1)) / 2;
  const cy = y + (dy * (length - 1)) / 2;
  return gridCellToWorld(cx, cy, gridW, gridH);
}

/**
 * Our Blender GLB models face `+Z` in Three.js after glTF Y-up export.
 *   S (+Z) -> yaw = 0
 *   N (-Z) -> yaw = Math.PI
 *   E (+X) -> yaw = Math.PI / 2
 *   W (-X) -> yaw = -Math.PI / 2
 */
export function directionToYaw(dir: Direction): number {
  switch (dir) {
    case 'S':
      return 0;
    case 'N':
      return Math.PI;
    case 'E':
      return Math.PI / 2;
    case 'W':
      return -Math.PI / 2;
  }
}

export function directionToWorldVector(dir: Direction): THREE.Vector3 {
  switch (dir) {
    case 'N':
      return new THREE.Vector3(0, 0, -1);
    case 'S':
      return new THREE.Vector3(0, 0, 1);
    case 'E':
      return new THREE.Vector3(1, 0, 0);
    case 'W':
      return new THREE.Vector3(-1, 0, 0);
  }
}
