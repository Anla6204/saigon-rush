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

// One uninterrupted virtual clock for the film. Coordinates are target X/Z,
// horizontal world span, pitch and yaw. The main game's camera stays untouched.
const moveList = [
  [9.46, 2],
  [11.43, 4],
  [12.67, 3],
  [14.13, 1],
  [17.85, 6],
  [19.14, 4],
  [21.37, 2],
  [22.43, 5],
  [23.67, 3],
  [25, 8],
  [26, 4],
  [27.42, 9],
  [30.05, 6],
  [32, 1],
  [33.36, 7],
  [34.43, 9],
  [35.93, 11],
  [37.03, 12],
  [38.9, 10],
].map(([t, n]) => ({ frame: Math.round(t * 30), id: 'gen-' + n }));
export async function start(draft) {
  const json = async (file) => (await fetch('/levels/' + file)).json();
  const manifest = await json('manifest.json');
  const levels = await Promise.all([0, 1, 4].map((i) => json(manifest.levels[i].file)));
  let engine,
    bay,
    cue,
    lastMatch = -10;
  const eventsLog = (window.timeline = []);
  const mark = (event) => eventsLog.push([Math.round(time * 30), event]);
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

  const sounds = new Proxy(
    {},
    {
      get: (_, key) => () => {
        mark(key);
        if (key === 'playMatchClear') lastMatch = time;
      },
    },
  );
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

  function load(index, prior = []) {
    const level = levels[index];
    engine = new GameEngine(level);
    for (const n of prior) if (!engine.selectVehicle('gen-' + n).moved) throw Error('Route changed');
    scene.loadLevelScene(level, engine.getState(), false);
    bay = scene.currentDiorama.dockLayout.positions;
    cue = null;
    console.log(level.name, JSON.stringify(bay[0]), engine.getState().dock.length);
  }
  load(0);
  scene.renderer.setPixelRatio(draft ? 0.4 : 1);
  scene.renderer.setSize(1080, 1920);
  const camera = scene.cameraRig.camera;
  const project = (v) => {
    const p = v.clone().project(camera);
    return [(p.x + 1) * 540, (1 - p.y) * 960];
  };

  scene.cameraRig.update = () => {
    const [x, z, width, pitch, yaw] = pose(time);
    const center = new Vector3(x, 0, z);
    if (time >= 8 && time < 10.36) {
      const pos = scene.vehicles.get('gen-2').rig.root.position;
      const follow = 1 - smooth(9.62, 10.36, time);
      center.z += follow * (pos.z - 0.98) * 0.83;
    }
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

    dt = 1 / 30;
    if (f === 480) load(1, [2, 5, 3, 1]);
    if (f === 630 || f === 882) {
      if (f === 630 && engine.getState().status !== 'won') throw Error('Market unfinished');
      if (f === 882 && engine.getState().status !== 'lost_dock_full') throw Error('Expected defeat');
      load(2, f === 882 ? [2, 5, 3, 8, 4] : []);
    }
    if (f === 1349 && engine.getState().status !== 'won') throw Error('No victory');
    if (f === 808 && engine.getState().dock.length !== 5) throw Error('Expected 5/6');
    const next = moveList.find((m) => m.frame === f + 6);
    if (next) {
      cue = { at: next.frame / 30, point: scene.vehicles.get(next.id).rig.root.position.clone() };
      cue.point.y += 0.25;
    }
    if (time >= 9.46 && time < 11.14) dt = 1 / 45;
    if (time >= 30 && time < 31.95) dt = 1 / 46;
    if (time >= 38.9 && time < 41.2) dt = 1 / 42;
    elapsed += dt;
    const move = moveList.find((m) => m.frame === f);
    if (move) {
      const result = engine.selectVehicle(move.id);
      if (move.frame === 902 && !result.events.some((e) => e.type === 'MYSTERY_REVEALED'))
        throw Error('Missing tarp');
      if (!result.moved) throw Error('Illegal ' + move.id + ' at ' + time);
      for (const e of result.events) mark(e.type);
      scene.handleGameEvents(result.events, engine.getState());
    }
    gsap.updateRoot(origin + elapsed);
    window.requestAnimationFrame = (cb) => {
      if (cb !== tick) return raf(cb);
      return 0;
    };
    tick();
    window.requestAnimationFrame = raf;

    if (draft && f % 15 !== 0 && f !== 1349) return;
    ctx.drawImage(source, 0, 0, 1080, 1920);
    graphics(ctx, time, project, bay, cue, lastMatch);
    return output.toDataURL('image/jpeg', 0.96).split(',')[1];
  };
}
function pose(t) {
  const blend = (a, b, u) => a.map((v, i) => mix(v, b[i], u));
  const full = [0, -0.18, 8.85, 1.02, 0],
    small = [0, -0.1, 6.92, 0.99, 0];
  if (t < 8) return blend([-1.15, -6.35, 4.15, 0.54, -0.19], [0.5, -5.6, 3.85, 0.62, 0.09], (t - 6) / 2);
  if (t < 16) {
    const u = smooth(9.34, 10.37, t);
    return blend([-1.56, 0.84, 2.15, 0.59, -0.63], small, u);
  }
  if (t < 21) {
    const a = blend([0.38, -6.76, 3.84, 0.53, 0.17], [-0.18, -5.6, 4.48, 0.62, -0.05], (t - 16) / 1.65);
    return blend(a, small, smooth(16.92, 17.84, t));
  }
  if (t < 23.5) return blend([0, -0.11, 9.35, 0.92, -0.1], full, smooth(21, 22.8, t));
  if (t < 24.8)
    return blend([1.76, -1.84, 3.94, 0.76, 0.31], [1.47, -1.73, 4.53, 0.81, 0.09], (t - 23.5) / 1.3);
  if (t < 29.4) return full;
  if (t < 31.9) {
    const u = smooth(29.7, 30.27, t) - smooth(31.13, 31.9, t);
    return blend(full, [-1.13, 2.66, 8.08, 0.71, -0.18], u);
  }
  if (t < 38.6) return blend(full, [0, -0.1, 8.59, 0.96, 0.015], smooth(32.2, 38.6, t));
  if (t < 41.33)
    return blend([0, -0.1, 8.59, 0.96, 0.015], [0, 1.98, 7.75, 0.81, 0.05], smooth(38.85, 40.96, t));
  return blend([0.16, -0.05, 8.9, 1.01, 0.05], [-0.05, -0.66, 10.1, 0.89, -0.04], smooth(41.33, 45, t));
}

function graphics(c, t, project, bay, cue, lastMatch) {
  c.save();
  c.textAlign = 'center';
  c.lineJoin = 'round';
  const gradient = c.createLinearGradient(0, 0, 0, 1920);
  for (const [s, k] of [
    [0, 0.88],
    [0.25, 0.08],
    [0.48, 0],
    [0.79, 0],
    [1, 0.9],
  ])
    gradient.addColorStop(s, 'rgba(23,12,30,' + k + ')');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1080, 1920);
  function label(str, y, size, alpha = 1, color = '#ffde65', font = 'Bungee') {
    if (alpha <= 0) return;
    c.save();
    c.globalAlpha = alpha;
    c.font = (font === 'Bungee' ? '' : '900 ') + size + 'px "' + font + '"';
    c.shadowColor = '#271427aa';
    c.shadowBlur = 12;
    c.shadowOffsetY = 8;
    c.lineWidth = size * 0.125;
    c.strokeStyle = '#331b2b';
    c.strokeText(str, 540, y, 988);
    c.shadowColor = 'transparent';
    c.fillStyle = color;
    c.fillText(str, 540, y, 988);
    c.restore();
  }
  function title(start, end, line, sub = '', size = 86, y = 228) {
    if (t < start || t > end) return;
    const a = smooth(start, start + 0.2, t) * (1 - smooth(end - 0.17, end, t));
    label(line, y + 36 * (1 - a), size, a);
    if (sub) label(sub, y + 96, 61, a, '#fff8e6', 'Be Vietnam Pro');
  }
  title(6, 7.99, 'HẺM 206', '', 100, 1685);
  title(8.76, 14.9, 'MỞ ĐƯỜNG', 'Chạm xe có lối ra');
  title(15.05, 16, 'GHÉP 3!');
  title(16, 17.68, 'CHỢ BẾN THÀNH', '', 87, 1690);
  title(17.73, 20.96, 'KHÁC LOẠI', 'Cùng màu vẫn ghép được');
  title(21, 23.39, 'PHỐ LỒNG ĐÈN');
  title(23.5, 24.79, 'GARA MỞ', '', 88, 1675);
  title(25.87, 27.02, 'CÒN 1 Ô');
  title(27.02, 28.45, 'XE XANH LÁ?');
  title(28.45, 29.4, 'ĐẦY BÃI!', '', 114);
  title(29.4, 30.68, 'THỬ LẠI', 'Chọn taxi vàng');
  title(31.08, 32.7, 'MỞ BẠT!');
  title(37.04, 38.88, 'CÒN 1 XE');
  title(40.11, 41.48, 'THÔNG ĐƯỜNG!', '', 102);
  if (cue && t >= cue.at - 0.2 && t <= cue.at + 0.23) {
    const [x, y] = project(cue.point);
    const u = t - cue.at;
    c.save();
    c.globalAlpha = 1 - smooth(0.02, 0.23, u);
    c.strokeStyle = '#fffbd6';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(x, y, 87 - 32 * smooth(-0.2, 0, u) + 101 * smooth(0, 0.23, u), 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  if ((t > 26.82 && t < 27.4) || (t >= 29.4 && t < 29.91)) {
    const [x, y] = project(bay[5]);
    c.save();
    c.strokeStyle = '#fff782';
    c.lineWidth = 8;
    c.shadowBlur = 30;
    c.shadowColor = '#ffad00';
    c.beginPath();
    c.roundRect(x - 52, y - 48, 104, 96, 15);
    c.stroke();
    c.restore();
  }
  if (t >= 28.45 && t < 29.4) {
    const [x, y] = project(bay[0]);
    c.strokeStyle = '#ff5650';
    c.lineWidth = 12;
    c.beginPath();
    c.roundRect(x - 70, y - 71, 780, 139, 22);
    c.stroke();
  }
  if (t > lastMatch && t < lastMatch + 0.68) {
    const u = (t - lastMatch) / 0.68;
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4,
        r = (100 + (i % 7) * 30) * (1 - (1 - u) ** 3);
      const [x, y] = project(bay[Math.floor((bay.length - 1) / 2)]);
      c.save();
      c.translate(x + Math.cos(a) * r, y + Math.sin(a) * r - 120 * u);
      c.rotate(a + u * 2);
      c.scale(1 - u, 1 - u);
      c.fillStyle = i % 2 ? '#ffde53' : '#fff6dd';
      c.beginPath();
      for (let j = 0; j < 8; j++) {
        const rr = j % 2 ? 6 : 23;
        c.lineTo(rr * Math.cos((j * Math.PI) / 4), rr * Math.sin((j * Math.PI) / 4));
      }
      c.fill();
      c.restore();
    }
  }
  if (t > 41.41) {
    const a = smooth(41.41, 41.94, t);
    c.fillStyle = 'rgba(9,26,36,' + a * 0.45 + ')';
    c.fillRect(0, 0, 1080, 1920);
    c.save();
    c.translate(540, 942);
    c.rotate(-0.067);
    const scale = 0.68 + 0.32 * a + 0.07 * Math.sin(a * Math.PI);
    c.scale(scale, scale);
    c.translate(-540, -942);
    label('SAIGON', 863, 204, a, '#fff5d0');
    label('RUSH', 1155, 292, a, '#ff5531');
    c.restore();
    label('Gỡ kẹt xe giữa phố Sài Gòn', 1332, 58, smooth(42, 42.45, t), '#fff8e6', 'Be Vietnam Pro');
  }
  c.restore();
}
