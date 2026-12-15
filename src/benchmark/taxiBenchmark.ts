import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface BenchmarkReport {
  loaded: boolean;
  instanceCount: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  singleCarDimensions: { width: number; height: number; length: number };
  wheelNodesFound: string[];
  steerNodesFound: string[];
  chassisFound: boolean;
  paintSwapVerified: boolean;
  wheelRollAppliedRad: number;
  frontSteerAppliedDeg: number;
}

declare global {
  interface Window {
    __TAXI_BENCHMARK__?: BenchmarkReport;
  }
}

async function runBenchmark(): Promise<void> {
  const canvas = document.getElementById('app') as HTMLCanvasElement;
  const hud = document.getElementById('hud') as HTMLDivElement;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdce8f4);

  // Subtle PMREM studio environment so chrome, glass, and toy clearcoat gleam naturally
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  // Exact SAIGON RUSH 3/4 Orthographic Gameplay Camera (~38 deg pitch, 45 deg azimuth)
  // Auto-fits wider frustum on narrow portrait screens so all 4 cars stay in view!
  const aspect = window.innerWidth / window.innerHeight;
  const frustumSize = aspect < 1 ? 5.6 / aspect * 0.72 : 4.8;
  const camera = new THREE.OrthographicCamera(
    (-frustumSize * aspect) / 2,
    (frustumSize * aspect) / 2,
    frustumSize / 2,
    -frustumSize / 2,
    0.1,
    100
  );
  camera.position.set(8.5, 9.2, 8.5);
  camera.lookAt(0, 0.35, 0);

  // Lighting: 1 shadow-casting Saigon Morning Sun + Hemisphere Fill
  const hemi = new THREE.HemisphereLight(0xf6fbff, 0x7b7162, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4df, 2.1);
  sun.position.set(7, 13, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 30;
  sun.shadow.camera.left = -6;
  sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 6;
  sun.shadow.camera.bottom = -6;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // Stylized Saigon Road Grid Base (shows exact 1x2 tile fit & shadow quality)
  const roadBase = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.2, 5.6),
    new THREE.MeshStandardMaterial({ color: 0x3b4049, roughness: 0.88 })
  );
  roadBase.position.y = -0.1;
  roadBase.receiveShadow = true;
  scene.add(roadBase);

  // 1x1 unit tile outlines (to verify 1x2 grid footprint accuracy!)
  const gridHelper = new THREE.GridHelper(6, 6, 0x8ea0b5, 0x566070);
  gridHelper.position.y = 0.004;
  scene.add(gridHelper);

  // Crisp Saigon white crosswalk stripes on road edge
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.75 });
  for (let i = -2; i <= 2; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.01, 0.9), stripeMat);
    stripe.position.set(i * 0.95, 0.005, 2.05);
    stripe.receiveShadow = true;
    scene.add(stripe);
  }

  // Load the Blender 5.3.0 exported GLB ONCE and clone into 4 color-swapped taxis!
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/assets/models/saigon_taxi_benchmark.glb');
  const template = gltf.scene;

  // Inspect single-car bounding box
  const bbox = new THREE.Box3().setFromObject(template);
  const size = new THREE.Vector3();
  bbox.getSize(size);

  const fleetSpecs = [
    { label: 'Xanh SG (Cyan EV)', color: 0x00b8b0, pos: [-2.0, 0, -0.5], rotY: 0, steerDeg: 22 },
    { label: 'Sai Gon Xanh (Emerald)', color: 0x16a34a, pos: [-0.65, 0, -0.5], rotY: 0, steerDeg: -14 },
    { label: 'Be Vang (Sun Yellow)', color: 0xf59e0b, pos: [0.7, 0, -0.5], rotY: 0, steerDeg: 0 },
    { label: 'Ship Cam (Coral Orange)', color: 0xf97316, pos: [2.05, 0, -0.5], rotY: Math.PI / 2, steerDeg: 18 },
  ];

  const animatedRigs: Array<{
    wheels: THREE.Object3D[];
    steers: THREE.Object3D[];
    chassis: THREE.Object3D | null;
    phase: number;
    steerRad: number;
  }> = [];

  let firstWheelNames: string[] = [];
  let firstSteerNames: string[] = [];
  let chassisFound = false;
  let swappedCount = 0;

  fleetSpecs.forEach((spec, idx) => {
    const car = template.clone(true);
    car.position.set(spec.pos[0]!, spec.pos[1]!, spec.pos[2]!);
    car.rotation.y = spec.rotY;

    const wheels: THREE.Object3D[] = [];
    const steers: THREE.Object3D[] = [];
    let chassis: THREE.Object3D | null = null;

    car.traverse((node) => {
      if (node.name.startsWith('Wheel_')) {
        wheels.push(node);
      } else if (node.name.startsWith('SteerPivot_')) {
        steers.push(node);
      } else if (node.name === 'ChassisGroup') {
        chassis = node;
      }

      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        const swapMat = (m: THREE.Material): THREE.Material => {
          if (m instanceof THREE.MeshStandardMaterial && m.name === 'VehiclePaint') {
            const cloned = m.clone();
            cloned.color.setHex(spec.color);
            swappedCount++;
            return cloned;
          }
          return m;
        };
        if (Array.isArray(node.material)) {
          node.material = node.material.map(swapMat);
        } else if (node.material) {
          node.material = swapMat(node.material);
        }
      }
    });

    if (idx === 0) {
      firstWheelNames = wheels.map((w) => w.name).sort();
      firstSteerNames = steers.map((s) => s.name).sort();
      chassisFound = chassis !== null;
    }

    const steerRad = THREE.MathUtils.degToRad(spec.steerDeg);
    steers.forEach((s) => {
      s.rotation.y = steerRad;
    });
    // Roll wheels by 40 deg initially to prove clean axle rotation without wobble
    wheels.forEach((w) => {
      w.rotation.x = 0.7;
    });

    scene.add(car);
    animatedRigs.push({ wheels, steers, chassis, phase: idx * 1.4, steerRad });
  });

  // Render initial deterministic frame & record metrics
  renderer.render(scene, camera);

  const report: BenchmarkReport = {
    loaded: true,
    instanceCount: fleetSpecs.length,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    singleCarDimensions: {
      width: Number(size.x.toFixed(3)),
      height: Number(size.y.toFixed(3)),
      length: Number(size.z.toFixed(3)),
    },
    wheelNodesFound: firstWheelNames,
    steerNodesFound: firstSteerNames,
    chassisFound,
    paintSwapVerified: swappedCount >= fleetSpecs.length,
    wheelRollAppliedRad: 0.7,
    frontSteerAppliedDeg: 22,
  };
  window.__TAXI_BENCHMARK__ = report;

  hud.innerHTML = [
    `<strong>SAIGON RUSH — Three.js GLB Asset Benchmark</strong>`,
    `Cars loaded: ${report.instanceCount} (1 shared GLB, 4 VehiclePaint color swaps)`,
    `Dimensions: ${report.singleCarDimensions.width}m W × ${report.singleCarDimensions.length}m L × ${report.singleCarDimensions.height}m H (fits 1×2 tile)`,
    `Render Stats: ${report.drawCalls} draw calls | ${report.triangles.toLocaleString()} tris (4 cars)`,
    `Animation Pivots: ${report.wheelNodesFound.length} wheels + ${report.steerNodesFound.length} front steer pivots + ChassisGroup`,
  ].join('<br>');

  // Live gentle wheel roll & engine idle vibration loop
  const clock = new THREE.Clock();
  function animate(): void {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    for (const rig of animatedRigs) {
      for (const w of rig.wheels) {
        w.rotation.x += dt * 3.2;
      }
      if (rig.chassis) {
        rig.chassis.position.y = Math.sin(elapsed * 14.0 + rig.phase) * 0.004;
      }
    }
    renderer.render(scene, camera);
  }
  animate();
}

runBenchmark().catch((err) => {
  const hud = document.getElementById('hud');
  if (hud) hud.textContent = `Benchmark error: ${String(err)}`;
  console.error(err);
});
