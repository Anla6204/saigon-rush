import { gaps, maxStep } from './curve';

export function drawCurve(panel: HTMLDetailsElement, scores: number[], selected: number,
  pending: boolean[], live: number[], create: () => void) {
  const n = scores.length;
  const jumps = gaps(scores);
  const count = jumps.reduce((sum, gap) => sum + gap.targets.length, 0);
  const compare = selected && live.length > 1 && live.every(Number.isFinite)
    ? `Bước tăng lớn nhất từ ${maxStep(live)} → ${maxStep(scores)}.`
    : `Bước tăng lớn nhất là ${maxStep(scores)}.`;
  const title = selected ? 'Sau khi áp dụng' : 'Trong game';
  const x = (i: number) => 3 + 94 * i / (n - 1);
  const y = (v: number) => 96 - 0.92 * v;
  const line = scores.map((s, i) => x(i) + ',' + y(s)).join(' ');
  const alerts = jumps.map(g =>
    `<line x1="${x(g.index-1)}" y1="${y(g.from)}" x2="${x(g.index)}" y2="${y(g.to)}"/>`).join('');
  panel.innerHTML = `<summary>Biểu đồ độ khó · ${n} màn
    <span class="${jumps.length ? 'curve-warn' : ''}">${jumps.length ? jumps.length + ' đoạn tăng nhanh' : scores[0] + ' – ' + scores[n-1]}</span></summary>
    <div class="curve-body">
      <div class="curve-info"><span>${title}</span><strong aria-live="polite"></strong></div>
      <div class="curve-chart">
        <div class="curve-scale"><span>100</span><span>50</span><span>0</span></div>
        <div class="curve-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 4H100M0 50H100M0 96H100" class="curve-grid"/>
            <polygon points="3,96 ${line} 97,96" fill="#08766b15"/>
            <polyline points="${line}" fill="none" stroke="#08766b"/>
            <g stroke="#c64224">${alerts}</g>
          </svg>
          ${n <= 25 ? scores.map((s, i) => `<i class="${pending[i] ? 'proposed' : ''}" style="left:${x(i)}%;top:${y(s)}%"></i>`).join('') : ''}
          <b></b>
          <input type="range" min="1" max="${n}" value="${jumps[0] ? jumps[0].index+1 : selected ? pending.indexOf(true)+1 : n}" aria-label="Xem độ khó từng màn">
        </div>
      </div>
      <div class="curve-axis"><span>Màn 1</span><span>Trượt để xem độ khó</span><span>Màn ${n}</span></div>
      ${jumps.length ? `<div class="curve-gaps">
          ${jumps.map(g => `<div>Màn ${g.index} → ${g.index+1} <strong>+${g.delta}</strong></div>`).join('')}
        </div>` : ''}
      ${count ? `<button id="fill-gaps">Tạo thử ${count} màn đệm</button>` : ''}
      <small>${count ? 'Màn mới sẽ vào hàng chờ duyệt.' : compare}</small>
    </div>`;
  const input = panel.querySelector('input')!;
  const dot = panel.querySelector<HTMLElement>('.curve-plot b')!;
  const label = panel.querySelector('.curve-info strong')!;
  const focus = () => {
    const i = input.valueAsNumber - 1;
    const text = `Màn ${i + 1} · Độ khó ${scores[i]}${pending[i] ? ' · Chờ duyệt' : ''}`;
    label.textContent = text;
    input.setAttribute('aria-valuetext', text);
    dot.style.left = x(i) + '%';
    dot.style.top = y(scores[i]!) + '%';
  };
  input.oninput = focus;
  focus();
  panel.querySelector('#fill-gaps')?.addEventListener('click', create);
}
