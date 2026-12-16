async function run(routes) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const id = Date.now().toString(36);
  const send = async (data) => {
    const r = await fetch('./report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...data }),
      keepalive: true,
    });
    if (!r.ok) throw Error('Không gửi được kết quả');
  };
  const panel = document.createElement('aside');
  panel.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;background:#102e33ee;color:#fff;font:16px/1.5 system-ui;display:grid;place-content:center;text-align:center;padding:7vw;overflow:auto';
  document.body.append(panel);
  function show(title, body, buttons = []) {
    panel.style.display = 'grid';
    panel.replaceChildren();
    const h = document.createElement('strong');
    h.style.cssText = 'color:#ffda69;font-size:25px';
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = body;
    panel.append(h, p);
    for (const [label, fn] of buttons) {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText =
        'background:#ffdb74;color:#132f34;border:0;border-radius:14px;padding:15px;font:bold 17px system-ui;margin:6px 0';
      b.onclick = fn;
      panel.append(b);
    }
  }
  const keys = [
    'saigon_rush_progress_v1',
    ...['basic', 'mixed', 'covered', 'garage'].map((k) => 'saigon_rush_tutorial_v1_' + k),
  ];
  if (routes) {
    const before = keys.map((k) => localStorage.getItem(k));
    window.addEventListener('pagehide', () =>
      keys.forEach((k, i) =>
        before[i] === null ? localStorage.removeItem(k) : localStorage.setItem(k, before[i]),
      ),
    );
  }
  const home = () => location.replace(new URL('../?manual', location.href));
  const manual = location.search === '?manual';
  if (!routes && !manual) {
    show(
      'Saigon Rush · Đo hiệu năng',
      'Giữ máy dọc và mở trang khoảng 1 phút. Bản thử gửi thông số trình duyệt, màn hình, nhịp khung hình và kết quả chơi về máy tính cùng mạng.',
      [
        ['Bắt đầu đo', () => location.replace('./auto/')],
        ['Chơi thử bằng tay', () => location.replace('?manual')],
      ],
    );
    return;
  }
  const block = () => {};
  if (routes) {
    show('Đang tải game…', 'Giữ màn hình sáng và không chuyển ứng dụng.');
    for (const k of ['basic', 'mixed', 'covered', 'garage'])
      localStorage.setItem('saigon_rush_tutorial_v1_' + k, 'won');
  } else panel.style.display = 'none';
  let frames = [],
    prev = 0,
    touches = 0,
    hidden = 0,
    tracking = false;
  function tick(t) {
    if (tracking && prev && t > prev) frames.push(t - prev);
    prev = t;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  document.addEventListener(
    'pointerdown',
    () => {
      touches++;
    },
    true,
  );
  document.addEventListener('visibilitychange', () => {
    prev = 0;
    if (document.hidden) {
      hidden++;
      send({ event: 'background' }).catch(block);
    }
  });
  let startFrame = 0, started = 0;
  const reset = () => {
    startFrame = window.__SAIGON_RUSH__.getRenderStats().renderedFrames;
    started = performance.now();
    frames = [];
    prev = 0;
    tracking = true;
  };
  const summary = () => {
    const f = frames.slice().sort((a, b) => a - b);
    const at = (q) => +(f[Math.floor((f.length - 1) * q)] || 0).toFixed(2);
    return {
      renderedFps: +((window.__SAIGON_RUSH__.getRenderStats().renderedFrames - startFrame) * 1000 / Math.max(1, performance.now() - started)).toFixed(1),
      frames: f.length,
      fps: +((1000 * f.length) / (f.reduce((a, b) => a + b, 0) || 1)).toFixed(1),
      p50: at(0.5),
      p95: at(0.95),
      over50: f.filter((n) => n > 50).length,
      hidden,
      touches,
    };
  };
  try {
    await send({
      event: 'start',
      viewport: [innerWidth, innerHeight, devicePixelRatio],
      browser: navigator.userAgent,
    });
    for (let i = 0; !window.__SAIGON_RUSH__?.ready; i++) {
      if (i > 600) throw Error('Game chưa tải được sau 60 giây');
      await wait(100);
    }
    const game = window.__SAIGON_RUSH__,
      readyMs = Math.round(performance.now());
    const canvas = document.querySelector('#game-canvas');
    await send({ event: 'ready', readyMs, canvas: [canvas.width, canvas.height] });
    if (!routes) {
      reset();
      const report = () => {
        const s = game.getState();
        send({
          event: 'manual',
          ...summary(),
          level: s?.levelId,
          status: s?.status,
          moves: s?.movesCount,
          render: game.getRenderStats(),
        }).catch(block);
        reset();
      };
      setInterval(report, 5000);
      window.addEventListener('pagehide', report);
      return;
    }
    panel.style.cssText +=
      ';background:transparent;display:flex;align-items:flex-start;justify-content:center;padding:0';
    const tag = document.createElement('span');
    tag.style.cssText =
      'margin-top:12vh;background:#103638ee;color:#fff3ba;padding:6px 12px;font:600 14px system-ui;border-radius:12px';
    panel.replaceChildren(tag);
    for (const [index, r] of routes.entries()) {
      tag.textContent = index + 1 + '/6 · ' + (index === 5 ? 'Bàn 15 xe' : r.name);
      const start = performance.now();
      await game.startLevel(index);
      if (game.getState()?.levelId !== r.id) throw Error('Sai màn ' + (index + 1));
      const loadMs = Math.round(performance.now() - start);
      await wait(1950);
      reset();
      await wait(2100);
      const idle = summary();
      reset();
      const render = game.getRenderStats();
      for (const key of r.moves) {
        game.selectVehicle(key);
        await wait(540);
      }
      await wait(1550);
      tracking = false;
      const status = game.getState().status;
      await send({
        event: 'level',
        level: index + 1,
        loadMs,
        idle,
        playing: summary(),
        render,
        status,
        moves: game.getState().movesCount,
      });
      if (status !== 'won') throw Error('Chưa thắng màn ' + (index + 1));
    }
    await send({ event: 'complete', hidden });
    panel.style.background = '#102e33f5';
    panel.style.padding = '7vw';
    show(
      'Đã gửi kết quả 6/6',
      hidden
        ? 'Bạn đã chuyển ứng dụng. Hãy đo lại để có số liệu liền mạch.'
        : 'Bây giờ hãy thử chạm xe, hoàn tác, gợi ý và nghe âm thanh.',
      [
        ['Chơi thử bằng tay', home],
        ['Đo lại', () => location.reload()],
      ],
    );
  } catch (e) {
    await send({ event: 'error', message: String(e).slice(0, 150) }).catch(block);
    panel.style.background = '#102e33f5';
    show('Chưa hoàn tất', String(e), [['Thử lại', () => location.reload()]]);
  }
}
