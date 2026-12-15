import { LAB_RUNS, type DifficultyReport } from '../core/difficulty';

export function analysisPanel(r: DifficultyReport | undefined, busy: boolean) {
  if (busy) return `<p role="status">Đang kiểm tra lời giải và chạy ${LAB_RUNS * 3} lượt mô phỏng…</p>`;
  if (!r) return '<p>Không chạy được phân tích. Đóng bảng rồi thử lại.</p>';
  const tune = `<div class="lab-tune"><button data-bay="-1" ${r.capacity <= 3 ? 'disabled' : ''}>− 1 ô</button><strong>${r.capacity} ô chờ</strong><button data-bay="1" ${r.capacity >= 10 ? 'disabled' : ''}>+ 1 ô</button></div>`;
  const stats = `<div class="lab-stats"><div>Xe ra ngay<b>${r.exits}/${r.total}</b></div><div>Lớp chắn<b>${r.depth ?? 'Kẹt'}</b></div><div>Đỉnh bãi<b>${r.status === 'solvable' ? r.peak + '/' + r.capacity : '—'}</b></div></div>`;
  if (r.status !== 'solvable')
    return (
      stats +
      `<p>${r.status === 'timeout' ? 'Hết thời gian kiểm tra. Chưa thể kết luận màn có lời giải.' : 'Không có lời giải. Thử đổi hướng xe, tăng ô chờ hoặc chọn Tạo màn → Xếp lại xe hiện có.'}</p>${tune}`
    );
  const bar = (name: string, wins: number) => {
    const percent = (100 * wins) / r.runs;
    return `<div class="lab-rate"><span>${name}</span><meter min="0" max="${r.runs}" value="${wins}" aria-label="${name}"></meter><b>${percent.toLocaleString('vi-VN')}%</b></div>`;
  };
  const advice =
    r.capacity > 2 * r.colors
      ? 'Bãi không thể tràn với số màu này. Giảm ô chờ nếu muốn tăng thử thách.'
      : r.greedy / r.runs < 0.2
        ? 'Bot cơ bản thắng dưới 20%. Thử thêm ô chờ hoặc mở một lối ra.'
        : r.greedy / r.runs > 0.9
          ? 'Bot cơ bản thắng trên 90%. Phù hợp để làm quen.'
          : 'Đổi số ô chờ để thử lại trên cùng bố cục.';
  return `<div class="lab-grade"><strong>${r.score}/100 · ${r.rating}</strong><span>Có lời giải</span></div>
 <div class="lab-scale"><i style="width:${r.score}%"></i></div>
 <p class="lab-advice">${advice}</p>
 ${tune}
 <details><summary>Xem kết quả mô phỏng</summary>
 ${stats}
 <b>Tỷ lệ thắng · ${r.runs} lượt mỗi bot</b>
 ${bar('Ngẫu nhiên', r.random)}${bar('Ưu tiên màu', r.greedy)}${bar('Nhìn 2 nước', r.planner)}
 <small>Đổi trực tiếp trên bản nháp, có thể hoàn tác. Tỷ lệ mô phỏng không dự đoán chính xác người chơi.</small></details>
 <details><summary>Cách đọc chỉ số</summary><small>Điểm càng cao càng khó. Mỗi xe còn phủ bạt lúc đầu cộng 2 điểm, tối đa 6 điểm. Bàn 6 xe, 2 màu và 4 ô chờ cộng 2 điểm khi xe cùng màu khác kiểu. Tổng tối đa 100. Điểm dựa trên tỷ lệ thua của ba bot (80%), độ sâu chuỗi chắn (10%) và sức ép bãi (10%). Lớp chắn là số đợt dọn xe trước khi nhóm cuối có thể ra, chỉ tính xe trên đường. Đỉnh bãi tính trước khi ghép theo lời giải đã kiểm tra. Có ${r.risk} lựa chọn gây thua ngay dọc lời giải này. Bot cơ bản ưu tiên màu có nhiều xe nhất trong bãi. Bot nhìn trước còn xét khả năng ghép ở lượt kế và số lối ra.</small></details>`;
}
