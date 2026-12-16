import { openPlaytest } from './playtestPanel';
import { drawCurve } from './curvePanel';
import { gaps, recommendedCount } from './curve';
import { type DifficultyReport } from '../core/difficulty';
import { lessonsFor, lessonTitles, type Lesson } from '../levels/tutorial';
import { blankLevel, localEditor, type LevelLoader } from '../levels/levelLoader';
import type { SavedScreen } from './catalog';
import { type LevelData, validateLevelData } from '../core';
import { openCatalog, readCatalog, writeCatalog, draftSafe, type Catalog, type Item } from './catalog';
import { automaticRecipe, bridgeRecipe, nextRange, rangedRecipe, signature, type Recipe, type Candidate } from './production';
import { themes, art } from './pieces';
import { cells } from './layout';

import './library.css';

const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('-');
function fleetSize(l: LevelData) {
  return l.vehicles.length + (l.garages ?? []).reduce((n,g)=>n+g.queue.length,0);
}
function preview(l: LevelData) {
  return `<div class="lib-map" style="grid-template:repeat(${l.gridHeight},1fr)/repeat(${l.gridWidth},1fr)">${[
    ...l.vehicles,
    ...l.obstacles,
  ]
    .map((p) => {
      const footprint = cells(p),
        x = footprint.map((c) => c.x),
        y = footprint.map((c) => c.y);
      return `<div style="grid-area:${Math.min(...y) + 1}/${Math.min(...x) + 1}/${Math.max(...y) + 2}/${Math.max(...x) + 2}">${art(p)}</div>`;
    })
    .join('')}${(l.garages??[]).map(g=>`<div style="grid-area:${g.y+1}/${g.x+1};background:#106965;color:white;font-size:8px;text-align:center">G</div>`).join('')}</div>`;
}
export class Library {
  private dialog = document.createElement('dialog');
  private db?: IDBDatabase;
  private data!: Catalog;
  private mode: 'list' | 'batch' = 'list';
  private worker?: Worker;
  private message = '';
  private recipe: Recipe = automaticRecipe(5, 0);
  private suggest?: () => void;
  private curveOpen = true;

  private base!: LevelData;
  private live: Item[] = [];
  private active = new Set<string>();
  private results = new Map<string, DifficultyReport | null>();
  private inspector?: Worker;
  private get pending() {
    return this.data.chapters.flatMap((c) => c.items);
  }
  constructor(
    private loader: LevelLoader,
    private apply: (level: LevelData, source?: SavedScreen) => void,
    private exit: () => void,
    private focusKey?: string,
  ) {}
  async open() {
    const d = this.dialog;
    d.className = 'lab-library';
    d.setAttribute('aria-label', 'Danh sách màn chơi');
    document.body.append(d);
    let editing = false;
    const edit = this.apply;
    this.apply = (level, source) => {
      editing = true;
      d.close();
      edit(level, source);
    };
    d.onclose = () => {
      this.worker?.terminate();
      this.inspector?.terminate();
      this.db?.close();
      d.remove();
      if (!editing) this.exit();
    };
    d.showModal();
    d.innerHTML = '<p>Đang mở danh sách…</p>';
    try {
      this.db = await openCatalog();
      this.data = await readCatalog(this.db);
      if (!localEditor && this.data.campaign?.revision !== this.loader.campaignRevision)
        this.loader.useCampaign(this.data.campaign);
      const entries = this.loader.getManifestEntries();
      this.live = await Promise.all(
        entries.map(async (entry, i) => ({ key: entry.id, level: await this.loader.loadLevelByIndex(i) })),
      );
      if (!d.open) {
        this.db.close();
        return;
      }
      this.base = blankLevel();
      for (const item of this.pending)
        if (item.target && !this.live.some((row) => row.key === item.target)) delete item.target;
      const done = new Set(entries.map((e) => e.labKey));
      for (const chapter of this.data.chapters) chapter.items = chapter.items.filter((i) => !done.has(i.key));
      if (this.focusKey) this.active.add(this.focusKey);
      this.render();
    } catch {
      d.innerHTML =
        '<p>Không tải được màn hoặc bộ nhớ trình duyệt.</p><form method="dialog"><button>Đóng</button></form>';
    }
  }
  private async save(message: string) {
    const d = this.dialog;
    d.inert = true;
    try {
      await writeCatalog(this.db!, this.data);
      this.message = message;
    } catch {
      this.data = await readCatalog(this.db!);
      this.active.clear();
      this.message = 'Chưa lưu được. Kiểm tra dung lượng hoặc thay đổi ở tab khác.';
    } finally {
      d.inert = false;
      if (d.open) this.render();
    }
  }
  private selectChapter(i: number) {
    const items = this.data.chapters[i]!.items;
    this.active = new Set(items.slice(0, 50).map((item) => item.key));
    this.focusKey = items[0]?.key;
    this.mode = 'list';
  }
  private warn(msg: string) {
    this.dialog.querySelector('.lib-status')!.textContent = msg;
  }
  private review(items: Item[]) {
    const d = this.dialog;
    const selected = items.filter((i) => this.active.has(i.key));
    const remove = d.querySelector<HTMLButtonElement>('#discard-selected');
    if (remove) {
      remove.hidden = !selected.length;
      remove.textContent = 'Xóa ' + selected.length + ' mục';
      d.querySelector('#select-all')!.textContent =
        selected.length === items.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả';
    }

    const all = [
      ...this.live.map((i) => selected.find((s) => s.target === i.key) ?? i),
      ...selected.filter((i) => !i.target),
    ];
    const score = (item: Item) => {
      const r = this.results.get(item.key);
      return r?.status === 'solvable' ? r.score : Infinity;
    };
    const ready = all.every((i) => Number.isFinite(score(i)));
    const btn = d.querySelector<HTMLButtonElement>('#publish');
    const order = d.querySelector<HTMLElement>('#range')!;
    all.sort((a, b) => score(a) - score(b));
    if (ready) {
      const seen = new Set<Lesson>();
      const labels = new Map<string, string>();
      for (const item of all) {
        const fresh = lessonsFor(item.level).filter(id => !seen.has(id));
        for (const id of fresh) seen.add(id);
        if (fresh.length) labels.set(item.key, 'Hướng dẫn · ' + fresh.map(id => lessonTitles[id]).join(' · '));
        if (seen.size === Object.keys(lessonTitles).length) break;
      }
      [...this.live, ...items].forEach((item, i) => {
        const note = d.querySelector<HTMLElement>(`[data-lesson="${i}"]`)!;
        note.textContent = labels.get(item.key) ?? '';
      });
    } else {
      d.querySelectorAll('[data-lesson]').forEach(el => el.textContent = '');
    }
    const panel = d.querySelector<HTMLDetailsElement>('#curve')!;
    const scores = all.map(score);
    panel.hidden = all.length < 2;
    if (ready && !panel.hidden) {
      drawCurve(panel, scores, selected.length, all.map(item => this.active.has(item.key)), this.live.map(score), () => {
        const recipe = bridgeRecipe(scores, crypto.getRandomValues(new Uint32Array(1))[0]!, this.recipe.cover ?? true);
        if (recipe.count) this.run(recipe);
      });
    } else if (!panel.hidden) {
      panel.innerHTML = all.some(i => this.results.has(i.key) && !Number.isFinite(score(i)))
        ? '<summary>Cần kiểm tra lời giải để xem biểu đồ</summary>'
        : '<summary>Đang đo độ khó…</summary>';
    }
    const jump = ready ? gaps(scores)[0] : undefined;
    items.forEach((item, i) => {
      const position = d.querySelector<HTMLElement>('[data-position="' + i + '"]');
      if (position)
        position.textContent = ready && this.active.has(item.key) ? 'Màn ' + (all.indexOf(item) + 1) + ' · ' : '';
    });
    order.textContent =
      selected.length && ready
        ? jump
          ? `Màn ${jump.index} → ${jump.index + 1} tăng ${jump.delta}.`
          : 'Thứ tự mới · Từ dễ đến khó'
        : '';
    if (ready && selected.length && !panel.hidden) {
      const view = document.createElement('button');
      view.textContent = 'Xem biểu đồ';
      view.onclick = () => {
        panel.open = true;
        panel.scrollIntoView({ block: 'start' });
      };
      order.append(' · ', view);
    }
    if (!btn) return;
    btn.disabled = !selected.length || !ready || selected.length > 50;
    btn.textContent =
      selected.length > 50
        ? 'Tối đa 50 màn'
        : !selected.length
          ? 'Chọn màn để áp dụng'
          : !ready
            ? 'Cần kiểm tra lời giải'
            : 'Áp dụng ' + selected.length + ' màn';
  }
  private check(rows: Item[]) {
    const d = this.dialog;
    this.inspector?.terminate();
    const worker = (this.inspector = new Worker(new URL('./scoreWorker.ts', import.meta.url), { type: 'module' }));
    const show = (i: number) => {
      const item = rows[i]!,
        r = this.results.get(item.key);
      const box = d.querySelector<HTMLElement>('[data-grade="' + i + '"]')!;
      if (r?.status === 'solvable') {
        box.dataset.tone = r.score < 30 ? 'low' : r.score < 55 ? 'mid' : 'high';
        box.innerHTML = `<b>${r.score} · ${r.rating}</b>`;
      } else box.textContent = r?.status === 'timeout' ? 'Hết giờ' : r ? 'Vô nghiệm' : 'Lỗi dữ liệu';
    };
    const jobs = rows.flatMap((item, i) => {
      if (this.results.has(item.key)) {
        show(i);
        return [];
      }
      return [{ i, level: item.level }];
    });
    worker.onmessage = (e) => {
      if (worker !== this.inspector || !d.open) return;
      const { i, report } = e.data;
      this.results.set(rows[i]!.key, report);
      if (this.mode === 'batch') {
        this.suggest?.();
        return;
      }
      show(i);
      this.review(this.pending);
    };
    worker.onerror = () => this.warn('Không chạy được phân tích. Mở lại Lab để thử lại.');

    worker.postMessage(jobs);
    this.review(this.pending);
  }
  private ask(title: string, detail: string, action: string, danger = true) {
    const box = document.createElement('dialog');
    box.className = 'lib-sheet lab-confirm';
    box.setAttribute('aria-labelledby', 'confirm-title');
    box.setAttribute('aria-describedby', 'confirm-detail');
    box.innerHTML = `<form method="dialog"><h2 id="confirm-title">${escape(title)}</h2>
      <p id="confirm-detail">${escape(detail)}</p>
      <div><button autofocus value="cancel">Hủy</button>
      <button id="confirm-action" class="${danger ? 'danger' : 'lib-main'}" value="yes">${escape(action)}</button></div></form>`;
    this.dialog.append(box);
    return new Promise<boolean>((resolve) => {
      box.onclose = () => {
        box.remove();
        resolve(box.returnValue === 'yes');
      };
      box.showModal();
    });
  }
  private personalCampaign(changes: Item[], remove: string[]) {
    if (changes.length > 50 || (!changes.length && !remove.length)) throw Error('Chọn từ 1 đến 50 màn.');
    const entries = this.loader.getManifestEntries();
    const current = this.live.filter(item => !remove.includes(item.key));
    if (changes.some(c => c.target && !current.some(item => item.key === c.target)))
      throw Error('Màn gốc đã bị thay đổi hoặc xóa. Hãy lưu thành màn mới.');
    const revised = current.map(item => changes.find(c => c.target === item.key) ?? item);
    const items = [...revised, ...changes.filter(c => !c.target)];
    const seen = new Map<string, string>();
    const rows = items.map(item => {
      const changed = changes.includes(item);
      const previous = entries.find(e => e.id === item.key);
      const report = this.results.get(item.key);
      const score = report?.status === 'solvable' ? report.score : previous?.score;
      if (score === undefined || !validateLevelData(item.level).valid)
        throw Error('Chưa xác minh lời giải cho ' + item.level.name);
      const layout = signature(item.level);
      if (seen.has(layout)) throw Error(item.level.name + ' trùng bố cục với ' + seen.get(layout));
      seen.set(layout, item.level.name);
      // Fresh IDs isolate progress and stars from the original campaign and earlier revisions.
      const id = changed ? 'personal-' + item.key : item.key;
      return { level: { ...item.level, id }, labKey: changed ? item.key : previous?.labKey, score };
    });
    rows.sort((a, b) => a.score - b.score);
    rows.forEach(({ level }, i) => { level.order = i + 1; });
    return { revision: uid(), rows };
  }

  private async restoreOriginal() {
    if (localEditor || !this.data.campaign) return;
    if (!await this.ask('Khôi phục chiến dịch gốc?', 'Thay danh sách đang chơi bằng các màn gốc. Màn tự tạo đã áp dụng sẽ bị gỡ. Bản nháp vẫn được giữ. Hãy xuất JSON trước nếu cần.', 'Khôi phục')) return;
    const next = structuredClone(this.data);
    delete next.campaign;
    for (const item of next.chapters.flatMap(c => c.items)) delete item.target;
    try {
      await writeCatalog(this.db!, next);
      this.loader.useCampaign();
      this.dialog.close();
    } catch (err) {
      this.warn(err instanceof Error ? err.message : 'Không thể khôi phục.');
    }
  }

  private async publish(remove: string[] = []) {

    const d = this.dialog;
    const changes = remove.length ? [] : this.pending.filter((item) => this.active.has(item.key));
    const count = this.live.length - remove.length + changes.filter((c) => !c.target).length;
    const accepted = remove.length
      ? await this.ask(
          remove.length === 1 ? 'Xóa “' + this.live.find((x) => x.key === remove[0])!.level.name + '” khỏi game?'
            : 'Xóa cả ' + remove.length + ' màn trong game?',
          'Các màn chờ duyệt vẫn được giữ lại.', 'Xóa ' + remove.length + ' màn')
      : await this.ask('Áp dụng ' + changes.length + ' thay đổi?',
          (localEditor ? 'Game' : 'Chỉ trình duyệt này') + ' sẽ có ' + count + ' màn, xếp từ dễ đến khó.', 'Áp dụng', false);
    if (!accepted) return;
    d.inert = true;
    this.warn('Đang xác minh và ghi chiến dịch…');
    try {
      const next = structuredClone(this.data);
      for (const chapter of next.chapters) {
        chapter.items = chapter.items.filter((item) => !changes.some((c) => c.key === item.key));
        for (const item of chapter.items) if (item.target && remove.includes(item.target)) delete item.target;
      }
      if (localEditor) {
        const res = await fetch('/__campaign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ expected: this.loader.getManifestEntries(), changes, remove }),
        });
        const manifest = await res.json();
        if (!res.ok) throw Error(manifest.error || 'Chỉ áp dụng trên máy phát triển.');
        this.loader.replaceManifest(manifest);
        try {
          await writeCatalog(this.db!, next);
        } catch {
          // The updated manifest also identifies previously published drafts.
        }
      } else {
        next.campaign = this.personalCampaign(changes, remove);
        await writeCatalog(this.db!, next);
        this.loader.useCampaign(next.campaign);
      }
      this.data = next;
      this.active.clear();
      this.focusKey = undefined;
      this.live = await Promise.all(
        this.loader
          .getManifestEntries()
          .map(async (entry, i) => ({ key: entry.id, level: await this.loader.loadLevelByIndex(i) })),
      );
      this.results.clear();
      this.message = (remove.length ? 'Đã xóa. ' : 'Đã áp dụng. ') + 'Game có ' + this.live.length + ' màn.';
      this.render();
    } catch (e) {
      this.warn(e instanceof Error ? e.message : 'Ghi không thành công.');
    } finally {
      d.inert = false;
    }
  }
  private render() {
    const d = this.dialog;
    this.suggest = undefined;
    if (this.mode !== 'list') {
      d.innerHTML = `<footer><main><button id="back">‹ Danh sách</button><h2>${'Tạo hàng loạt'}</h2><div class="lib-status"></div>${this.batchForm()}</main></footer>`;
      d.querySelector('button')!.onclick = () => {
        this.mode = 'list';
        this.render();
      };
      this.warn(this.message);
      this.bindForms();
      this.message = '';
      return;
    }
    const pending = this.pending;
    const rows = [...this.live, ...pending];
    const row = (item: Item, i: number) => {
      const l = item.level,
        live = i < this.live.length;
      const target = this.live.findIndex((x) => x.key === item.target);
      const edited = live && pending.some((p) => p.target === item.key);
      return `<article class="admin-row" data-index="${i}">
       ${live ? `<strong>${i + 1}</strong>` : `<input type="checkbox" aria-label="Chọn ${escape(l.name)}" ${this.active.has(item.key) ? 'checked' : ''}>`}
       <button class="edit-row">${preview(l)}<span><b>${live ? '' : `<span data-position="${i - this.live.length}"></span>`}${escape(l.name)}</b><small>${edited ? 'Có bản sửa · ' : target >= 0 ? 'Sửa màn ' + (target + 1) + ' · ' : ''}${fleetSize(l)} xe · ${l.dockCapacity} ô${l.garages?.length ? " · Gara "+l.garages.reduce((n,g)=>n+g.queue.length,0)+" xe" : ""}${l.vehicles.some((v) => v.mystery) ? ' · ' + l.vehicles.filter((v) => v.mystery).length + ' bạt' : ''}</small><small data-lesson="${i}"></small></span>
       <span data-grade="${i}">Đang đo…</span></button>
       ${live ? `<button class="discard" title="Xóa màn" aria-label="Xóa màn ${i + 1}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg></button>` : `<button class="discard"  aria-label="Bỏ thay đổi">×</button>`}</article>`;
    };
    d.innerHTML = `<section class="admin">
      <header><h2>Puzzle Lab</h2><button id="files" aria-label="Quản lý màn">•••</button><button id="lib-close" aria-label="Thoát">×</button></header>
      <nav><button id="new-level">＋ Tạo màn</button><button class="lib-main" id="batch">Tạo hàng loạt</button></nav>
      <div class="lib-status" role="status"></div>
      <div class="admin-list">
      ${!localEditor ? '<p>Áp dụng và xóa màn chỉ thay đổi chiến dịch trong trình duyệt này.</p>' : ''}
      <button id="playtest-stats">Thống kê chơi thử <span aria-hidden="true">›</span></button>
      <details id="curve" ${this.curveOpen ? 'open' : ''}></details>
      <h3>Trong game · ${this.live.length} màn</h3>
      ${this.live.map(row).join('') || '<p>Chưa có màn nào được áp dụng.</p>'}
      ${pending.length ? `<h3 id="queued">${localEditor ? 'Chờ duyệt' : 'Bản nháp của bạn'} · ${pending.length} <button id="select-all">Chọn / bỏ tất cả</button></h3>${pending.map((p, i) => row(p, this.live.length + i)).join('')}` : ''}
      <details><summary>Cách tính độ khó</summary>Thang độ khó 0–100, càng cao càng khó. Đoạn đỏ tăng trên 12. Chấm xanh nhạt là màn chờ duyệt. Ba bot chơi 200 lượt mỗi bot. Tỷ lệ thua chiếm 80%, lớp xe chắn 10%, sức ép bãi 10%. Mỗi xe còn phủ bạt lúc đầu cộng 2, tối đa 6. Tổng tối đa 100. Ở bàn 6 xe, 2 màu và 4 ô chờ, trộn kiểu xe cùng màu cộng 2. Chạm màn rồi chọn Phân tích để xem chi tiết.</details></div>
      <div class="admin-bottom"><small id="range"></small>${pending.length ? '<div class="review-actions"><button id="discard-selected" hidden></button><button class="lib-main" id="publish"></button></div>' : '<small>Chạm một màn để sửa hoặc chơi thử.</small><button hidden id="publish"></button>'}</div>
      <dialog class="lib-sheet"><form method="dialog">${!localEditor && this.data.campaign ? '<button id="restore-original">Khôi phục chiến dịch gốc</button>' : ''}<button id="lib-import">Nhập bộ JSON</button><button id="delete-all" ${this.live.length ? '' : 'disabled'}>Xóa tất cả màn trong game</button><button id="lib-export">Xuất danh sách</button><button>Đóng</button></form></dialog><input type="file" accept=".json" id="lib-file" hidden>
      </section>`;
    this.warn(this.message);
    this.message = '';
    const click = (id: string, fn: () => void) =>
      d.querySelector<HTMLButtonElement>('#' + id)?.addEventListener('click', fn);
    const curve = d.querySelector<HTMLDetailsElement>('#curve')!;
    curve.ontoggle = () => { this.curveOpen = curve.open; };
    click('playtest-stats', () => openPlaytest(d, this.live, item => {
      const report = this.results.get(item.key);
      return report?.status === 'solvable' ? report.score : this.loader.getManifestEntries().find(e=>e.id===item.key)?.score;
    }));
    click('lib-close', () => d.close());
    click('restore-original', () => void this.restoreOriginal());
    click('delete-all', () => void this.publish(this.live.map((x) => x.key)));
    click('files', () => d.querySelector('dialog')!.showModal());
    click('lib-export', () => this.exportChapter());
    const file = d.querySelector<HTMLInputElement>('#lib-file')!;
    click('lib-import', () => file.click());
    file.onchange = () => {
      if (file.files?.[0]) void this.importChapter(file.files[0]);
    };
    click('new-level', () =>
      this.apply({
        ...this.base,
        id: 'lab-new',
        name: 'Màn mới',
        subtitle: 'Màn mới',
        tutorialHint: undefined,
        parPeakDock: undefined,
        vehicles: [],
        obstacles: [],
        garages: [],
        order: rows.length + 1,
      }),
    );
    click('batch', () => {
      this.mode = 'batch';
      this.render();
    });
    click('publish', () => void this.publish());
    const discard = async (items: Item[]) => {
      if (!items.length || !(await this.ask(
        items.length === 1 ? 'Xóa “' + items[0]!.level.name + '” khỏi hàng chờ?' : 'Xóa ' + items.length + ' mục chờ duyệt?',
        'Các màn trong game vẫn được giữ nguyên.', 'Xóa ' + items.length + ' mục'))) return;
      const keys = new Set(items.map((item) => item.key));
      for (const chapter of this.data.chapters) chapter.items = chapter.items.filter((item) => !keys.has(item.key));
      for (const key of keys) {
        this.active.delete(key);
        this.results.delete(key);
      }
      this.focusKey = this.pending[0]?.key;
      void this.save('Đã xóa ' + keys.size + ' mục chờ duyệt.');
    };
    click('discard-selected', () => discard(pending.filter((item) => this.active.has(item.key))));
    click('select-all', () => {
      const select = this.active.size !== pending.length;
      this.active = new Set(select ? pending.map((item) => item.key) : []);
      d.querySelectorAll<HTMLInputElement>('article input').forEach((b) => (b.checked = select));
      this.review(pending);
    });
    d.querySelectorAll<HTMLElement>('article').forEach((el, i) => {
      const item = rows[i]!,
        live = i < this.live.length;
      if (!this.curveOpen && item.key === this.focusKey) el.scrollIntoView({ block: 'start' });
      el.querySelector<HTMLButtonElement>('.edit-row')!.onclick = () => {
        const edit = live ? (pending.find((p) => p.target === item.key) ?? item) : item;
        this.apply(structuredClone(edit.level), { key: edit.key, original: edit.level, live: live && edit === item });
      };
      if (live) {
        el.querySelector<HTMLButtonElement>('.discard')!.onclick = () => void this.publish([item.key]);
        return;
      }
      const check = el.querySelector('input')!;
      check.onchange = () => {
        if (check.checked) this.active.add(item.key);
        else this.active.delete(item.key);
        this.review(pending);
      };
      el.querySelector<HTMLButtonElement>('.discard')!.onclick = () => discard([item]);
    });
    this.check(rows);
  }
  private batchForm() {
    return `<form id="lib-batch-form" novalidate>
      <div class="amount"><label for="batch-count">Số màn<small>Tối đa 50 mỗi lần</small></label>
        <button type="button" aria-label="Giảm" data-step="-1">−</button>
        <input id="batch-count" type="number" inputmode="numeric" min="1" max="50" required name="count" value="${this.recipe.count}">
        <button type="button" aria-label="Tăng" data-step="1">+</button></div>
      <fieldset><legend>Độ khó <small>15–100</small></legend>
        <div class="ranges">${['Dễ → Khó', 'Dễ', 'Vừa', 'Khó'].map((t,i) =>
          `<button type="button" data-preset="${i}">${t}</button>`).join('')}</div>
        <div class="score-fields">
          <label>Mức đầu<input name="start" type="number" inputmode="numeric" min="15" max="100" required></label>
          <label>Mức cuối<input name="end" type="number" inputmode="numeric" min="15" max="100" required></label>
        </div>
        <p id="score-note"></p><p id="pace-note"></p>
      </fieldset>
      <label class="cover-option"><input type="checkbox" name="cover" ${this.recipe.cover ? 'checked' : ''}>Phủ bạt xe từ mức Vừa</label>
      <label>Gara từ mức Vừa
        <select name="garage">${['Không dùng', 'Tăng dần · 1–5 xe', '1 xe', '2 xe', '3 xe', '4 xe', '5 xe'].map((label,i) => {
          const value = i === 1 ? 'auto' : Math.max(0,i-1);
          return `<option value="${value}" ${(this.recipe.garage ?? 0) === value ? 'selected' : ''}>${label}</option>`;
        }).join('')}</select>
      </label>
      <p id="batch-error" role="alert"></p>
      <button class="lib-main" type="submit">Tạo để xem trước</button></form>`;
  }
  private exportChapter() {
    const chapter = { items: [...this.live, ...this.pending], name: 'Saigon Rush' };
    const levels = chapter.items.map(({ key, level, special, score, seed, goal }, i) => ({
      ...level,
      id: 'lab-' + key,
      order: i + 1,
      lab: { special, score, seed, goal },
    }));
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ format: 'saigon-rush-v1', name: chapter.name, levels }, null, 2)], {
        type: 'application/json',
      }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = chapter.name + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  private async importChapter(file: File) {
    try {
      const data = JSON.parse(await file.text());
      if (
        data.format !== 'saigon-rush-v1' ||
        typeof data.name !== 'string' ||
        !Array.isArray(data.levels) ||
        !data.levels.length
      )
        throw Error();
      const items: Item[] = data.levels.map((entry: LevelData & { lab?: Partial<Item> }) => {
        const { lab, ...level } = entry;
        if (!draftSafe(level)) throw Error();
        const numeric = (x: unknown, max = 100) =>
          typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max ? x : undefined;
        return {
          key: uid(),
          level,
          special: lab?.special === true,
          score: numeric(lab?.score),
          goal: numeric(lab?.goal),
          seed: numeric(lab?.seed, 4294967295),
        };
      });
      this.data.chapters.push({ name: data.name + ' (nhập)', items });
      this.selectChapter(this.data.chapters.length - 1);
      await this.save('Đã nhập ' + items.length + ' màn.');
    } catch {
      this.warn('Tệp bộ màn không hợp lệ. Màn đã lưu giữ nguyên.');
    }
  }
  private bindForms() {
    const form = this.dialog.querySelector<HTMLFormElement>('#lib-batch-form')!;
    const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
    const count = field('count'), start = field('start'), end = field('end');
    const note = form.querySelector('#score-note')!;
    const presets = [[15, 72], [15, 29], [30, 54], [55, 100]] as const;
    const buttons = form.querySelectorAll<HTMLButtonElement>('[data-preset]');
    const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
    const validate = () => {
      const n = count.valueAsNumber, a = start.valueAsNumber, b = end.valueAsNumber;
      const error = !Number.isInteger(n) || n < 1 || n > 50 ? 'Nhập từ 1 đến 50 màn mỗi lần.'
        : [a,b].some(x => !Number.isInteger(x) || x < 15 || x > 100) ? 'Nhập số nguyên từ 15 đến 100.'
        : b < a ? 'Mức cuối phải bằng hoặc cao hơn mức đầu.' : '';
      form.querySelector('#batch-error')!.textContent = error;
      const min = recommendedCount(a, b);
      form.querySelector('#pace-note')!.textContent = !error && n < min
        ? `Để tăng đều từ ${a} đến ${b}, nên tạo ít nhất ${min} màn.` : '';
      submit.disabled = !!error;
      buttons.forEach((btn,i) => btn.setAttribute('aria-pressed', String(presets[i]![0] === a && presets[i]![1] === b)));
      form.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(btn =>
        btn.disabled = Number(btn.dataset.step) === 1 ? n >= 50 : n <= 1);
      return !error;
    };
    const fill = (a: number, b: number) => {
      start.value = String(a);
      end.value = String(b);
      validate();
    };
    const rows = [...this.live, ...this.pending];
    let edited = false;
    this.suggest = () => {
      if (rows.some(item => !this.results.has(item.key))) {
        note.textContent = 'Đang đo các màn hiện có để gợi ý độ khó tiếp theo…';
        if (!edited) submit.disabled = true;
        return;
      }
      let highest = 0;
      for (const row of rows) {
        const report = this.results.get(row.key);
        if (report?.status === 'solvable') highest = Math.max(highest, report.score);
      }
      const range = nextRange(highest, Math.max(1, Math.min(50, count.valueAsNumber || 1)));
      note.textContent = highest ? 'Cao nhất trong game và hàng chờ là ' + highest + '.'
        : 'Màn mới được xếp từ dễ đến khó.';
      if (!edited) fill(range.start, range.end);
    };
    if (this.message && this.recipe.bounded) { edited = true; fill(this.recipe.start, this.recipe.end); }
    this.suggest();
    form.oninput = (e) => {
      if (e.target === start || e.target === end) edited = true;
      if (!edited && e.target === count) this.suggest?.();
      validate();
    };
    buttons.forEach((button,i) => button.onclick = () => {
      edited = true;
      fill(presets[i]![0], presets[i]![1]);
    });
    form.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(btn => btn.onclick = () => {
      count.value = String(Math.min(50, Math.max(1, (Number(count.value) || 0) + Number(btn.dataset.step))));
      if (!edited) this.suggest?.();
      validate();
    });
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!validate()) return;
      this.recipe = rangedRecipe(count.valueAsNumber, crypto.getRandomValues(new Uint32Array(1))[0]!,
        field('cover').checked, start.valueAsNumber, end.valueAsNumber);
      const garage = field('garage').value;
      this.recipe.garage = garage === 'auto' ? 'auto' : Number(garage);
      this.run();
    };
  }
  private run(recipe = this.recipe) {
    this.inspector?.terminate();
    this.suggest = undefined;
    const d = this.dialog;
    const fail = (msg: string) => {
      this.worker?.terminate();
      this.worker = undefined;
      this.message = msg;
      this.render();
    };
    try {
      const worker = new Worker(new URL('./productionWorker.ts', import.meta.url), { type: 'module' });
      this.worker = worker;
      d.innerHTML =
        '<div class="lib-working"><h3>Đang kiểm tra bố cục…</h3><progress></progress><p role="status"></p><button>Hủy</button></div>';
      d.querySelector('button')!.onclick = () => fail('Đã hủy. Chưa lưu thay đổi.');
      worker.onerror = () => fail('Không chạy được bộ sinh. Hãy thử lại.');
      worker.onmessage = (e) => {
        if (!d.open || worker !== this.worker) return;
        const m = e.data;
        if (m.error) {
          fail('Không tạo được màn. Hãy kiểm tra cấu hình.');
          return;
        }
        if (m.done) {
          const progress = d.querySelector('progress')!;
          progress.max = recipe.count;
          progress.value = m.done;
          d.querySelector('p')!.textContent = `Đã kiểm tra ${m.done}/${recipe.count} · Giữ ${m.kept} màn`;
          return;
        }
        worker.terminate();
        const { list } = m.result as { list: Candidate[]; failed: number; duplicates: number };
        if (!list.length) {
          fail(recipe.bridges ? 'Chưa tìm được màn đệm phù hợp. Hãy thử lại.' : 'Chưa tìm được màn trong khoảng độ khó này. Hãy mở rộng khoảng độ khó.');
          return;
        }
        const items = list.map((c) => ({
          ...c,
          level: {
            ...c.level,
            name: themes[c.level.theme],
            subtitle: fleetSize(c.level) + ' xe · ' + c.level.dockCapacity + ' ô chờ',
          },
          key: uid(),
        }));
        this.data.chapters.push({ name: themes[items[0]!.level.theme], items, generated: true });
        if (recipe.bridges) {
          for (const item of items) this.active.add(item.key);
          this.focusKey = undefined;
          this.curveOpen = true;
        } else this.selectChapter(this.data.chapters.length - 1);
        const result = `Đã tạo ${items.length}/${recipe.count} màn${recipe.bridges ? ' đệm' : ''} có lời giải.`;
        void this.save(result + (items.length < recipe.count ? ' Chưa tìm đủ màn trong khoảng độ khó.' : ''));
      };
      const exclude = [
        ...this.live.map((x) => x.level),
        ...this.data.chapters.flatMap((c) => c.items.map((item) => item.level)),
      ].map(signature);
      worker.postMessage({ base: this.base, recipe, exclude });
    } catch {
      fail('Không mở được bộ sinh nền.');
    }
  }
}
