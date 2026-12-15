import type { DifficultyReport } from '../core/difficulty';
import type { LevelLoader } from '../levels/levelLoader';
import { analysisPanel } from './analysisPanel';
import {
  createElement,
  X,
  Dices,
  Gauge,
  FolderOpen,
  Save,
  Lock,
  LockOpen,
  SlidersHorizontal,
  RotateCw,
  Undo2,
  Redo2,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Check,
  Play,
} from 'lucide';
import type { GameSceneController } from '../render/GameSceneController';
import {
  ColorGroup,
  Direction,
  LevelData,
  LightingTheme,
  ObstacleType,
  VehicleType,
  createInitialGameState,
  checkVehicleExitPath,
  VEHICLE_DEFAULT_LENGTH,
  validateLevelData,
} from '../core';
import { COLOR_PALETTE } from '../render/palette';
import { SolverClient } from '../solver/SolverClient';

import { arrange, canPlace, cells, directions, type Piece } from './layout';
import { art, names, obstacles, themes } from './pieces';
import './lab.css';
import { saveScreen, type SavedScreen } from './catalog';
import { Library } from './Library';

import {
  generateLevel,
  difficultyNames,
  carCounts,
  capacities,
  maxColors,
  type GeneratorOptions,
  type Difficulty,
} from './generator';
type LabTool = 'vehicle' | 'obstacle';
const colors = Object.keys(COLOR_PALETTE) as ColorGroup[];
const arrows = ['↑', '→', '↓', '←'];
const headings = ['Lên', 'Phải', 'Xuống', 'Trái'];
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export class PuzzleLabModal {
  private container: HTMLElement;
  private solver: SolverClient;
  private onTestPlay: (level: LevelData) => void;
  private onClose: () => void;

  private draft!: LevelData;
  private activeTool: LabTool = 'vehicle';
  private selectedVehicleType: VehicleType = 'taxi';
  private selectedColor: ColorGroup = 'cyan';
  private selectedDir: Direction = 'N';
  private selectedMystery = false;
  private selectedObstacleType: ObstacleType = 'banhmi_cart';
  private idSeq = 100;
  private selectedId: string | null = null;
  private undo: LevelData[] = [];
  private redo: LevelData[] = [];
  private note = '';
  private firstMove = '';
  private revision = 0;
  private analysis = false;
  private report?: DifficultyReport;
  private settings = false;
  private busy = false;
  private auto = false;

  private config: GeneratorOptions = { difficulty: 'normal', cover: true, cars: 12, colors: 4, capacity: 6 };

  private generatorPanel() {
    const { difficulty, cars, colors, capacity } = this.config;
    const select = (key: string, label: string, values: number[], current: number) =>
      `<label>${label}<select id="gen-${key}">${values.map((n) => `<option ${n === current ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    const explanation = {
      easy: 'Mỗi màu một loại xe, nhiều lối ra trống.',
      normal: 'Trộn loại xe và thêm vật cản ở giữa bàn.',
      hard: 'Nhiều xe chắn nhau, cần mở đường theo thứ tự.',
    };
    return `<div class="lab-generator">
      <b>Độ khó</b>
      <div class="gen-choices">${Object.entries(difficultyNames)
        .map(
          ([key, label], i) =>
            `<button data-difficulty="${key}" aria-pressed="${difficulty === key}"><span aria-hidden="true">${'★'.repeat(i + 1)}</span>${label}</button>`,
        )
        .join('')}</div>
      <small>${explanation[difficulty]}</small>
      <div class="gen-fields">
        ${select('cars', 'Số xe', carCounts, cars)}
        ${select(
          'colors',
          'Số màu',
          Array.from({ length: maxColors(cars) }, (_, i) => i + 1),
          colors,
        )}
        ${select('capacity', 'Ô chờ', capacities, capacity)}
      </div>
      <small>${cars / 3} bộ ba · Tối đa ${maxColors(cars)} màu với ${cars} xe</small>
      <label class="lab-cover"><input id="gen-cover" type="checkbox" ${this.config.cover ? 'checked' : ''}>Phủ bạt xe đang bị chắn</label>
      ${this.pieces.some((p) => p.locked) ? '<small>Giữ vật đã khóa và kích thước lưới.</small>' : ''}
      <button id="lab-generate">Tạo màn mới</button>
          <button id="lab-arrange" ${!validateLevelData(this.draft).valid || this.draft.garages?.length ? 'disabled' : ''}>Xếp lại xe hiện có</button>
    </div>`;
  }

  constructor(
    container: HTMLElement,
    private scene: GameSceneController,
    private loader: LevelLoader,
    solver: SolverClient,
    onTestPlay: (level: LevelData) => void,
    onClose: () => void,
  ) {
    this.container = container;
    this.solver = solver;
    this.onTestPlay = onTestPlay;
    this.onClose = onClose;
  }

  public manage(focusKey?: string) {
    this.close();
    void new Library(
      this.loader,
      (level, source) => {
        if (source) this.sources.set(level, source);
        this.draft = level;
        this.undo = [];
        this.redo = [];
        this.reset();
        this.note = level.name;
        this.open();
      },
      this.onClose,
      focusKey,
    ).open();
  }
  public open(seedLevel?: LevelData): void {
    if (seedLevel) {
      this.draft = structuredClone(seedLevel);
      this.undo = [];
      this.redo = [];
      this.reset();
    }
    this.auto = this.settings = false;
    window.addEventListener('resize', this.resize);
    this.container.classList.remove('hidden');
    this.render();
  }

  private resize = () => this.render();
  private stopSlide?: () => void;
  private switchMap(theme: LightingTheme, step: number) {
    this.stopSlide?.();
    const snapshot = this.scene.snapshotEditor();
    this.settings = false;
    this.commit({ ...this.draft, theme });
    if (!snapshot) return;
    const canvas = document.getElementById('game-canvas')!;
    const grid = this.container.querySelector('.lab-grid')!;
    snapshot.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:20';
    document.body.append(snapshot);
    const opts = { duration: 440, easing: 'cubic-bezier(.3,.05,.2,1)' };
    const out = snapshot.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(' + step * 100 + '%)' }],
      opts,
    );
    const enter = [{ transform: 'translateX(' + -step * innerWidth + 'px)' }, { transform: 'translateX(0)' }];
    const a = canvas.animate(enter, opts),
      b = grid.animate(enter, opts);
    this.stopSlide = () => {
      snapshot.remove();
      out.cancel();
      a.cancel();
      b.cancel();
      this.stopSlide = undefined;
    };
    out.onfinish = this.stopSlide;
  }

  public close(): void {
    this.analysis = false;
    this.stopSlide?.();
    window.removeEventListener('resize', this.resize);
    this.revision++;
    this.busy = false;
    this.note = '';
    this.container.classList.add('hidden');
  }

  private reset() {
    this.analysis = false;
    this.report = undefined;
    this.selectedId = null;
    this.note = '';
    this.firstMove = '';
    this.busy = false;
    this.revision++;
  }
  private sources = new WeakMap<LevelData, SavedScreen>();
  private commit(
    next: LevelData,
    note = '',
    selected: string | null = null,
    source: SavedScreen | null | undefined = this.sources.get(this.draft),
  ) {
    if (source) this.sources.set(next, source);
    this.undo.push(this.draft);
    if (this.undo.length > 60) this.undo.shift();
    this.redo = [];
    this.draft = next;
    this.reset();
    this.note = note;
    this.selectedId = selected;
    this.render();
  }
  private get pieces(): Piece[] {
    return [...this.draft.vehicles, ...this.draft.obstacles];
  }
  private get selected() {
    return this.pieces.find((p) => p.id === this.selectedId);
  }
  private choose(piece?: Piece) {
    this.selectedId = piece?.id ?? null;
    this.note = '';
    this.firstMove = '';
    if (piece && 'color' in piece) {
      this.auto = false;
      this.activeTool = 'vehicle';
      this.selectedVehicleType = piece.type;
      this.selectedColor = piece.color;
      this.selectedDir = piece.direction;
      this.selectedMystery = !!piece.mystery;
    } else if (piece) {
      this.auto = false;
      this.activeTool = 'obstacle';
      this.selectedObstacleType = piece.type;
    }
    this.render();
  }
  private brush(x: number, y: number): Piece {
    const old = this.selected;
    if (old) return { ...old, x, y };
    const id = 'lab-' + this.idSeq;
    return this.activeTool === 'vehicle'
      ? {
          x,
          y,
          id,
          type: this.selectedVehicleType,
          direction: this.selectedDir,
          color: this.selectedColor,
          mystery: this.selectedMystery || undefined,
        }
      : { x, y, id, type: this.selectedObstacleType };
  }
  private apply(piece: Piece, keep = false) {
    if (this.pieces.some((p) => p.locked && p.id === piece.id)) {
      this.note = 'Mở khóa trước khi chỉnh sửa.';
      this.render();
      return;
    }
    if (!canPlace(this.draft, piece)) {
      this.note = 'Không đủ chỗ. Hãy đổi hướng hoặc chọn vị trí trống khác.';
      this.render();
      return;
    }
    const next = {
      ...this.draft,
      vehicles: this.draft.vehicles.filter((v) => v.id !== piece.id),
      obstacles: this.draft.obstacles.filter((v) => v.id !== piece.id),
    };
    if ('color' in piece) next.vehicles.push(piece);
    else next.obstacles.push(piece);
    this.commit(next, '', keep ? piece.id : null);
  }
  private changeBrush() {
    const p = this.selected;
    if (p?.locked) {
      this.choose(p);
      this.note = 'Mở khóa trước khi sửa.';
      this.render();
      return;
    }
    if (!p) {
      this.render();
      return;
    }
    if ('color' in p) {
      const v = {
        ...p,
        type: this.selectedVehicleType,
        color: this.selectedColor,
        direction: this.selectedDir,
        mystery: this.selectedMystery || undefined,
        length: p.type === this.selectedVehicleType ? p.length : undefined,
      };
      // Rotate around either end when the old tail is against a wall.
      const targets = [
        v,
        ...cells(p).flatMap((anchor) =>
          cells({ ...v, x: 0, y: 0 }).map((delta) => ({ ...v, x: anchor.x - delta.x, y: anchor.y - delta.y })),
        ),
      ];
      const fit = targets.find((t) => canPlace(this.draft, t));
      if (fit) this.apply(fit, true);
      else {
        this.selectedVehicleType = p.type;
        this.selectedDir = p.direction;
        this.note = 'Hướng này bị chắn. Di chuyển xe trước khi xoay.';
        this.render();
      }
    } else this.apply({ ...p, type: this.selectedObstacleType }, true);
  }
  private render() {
    if (this.container.classList.contains('hidden')) return;
    const level = this.draft;
    const { gridWidth: w, gridHeight: h } = level;

    const val = validateLevelData(level);
    const selection = this.selected;
    const used = new Set(
      [...this.pieces, ...(level.garages ?? []), ...(level.garages ?? []).flatMap((g) => g.queue)].map((p) => p.id),
    );
    while (used.has('lab-' + this.idSeq)) this.idSeq++;
    const fleet = [...level.vehicles, ...(level.garages ?? []).flatMap((g) => g.queue)];
    const counts = colors.map((c) => fleet.filter((v) => v.color === c).length);
    const missing = counts.findIndex((n) => n % 3 !== 0);
    const issue = !fleet.length
      ? 'Thêm 3 xe cùng màu để bắt đầu.'
      : missing !== -1
        ? `Thêm ${3 - (counts[missing]! % 3)} xe màu ${COLOR_PALETTE[colors[missing]!].labelVi.toLowerCase()} để đủ bộ.`
        : !val.valid
          ? 'Kiểm tra lại vị trí xe và vật cản.'
          : '';
    const state = createInitialGameState(level);
    const exits = state.boardVehicles.filter((v) => checkVehicleExitPath(state, v).canExit);
    const blocked = selection && 'color' in selection && !exits.some((v) => v.id === selection.id);
    const hint = selection
      ? blocked
        ? 'Xe bị chắn · Kéo để dời'
        : 'Kéo hoặc chạm ô trống để dời'
      : this.activeTool === 'vehicle'
        ? names[this.selectedVehicleType] +
          ' · ' +
          VEHICLE_DEFAULT_LENGTH[this.selectedVehicleType] +
          ' ô · Kéo vào ô trống'
        : 'Kéo vật cản vào ô trống';
    const layer = this.pieces
      .map((p) => {
        const footprint = cells(p),
          xs = footprint.map((c) => c.x),
          ys = footprint.map((c) => c.y);
        const left = Math.min(...xs),
          top = Math.min(...ys);
        const title =
          'color' in p
            ? `${names[p.type]} · ${COLOR_PALETTE[p.color].labelVi} · ${headings[directions.indexOf(p.direction)]}`
            : obstacles[p.type];
        return `<button class="lab-piece ${p.locked ? 'pinned' : ''} ${selection === p ? 'picked' : ''} ${p.id === this.firstMove ? 'first' : ''}" data-piece="${escape(p.id)}" title="${title}" aria-label="${title}" style="grid-area:${top + 1}/${left + 1}/${Math.max(...ys) + 2}/${Math.max(...xs) + 2}"></button>`;
      })
      .join('');
    const board = Array.from({ length: w * h }, (_, i) => {
      const x = i % w,
        y = Math.floor(i / w);
      const garage = level.garages?.some((g) => g.x === x && g.y === y);
      return `<button class="lab-cell" data-x="${x}" data-y="${y}" aria-label="Cột ${x + 1}, hàng ${y + 1}" style="grid-area:${y + 1}/${x + 1}" ${garage ? 'disabled' : ''}>${garage ? 'G' : ''}</button>`;
    }).join('');
    const options = (labels: Record<string, string>, value: string) =>
      Object.entries(labels)
        .map(([key, label]) => `<option value="${key}" ${key === value ? 'selected' : ''}>${label}</option>`)
        .join('');
    const size = (id: string, label: string, n: number, min: number, max: number) =>
      `<label>${label}<input id="lab-${id}" type="number" min="${min}" max="${max}" value="${n}"></label>`;
    const vehicles = this.activeTool === 'vehicle';
    const paint = COLOR_PALETTE[this.selectedColor];
    const obstacle = this.selectedObstacleType;
    const icon = (i: typeof X) => createElement(i, { width: 19, height: 19, 'stroke-width': 2.5 }).outerHTML;
    const arrow = (key: string, dir: number, label: string) =>
      `<button data-cycle="${key}" data-step="${dir}" title="${label}" aria-label="${label}">${icon(dir === 1 ? ChevronRight : ChevronLeft)}</button>`;
    const tool = (id: string, i: typeof X, label: string, disabled = false) =>
      `<button id="lab-${id}" title="${label}" aria-label="${label}" ${disabled ? 'disabled' : ''}>${icon(i)}</button>`;
    this.container.innerHTML = `
      <header class="lab-header">
        <div class="lab-map">${arrow('map', -1, 'Bản đồ trước')}
          <button id="lab-settings" aria-expanded="${this.settings}" title="Cấu hình màn"><strong>${themes[level.theme]}</strong><small>${icon(SlidersHorizontal)} ${w} × ${h} · ${level.dockCapacity} ô chờ</small></button>
          ${arrow('map', 1, 'Bản đồ sau')}</div>
        <button id="lab-library" aria-label="Danh sách màn">${icon(FolderOpen)} Danh sách</button>
        <button id="lab-save" aria-label="Lưu màn">${icon(Save)} Lưu</button>
      </header>
      <div class="lab-grid" style="--w:${w};--h:${h}">${board}${layer}</div>
      <footer class="lab-bottom">
        <div class="lab-context">
          ${selection ? tool('pin', selection.locked ? LockOpen : Lock, selection.locked ? 'Mở khóa' : 'Khóa') + tool('delete', Trash2, 'Xóa', !!selection.locked) + tool('done', Check, 'Xong') : ''}
          <div class="lab-solver-msg" role="status">${escape(this.note || (selection ? hint : issue || hint))}</div>
        </div>
        <div class="lab-bays">
          <div class="lab-fleet">
            <small><i style="background:${paint.cssHex}"></i>${paint.labelVi} · ${counts[colors.indexOf(this.selectedColor)]} xe</small>
            ${arrow('color', -1, 'Màu trước')}
            ${(Object.keys(names) as VehicleType[]).map((type) => `<button data-type="${type}" aria-label="${names[type]}" title="${names[type]} · ${VEHICLE_DEFAULT_LENGTH[type]} ô" aria-pressed="${vehicles && type === this.selectedVehicleType}">${art({ type, color: this.selectedColor, x: 0, y: 0, id: '', direction: 'N' })}</button>`).join('')}
            ${arrow('color', 1, 'Màu sau')}
          </div>
          <div class="lab-object">
            <small>${obstacles[obstacle]}</small>
            ${arrow('obs', -1, 'Vật cản trước')}
            <button data-obs="${obstacle}" aria-label="${obstacles[obstacle]}" aria-pressed="${!vehicles}">${art({ id: '', type: obstacle, x: 0, y: 0 })}</button>
            ${arrow('obs', 1, 'Vật cản sau')}
          </div>
        </div>
        <div class="lab-tools">
          ${tool('undo', Undo2, 'Hoàn tác', !this.undo.length)}${tool('redo', Redo2, 'Làm lại', !this.redo.length)}
          <button id="lab-turn" title="Xoay xe" ${vehicles ? '' : 'disabled'}>${icon(RotateCw)} <b>${arrows[directions.indexOf(this.selectedDir)]}</b></button>
          <button id="lab-auto" aria-label="Tạo màn" aria-expanded="${this.auto}">${icon(Dices)} Tạo màn</button>

          <button id="lab-solve-btn" ${!val.valid || this.busy ? 'disabled' : ''}>${icon(Gauge)}Phân tích</button>
          <button id="lab-play-btn" ${val.valid ? '' : 'disabled'}>${icon(Play)} Chơi thử</button>
        </div>
      </footer>
      <div class="lab-shade" ${this.auto || this.settings || this.analysis ? '' : 'hidden'}></div>
      <section class="lab-pop" ${this.auto || this.settings || this.analysis ? '' : 'hidden'}>
        <header>${this.analysis ? 'Phân tích độ khó' : this.auto ? 'Tạo màn' : 'Cấu hình màn'}${tool('collapse', X, 'Đóng cấu hình')}</header>
        ${this.analysis ? `<div class="lab-analysis">${analysisPanel(this.report, this.busy)}</div>` : ''}
        ${this.auto ? this.generatorPanel() : ''}
        <div class="lab-settings" ${this.settings ? '' : 'hidden'}>
          <label>Tên màn<input id="lab-name" value="${escape(level.name)}"></label>
          <label>Bản đồ<select id="lab-theme">${options(themes, level.theme)}</select></label>
          <div class="gen-fields">${size('w', 'Số cột', w, 3, 12)}${size('h', 'Số hàng', h, 3, 12)}${size('capacity', 'Ô chờ', level.dockCapacity, 3, 10)}</div>
          <label class="lab-cover"><input id="lab-mystery" type="checkbox" ${this.selectedMystery ? 'checked' : ''}> Phủ bạt xe đang chọn</label>
          <details><summary>Tệp và xóa bàn</summary><div class="lab-files"><button id="lab-import-btn">Nhập JSON</button><button id="lab-export-btn">Xuất JSON</button></div>
          <input id="lab-file-input" type="file" accept=".json" hidden>
          <button id="lab-clear-btn">Xóa bàn</button></details>
        </div>
        ${this.note && !this.analysis ? `<small>${escape(this.note)}</small>` : ''}
      </section>`;
    const grid = this.container.querySelector<HTMLElement>('.lab-grid')!;
    const rect = this.scene.showEditor(
      level,
      state,
      this.container.querySelector('.lab-header')!.getBoundingClientRect().bottom,
      matchMedia('(max-height:550px) and (min-width:700px)').matches
        ? innerHeight - 10
        : this.container.querySelector('.lab-bottom')!.getBoundingClientRect().top,
    );
    for (const [k, v] of Object.entries(rect)) grid.style.setProperty(k, v + 'px');
    this.bindHandlers();
  }
  private bindHandlers() {
    const el = this.container;
    const level = this.draft;
    const grid = el.querySelector<HTMLElement>('.lab-grid')!;
    const message = el.querySelector<HTMLElement>('.lab-solver-msg')!;
    const original = message.textContent;
    function clearPreview() {
      grid.querySelectorAll('.possible,.collision').forEach((t) => t.classList.remove('possible', 'collision'));
      message.textContent = original;
    }
    const preview = (p: Piece) => {
      clearPreview();
      const ok = canPlace(level, p);
      if (!ok) message.textContent = 'Vị trí bị chắn hoặc xe vượt mép bàn.';
      for (const c of cells(p)) {
        grid.querySelector(`[data-x="${c.x}"][data-y="${c.y}"]`)?.classList.add(ok ? 'possible' : 'collision');
      }
    };
    grid.onpointerleave = clearPreview;
    grid.querySelectorAll<HTMLButtonElement>('.lab-cell').forEach((b) => {
      const x = Number(b.dataset.x),
        y = Number(b.dataset.y);
      b.onpointerenter = (e) => {
        if (!this.auto && !e.buttons && e.pointerType === 'mouse') preview(this.brush(x, y));
      };
      b.onclick = () => {
        if (!this.auto) this.apply(this.brush(x, y));
      };
    });
    grid.querySelectorAll<HTMLButtonElement>('[data-piece]').forEach((b) => {
      const piece = this.pieces.find((p) => p.id === b.dataset.piece)!;
      b.onpointerenter = clearPreview;
      let dragging = false;
      b.onclick = () => {
        if (!dragging) this.choose(this.selectedId === piece.id ? undefined : piece);
        dragging = false;
      };
      b.onpointerdown = (e) => {
        if (e.button !== 0) return;
        dragging = false;
        b.setPointerCapture(e.pointerId);
        const rect = grid.getBoundingClientRect();
        const project = (ev: PointerEvent) => ({
          x: Math.floor(((ev.clientX - rect.left) * level.gridWidth) / rect.width),
          y: Math.floor(((ev.clientY - rect.top) * level.gridHeight) / rect.height),
        });
        const start = project(e);
        const at = (ev: PointerEvent) => ({
          ...piece,
          x: piece.x + project(ev).x - start.x,
          y: piece.y + project(ev).y - start.y,
        });
        b.onpointermove = (ev) => {
          if (!b.hasPointerCapture(ev.pointerId)) return;
          if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 6) dragging = true;
          if (dragging) {
            b.classList.add('dragging');
            preview(at(ev));
          }
        };
        b.onpointercancel = () => {
          dragging = false;
          b.classList.remove('dragging');
          clearPreview();
        };
        b.onpointerup = (ev) => {
          if (!dragging) return;
          const target = at(ev);
          clearPreview();
          b.classList.remove('dragging');
          if (target.x !== piece.x || target.y !== piece.y) this.apply(target);
        };
      };
    });
    const click = (selector: string, fn: () => void) => el.querySelector(selector)?.addEventListener('click', fn);
    const collapse = () => {
      this.analysis = false;
      this.auto = this.settings = false;
      this.note = '';
      this.render();
    };
    click('#lab-collapse', collapse);
    click('.lab-shade', collapse);
    click('#lab-auto', () => {
      this.auto = true;
      this.settings = false;
      this.note = '';
      this.config.capacity = level.dockCapacity;
      this.render();
    });
    click('#lab-turn', () => {
      this.selectedDir = directions[(directions.indexOf(this.selectedDir) + 1) % 4]!;
      this.note = '';
      this.changeBrush();
    });
    el.querySelectorAll<HTMLButtonElement>('[data-cycle]').forEach(
      (b) =>
        (b.onclick = () => {
          const step = Number(b.dataset.step);
          const next = <T>(items: T[], value: T) =>
            items[(items.indexOf(value) + items.length + step) % items.length]!;
          this.note = '';
          if (b.dataset.cycle === 'map') {
            this.switchMap(next(Object.keys(themes) as LightingTheme[], level.theme), step);
            return;
          }
          if (b.dataset.cycle === 'color') {
            if (this.activeTool !== 'vehicle') this.selectedId = null;
            this.activeTool = 'vehicle';
            this.selectedColor = next(colors, this.selectedColor);
          } else {
            if (this.activeTool !== 'obstacle') this.selectedId = null;
            this.activeTool = 'obstacle';
            this.selectedObstacleType = next(Object.keys(obstacles) as ObstacleType[], this.selectedObstacleType);
          }
          this.changeBrush();
        }),
    );
    el.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach(
      (b) =>
        (b.onclick = () => {
          this.config.difficulty = b.dataset.difficulty as Difficulty;
          this.render();
        }),
    );
    for (const key of ['cars', 'colors', 'capacity'] as const) {
      const input = el.querySelector<HTMLSelectElement>('#gen-' + key);
      if (input)
        input.onchange = () => {
          this.config[key] = Number(input.value);
          this.config.colors = Math.min(this.config.colors, maxColors(this.config.cars));
          this.render();
          el.querySelector<HTMLSelectElement>('#gen-' + key)?.focus({ preventScroll: true });
        };
    }
    click('#lab-library', () => {
      const original = this.sources.get(level)?.original;
      if (
        (original
          ? JSON.stringify(original) !== JSON.stringify(level)
          : level.vehicles.length || level.obstacles.length) &&
        !confirm('Bỏ thay đổi chưa lưu và về danh sách?')
      )
        return;
      this.manage();
    });
    click('#lab-save', () => {
      const source = this.sources.get(level);
      const d = document.createElement('dialog');
      d.className = 'lab-save-sheet';
      d.innerHTML = `<form><header>${source ? 'Lưu thay đổi' : 'Lưu màn mới'}<button type="button" aria-label="Hủy">×</button></header>
      <label>Tên màn<input required maxlength="80" value="${escape(level.name)}"></label>
      <small>Màn sẽ vào hàng chờ duyệt. Chọn Áp dụng để cập nhật game.</small>
      <p role="alert"></p>
      <button class="primary">Lưu và về danh sách</button>
      ${source ? '<button value="copy">Lưu thành màn mới</button>' : ''}</form>`;
      document.body.append(d);
      d.onclose = () => d.remove();
      d.querySelector('button')!.onclick = () => d.close();
      d.querySelector('form')!.onsubmit = async (e) => {
        e.preventDefault();
        const name = d.querySelector('input')!.value.trim();
        if (!name) {
          d.querySelector('p')!.textContent = 'Hãy nhập tên màn.';
          return;
        }
        const next = { ...level, name };
        d.inert = true;
        try {
          const target = (e.submitter as HTMLButtonElement)?.value === 'copy' ? undefined : source;
          const record = await saveScreen(
            next,
            target,
            this.report?.status === 'solvable' ? this.report.score : undefined,
          );
          this.draft = next;
          if (target) target.original = record.original;
          this.sources.set(next, target ?? record);
          d.close();
          this.manage(record.key);
        } catch (err) {
          d.querySelector('p')!.textContent =
            err instanceof Error && !(err instanceof DOMException)
              ? err.message
              : 'Chưa lưu được. Kiểm tra bộ nhớ trình duyệt.';
        } finally {
          d.inert = false;
        }
      };
      d.showModal();
    });
    click('#lab-pin', () => {
      const piece = this.selected;
      if (!piece) return;
      this.commit(
        {
          ...level,
          vehicles: level.vehicles.map((v) => (v.id === piece.id ? { ...v, locked: !v.locked } : v)),
          obstacles: level.obstacles.map((v) => (v.id === piece.id ? { ...v, locked: !v.locked } : v)),
        },
        piece.locked ? 'Đã mở khóa.' : 'Đã khóa. Tự sinh sẽ giữ vật này.',
        piece.id,
      );
    });
    el.querySelector<HTMLInputElement>('#gen-cover')?.addEventListener(
      'change',
      (e) => (this.config.cover = (e.target as HTMLInputElement).checked),
    );
    click('#lab-generate', () => {
      const result = generateLevel(level, this.config);
      if (!result) {
        this.note = 'Chưa xếp được màn. Kiểm tra khóa, số màu hoặc giảm số xe.';
        this.render();
        return;
      }
      this.settings = this.auto = false;
      this.commit(
        result.level,
        `Đã tạo · ${result.level.vehicles.length} xe · ${result.level.vehicles.filter((v) => v.mystery).length} xe phủ bạt`,
        null,
        null,
      );
    });

    click('#lab-settings', () => {
      this.settings = !this.settings;
      this.auto = false;
      this.note = '';
      this.render();
    });
    click('#lab-done', () => this.choose());
    click('#lab-delete', () =>
      this.commit({
        ...level,
        vehicles: level.vehicles.filter((v) => v.id !== this.selectedId),
        obstacles: level.obstacles.filter((v) => v.id !== this.selectedId),
      }),
    );
    click('#lab-clear-btn', () => {
      this.settings = false;
      this.commit(
        {
          ...level,
          vehicles: level.vehicles.filter((v) => v.locked),
          obstacles: level.obstacles.filter((v) => v.locked),
          garages: [],
        },
        this.pieces.some((p) => p.locked) ? 'Đã giữ các vật khóa.' : '',
      );
    });
    for (const [selector, from, to] of [
      ['#lab-undo', this.undo, this.redo],
      ['#lab-redo', this.redo, this.undo],
    ] as const) {
      click(selector, () => {
        const next = from.pop();
        if (next) {
          to.push(level);
          this.draft = next;
          this.reset();
          this.render();
        }
      });
    }
    el.querySelectorAll<HTMLButtonElement>('[data-type],[data-obs]').forEach(
      (b) =>
        (b.onclick = () => {
          const tool = b.dataset.type ? 'vehicle' : 'obstacle';
          if (this.activeTool !== tool) this.selectedId = null;
          this.activeTool = tool;
          if (b.dataset.type) this.selectedVehicleType = b.dataset.type as VehicleType;
          this.note = '';
          this.changeBrush();
        }),
    );
    // Drag a fresh copy out of a parking space without changing any selected car.
    el.querySelectorAll<HTMLButtonElement>('[data-type],[data-obs]').forEach((b) => {
      b.onpointerdown = (e) => {
        if (e.button !== 0) return;
        b.setPointerCapture(e.pointerId);
        const rect = grid.getBoundingClientRect();
        const item = (event: PointerEvent): Piece => {
          const x = Math.floor(((event.clientX - rect.left) * level.gridWidth) / rect.width);
          const y = Math.floor(((event.clientY - rect.top) * level.gridHeight) / rect.height);
          const id = 'lab-' + this.idSeq;
          return b.dataset.type
            ? {
                id,
                x,
                y,
                type: b.dataset.type as VehicleType,
                color: this.selectedColor,
                direction: this.selectedDir,
                mystery: this.selectedMystery || undefined,
              }
            : { id, x, y, type: this.selectedObstacleType };
        };
        let dragging = false;
        b.onpointermove = (event) => {
          if (!b.hasPointerCapture(event.pointerId)) return;
          if (Math.hypot(event.clientX - e.clientX, event.clientY - e.clientY) > 7) dragging = true;
          if (dragging) preview(item(event));
        };
        b.onpointercancel = clearPreview;
        b.onpointerup = (event) => {
          if (!dragging) return;
          clearPreview();
          const p = item(event);
          if (p.x < 0 || p.y < 0 || p.x >= level.gridWidth || p.y >= level.gridHeight) {
            this.render();
            return;
          }
          if ('color' in p) {
            this.activeTool = 'vehicle';
            this.selectedVehicleType = p.type;
          } else this.activeTool = 'obstacle';
          this.selectedId = null;
          this.apply(p);
        };
      };
    });
    el.querySelector('#lab-mystery')?.addEventListener('change', (e) => {
      this.selectedMystery = (e.target as HTMLInputElement).checked;
      this.changeBrush();
    });
    const name = el.querySelector<HTMLInputElement>('#lab-name')!;
    name.oninput = () => {
      this.draft.name = name.value;
    };
    el.querySelector('#lab-theme')!.addEventListener('change', (e) =>
      this.switchMap((e.target as HTMLSelectElement).value as LightingTheme, 1),
    );
    for (const [id, key] of [
      ['w', 'gridWidth'],
      ['h', 'gridHeight'],
      ['capacity', 'dockCapacity'],
    ] as const) {
      const field = el.querySelector<HTMLInputElement>('#lab-' + id)!;
      field.onchange = () => {
        if (!field.checkValidity() || !field.value) {
          field.value = String(level[key]);
          return;
        }
        const next = { ...level, [key]: field.valueAsNumber };
        const outside = [...this.pieces.flatMap(cells), ...(level.garages ?? [])].some(
          (c) => c.x >= next.gridWidth || c.y >= next.gridHeight,
        );
        if (outside) {
          field.value = String(level[key]);
          this.note = 'Có vật ở ngoài kích thước mới. Hãy dời vật vào trong trước.';
          this.render();
          return;
        }
        this.commit(next);
      };
    }
    click('#lab-arrange', () => {
      this.auto = false;
      const result = arrange(level);
      if (!result) {
        this.note = 'Chưa tìm được cách xếp. Thử tăng kích thước bàn hoặc bớt vật cản.';
        this.render();
        return;
      }
      this.commit(result.level, 'Đã xếp và kiểm tra. Bắt đầu từ xe viền vàng. Có thể hoàn tác.');
      this.firstMove = result.moves[0] ?? '';
      this.render();
    });
    const analyze = async () => {
      const revision = this.revision;
      this.analysis = true;
      this.note = 'Đang phân tích…';
      this.busy = true;
      this.firstMove = '';
      this.render();
      try {
        const result = await this.solver.analyze(this.draft);
        if (revision !== this.revision) return;
        this.report = result;
        if (result.status === 'solvable') {
          this.firstMove = result.first ?? '';
          this.note = `CÓ LỜI GIẢI · ${result.score}/100 · Đỉnh bãi ${result.peak}/${result.capacity} ô. Bắt đầu từ xe viền vàng.`;
        } else this.note = result.status === 'unsolvable' ? 'Không có lời giải.' : 'Hết thời gian kiểm tra.';
      } catch {
        if (revision === this.revision) this.note = 'Không thể phân tích.';
      } finally {
        if (revision === this.revision) {
          this.busy = false;
          this.render();
        }
      }
    };
    click('#lab-solve-btn', () => void analyze());
    el.querySelectorAll<HTMLButtonElement>('[data-bay]').forEach(
      (button) =>
        (button.onclick = () => {
          const dockCapacity = level.dockCapacity + Number(button.dataset.bay);
          if (dockCapacity < 3 || dockCapacity > 10) return;
          this.commit({ ...level, dockCapacity });
          void analyze();
        }),
    );
    click('#lab-play-btn', () => {
      if (validateLevelData(level).valid) {
        this.close();
        this.onTestPlay(structuredClone(level));
      }
    });
    click('#lab-export-btn', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(level, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = level.id + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    const input = el.querySelector<HTMLInputElement>('#lab-file-input')!;
    click('#lab-import-btn', () => input.click());
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text()) as LevelData;
        if (
          typeof data.name !== 'string' ||
          !Object.hasOwn(themes, data.theme) ||
          !Array.isArray(data.vehicles) ||
          !Array.isArray(data.obstacles)
        )
          throw Error();
        for (const p of [...data.obstacles, ...data.vehicles, ...(data.garages ?? [])]) {
          if (typeof p.id !== 'string' || !Number.isInteger(p.x) || !Number.isInteger(p.y)) throw Error();
        }
        if (
          data.vehicles.some((v) => v.length !== undefined && ![1, 2, 3].includes(v.length)) ||
          data.obstacles.some(
            (o) =>
              !Number.isInteger(o.width ?? 1) ||
              !Number.isInteger(o.height ?? 1) ||
              (o.width ?? 1) < 1 ||
              (o.height ?? 1) < 1 ||
              (o.width ?? 1) > 12 ||
              (o.height ?? 1) > 12,
          )
        )
          throw Error();
        const validation = validateLevelData(data);
        if (
          validation.issues.some(
            (i) => i.severity === 'error' && !['NO_VEHICLES', 'COLOR_NOT_MULTIPLE_OF_3'].includes(i.code),
          )
        )
          throw Error();
        this.settings = false;
        this.commit(data, 'Đã nhập màn', null, null);
      } catch {
        this.note = 'Tệp không hợp lệ. Bàn hiện tại được giữ nguyên.';
        this.render();
      }
    };
  }
}
