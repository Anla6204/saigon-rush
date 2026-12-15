/**
 * SAIGON RUSH — [P2] Puzzle Lab (In-Browser Level 6 Designer, Validator, Solver & Test Play)
 * Allows creating, editing, validating, solving, exporting JSON, and immediately test-playing
 * a brand-new Level 6 directly in the browser — ideal for live VNGGames interview demos!
 */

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

  private draft: LevelData;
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
  private settings = false;
  private busy = false;
  private auto = true;
  private config: GeneratorOptions = { difficulty: 'normal', cars: 12, colors: 4, capacity: 6 };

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
          ([key, label]) => `<button data-difficulty="${key}" aria-pressed="${difficulty === key}">${label}</button>`,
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
      <button id="lab-generate">Tạo màn mới</button>
    </div>`;
  }

  constructor(
    container: HTMLElement,
    solver: SolverClient,
    onTestPlay: (level: LevelData) => void,
    onClose: () => void,
  ) {
    this.container = container;
    this.solver = solver;
    this.onTestPlay = onTestPlay;
    this.onClose = onClose;
    this.draft = this.createDefaultLevel6Draft();
  }

  private createDefaultLevel6Draft(): LevelData {
    return {
      id: 'level-06',
      order: 6,
      name: 'Ngã tư Bến Thành',
      subtitle: 'Màn 6 tạo trực tiếp từ Puzzle Lab',
      theme: 'market',
      gridWidth: 5,
      gridHeight: 5,
      dockCapacity: 7,
      maxUndos: 3,
      parPeakDock: 4,
      obstacles: [{ id: 'l6-obs1', type: 'banhmi_cart', x: 2, y: 2 }],
      vehicles: [
        { id: 'l6-v1', type: 'taxi', color: 'cyan', x: 0, y: 1, direction: 'N' },
        { id: 'l6-v2', type: 'motorbike', color: 'cyan', x: 1, y: 0, direction: 'N' },
        { id: 'l6-v3', type: 'delivery_bike', color: 'cyan', x: 4, y: 0, direction: 'E' },
        { id: 'l6-v4', type: 'taxi', color: 'emerald', x: 3, y: 4, direction: 'E' },
        { id: 'l6-v5', type: 'motorbike', color: 'emerald', x: 0, y: 4, direction: 'W' },
        { id: 'l6-v6', type: 'pickup_truck', color: 'emerald', x: 1, y: 3, direction: 'S' },
      ],
    };
  }

  public open(seedLevel?: LevelData): void {
    if (seedLevel) {
      this.draft = structuredClone(seedLevel);
      this.undo = [];
      this.redo = [];
      this.reset();
    }
    this.container.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.container.classList.add('hidden');
  }

  private reset() {
    this.selectedId = null;
    this.note = '';
    this.firstMove = '';
    this.busy = false;
    this.revision++;
  }
  private commit(next: LevelData, note = '', selected: string | null = null) {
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
    const level = this.draft;
    const { gridWidth: w, gridHeight: h } = level;
    const prev = this.container.querySelector('.lab-card')?.scrollTop ?? 0;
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
    const hint = this.auto
      ? 'Tạo màn mới để thay bàn hiện tại. Bạn có thể hoàn tác hoặc chạm vào xe để sửa.'
      : selection
        ? `${blocked ? 'Xe đang bị chắn. ' : ''}Chạm ô trống để dời, hoặc kéo trực tiếp.`
        : 'Chạm ô trống để đặt. Chạm vào xe để sửa hoặc kéo để dời.';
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
        return `<button class="lab-piece ${selection === p ? 'picked' : ''} ${p.id === this.firstMove ? 'first' : ''}" data-piece="${escape(p.id)}" title="${title}" aria-label="${title}" style="grid-area:${top + 1}/${left + 1}/${Math.max(...ys) + 2}/${Math.max(...xs) + 2}">${art(p)}</button>`;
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
    this.container.innerHTML = `
    <div class="modal-card lab-card">
      <header class="lab-header">
        <div><h2>Puzzle Lab</h2><small>${escape(level.name)} · ${w} × ${h} · Bãi ${level.dockCapacity} ô</small></div>
        <button id="lab-settings" aria-expanded="${this.settings}">${this.settings ? 'Thu gọn' : 'Cài đặt màn'}</button>
        <button id="lab-close-btn" aria-label="Đóng">✕</button>
      </header>
      <section class="lab-settings" ${this.settings ? '' : 'hidden'}>
        <label>Tên màn<input id="lab-name" value="${escape(level.name)}"></label>
        <label>Bối cảnh<select id="lab-theme">${options(themes, level.theme)}</select></label>
        ${size('w', 'Cột', w, 3, 12)}${size('h', 'Hàng', h, 3, 12)}${size('capacity', 'Ô đỗ', level.dockCapacity, 3, 10)}
        <button id="lab-import-btn">Nhập JSON</button><button id="lab-export-btn">Xuất JSON</button>
        <input id="lab-file-input" type="file" accept=".json" hidden>
      </section>
      <div class="lab-body">
       <div class="lab-field">
         <div class="lab-grid" style="--w:${w};--h:${h}">${board}${layer}</div>
         <div class="lab-toolbar">
           <button id="lab-undo" ${this.undo.length ? '' : 'disabled'}>↶ Hoàn tác</button>
           <button id="lab-redo" aria-label="Làm lại" title="Làm lại" ${this.redo.length ? '' : 'disabled'}>↷</button>
           <button id="lab-clear-btn">Xóa bàn</button>
           <button id="lab-arrange" ${!val.valid || level.garages?.length ? 'disabled' : ''} title="Giữ vật cản, đổi vị trí và hướng xe để có lời giải">Xếp giúp</button>
         </div>
       </div>
       <div class="lab-panel">
        <div class="lab-tabs">
          <button id="lab-auto" aria-pressed="${this.auto}">Tự sinh màn</button>
          <button data-tool="vehicle" aria-pressed="${!this.auto && vehicles}">Xe</button>
          <button data-tool="obstacle" aria-pressed="${!this.auto && !vehicles}">Vật cản</button>
        </div>
        ${selection ? `<div class="lab-edit"><b>Đang sửa</b><button id="lab-delete">Xóa</button><button id="lab-done">Xong</button></div>` : ''}
        ${
          this.auto
            ? this.generatorPanel()
            : vehicles
              ? `
         <div class="lab-types">${(Object.keys(names) as VehicleType[]).map((type) => `<button data-type="${type}" aria-pressed="${type === this.selectedVehicleType}" title="${names[type]} · ${VEHICLE_DEFAULT_LENGTH[type]} ô">${art({ type, color: this.selectedColor, x: 0, y: 0, id: '', direction: 'N' })}<span>${names[type]}</span></button>`).join('')}</div>
         <div class="lab-direction">
           <b>Hướng</b>${directions.map((d, i) => `<button data-dir="${d}" aria-label="${headings[i]}" aria-pressed="${d === this.selectedDir}">${arrows[i]}</button>`).join('')}
           <span>${VEHICLE_DEFAULT_LENGTH[this.selectedVehicleType]} ô</span>
         </div>
         <div class="lab-color-label"><b>Màu · số xe</b><label><input id="lab-mystery" type="checkbox" ${this.selectedMystery ? 'checked' : ''}> Phủ bạt</label></div>
         <div class="lab-colors">${colors.map((c, i) => `<button data-color="${c}" title="${COLOR_PALETTE[c].labelVi}" aria-label="${COLOR_PALETTE[c].labelVi}, ${counts[i]} xe" aria-pressed="${this.selectedColor === c}"><i style="background:${COLOR_PALETTE[c].cssHex}"></i>${counts[i]}</button>`).join('')}</div>
         `
              : `<div class="lab-obstacles">${(Object.keys(obstacles) as ObstacleType[]).map((type) => `<button data-obs="${type}" aria-pressed="${type === this.selectedObstacleType}">${art({ id: '', type, x: 0, y: 0 })}${obstacles[type]}</button>`).join('')}</div>`
        }
         <div class="lab-feedback" role="status">
           <div class="lab-solver-msg ${issue && !this.auto ? 'err' : ''}">${escape(this.note || (!this.auto && issue) || hint)}</div>
           <small>${fleet.length} xe · ${exits.length} xe có thể ra ngay</small>
         </div>
         <div class="lab-actions">
          <button id="lab-solve-btn" ${!val.valid || this.busy ? 'disabled' : ''}>Kiểm tra lời giải</button>
          <button id="lab-play-btn" ${val.valid ? '' : 'disabled'}>Chơi thử 3D</button>
         </div>
       </div>
      </div>
    </div>`;
    this.container.querySelector('.lab-card')!.scrollTop = prev;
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
    click('#lab-auto', () => {
      this.auto = true;
      this.choose();
    });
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
    click('#lab-generate', () => {
      const result = generateLevel(level, this.config);
      if (!result) {
        this.note = 'Chưa xếp được màn. Thử tạo lại hoặc giảm số xe.';
        this.render();
        return;
      }
      this.settings = false;
      this.commit(result.level, `Đã kiểm tra · ${result.level.subtitle}. Bấm tạo lần nữa để đổi bố cục.`);
    });
    click('#lab-close-btn', () => {
      this.close();
      this.onClose();
    });
    click('#lab-settings', () => {
      this.settings = !this.settings;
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
    click('#lab-clear-btn', () => this.commit({ ...level, vehicles: [], obstacles: [], garages: [] }));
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
    el.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(
      (b) =>
        (b.onclick = () => {
          this.auto = false;
          this.activeTool = b.dataset.tool as LabTool;
          this.choose();
        }),
    );
    el.querySelectorAll<HTMLButtonElement>('[data-type],[data-dir],[data-color],[data-obs]').forEach(
      (b) =>
        (b.onclick = () => {
          const d = b.dataset;
          if (d.type) this.selectedVehicleType = d.type as VehicleType;
          if (d.color) this.selectedColor = d.color as ColorGroup;
          if (d.dir) this.selectedDir = d.dir as Direction;
          if (d.obs) this.selectedObstacleType = d.obs as ObstacleType;
          this.note = '';
          this.changeBrush();
        }),
    );
    el.querySelector('#lab-mystery')?.addEventListener('change', (e) => {
      this.selectedMystery = (e.target as HTMLInputElement).checked;
      this.changeBrush();
    });
    const name = el.querySelector<HTMLInputElement>('#lab-name')!;
    name.oninput = () => {
      this.draft.name = name.value;
      el.querySelector('.lab-header small')!.textContent =
        `${name.value} · ${level.gridWidth} × ${level.gridHeight} · Bãi ${level.dockCapacity} ô`;
    };
    el.querySelector('#lab-theme')!.addEventListener('change', (e) =>
      this.commit({ ...level, theme: (e.target as HTMLSelectElement).value as LightingTheme }),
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
    click('#lab-solve-btn', async () => {
      const revision = this.revision;
      this.note = 'Đang tìm lời giải…';
      this.busy = true;
      this.firstMove = '';
      this.render();
      try {
        const result = await this.solver.solveLevelAsync(level, { maxStates: 60000, timeoutMs: 2500 });
        if (this.revision !== revision) return;
        if (result.status === 'solvable') {
          this.firstMove = result.solutionMoves[0] ?? '';
          this.note = `CÓ LỜI GIẢI · ${result.stepCount} bước · Tối đa ${result.minPeakDockUsed}/${level.dockCapacity} ô. Bắt đầu từ xe viền vàng.`;
        } else
          this.note =
            result.status === 'unsolvable'
              ? 'Không có lời giải. Thử “Xếp giúp” hoặc đổi hướng xe.'
              : 'Chưa tìm được lời giải trong thời gian cho phép.';
      } catch {
        if (this.revision === revision) this.note = 'Không thể kiểm tra lúc này. Hãy thử lại.';
      } finally {
        if (this.revision === revision) {
          this.busy = false;
          this.render();
        }
      }
    });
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
        this.commit(data);
      } catch {
        this.note = 'Tệp không hợp lệ. Bàn hiện tại được giữ nguyên.';
        this.render();
      }
    };
  }
}
