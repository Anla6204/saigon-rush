import { GameSceneController } from '/src/render/GameSceneController.ts';
import { GameEngine } from '/src/core/engine.ts';
import gsap from 'gsap';
import { Vector3 } from 'three';
import '@fontsource/bungee/400.css';
import '@fontsource/be-vietnam-pro/900.css';

const smooth = (a, b, t) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const mix = (a, b, t) => a + (b - a) * t;
export async function start(draft) {
  const json = async (file) => (await fetch('/levels/' + file)).json();
  const level = await json((await json('manifest.json')).levels[4].file);
  const engine = new GameEngine(level);
  for (const n of [2, 5, 3, 8, 4]) if (!engine.selectVehicle('gen-' + n).moved) throw Error('Route changed');
  if (engine.getState().dock.length !== 5) throw Error('Expected five parked vehicles');
  await Promise.all([
    document.fonts.load('80px Bungee', 'CÒN 1 Ô'),
    document.fonts.load('900 40px "Be Vietnam Pro"', 'Chọn xe nào?'),
  ]);
  const source = document.querySelector('canvas'),
    output = document.createElement('canvas');
  output.width = 1080;
  output.height = 1920;
  const ctx = output.getContext('2d');
  let tick,
    time = 0,
    dt = 1 / 30;
  const sounds = new Proxy({}, { get: (_, key) => () => console.log(key, time) });
  const scene = new GameSceneController(source, sounds);
  await scene.initAssets();
  cancelAnimationFrame(scene.rafId);
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = (cb) => {
    tick = cb;
    return 0;
  };
  scene.startLoop();
  window.requestAnimationFrame = raf;
  gsap.ticker.remove(gsap.updateRoot);
  const origin = gsap.globalTimeline.time();
  scene.clock.getDelta = () => {
    scene.clock.elapsedTime += dt;
    return dt;
  };
  scene.loadLevelScene(level, engine.getState(), false);
  scene.renderer.setPixelRatio(draft ? 0.4 : 1);
  scene.renderer.setSize(1080, 1920);
  const camera = scene.cameraRig.camera;
  const bay = scene.currentDiorama.dockLayout.positions;
  console.log(JSON.stringify(bay));
  const project = (v) => {
    const p = v.clone().project(camera);
    return [(p.x + 1) * 540, (1 - p.y) * 960];
  };
  const taxi = scene.vehicles.get('gen-6').rig.root;
  const target = taxi.position.clone();
  console.log('taxi', target.toArray().join(','));
  scene.cameraRig.update = () => {
    const pull = smooth(0, 1.05, time),
      push = smooth(2.78, 3.35, time),
      back = smooth(4.48, 5.74, time);
    const focus = push - back;
    const pitch = mix(0.53, 1.02, pull) - 0.22 * focus;
    const yaw = mix(-0.36, 0.025, pull) - 0.025 * smooth(1, 2.8, time) + -0.075 * focus;
    const width = mix(5.2, 8.72, pull) - 1.05 * focus;
    const center = new Vector3(
      mix(-0.2, 0, pull) - 1.34 * (smooth(3.06, 3.62, time) - smooth(3.78, 4.36, time)),
      0,
      mix(2.45, -0.16, pull) + 1.95 * focus,
    );
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(30)
      .add(center);
    camera.lookAt(center);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = (width * 8) / 9;
    camera.bottom = -camera.top;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  let elapsed = 0;
  return (f) => {
    time = f / 30;
    dt = f < 90 ? 1 / 30 : 1 / 52;
    elapsed += dt;
    if (f === 90) {
      const { events } = engine.selectVehicle('gen-6');
      if (!events.some((e) => e.type === 'MYSTERY_REVEALED') || engine.getState().dock.length !== 3)
        throw Error('Unexpected move');
      scene.handleGameEvents(events, engine.getState());
    }
    gsap.updateRoot(origin + elapsed);
    window.requestAnimationFrame = (cb) => {
      if (cb !== tick) return raf(cb);
      return 0;
    };
    tick();
    window.requestAnimationFrame = raf;
    if (draft && ![0, 15, 42, 85, 96, 110, 126, 144, 162, 179].includes(f)) return;
    ctx.drawImage(source, 0, 0, 1080, 1920);
    overlay(ctx, time, project, bay, target);
    if (f >= 90 && f < 142) {
      const [x, y] = project(taxi.position);
      if (x < 70 || x > 1010) console.log('near edge', f, x, y);
    }
    return output.toDataURL('image/jpeg', 0.96).split(',')[1];
  };
}

function overlay(c, t, project, bay, target) {
  const g = c.createLinearGradient(0, 0, 0, 1920);
  for (const [s, k] of [
    [0, 0.91],
    [0.25, 0.08],
    [0.54, 0],
    [0.86, 0.04],
    [1, 0.96],
  ])
    g.addColorStop(s, 'rgba(21,13,31,' + k + ')');
  c.fillStyle = g;
  c.fillRect(0, 0, 1080, 1920);
  c.save();
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.globalAlpha = 1 - smooth(2.65, 3, t);
  c.shadowColor = '#250d1c';
  c.shadowBlur = 18;
  c.shadowOffsetY = 7;
  c.font = '128px Bungee';
  c.fillStyle = '#ffda53';
  c.fillText('CÒN 1 Ô', 540, 232);
  c.font = '900 69px "Be Vietnam Pro"';
  c.fillStyle = '#fff9e9';
  c.fillText('Chọn xe nào?', 540, 335);
  c.restore();
  if (t > 4.76) {
    const a = smooth(4.76, 5.07, t);
    c.save();
    c.translate(540, 250);
    c.scale(0.78 + 0.22 * a + 0.08 * Math.sin(Math.PI * a), 0.78 + 0.22 * a + 0.08 * Math.sin(Math.PI * a));
    c.globalAlpha = a;
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.font = '128px Bungee';
    c.lineWidth = 21;
    c.strokeStyle = '#47212c';
    c.strokeText('GHÉP 3!', 0, 0);
    c.fillStyle = '#ffdb51';
    c.fillText('GHÉP 3!', 0, 0);
    c.restore();
    for (let i = 0; i < 30; i++) {
      const u = (t - 4.79 - (i % 3) * 0.064) / 0.8;
      if (u <= 0 || u > 1) continue;
      const [x, y] = project(bay[2 + (i % 3)]);
      const angle = i * 2.4,
        r = (90 + (i % 7) * 24) * (1 - (1 - u) ** 3);
      c.save();
      c.translate(x + Math.cos(angle) * r, y + Math.sin(angle) * r - 150 * u + 180 * u * u);
      c.rotate(angle + u * 2);
      c.scale(1 - u, 1 - u);
      c.fillStyle = i % 2 ? '#ffce35' : '#ffffd4';
      c.beginPath();
      for (let j = 0; j < 8; j++) {
        const r = j % 2 ? 6 : 22;
        c.lineTo(r * Math.cos((j * Math.PI) / 4), r * Math.sin((j * Math.PI) / 4));
      }
      c.fill();
      c.restore();
    }
  }
  if (t > 0.85 && t < 2.95) {
    const [x, y] = project(bay[5]);
    c.save();
    c.globalAlpha = smooth(0.85, 1.15, t) * (1 - smooth(2.63, 2.95, t));
    c.shadowBlur = 24;
    c.shadowColor = '#ff9b00';
    c.strokeStyle = '#fff097';
    c.lineWidth = 7;
    const r = 49 + 5 * Math.cos(t * 10);
    c.beginPath();
    c.roundRect(x - r, y - r * 0.85, 2 * r, 1.7 * r, 18);
    c.stroke();
    c.restore();
  }
  if (t >= 2.72 && t < 3.22) {
    const [x, y] = project(target.clone().add(new Vector3(0, 0.22, 0)));
    c.save();
    c.globalAlpha = 1 - smooth(3, 3.22, t);
    c.strokeStyle = '#fffad3';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(x, y, 86 - 33 * smooth(2.72, 3, t) + 90 * smooth(3, 3.22, t), 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
}
