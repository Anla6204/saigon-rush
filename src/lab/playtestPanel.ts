import type { Item } from './catalog';
import {
  boardKey,
  clearAttempts,
  exportAttempts,
  importAttempts,
  readAttempts,
  summary,
  type Attempt,
  type Source,
} from '../playtest';
import './playtest.css';

const winRate = (n: number | null) => (n === null ? '—' : n + '%');
const duration = (n: number | null) =>
  n === null
    ? '—'
    : n === 0
      ? '<1 giây'
      : n < 60
        ? n + ' giây'
        : Math.floor(n / 60) + ' phút ' + (n % 60) + ' giây';

export function openPlaytest(root: HTMLDialogElement, live: Item[], score: (item: Item) => number | undefined) {
  const panel = document.createElement('dialog');
  panel.className = 'lib-sheet playtest';
  panel.setAttribute('aria-label', 'Thống kê chơi thử');
  root.append(panel);
  panel.innerHTML = `<header><h2>Thống kê chơi thử</h2><button aria-label="Đóng thống kê">×</button></header>
    <div class="pt-tabs"><button data-source="game">Trong game</button><button data-source="lab">Thử trong Lab</button></div>
    <div role="status"></div><div class="pt-data"></div>
    <details><summary>Cách đọc số liệu</summary>
      Tỷ lệ thắng chỉ tính các lượt có kết quả thắng hoặc thua. Thời gian thắng là trung bình các lượt thắng, trừ lúc tạm dừng và ẩn tab.
      Chơi lại tính lượt bắt đầu bằng nút chơi lại. Làm lại giữa chừng tính lượt đang chơi bị khởi động lại. Bài tập và lượt tự giải được bỏ qua.
      <p>Độ khó do mô phỏng. Khi có ít nhất 10 kết quả, Lab đánh dấu màn có tỷ lệ thắng dưới 40% để xem lại.</p>
      Lưu tối đa 2.000 lượt gần nhất trên trình duyệt này, gồm cả dữ liệu nhập. Thêm ?playtest=1 vào đường dẫn game trên máy thử để xuất tệp trong Cài đặt.
    </details>
    <div class="pt-files"><button id="pt-import">Nhập tệp</button><button id="pt-export">Xuất dữ liệu</button>
    <button id="pt-clear">Xóa dữ liệu</button><input type="file" accept=".json" hidden></div>
    <div id="pt-confirm" hidden>Xóa tất cả thống kê trong game và Lab trên trình duyệt này? Các màn chơi vẫn giữ nguyên.
      <div><button id="pt-cancel">Hủy</button><button id="pt-remove">Xóa thống kê</button></div></div>`;
  panel.onclose = () => panel.remove();
  panel.querySelector('header button')!.addEventListener('click', () => panel.close());
  const status = panel.querySelector('[role=status]')!;
  const body = panel.querySelector('.pt-data')!;
  const file = panel.querySelector('input')!;
  const confirm = panel.querySelector<HTMLElement>('#pt-confirm')!;
  const tabs = panel.querySelectorAll<HTMLButtonElement>('[data-source]');
  const campaign = new Map(live.map((item, i) => [boardKey(item.level), { item, order: i + 1 }]));
  let source: Source = 'game';
  function render() {
    confirm.hidden = true;
    tabs.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.source === source)));
    let rows: Attempt[];
    try {
      rows = readAttempts();
    } catch {
      status.textContent = 'Không đọc được dữ liệu trên trình duyệt này.';
      return;
    }
    const data = rows.filter((r) => r.source === source);
    const stats = summary(data);
    const groups = new Map<string, Attempt[]>();
    for (const row of data) {
      if (!groups.has(row.board)) groups.set(row.board, []);
      groups.get(row.board)!.push(row);
    }
    body.innerHTML = `<div class="pt-total">
      <div><b>${stats.attempts}</b>Lượt chơi</div><div><b>${winRate(stats.winRate)}</b>Tỷ lệ thắng</div>
      <div><b>${duration(stats.seconds)}</b>Thời gian thắng TB</div></div>
      <p class="pt-breakdown">${stats.wins} thắng · ${stats.losses} thua · ${stats.restarts} làm lại · ${stats.quits} bỏ dở</p>
      ${stats.attempts ? '<p class="pt-base">Tỷ lệ thắng tính trên ' + stats.finished + ' lượt đã thắng hoặc thua.</p>' : ''}`;
    if (!data.length) {
      body.insertAdjacentHTML(
        'beforeend',
        `<p class="pt-empty">${source === 'game' ? 'Chơi một màn trong game hoặc nhập tệp từ máy thử để xem kết quả.' : 'Chọn một màn trong Lab rồi bấm Chơi thử để ghi nhận kết quả.'}</p>`,
      );
    }
    const rank = (key: string) => campaign.get(key)?.order ?? Infinity;
    const sorted = Array.from(groups.entries()).sort(([a], [b]) => rank(a) - rank(b));
    for (const [key, group] of sorted) {
      const last = group[group.length - 1]!;
      const entry = campaign.get(key);
      const s = summary(group);
      const review = s.finished >= 10 && s.wins / s.finished < 0.4;
      const difficulty = entry && score(entry.item);
      const row = document.createElement('details');
      row.className = 'pt-row';
      row.innerHTML = `<summary><span><b></b><small>${difficulty !== undefined ? 'Độ khó ' + difficulty + ' · ' : ''}${s.attempts} lượt · ${s.finished} kết quả</small></span>
        <span class="pt-rate">${winRate(s.winRate)}<small>${review ? 'Nên xem lại' : s.finished < 10 ? 'Ít dữ liệu' : 'Thắng'}</small></span></summary>
        <div class="pt-more"><div>Thắng / thua<b>${s.wins} / ${s.losses}</b></div>
        <div>Thời gian thắng TB<b>${duration(s.seconds)}</b></div>
        <div>Tỷ lệ thua<b>${winRate(s.finished ? Math.round((100 * s.losses) / s.finished) : null)}</b></div>
        <div>Lượt có kết quả<b>${s.finished}</b></div>
        <div>Đầy ô chờ<b>${s.full}</b></div><div>Kẹt đường<b>${s.blocked}</b></div>
        <div>Chơi lại<b>${s.retries}</b></div><div>Bỏ dở<b>${s.quits}</b></div>
        <div>Gợi ý<b>${s.hints}</b></div><div>Lùi<b>${s.undos}</b></div>
        <div>Làm lại giữa chừng<b>${s.restarts}</b></div><div>Lượt đi TB<b>${(group.reduce((a, b) => a + b.moves, 0) / s.attempts).toFixed(1)}</b></div></div>`;
      row.querySelector('summary b')!.textContent = entry
        ? 'Màn ' + entry.order + ' · ' + entry.item.level.name
        : source === 'game'
          ? last.name + ' · Bản khác'
          : last.name;
      if (review) row.classList.add('pt-warn');
      body.append(row);
    }
    panel.querySelector<HTMLButtonElement>('#pt-export')!.disabled = !rows.length;
    panel.querySelector<HTMLButtonElement>('#pt-clear')!.disabled = !rows.length;
  }
  tabs.forEach(
    (btn) =>
      (btn.onclick = () => {
        source = btn.dataset.source as Source;
        status.textContent = '';
        render();
      }),
  );
  panel.querySelector('#pt-export')!.addEventListener('click', () => {
    try {
      exportAttempts();
      status.textContent = 'Đã xuất cả hai nhóm lượt chơi.';
    } catch {
      status.textContent = 'Không thể xuất dữ liệu.';
    }
  });
  panel.querySelector('#pt-import')!.addEventListener('click', () => file.click());
  file.onchange = async () => {
    try {
      const f = file.files?.[0];
      if (!f) return;
      if (f.size > 2000000) throw Error();
      const n = importAttempts(await f.text());
      status.textContent = n ? 'Đã nhập ' + n + ' lượt mới.' : 'Không có lượt mới trong tệp.';
      render();
    } catch {
      status.textContent = 'Tệp không hợp lệ hoặc vượt giới hạn 2.000 lượt. Dữ liệu cũ vẫn được giữ.';
    } finally {
      file.value = '';
    }
  };
  panel.querySelector('#pt-clear')!.addEventListener('click', () => {
    confirm.hidden = false;
    confirm.scrollIntoView({ block: 'nearest' });
  });
  panel.querySelector('#pt-cancel')!.addEventListener('click', () => (confirm.hidden = true));
  panel.querySelector('#pt-remove')!.addEventListener('click', () => {
    try {
      clearAttempts();
      status.textContent = 'Đã xóa thống kê trên trình duyệt này.';
      render();
    } catch {
      status.textContent = 'Không thể xóa dữ liệu.';
    }
  });
  render();
  panel.showModal();
}
