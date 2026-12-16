/**
 * SAIGON RUSH — Main Three.js Scene & Expressive Vehicle Animation Director
 *
 * Bridges pure-TS `GameState` + `GameEvent[]` to rich 3D presentation:
 *   - Real road-following CatmullRom spline exit to 7-slot Holding Dock (NO teleport/sliding!)
 *   - Rolling wheels (`deltaDist / wheelRadius`), front-wheel steering into corners,
 *     chassis corner roll, anticipation squash, braking suspension pitch & settle!
 *   - Blocked vehicle bump + brake nose-dive + Saigon horn + exact blocker red pulse highlight
 *   - Match-3 rhythmic pop wave + sparkle burst + synchronized drive-away departure
 *   - Undo reverse drive/return animation (including re-spawning restored Match-3 trios!)
 *   - Solver Hint pulsing golden beacon (highlight only, never auto-executes)
 *   - Clean disposal on restart/level-switch (zero memory leaks!)
 */

import * as THREE from 'three';
import { VehicleBatches, PICK_ONLY } from './VehicleBatches';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import {
  ColorGroup,
  DockedVehicle,
  GameEvent,
  GameState,
  LevelData,
  RuntimeVehicle,
} from '../core';
import { AudioManager } from '../audio/AudioManager';
import { CameraRig } from './CameraRig';
import { BuiltDiorama, DioramaBuilder } from './DioramaBuilder';
import {
  COLOR_PALETTE,
  LIGHTING_THEMES,
  directionToWorldVector,
  directionToYaw,
  vehicleAnchorToWorldCenter,
} from './palette';
import { clearGarages, garageModel } from './Garage';
import { loadMarketModels } from './StreetKit';
import { VehicleAssets, VehicleRig } from './VehicleAssets';
import { VfxManager } from './VfxManager';

interface ManagedVehicle {
  id: string;
  data: RuntimeVehicle;
  rig: VehicleRig;
  idlePhase: number;
  isDriving: boolean;
  isInDock: boolean;
  entrance?: gsap.core.Timeline;
  activeTimelines: gsap.core.Timeline[];
}

interface DockArrival {
  ready: boolean;
  park: () => void;
}

const parkedScale = (length: number) => length === 3 ? 0.40 : length === 2 ? 0.56 : 0.80;

export class GameSceneController {
  // Drives run concurrently. Only the head may rearrange or enter the parking row.
  private arrivals: DockArrival[] = [];
  private dockComplete?: () => void;

  public afterDock(callback: () => void) {
    if (this.arrivals.length) this.dockComplete = callback;
    else callback();
  }

  private finishArrival() {
    this.arrivals.shift();
    const next = this.arrivals[0];
    if (next?.ready) next.park();
    if (!next) {
      const done = this.dockComplete;
      this.dockComplete = undefined;
      done?.();
    }
  }

  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cameraRig: CameraRig;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private envTex: THREE.Texture;

  private dioramaBuilder = new DioramaBuilder();
  private currentDiorama: BuiltDiorama | null = null;
  private vehicleAssets = new VehicleAssets();
  private vfx: VfxManager;
  private audio: AudioManager;

  private vehicleBatches: VehicleBatches;
  private vehicleLayer = new THREE.Group();
  private vehicles = new Map<string, ManagedVehicle>();
  private currentLevel: LevelData | null = null;
  private lastState: GameState | null = null;

  private hintBeacon: THREE.Group | null = null;
  private hoveredVehicleId: string | null = null;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private onVehicleTapCallback: ((vehicleId: string) => void) | null = null;

  private showColorblindBadges = false;
  private reducedMotion = false;
  private dockWarningActive = false;

  private clock = new THREE.Clock();
  private sceneVisible = true;
  private renderedFrames = 0;
  private readonly touchDevice = matchMedia('(pointer: coarse)').matches;
  private nextFrame = 0;
  private activeUntil = 0;

  public setSceneVisible(visible: boolean): void {
    this.sceneVisible = visible;
    this.nextFrame = 0;
    if (visible) this.activeUntil = performance.now() + 900;
  }

  private rafId: number | null = null;
  private steamTimer = 0;
  private inputLocked = false;

  // Pointer tracking to distinguish crisp tap from accidental drag
  private pointerDownPos = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, audio: AudioManager) {
    this.canvas = canvas;
    this.audio = audio;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.touchDevice ? 1.75 : 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;

    this.scene = new THREE.Scene();
    this.vehicleBatches = new VehicleBatches(this.scene);
    this.raycaster.layers.enable(PICK_ONLY);
    // The renderer has updated world matrices here, before visibility and shadow passes.
    this.scene.onBeforeRender = () => this.vehicleBatches.sync(this.vehicleLayer);
    this.scene.background = new THREE.Color(0xdbeeff);

    // Subtle studio reflection environment so glass, chrome, and toy clearcoat gleam cleanly
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.52;
    pmrem.dispose();

    this.cameraRig = new CameraRig(window.innerWidth, window.innerHeight);

    this.hemiLight = new THREE.HemisphereLight(0xf0f8ff, 0x8a7d6c, 0.9);
    this.scene.add(this.hemiLight);

    // Single shadow-casting DirectionalLight (mobile performance best practice!)
    this.sunLight = new THREE.DirectionalLight(0xfff5e0, 2.2);
    this.sunLight.position.set(8, 15, 7);
    this.sunLight.castShadow = true;
    const isMobile = window.innerWidth < 768;
    const shadowRes = isMobile ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 42;
    this.sunLight.shadow.camera.left = -10;
    this.sunLight.shadow.camera.right = 10;
    this.sunLight.shadow.camera.top = 10;
    this.sunLight.shadow.camera.bottom = -10;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);

    this.vehicleLayer.name = 'VehiclesLayer';
    this.scene.add(this.vehicleLayer);

    this.vfx = new VfxManager(this.scene);

    this.bindEvents();
    this.startLoop();
  }

  public async initAssets(): Promise<void> {
    await Promise.all([this.vehicleAssets.loadAll(), loadMarketModels()]);
  }

  public setOnVehicleTap(cb: (vehicleId: string) => void): void {
    this.onVehicleTapCallback = cb;
  }

  public setInputLocked(locked: boolean): void {
    this.inputLocked = locked;
  }

  public setColorblindBadges(enabled: boolean): void {
    this.showColorblindBadges = enabled;
    for (const mv of this.vehicles.values()) {
      mv.rig.colorblindBadge.visible = enabled && !mv.data.isMysteryHidden;
    }
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    this.cameraRig.setReducedMotion(enabled);
    this.vfx.setReducedMotion(enabled);
  }

  public getRenderStats(): { renderedFrames: number; calls: number; triangles: number; geometries: number; textures: number } {
    return {
      renderedFrames: this.renderedFrames,
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }

  /**
   * Projects a board vehicle's 3D world center into viewport pixel coordinates
   * (used for clean tutorial tooltip callout & automated Playwright click testing!).
   */
  public getVehicleScreenPosition(vehicleId: string): { x: number; y: number } | null {
    const mv = this.vehicles.get(vehicleId);
    if (!mv) return null;
    const worldPos = new THREE.Vector3();
    mv.rig.root.getWorldPosition(worldPos);
    worldPos.y += 0.32;
    worldPos.project(this.cameraRig.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + ((worldPos.x + 1) / 2) * rect.width,
      y: rect.top + ((-worldPos.y + 1) / 2) * rect.height,
    };
  }

  /** Rebuilds the diorama and all vehicles cleanly from a fresh LevelData + GameState. */
  private editing=false;
  private liveShadowsUntil = 0;
  private lastShadowTime = -Infinity;
  private garageLayer = new THREE.Group();
  private refreshGarages(state:GameState) {
    clearGarages(this.garageLayer);
    if (!this.currentLevel) return;
    for (const garage of state.garages) this.garageLayer.add(garageModel(garage,this.currentLevel));
  }

  public showEditor(level:LevelData,state:GameState,top:number,bottom:number){
    this.setInputLocked(true);
    const old=this.currentLevel;
    if(!this.editing || !old || old.theme!==level.theme || old.gridWidth!==level.gridWidth ||
      old.gridHeight!==level.gridHeight || JSON.stringify(old.garages)!==JSON.stringify(level.garages) || JSON.stringify(old.obstacles)!==JSON.stringify(level.obstacles)){
      this.loadLevelScene(level,state,false,true);
    }else if(old!==level){
      this.currentLevel=level;
      this.lastState=state;
      const retained = new Set(level.vehicles.filter(v => old.vehicles.includes(v)).map(v => v.id));
      // Moving a blocker in Lab can change another, otherwise unchanged, vehicle.
      for (const v of state.boardVehicles) {
        if (this.vehicles.get(v.id)?.data.isMysteryHidden !== v.isMysteryHidden) retained.delete(v.id);
      }
      for(const id of this.vehicles.keys())if(!retained.has(id))this.removeVehicleInstance(id);
      state.boardVehicles.forEach((v,i)=>{if(!retained.has(v.id))this.spawnBoardVehicle(v,i,false)});
    }
    return this.cameraRig.fitEditor(level.gridWidth,level.gridHeight,top,bottom);
  }

  public snapshotEditor(){
    if(this.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const shot=document.createElement('canvas');
    shot.width=this.canvas.width;shot.height=this.canvas.height;
    this.renderer.render(this.scene,this.cameraRig.camera);
    shot.getContext('2d')!.drawImage(this.canvas,0,0);
    return shot;
  }

  public loadLevelScene(level: LevelData, state: GameState, animateIntro = true,editing=false): void {
    this.editing=editing;
    this.liveShadowsUntil = this.clock.elapsedTime + 2;
    this.activeUntil = performance.now() + 1800;
    this.clearLevelObjects();
    this.currentLevel = level;
    this.lastState = state;
    this.dockWarningActive = false;

    // Apply per-level Saigon time-of-day lighting preset
    const theme = LIGHTING_THEMES[level.theme] ?? LIGHTING_THEMES.morning;
    this.scene.background = new THREE.Color(theme.skyHex);
    this.sunLight.color.setHex(theme.sunHex);
    this.sunLight.intensity = theme.sunIntensity;
    this.sunLight.position.set(...theme.sunPos);
    this.hemiLight.color.setHex(theme.hemiSkyHex);
    this.hemiLight.groundColor.setHex(theme.hemiGroundHex);
    this.hemiLight.intensity = theme.hemiIntensity;

    // Build Saigon miniature street diorama
    this.currentDiorama = this.dioramaBuilder.build(level,editing);
    this.scene.add(this.currentDiorama.group);
    this.scene.add(this.garageLayer);
    this.refreshGarages(state);

    // Fit orthographic camera cleanly to level grid + 7-slot dock
    this.cameraRig.fitLevel(
      level.gridHeight, this.currentDiorama.dockLayout, window.innerWidth, window.innerHeight, animateIntro
    );

    // Spawn all board vehicles with staggered spring pop-in!
    state.boardVehicles.forEach((v, idx) => {
      this.spawnBoardVehicle(v, idx, animateIntro);
    });

    // If loading a mid-game state (e.g., from Undo/Restore), also place any docked vehicles
    state.dock.forEach((d, slotIdx) => {
      this.spawnDockedVehicleImmediate(d, slotIdx);
    });
  }

  private spawnBoardVehicle(v: RuntimeVehicle, index: number, popIn: boolean): ManagedVehicle {
    if (!this.currentLevel) {
      throw new Error('No active level');
    }
    const rig = this.vehicleAssets.createVehicleInstance(
      v.id,
      v.type,
      v.color,
      v.length,
      v.isMysteryHidden,
      this.showColorblindBadges
    );
    const pos = vehicleAnchorToWorldCenter(
      v.x,
      v.y,
      v.direction,
      v.length,
      this.currentLevel.gridWidth,
      this.currentLevel.gridHeight
    );
    rig.root.position.set(pos.x, 0.052, pos.z);
    rig.root.rotation.y = directionToYaw(v.direction);
    this.vehicleLayer.add(rig.root);

    const managed: ManagedVehicle = {
      id: v.id,
      data: { ...v },
      rig,
      idlePhase: index * 1.37 + Math.random() * 2.0,
      isDriving: false,
      isInDock: false,
      activeTimelines: [],
    };
    this.vehicles.set(v.id, managed);

    if (popIn && !this.reducedMotion) {
      rig.root.scale.setScalar(0.01);
      const tl = gsap.timeline();
      tl.to(rig.root.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.42,
        delay: Math.min(index * 0.028, 0.35),
        ease: 'back.out(1.45)',
      });
      managed.activeTimelines.push(tl);
    }

    return managed;
  }

  private spawnDockedVehicleImmediate(d: DockedVehicle, slotIdx: number): void {
    if (!this.currentDiorama) return;
    const rt: RuntimeVehicle = {
      id: d.id,
      type: d.type,
      color: d.color,
      x: d.originX,
      y: d.originY,
      direction: d.originDirection,
      length: d.length,
      isMysteryHidden: false,
    };
    const rig = this.vehicleAssets.createVehicleInstance(
      d.id,
      d.type,
      d.color,
      d.length,
      false,
      this.showColorblindBadges
    );
    rig.directionArrow.visible = false;
    const dockScale = parkedScale(d.length);
    rig.root.scale.setScalar(dockScale);
    const slotPos = this.currentDiorama.dockLayout.positions[slotIdx]!;
    rig.root.position.set(slotPos.x, 0.055, slotPos.z);
    rig.root.rotation.y = 0; // parked neatly facing forward toward camera!
    this.vehicleLayer.add(rig.root);

    this.vehicles.set(d.id, {
      id: d.id,
      data: rt,
      rig,
      idlePhase: slotIdx * 1.1,
      isDriving: false,
      isInDock: true,
      activeTimelines: [],
    });
  }

  /** Consumes ordered domain `GameEvent[]` emitted synchronously by `GameEngine`. */
  public handleGameEvents(events: GameEvent[], nextState: GameState): void {
    this.liveShadowsUntil = this.clock.elapsedTime + 2;
    this.activeUntil = performance.now() + 1800;
    this.lastState = nextState;
    if (events.some(e=>e.type==='GARAGE_SPAWNED'||e.type==='UNDO_APPLIED')) this.refreshGarages(nextState);
    this.clearHintBeacon();

    for (const ev of events) {
      switch (ev.type) {
        case 'VEHICLE_BLOCKED':
          this.animateBlockedVehicle(ev.vehicleId, ev.blockerId, ev.blockerKind);
          break;
        case 'VEHICLE_EXITED': {
          // The first snapshot includes the trio. The final one has already closed its gap.
          const inserted = events.find(e => e.type === 'DOCK_UPDATED');
          const match = events.find(e => e.type === 'MATCH_CLEARED');
          this.animateVehicleExitToDock(ev.vehicle, ev.dockIndex, inserted?.dock ?? nextState.dock, () => {
            const finish = () => {
              this.updateDockWarningState(nextState.dock.length, nextState.dockCapacity);
              this.finishArrival();
            };
            if (match) {
              this.animateMatchClear(match.color, match.vehicles, match.comboCount, () => {
                this.rearrangeDockVisuals(nextState.dock, finish);
              });
            } else finish();
          });
          break;
        }
        case 'MYSTERY_REVEALED':
          ev.vehicleIds.forEach((id) => this.animateMysteryReveal(id));
          break;
        case 'GARAGE_SPAWNED': {
          const mv = this.spawnBoardVehicle(ev.vehicle, 0, false);
          if (!this.reducedMotion) {
            const pos=mv.rig.root.position;
            const delta=directionToWorldVector(ev.vehicle.direction);
            // Let the departing vehicle clear the opening first.
            const tl=gsap.timeline();
            tl.from(pos,{x:pos.x-delta.x*.78,z:pos.z-delta.z*.78,duration:.32,ease:'power2.out'},.16)
              .from(mv.rig.root.scale,{x:.05,y:.05,z:.05,duration:.32,ease:'power2.out'},.16);
            mv.entrance = tl;
            mv.activeTimelines.push(tl);
          }
          break;
        }
        case 'UNDO_APPLIED':
          this.animateUndoRestoration(ev.restoredState, ev.revertedVehicleId, ev.restoredMatchedVehicles);
          break;
        case 'LEVEL_WON':
          this.audio.playVictory();
          this.vfx.spawnVictoryConfetti(new THREE.Vector3(0, 0.5, 0));
          this.cameraRig.triggerVictoryPullback(window.innerWidth, window.innerHeight);
          break;
        case 'LEVEL_LOST':
          this.audio.playDefeat();
          this.pulseDockFailure();
          break;
      }
    }
  }

  /**
   * Rule A1.4 — Expressive Road-Following Exit Choreography:
   *   1. Anticipation squash (55ms) + exhaust puff + engine launch SFX
   *   2. Smooth CatmullRom spline path: straight along unobstructed ray -> curve smoothly onto
   *      perimeter avenue -> round perimeter corners -> turn cleanly into assigned Holding Dock slot!
   *   3. Every frame: wheel rolling (`Δdist / wheelRadius`), front wheel steering (`SteerPivot_*`),
   *      corner chassis roll, smooth scale adaptation into 1 dock slot, and braking suspension settle!
   */
  private animateVehicleExitToDock(
    vehicle: RuntimeVehicle, dockIndex: number, inserted: DockedVehicle[], parked: () => void
  ): void {
    const mv = this.vehicles.get(vehicle.id);
    if (!mv || !this.currentDiorama || !this.currentLevel) return;

    mv.entrance?.progress(1);
    mv.entrance = undefined;
    this.killVehicleTimelines(mv);
    mv.isDriving = true;
    mv.isInDock = true;
    mv.rig.directionArrow.visible = false;

    const layout = this.currentDiorama.dockLayout;
    const startPos = mv.rig.root.position.clone();
    const fwd = directionToWorldVector(vehicle.direction);
    const targetSlot = layout.positions[Math.min(dockIndex, layout.positions.length - 1)]!.clone();

    // Build realistic perimeter road waypoints so the vehicle NEVER cuts through the jam or teleports!
    const waypoints: THREE.Vector3[] = [startPos.clone()];

    // Step 1: Drive straight out along unobstructed ray to the perimeter ring road
    let exitEdge = startPos.clone();
    if (vehicle.direction === 'N') {
      exitEdge = new THREE.Vector3(startPos.x, 0.04, layout.perimeterMinZ);
      waypoints.push(exitEdge);
      // Choose shorter side (East or West perimeter) down toward South dock bay
      const goRight = startPos.x >= 0;
      const sideX = goRight ? layout.perimeterMaxX : layout.perimeterMinX;
      waypoints.push(new THREE.Vector3(sideX, 0.04, layout.perimeterMinZ));
      waypoints.push(new THREE.Vector3(sideX, 0.04, layout.perimeterMaxZ));
    } else if (vehicle.direction === 'E') {
      exitEdge = new THREE.Vector3(layout.perimeterMaxX, 0.04, startPos.z);
      waypoints.push(exitEdge);
      waypoints.push(new THREE.Vector3(layout.perimeterMaxX, 0.04, layout.perimeterMaxZ));
    } else if (vehicle.direction === 'W') {
      exitEdge = new THREE.Vector3(layout.perimeterMinX, 0.04, startPos.z);
      waypoints.push(exitEdge);
      waypoints.push(new THREE.Vector3(layout.perimeterMinX, 0.04, layout.perimeterMaxZ));
    } else {
      // Facing South ('S'): drives directly out into South avenue & curves cleanly into slot!
      exitEdge = new THREE.Vector3(startPos.x, 0.04, layout.perimeterMaxZ);
      waypoints.push(exitEdge);
    }

    // Approach point right in front of the dock slot on South avenue
    waypoints.push(new THREE.Vector3(targetSlot.x, 0.045, layout.perimeterMaxZ + 0.15));
    waypoints.push(new THREE.Vector3(targetSlot.x, 0.055, targetSlot.z));

    // Deduplicate near-identical consecutive points so CatmullRom tangent stays rock-solid
    const cleanPts: THREE.Vector3[] = [waypoints[0]!];
    for (let i = 1; i < waypoints.length; i++) {
      if (waypoints[i]!.distanceTo(cleanPts[cleanPts.length - 1]!) > 0.18) {
        cleanPts.push(waypoints[i]!);
      }
    }
    const curve = new THREE.CatmullRomCurve3(cleanPts, false, 'catmullrom', 0.35);
    const totalLen = Math.max(1.0, curve.getLength());
    const driveDuration = this.reducedMotion ? 0.25 : THREE.MathUtils.clamp(0.42 + totalLen * 0.048, 0.48, 0.88);
    const dockScale = parkedScale(vehicle.length);

    this.audio.playVehicleLaunch(vehicle.type);
    this.vfx.spawnLaunchPuff(startPos, fwd.clone().negate());

    const prevPos = startPos.clone();
    let prevYaw = mv.rig.root.rotation.y;
    const progress = { t: 0 };

    const road = gsap.timeline();
    const parking = gsap.timeline({ paused: true, onComplete: () => {
      mv.isDriving = false;
      mv.rig.steerPivots.forEach(sp => sp.rotation.y = 0);
      mv.rig.root.rotation.y = 0;
      gsap.to(mv.rig.chassis.rotation, { x: 0, z: 0, duration: 0.16, ease: 'power2.out' });
      if (!this.reducedMotion) {
        gsap.fromTo(mv.rig.chassis.position, { y: -0.025 },
          { y: 0, duration: 0.26, ease: 'elastic.out(1.1, 0.45)' });
      }
      this.audio.playDockSettle();
      parked();
    } });
    const arrival: DockArrival = {
      ready: false,
      park: () => {
        this.rearrangeDockVisuals(inserted);
        parking.play();
      },
    };
    this.arrivals.push(arrival);

    // Beat 1: Anticipation compression squash (`55ms`)
    if (!this.reducedMotion) {
      road.to(mv.rig.chassis.scale, { y: 0.89, x: 1.05, z: 1.04, duration: 0.055, ease: 'power2.in' });
      road.to(mv.rig.chassis.scale, { y: 1.0, x: 1.0, z: 1.0, duration: 0.08, ease: 'power2.out' });
    }

    // Beat 2: Road-following drive with wheel rotation, front steering, and corner chassis roll!
    const updateDrive = () => {
      const pt = curve.getPointAt(progress.t);
      const tangent = curve.getTangentAt(progress.t);
      const stepDist = pt.distanceTo(prevPos);
      mv.rig.root.position.copy(pt);

      // Smooth heading alignment (+Z forward)
      const targetYaw = Math.atan2(tangent.x, tangent.z);
      let dYaw = targetYaw - prevYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      mv.rig.root.rotation.y = targetYaw;

      // Physically accurate wheel rolling without slip: angle += deltaDist / wheelRadius
      const wheelDelta = stepDist / mv.rig.wheelRadius;
      for (const w of mv.rig.wheels) {
        w.rotation.x += wheelDelta;
      }

      // Front wheel steering & subtle outward chassis roll proportional to corner curvature
      const steerAngle = THREE.MathUtils.clamp(dYaw * 6.5, -0.45, 0.45);
      for (const sp of mv.rig.steerPivots) {
        sp.rotation.y = steerAngle;
      }
      if (!this.reducedMotion) {
        mv.rig.chassis.rotation.z = THREE.MathUtils.clamp(-dYaw * 2.2, -0.14, 0.14);
        // Slight acceleration squat early, braking nose-dive late
        mv.rig.chassis.rotation.x = progress.t < 0.25 ? -0.05 : progress.t > 0.82 ? 0.07 : 0;
      }

      // Smoothly scale into compact dock slot size during final approach (last 28%)
      if (progress.t > 0.72) {
        const st = (progress.t - 0.72) / 0.28;
        const sc = THREE.MathUtils.lerp(1.0, dockScale, st);
        mv.rig.root.scale.setScalar(sc);
      }

      prevPos.copy(pt);
      prevYaw = targetYaw;
    };

    // Stop on the approach, never inside a slot still occupied by a clearing trio.
    const approach = 1 - targetSlot.distanceTo(cleanPts[cleanPts.length - 2]!) / totalLen;
    const entryTime = this.reducedMotion ? 0.09 : 0.21;
    road.to(progress, {
      t: Math.max(0, approach), duration: driveDuration - entryTime, ease: 'power1.inOut',
      onUpdate: updateDrive,
      onComplete: () => {
        arrival.ready = true;
        if (this.arrivals[0] === arrival) arrival.park();
      },
    });
    parking.to(progress, { t: 1, duration: entryTime, ease: 'power1.inOut', onUpdate: updateDrive });
    mv.activeTimelines.push(road, parking);
  }

  private rearrangeDockVisuals(dock: DockedVehicle[], done?: () => void): void {
    if (!this.currentDiorama) return;
    const positions = this.currentDiorama.dockLayout.positions;
    let moving = 0;
    dock.forEach((item, slotIdx) => {
      const mv = this.vehicles.get(item.id);
      const target = positions[slotIdx];
      if (!mv || mv.isDriving || !target || Math.abs(mv.rig.root.position.x - target.x) < 0.001) return;
      moving++;
      const slide = gsap.timeline({ onComplete: () => { if (--moving === 0) done?.(); } });
      slide.to(mv.rig.root.position, {
        x: target.x, z: target.z, duration: this.reducedMotion ? 0.05 : 0.15, ease: 'power2.out',
      });
      mv.activeTimelines.push(slide);
    });
    if (!moving) done?.();
  }

  /**
   * Rule A1.7 — Blocked Vehicle Bump, Brake Nose-Dive, Recoil, Saigon Horn & Blocker Highlight!
   */
  private animateBlockedVehicle(
    vehicleId: string,
    blockerId: string | null,
    blockerKind: 'vehicle' | 'obstacle' | 'garage' | null
  ): void {
    const mv = this.vehicles.get(vehicleId);
    if (!mv) return;

    this.audio.playBlockedHorn(mv.data.type);
    const fwd = directionToWorldVector(mv.data.direction);
    const origin = mv.rig.root.position.clone();
    const bumpPos = origin.clone().addScaledVector(fwd, 0.18);

    this.vfx.spawnRing(origin, 0xef4444, 1.35, 0.35);

    const tl = gsap.timeline();
    tl.to(mv.rig.root.position, { x: bumpPos.x, z: bumpPos.z, duration: 0.085, ease: 'power2.out' })
      .to(mv.rig.chassis.rotation, { x: 0.14, duration: 0.06, ease: 'power2.out' }, '<0.04')
      .to(mv.rig.root.position, { x: origin.x, z: origin.z, duration: 0.18, ease: 'back.out(2.2)' })
      .to(mv.rig.chassis.rotation, { x: 0, duration: 0.22, ease: 'elastic.out(1, 0.5)' }, '<');
    mv.activeTimelines.push(tl);

    // Briefly highlight the exact blocking vehicle or Saigon obstacle in red!
    if (blockerId && blockerKind === 'vehicle') {
      const blocker = this.vehicles.get(blockerId);
      if (blocker) {
        this.flashVehicleEmissive(blocker, 0xef4444, 0.45);
      }
    } else if (blockerId && blockerKind === 'obstacle' && this.currentDiorama) {
      const obsObj = this.currentDiorama.obstacleMap.get(blockerId);
      if (obsObj) {
        const pos = new THREE.Vector3();
        obsObj.getWorldPosition(pos);
        this.vfx.spawnRing(pos, 0xf97316, 1.4, 0.45);
        gsap.fromTo(obsObj.scale, { x: 1.12, y: 1.12, z: 1.12 }, { x: 1, y: 1, z: 1, duration: 0.32, ease: 'elastic.out(1, 0.4)' });
      }
    }
  }

  /**
   * Rule A1.5 — Rhythmic Match-3 Departure Wave + Sparkle Burst + Pentatonic Combo Chime!
   */
  private animateMatchClear(color: ColorGroup, cleared: DockedVehicle[], comboCount: number, done: () => void): void {
    const trio = cleared.flatMap(item => this.vehicles.get(item.id) ?? []);
    if (!trio.length) return done();
    this.audio.playMatchClear(comboCount);
    if (!this.reducedMotion) this.cameraRig.triggerComboImpulse(0.06 + Math.min(comboCount, 4) * 0.015);
    const wave = gsap.timeline({ onComplete: () => {
      for (const mv of trio) this.removeVehicleInstance(mv.id);
      done();
    } });
    trio.forEach((mv, i) => {
      mv.activeTimelines.push(wave);
      const root = mv.rig.root;
      const at = this.reducedMotion ? 0 : 0.06 + i * 0.04;
      if (!this.reducedMotion) {
        wave.call(() => this.vfx.spawnMatchBurst(root.getWorldPosition(new THREE.Vector3()), COLOR_PALETTE[color].hex), [], at);
        wave.to(root.position, { y: 0.36, duration: 0.11, ease: 'power2.out' }, at)
          .to(root.position, { z: '+=1.1', y: 0.12, duration: 0.18, ease: 'power2.in' }, at + 0.11);
      }
      wave.to(root.scale, { x: 0, y: 0, z: 0, duration: this.reducedMotion ? 0.1 : 0.18, ease: 'power1.in' },
        this.reducedMotion ? 0 : at + 0.11);
    });
  }

  /** Pops off the Vietnamese striped canvas tarp when a Mystery Vehicle becomes unblocked! */
  private animateMysteryReveal(vehicleId: string): void {
    const mv = this.vehicles.get(vehicleId);
    if (!mv) return;
    mv.data.isMysteryHidden = false;
    mv.rig.colorblindBadge.visible = this.showColorblindBadges;
    const vis = COLOR_PALETTE[mv.data.color];
    (mv.rig.directionArrow.material as THREE.MeshBasicMaterial).color.setHex(vis.isLightBody ? 0xf8fafc : vis.hex);

    if (mv.rig.mysteryTarp) {
      const tarp = mv.rig.mysteryTarp;
      mv.rig.mysteryTarp = null;
      // Swap both surfaces in the same frame, even when the car exits immediately.
      mv.rig.root.remove(tarp);
      this.disposeTarp(tarp);
      const model = mv.rig.model;
      mv.rig.root.add(model);
      if (!this.reducedMotion) {
        this.vfx.spawnRing(mv.rig.root.getWorldPosition(new THREE.Vector3()), vis.hex, 1.5, 0.45);
        gsap.from(model.scale, { y: model.scale.y * 0.8, duration: 0.22, ease: 'back.out(1.5)' });
      }
    }
  }

  /**
   * Rule A2.1 — Smooth Undo Reverse Restoration (including restoring Match-3 trios cleanly!).
   */
  private animateUndoRestoration(
    restoredState: GameState,
    revertedVehicleId: string | null,
    restoredMatched: DockedVehicle[]
  ): void {
    if (!this.currentLevel || !this.currentDiorama) return;
    this.audio.playUndo();

    this.arrivals = [];
    this.dockComplete = undefined;
    // Kill any in-flight match/exit animations so Undo is 100% deterministic
    for (const mv of this.vehicles.values()) {
      this.killVehicleTimelines(mv);
    }

    // Re-sync exact board + dock vehicles cleanly with smooth reverse glide for the reverted car!
    const validIds = new Set<string>([
      ...restoredState.boardVehicles.map((v) => v.id),
      ...restoredState.dock.map((d) => d.id),
    ]);
    for (const id of Array.from(this.vehicles.keys())) {
      if (!validIds.has(id)) {
        this.removeVehicleInstance(id);
      }
    }

    // Restore any matched vehicles back into their dock slots first
    for (const d of restoredState.dock) {
      const slotIdx = restoredState.dock.findIndex((item) => item.id === d.id);
      const slotPos = this.currentDiorama.dockLayout.positions[slotIdx]!;
      const existing = this.vehicles.get(d.id);
      if (!existing) {
        this.spawnDockedVehicleImmediate(d, slotIdx);
        const created = this.vehicles.get(d.id);
        if (created && restoredMatched.some((m) => m.id === d.id)) {
          const targetSc = created.rig.root.scale.x;
          created.rig.root.scale.setScalar(0.01);
          gsap.to(created.rig.root.scale, { x: targetSc, y: targetSc, z: targetSc, duration: 0.28, ease: 'back.out(1.6)' });
        }
      } else {
        existing.isDriving = false;
        existing.isInDock = true;
        existing.rig.root.scale.setScalar(parkedScale(d.length));
        existing.rig.root.rotation.y = 0;
        gsap.to(existing.rig.root.position, { x: slotPos.x, y: 0.055, z: slotPos.z, duration: 0.25, ease: 'power2.out' });
      }
    }

    // Restore board vehicles (reverse-driving the undone vehicle smoothly back to its grid cell!)
    for (const v of restoredState.boardVehicles) {
      const targetPos = vehicleAnchorToWorldCenter(
        v.x,
        v.y,
        v.direction,
        v.length,
        this.currentLevel.gridWidth,
        this.currentLevel.gridHeight
      );
      const targetYaw = directionToYaw(v.direction);
      // Undo may re-cover a different vehicle than the one driving back.
      const existing = this.vehicles.get(v.id);
      if (existing && existing.data.isMysteryHidden !== v.isMysteryHidden) {
        this.removeVehicleInstance(v.id);
        this.spawnBoardVehicle(v, 0, false);
        continue;
      }

      if (!existing) {
        const created = this.spawnBoardVehicle(v, 0, true);
        if (v.id === revertedVehicleId) {
          // Spawn from dock position and smoothly reverse back into its tile!
          created.rig.root.position.set(0, 0.05, this.currentDiorama.dockLayout.dockZ);
          gsap.to(created.rig.root.position, { x: targetPos.x, y: 0.036, z: targetPos.z, duration: 0.36, ease: 'power2.out' });
        }
      } else {
        existing.isDriving = false;
        existing.isInDock = false;
        existing.data = { ...v };
        existing.rig.directionArrow.visible = true;
        gsap.to(existing.rig.root.position, { x: targetPos.x, y: 0.036, z: targetPos.z, duration: 0.34, ease: 'power2.out' });
        gsap.to(existing.rig.root.rotation, { y: targetYaw, duration: 0.28, ease: 'power2.out' });
        gsap.to(existing.rig.root.scale, { x: 1, y: 1, z: 1, duration: 0.28, ease: 'back.out(1.4)' });
      }
    }

    this.updateDockWarningState(restoredState.dock.length, restoredState.dockCapacity);
  }

  /** Displays a pulsing golden Solver Hint beacon above a specific vehicle (never auto-executes!). */
  public showHintBeacon(vehicleId: string): void {
    this.activeUntil = performance.now() + 1200;
    this.clearHintBeacon();
    const mv = this.vehicles.get(vehicleId);
    if (!mv) return;

    const beacon = new THREE.Group();
    beacon.name = 'SolverHintBeacon';

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    beacon.add(ring);

    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.42, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.85, roughness: 0.25 })
    );
    arrow.rotation.x = Math.PI; // points straight down at target vehicle!
    arrow.position.y = mv.data.type === 'city_bus' ? 1.65 : 1.45;
    beacon.add(arrow);

    beacon.position.set(mv.rig.root.position.x, 0, mv.rig.root.position.z);
    this.scene.add(beacon);
    this.hintBeacon = beacon;

    this.flashVehicleEmissive(mv, 0xfacc15, 0.6);
  }

  public clearHintBeacon(): void {
    if (!this.hintBeacon) return;
    this.scene.remove(this.hintBeacon);
    this.hintBeacon.traverse((n) => {
      if (n instanceof THREE.Mesh) {
        n.geometry.dispose();
        (n.material as THREE.Material).dispose();
      }
    });
    this.hintBeacon = null;
  }

  private flashVehicleEmissive(mv: ManagedVehicle, colorHex: number, duration: number): void {
    mv.rig.highlightMeshes.forEach((mat, i) => {
      mat.emissive.setHex(colorHex);
      mat.emissiveIntensity = 0.65;
      gsap.to(mat, {
        emissiveIntensity: 0,
        duration,
        ease: 'power2.out',
        onComplete: () => {
          mat.emissive.setHex(mv.rig.baseEmissiveHex[i] ?? 0x000000);
        },
      });
    });
  }

  private updateDockWarningState(used: number, capacity: number): void {
    const warn = used >= capacity - 2 && used < capacity;
    if (warn && !this.dockWarningActive) {
      this.audio.playDockWarning();
    }
    this.dockWarningActive = warn;
    if (this.currentDiorama) {
      const mat = this.currentDiorama.dockLayout.bayBorderMat;
      if (used >= capacity) {
        mat.color.setHex(0xef4444);
        mat.emissive.setHex(0x991b1b);
      } else if (warn) {
        mat.color.setHex(0xf59e0b);
        mat.emissive.setHex(0x92400e);
      } else {
        mat.color.setHex(0x00b8b0);
        mat.emissive.setHex(0x005c58);
      }
    }
  }

  private pulseDockFailure(): void {
    if (!this.currentDiorama) return;
    const mat = this.currentDiorama.dockLayout.bayBorderMat;
    mat.color.setHex(0xef4444);
    mat.emissive.setHex(0xdc2626);
    gsap.fromTo(mat, { emissiveIntensity: 1.2 }, { emissiveIntensity: 0.35, duration: 0.65, repeat: 2, yoyo: true });
  }

  private killVehicleTimelines(mv: ManagedVehicle): void {
    gsap.killTweensOf([mv.rig.root.position, mv.rig.root.scale, mv.rig.root.rotation]);
    mv.activeTimelines.forEach((tl) => tl.kill());
    mv.activeTimelines = [];
  }

  private removeVehicleInstance(vehicleId: string): void {
    const mv = this.vehicles.get(vehicleId);
    if (!mv) return;
    this.killVehicleTimelines(mv);
    this.vehicleLayer.remove(mv.rig.root);
    // Only these meshes are built per car. The GLB geometry is shared.
    for(const mesh of mv.rig.root.children){
      if(mesh instanceof THREE.Mesh && mesh.userData.isTapCollider){
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    gsap.killTweensOf(mv.rig.model.scale);
    if (mv.rig.mysteryTarp) this.disposeTarp(mv.rig.mysteryTarp);
    mv.rig.highlightMeshes.forEach((m) => m.dispose());
    // The door decal material is cloned per taxi, its texture is asset-cache owned.
    mv.rig.model.traverse(node => {
      if (node instanceof THREE.Mesh && node.material.name === 'SaigonDoorLivery') node.material.dispose();
    });
    (mv.rig.directionArrow.material as THREE.Material).dispose();
    (mv.rig.colorblindBadge.material as THREE.Material).dispose();
    this.vehicles.delete(vehicleId);
  }

  private clearLevelObjects(): void {
    this.arrivals = [];
    this.dockComplete = undefined;
    clearGarages(this.garageLayer);
    this.clearHintBeacon();
    for (const id of Array.from(this.vehicles.keys())) {
      this.removeVehicleInstance(id);
    }
    if (this.currentDiorama) {
      this.scene.remove(this.currentDiorama.group);
      this.currentDiorama.dispose();
      this.currentDiorama = null;
    }
    this.vfx.clear();
  }

  // ------------------------------------------------------------------
  // UNIFIED MOUSE + TOUCH POINTER INPUT
  // ------------------------------------------------------------------
  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
  }

  private handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.touchDevice ? 1.75 : 2));
    this.renderer.setSize(w, h);
    if (this.currentLevel && this.currentDiorama) {
      this.cameraRig.fitLevel(this.currentLevel.gridHeight, this.currentDiorama.dockLayout, w, h, false);
    } else {
      this.cameraRig.resize(w, h);
    }
  };

  private pickBoardVehicleId(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.cameraRig.camera);

    const targets: THREE.Object3D[] = [];
    for (const mv of this.vehicles.values()) {
      if (!mv.isInDock && !mv.isDriving) {
        targets.push(mv.rig.root);
      }
    }
    const hits = this.raycaster.intersectObjects(targets, true);
    // Pass 1: Pixel-accurate hit on visible 3D vehicle mesh (excludes invisible fallback collider & sprites!)
    for (const hit of hits) {
      if (hit.object.userData.isTapCollider || hit.object instanceof THREE.Sprite) continue;
      const vid = hit.object.userData.vehicleId as string | undefined;
      if (vid && this.vehicles.has(vid)) {
        return vid;
      }
    }
    // Pass 2: Fallback to tight tap collider for forgiving mobile finger taps near tiny 1x1 scooters
    for (const hit of hits) {
      if (!hit.object.userData.isTapCollider) continue;
      const vid = hit.object.userData.vehicleId as string | undefined;
      if (vid && this.vehicles.has(vid)) {
        return vid;
      }
    }
    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.inputLocked) return;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 18) return; // Ignore accidental drag
    const vid = this.pickBoardVehicleId(e.clientX, e.clientY);
    if (vid && this.onVehicleTapCallback) {
      this.onVehicleTapCallback(vid);
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.inputLocked || e.pointerType === 'touch') return;
    const vid = this.pickBoardVehicleId(e.clientX, e.clientY);
    this.canvas.style.cursor = vid ? 'pointer' : 'default';
    if (vid !== this.hoveredVehicleId) {
      if (this.hoveredVehicleId) {
        const prev = this.vehicles.get(this.hoveredVehicleId);
        if (prev && !prev.isDriving && !prev.isInDock) {
          gsap.to(prev.rig.root.scale, { x: 1, y: 1, z: 1, duration: 0.14 });
        }
      }
      this.liveShadowsUntil = Math.max(this.liveShadowsUntil, this.clock.elapsedTime + 0.2);
      this.hoveredVehicleId = vid;
      if (vid) {
        const next = this.vehicles.get(vid);
        if (next && !next.isDriving && !next.isInDock) {
          gsap.to(next.rig.root.scale, { x: 1.05, y: 1.05, z: 1.05, duration: 0.14 });
        }
      }
    }
  };

  // ------------------------------------------------------------------
  // REAL-TIME ANIMATION LOOP (IDLE HUM, TREES, TRAFFIC LIGHTS, STEAM, VFX)
  // ------------------------------------------------------------------
  private startLoop(): void {
    const tick = (now?: number): void => {
      this.rafId = requestAnimationFrame(tick);
      // The menu obscures WebGL. Offline capture steps the loop without a timestamp.
      if (now !== undefined) {
        if (!this.sceneVisible || document.hidden) return;
        if (this.touchDevice) {
          const interval = now < this.activeUntil || this.arrivals.length ? 1000 / 60 : 1000 / 30;
          if (now + 1 < this.nextFrame) return;
          this.nextFrame = Math.max(this.nextFrame + interval, now + interval - 4);
        }
      }
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const t = this.clock.elapsedTime;

      // 1. Per-vehicle non-synchronized engine idle hum (Rule 7.A)
      if (!this.reducedMotion) {
        for (const mv of this.vehicles.values()) {
          if (!mv.isDriving && !mv.rig.mysteryTarp) {
            const hum = Math.sin(t * 15.0 + mv.idlePhase) * 0.0045;
            mv.rig.chassis.position.y = hum;
          }
        }
      }

      // 2. Living Saigon environmental animation (Rule 7.I)
      if (this.currentDiorama) {
        if (!this.reducedMotion) {
          for (const tr of this.currentDiorama.swayTrees) {
            tr.crown.rotation.z = Math.sin(t * 1.4 + tr.phase) * 0.055;
            tr.crown.rotation.x = Math.cos(t * 1.1 + tr.phase) * 0.035;
          }
        }
        // Working Saigon traffic lights cycle (Green 4s -> Amber 1.2s -> Red 3.8s)
        for (const tl of this.currentDiorama.trafficLights) {
          const cycle = (t + tl.offset) % 9.0;
          tl.green.color.setHex(cycle < 4.0 ? 0x22c55e : 0x27272a);
          tl.amber.color.setHex(cycle >= 4.0 && cycle < 5.2 ? 0xfacc15 : 0x27272a);
          tl.red.color.setHex(cycle >= 5.2 ? 0xef4444 : 0x27272a);
        }
        // Gentle dock border breath pulse when dock is 5/7 or 6/7 full
        if (this.dockWarningActive) {
          this.currentDiorama.dockLayout.bayBorderMat.emissiveIntensity = 0.45 + Math.sin(t * 6.0) * 0.35;
        }
        // Subtle café/phở steam wisps rising from sidewalk stalls
        this.steamTimer += dt;
        if (this.steamTimer > 1.1 && !this.reducedMotion && this.currentDiorama.steamOrigins.length > 0) {
          this.steamTimer = 0;
          const origin = this.currentDiorama.steamOrigins[Math.floor(Math.random() * this.currentDiorama.steamOrigins.length)]!;
          this.vfx.spawnLaunchPuff(origin, new THREE.Vector3(0, 0.6, 0));
        }
      }

      // 3. Pulsing Solver Hint beacon animation
      if (this.hintBeacon) {
        const arrow = this.hintBeacon.children[1];
        if (arrow) {
          arrow.position.y += Math.sin(t * 6.0) * 0.008;
          arrow.rotation.y = t * 2.5;
        }
        const ring = this.hintBeacon.children[0];
        if (ring) {
          const s = 1.0 + Math.sin(t * 5.0) * 0.14;
          ring.scale.set(s, s, 1);
        }
      }

      this.vfx.update(dt);
      this.cameraRig.update(dt);
      // Only the foliage and sub-pixel suspension move while waiting for input.
      // Keep live shadows while editing, entering the level or animating a move.
      let live = this.editing || t < this.liveShadowsUntil;
      if (!live) {
        for (const vehicle of this.vehicles.values()) {
          if (vehicle.isDriving || vehicle.activeTimelines.some(timeline => timeline.isActive())) {
            live = true;
            break;
          }
        }
      }
      this.renderer.shadowMap.autoUpdate = live || t - this.lastShadowTime >= 1 / 12;
      if (this.renderer.shadowMap.autoUpdate) this.lastShadowTime = t;
      this.renderer.render(this.scene, this.cameraRig.camera);
      this.renderedFrames++;
    };
    tick();
  }

  public getLastState(): GameState | null {
    return this.lastState;
  }

  private disposeTarp(tarp: THREE.Group):void {
    tarp.traverse(mesh=>{
      if(mesh instanceof THREE.Mesh){
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    });
  }

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.clearLevelObjects();
    this.vehicleBatches.dispose();
    this.vehicleAssets.dispose();
    this.vfx.dispose();
    this.cameraRig.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
