/// <reference types="vite/client" />
/**
 * SAIGON RUSH — Main Application Orchestrator
 * Connects pure-TS `GameEngine`, dynamic `LevelLoader`, Blender/Three.js `GameSceneController`,
 * Web Worker `SolverClient`, `AudioManager`, Casual Mobile UI, and `[P2] PuzzleLabModal`.
 */

import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import '@fontsource/bungee/latin-400.css';
import './styles.css';
import streetArt from './render/MenuStreet.svg?raw';
import { createElement, Play, Map, Settings, Pause, Route, Undo2, Lightbulb, RotateCcw, PencilRuler, ArrowRight, Star, X, Square, Flame, CircleCheck, CircleX, Timer } from 'lucide';

document.getElementById('menu-street')!.innerHTML = streetArt;

for (const [id, icon] of Object.entries({
  resume: Play, 'solver-playback': Play, 'levels-back': X, 'solver-close': X,
  play: Play, levels: Map, lab: PencilRuler, 'menu-settings': Settings,
  'solver-drawer': Route, pause: Pause, 'game-settings': Settings, undo: Undo2, hint: Lightbulb, restart: RotateCcw,
})) {
  const button = document.getElementById('btn-' + id)!;
  (button.querySelector('.act-icon') ?? button).prepend(createElement(icon, { width: 20, height: 20, 'stroke-width': 2.5 }));
}
function uiIcon(icon: typeof Play) {
  return createElement(icon, { width: '1em', height: '1em', 'stroke-width': 2.7, 'aria-hidden': 'true' });
}

function displayStars(container: Element, count: number) {
  container.setAttribute('role', 'img');
  container.setAttribute('aria-label', `${count} trên 3 sao`);
  container.replaceChildren(...[1, 2, 3].map(n => {
    const star = uiIcon(Star);
    star.setAttribute('fill', n <= count ? 'currentColor' : 'none');
    star.setAttribute('stroke-width', '1.5');
    return star;
  }));
}

import { createInitialGameState, GameEngine, GameState, LevelData } from './core';
import { AudioManager } from './audio/AudioManager';
import { PuzzleLabModal } from './lab/PuzzleLabModal';
import { LevelLoader,blankLevel } from './levels/levelLoader';
import { GameSceneController } from './render/GameSceneController';
import { Playtest, exportAttempts } from './playtest';
import { Lessons, practice, prompts, type Lesson } from './levels/tutorial';
import { SolverClient } from './solver/SolverClient';

declare global {
  interface Window {
    __SAIGON_RUSH__?: {
      ready: boolean;
      getState: () => GameState | null;
      getRenderStats: () => ReturnType<GameSceneController['getRenderStats']>;
      getVehicleScreenPos: (id: string) => { x: number; y: number } | null;
      getLevelCount: () => number;
      startLevel: (index: number) => Promise<void>;
      selectVehicle: (id: string) => void;
    };
  }
}

class SaigonRushApp {
  private audio = new AudioManager();
  private loader = new LevelLoader();
  private solver = new SolverClient();
  private sceneCtrl: GameSceneController;
  private engine: GameEngine | null = null;
  private labModal: PuzzleLabModal;

  private testing = new URLSearchParams(location.search).get('playtest') === '1';
  private playtest = new Playtest();
  private lessons = new Lessons();
  private lesson?: Lesson;
  private destination?: LevelData;
  private lessonFrame = 0;
  private target = document.getElementById('lesson-target')!;
  private prompt = document.getElementById('lesson-prompt')!;
  private currentLevelIndex = 0;
  private isCustomLabLevel = false;
  private autoSolve?: { timer?: number };
  private btnPlayback = document.getElementById('btn-solver-playback')!;
  private btnAnalysis = document.getElementById('btn-solver-drawer')!;
  private toastTimer: number | null = null;
  private comboTimer: number | null = null;
  private settingsOpenedFromMenu = false;

  // DOM References
  private elLoading = document.getElementById('screen-loading')!;
  private elLoadingFill = document.getElementById('loading-fill')!;
  private elLoadingStatus = document.getElementById('loading-status')!;
  private elMenu = document.getElementById('screen-menu')!;
  private elLevels = document.getElementById('screen-levels')!;
  private elLevelsGrid = document.getElementById('levels-grid')!;
  private elHud = document.getElementById('hud-gameplay')!;
  private elHudLevelNum = document.getElementById('hud-level-num')!;
  private elHudLevelName = document.getElementById('hud-level-name')!;
  private elHudRemaining = document.getElementById('hud-remaining')!;
  private elHudUndoLeft = document.getElementById('hud-undo-left')!;
  private elToast = document.getElementById('hud-toast')!;
  private elCombo = document.getElementById('hud-combo')!;

  private elSolverDrawer = document.getElementById('solver-drawer')!;
  private elSolverStats = document.getElementById('solver-stats')!;
  private elPauseModal = document.getElementById('modal-pause')!;
  private elPauseTitle = document.getElementById('pause-title')!;
  private elVictoryModal = document.getElementById('modal-victory')!;
  private elDefeatModal = document.getElementById('modal-defeat')!;

  private btnUndo = document.getElementById('btn-undo') as HTMLButtonElement;
  private btnHint = document.getElementById('btn-hint') as HTMLButtonElement;
  private btnDefeatUndo = document.getElementById('btn-defeat-undo') as HTMLButtonElement;

  constructor() {
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.sceneCtrl = new GameSceneController(canvas, this.audio);

    this.labModal = new PuzzleLabModal(
      document.getElementById('modal-lab')!, this.sceneCtrl, this.loader,
      this.solver,
      (customLevel) => {
        this.isCustomLabLevel = true;
        this.startCustomLevel(customLevel);
      },
      () => this.returnToMenu()
    );

    this.bindUiEvents();
  }

  public async boot(): Promise<void> {
    try {
      this.elLoadingFill.style.width = '30%';
      this.elLoadingStatus.textContent = 'Đang tải danh sách màn chơi JSON...';
      await this.loader.loadManifest();

      this.elLoadingFill.style.width = '68%';
      this.elLoadingStatus.textContent = 'Đang tải đội xe 3D Sài Gòn (Blender GLB)...';
      await this.sceneCtrl.initAssets();

      this.elLoadingFill.style.width = '92%';
      this.elLoadingStatus.textContent = 'Đang dựng mô hình phố Sài Gòn thu nhỏ...';

      // Load Level 1 behind Main Menu so the live animated 3D Saigon diorama welcomes the player immediately!
      await document.fonts.load('800 72px "Be Vietnam Pro"', 'PHỞ CƠM TẤM BÁNH MÌ');
      const previewLevel = this.loader.getManifestEntries().length?await this.loader.loadLevelByIndex(0):blankLevel();
      this.engine = this.loader.getManifestEntries().length ? new GameEngine(previewLevel) : null;
      this.sceneCtrl.loadLevelScene(previewLevel, this.engine?.getState() ?? createInitialGameState(previewLevel), false);
      this.sceneCtrl.setInputLocked(true);

      this.elLoadingFill.style.width = '100%';
      this.elLoading.classList.add('hidden');
      this.showScreen('menu');

      this.exposeDebugHooks();
    } catch (err) {
      this.elLoadingStatus.textContent = `Lỗi khởi động: ${String(err)}`;
      console.error(err);
    }
  }

  private exposeDebugHooks(): void {
    window.__SAIGON_RUSH__ = {
      ready: true,
      getState: () => this.engine?.getState() ?? null,
      getRenderStats: () => this.sceneCtrl.getRenderStats(),
      getVehicleScreenPos: (id: string) => this.sceneCtrl.getVehicleScreenPosition(id),
      getLevelCount: () => this.loader.getManifestEntries().length,
      startLevel: (index: number) => this.startManifestLevel(index),
      selectVehicle: (id: string) => this.handleVehicleTap(id),
    };
  }

  private bindUiEvents(): void {
    this.sceneCtrl.setOnVehicleTap((vid) => this.handleVehicleTap(vid));

    if (this.testing) {
      const download = document.createElement('button');
      download.className = 'game-btn ghost';
      download.textContent = 'Xuất lượt chơi thử';
      download.onclick = () => {
        try { exportAttempts(); } catch { download.textContent = 'Không đọc được dữ liệu'; }
      };
      document.getElementById('btn-resume')!.after(download);
    }
    window.addEventListener('pagehide', event => {
      if (!event.persisted) this.playtest.end('quit');
    });
    // Main Menu
    document.getElementById('btn-play')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      void this.startManifestLevel(this.currentLevelIndex);
    });
    document.getElementById('btn-levels')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.renderLevelSelect();
      this.showScreen('levels');
    });
    document.getElementById('btn-lab')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.elMenu.classList.add('hidden');
      this.labModal.manage();
    });
    document.getElementById('btn-menu-settings')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.settingsOpenedFromMenu = true;
      this.elPauseTitle.textContent = 'Cài đặt';
      document.getElementById('btn-resume')!.textContent = 'Xong';
      document.getElementById('btn-pause-restart')?.classList.add('hidden');
      document.getElementById('btn-pause-menu')?.classList.add('hidden');
      this.elPauseModal.classList.remove('hidden');
    });

    // Level Select
    document.getElementById('btn-levels-back')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.showScreen('menu');
    });

    this.target.onclick = () => {
      const id = this.target.dataset.vehicle;
      if (id && this.lesson) this.handleVehicleTap(id);
    };

    // Gameplay HUD actions
    this.btnUndo.addEventListener('click', () => this.handleUndo());
    this.btnHint.addEventListener('click', () => void this.handleHint());
    document.getElementById('btn-restart')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.restartCurrentLevel();
    });
    const openGamePanel = (settings: boolean) => {
      if (this.engine?.getState().status !== 'playing') return;
      this.audio.playUiClick();
      this.setAnalysisOpen(false);
      this.stopAutoSolve();
      this.playtest.pause(true);
      this.audio.setStreetTheme();
      this.settingsOpenedFromMenu = false;
      this.elPauseTitle.textContent = settings ? 'Cài đặt' : 'Tạm dừng';
      document.getElementById('btn-resume')!.textContent = settings ? 'Xong' : 'Tiếp tục';
      document.getElementById('btn-pause-restart')?.classList.toggle('hidden', settings);
      document.getElementById('btn-pause-menu')?.classList.toggle('hidden', settings);
      this.sceneCtrl.setInputLocked(true);
      this.elPauseModal.classList.remove('hidden');
    };
    document.getElementById('btn-pause')?.addEventListener('click', () => openGamePanel(false));
    document.getElementById('btn-game-settings')?.addEventListener('click', () => openGamePanel(true));

    this.btnAnalysis.addEventListener('click', () => {
      this.audio.playUiClick();
      this.setAnalysisOpen(this.elSolverDrawer.classList.contains('hidden'));
    });
    document.getElementById('btn-solver-close')?.addEventListener('click', () => {
      this.setAnalysisOpen(false);
      this.btnAnalysis.focus({ preventScroll: true });
    });
    this.btnPlayback.addEventListener('click', () => {
      this.audio.playUiClick();
      void this.toggleAutoSolvePlayback();
    });

    // Pause / Settings Modal
    for (const channel of ['music', 'sfx', 'street'] as const) {
      const toggle = document.querySelector<HTMLInputElement>('#toggle-' + channel)!;
      const slider = document.querySelector<HTMLInputElement>('#volume-' + channel)!;
      const output = document.querySelector<HTMLOutputElement>('#value-' + channel)!;
      const settings = this.audio.settings(channel);
      toggle.checked = settings.enabled && settings.volume > 0;
      slider.valueAsNumber = settings.volume;
      const render = () => {
        output.value = toggle.checked ? slider.value + '%' : 'Tắt';
        slider.setAttribute('aria-valuetext', output.value);
        slider.style.opacity = toggle.checked ? '1' : '0.5';
      };
      render();
      const update = () => {
        this.audio.configure(channel, toggle.checked, slider.valueAsNumber);
        render();
      };
      toggle.addEventListener('change', () => {
        if (toggle.checked && !slider.valueAsNumber) slider.valueAsNumber = 50;
        update();
      });
      slider.addEventListener('input', () => {
        toggle.checked = slider.valueAsNumber > 0;
        update();
      });
      if (channel === 'sfx') slider.addEventListener('change', () => this.audio.playUiClick());
    }
    const chkCb = document.getElementById('toggle-colorblind') as HTMLInputElement;
    const chkRm = document.getElementById('toggle-reduced-motion') as HTMLInputElement;

    chkCb.addEventListener('change', () => this.sceneCtrl.setColorblindBadges(chkCb.checked));
    chkRm.addEventListener('change', () => this.sceneCtrl.setReducedMotion(chkRm.checked));

    document.getElementById('btn-resume')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.elPauseModal.classList.add('hidden');
      if (!this.settingsOpenedFromMenu) {
        this.playtest.pause(false);
        this.syncStreet();
        this.sceneCtrl.setInputLocked(false);
      }
    });
    document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.elPauseModal.classList.add('hidden');
      this.restartCurrentLevel();
    });
    document.getElementById('btn-pause-menu')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.elPauseModal.classList.add('hidden');
      this.returnToMenu();
    });

    // Victory Modal
    document.getElementById('btn-next-level')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.elVictoryModal.classList.add('hidden');
      const total = this.loader.getManifestEntries().length;
      if (this.isCustomLabLevel) {
        this.elHud.classList.add('hidden');
        this.labModal.open();
      } else if (this.currentLevelIndex + 1 < total) {
        void this.startManifestLevel(this.currentLevelIndex + 1);
      } else {
        this.renderLevelSelect();
        this.showScreen('levels');
      }
    });
    document.getElementById('btn-victory-replay')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.elVictoryModal.classList.add('hidden');
      this.restartCurrentLevel();
    });
    document.getElementById('btn-victory-menu')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.elVictoryModal.classList.add('hidden');
      this.returnToMenu();
    });

    // Defeat Modal
    this.btnDefeatUndo.addEventListener('click', () => {
      this.elDefeatModal.classList.add('hidden');
      this.handleUndo();
      this.sceneCtrl.setInputLocked(false);
    });
    document.getElementById('btn-defeat-restart')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.elDefeatModal.classList.add('hidden');
      this.restartCurrentLevel();
    });
    document.getElementById('btn-defeat-menu')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.elDefeatModal.classList.add('hidden');
      this.returnToMenu();
    });

    // Handle tab visibility changes gracefully
    document.addEventListener('visibilitychange', () => {
      this.audio.visibilityChanged();
      this.playtest.hide(document.hidden);
      this.syncStreet();
      if (document.hidden) {
        this.stopAutoSolve();
      }
    });
  }

  private showScreen(screen: 'menu' | 'levels' | 'gameplay'): void {
    if(screen==='menu'){
      const empty=!this.loader.getManifestEntries().length;
      const play=document.querySelector<HTMLButtonElement>('#btn-play')!;
      play.disabled=empty;
      document.querySelector<HTMLButtonElement>('#btn-levels')!.disabled=empty;
      let notice=document.getElementById('empty-campaign');
      if(!notice){notice=document.createElement('p');notice.id='empty-campaign';play.before(notice)}
      notice.hidden=!empty;
      notice.textContent = 'Chưa có màn. Vào Puzzle Lab để tạo màn.';
      if(this.currentLevelIndex>=this.loader.getManifestEntries().length)this.currentLevelIndex=0;
    }
    this.elMenu.classList.toggle('hidden', screen !== 'menu');
    this.elLevels.classList.toggle('hidden', screen !== 'levels');
    this.elHud.classList.toggle('hidden', screen !== 'gameplay');
    if (screen !== 'gameplay') this.audio.setStreetTheme();
    this.setAnalysisOpen(false);
    this.sceneCtrl.setSceneVisible(screen === 'gameplay');
    this.sceneCtrl.setInputLocked(screen !== 'gameplay');
  }

  private renderLevelSelect(): void {
    const entries = this.loader.getManifestEntries();
    const progress = this.loader.getProgress();
    this.elLevelsGrid.innerHTML = entries
      .map((_, idx) => {
        return `
          <button class="level-tile" data-level-idx="${idx}">
            <div class="level-tile-left">
              <div class="level-num-badge">${idx + 1}</div>
              <div>
                <h3></h3>
                <p></p>
              </div>
            </div>
            <div class="level-stars"></div>
          </button>
        `;
      })
      .join('');

    this.elLevelsGrid.querySelectorAll<HTMLButtonElement>('.level-tile').forEach((btn) => {
      const row=entries[Number(btn.dataset.levelIdx)]!;
      const record = progress[row.id];
      displayStars(btn.querySelector('.level-stars')!, record?.completed ? record.stars : 0);
      btn.querySelector('h3')!.textContent=row.name;
      btn.querySelector('p')!.textContent=row.subtitle;
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        const idx = Number(btn.dataset.levelIdx);
        void this.startManifestLevel(idx);
      });
    });
  }

  public async startManifestLevel(index: number): Promise<void> {
    this.stopAutoSolve();
    this.currentLevelIndex = index;
    this.isCustomLabLevel = false;
    const level = await this.loader.loadLevelByIndex(index);
    this.destination = level;
    this.startNextLesson();
  }

  private startNextLesson() {
    const level = this.destination!;
    this.lesson = this.lessons.next(level);
    this.launchLevel(this.lesson ? practice(this.lesson, level.theme) : level);
  }

  private guide(state: GameState) {
    cancelAnimationFrame(this.lessonFrame);
    this.target.classList.add('hidden');
    this.prompt.classList.toggle('hidden', !this.lesson);
    this.elHud.classList.toggle('learning', !!this.lesson);
    delete this.target.dataset.vehicle;
    if (!this.lesson || !this.engine) return;
    const steps = prompts[this.lesson];
    const index = state.movesCount;
    this.elHudLevelNum.textContent = 'TẬP';
    this.elHudRemaining.textContent = 'Bước ' + Math.min(index + 1, steps.length) + ' / ' + steps.length;
    this.prompt.textContent = steps[index] ?? 'Tuyệt lắm! Bạn đã dọn sạch đường.';
    if (state.status !== 'playing') return;
    const id = this.lesson === 'garage' ? state.boardVehicles[0]!.id : this.engine.getLevel().vehicles[index]!.id;
    this.target.dataset.vehicle = id;
    this.target.setAttribute('aria-label', steps[index]!);
    const follow = () => {
      const pos = this.sceneCtrl.getVehicleScreenPosition(id);
      if (pos) {
        this.target.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`;
        this.target.classList.remove('hidden');
      }
      this.lessonFrame = requestAnimationFrame(follow);
    };
    follow();
  }

  private startCustomLevel(level: LevelData): void {
    this.stopAutoSolve();
    this.launchLevel(level);
  }

  private track(level: LevelData, retry = false) {
    if (this.lesson || (!import.meta.env.DEV && !this.testing)) {
      this.playtest.end('quit');
      this.playtest.exclude();
      return;
    }
    this.playtest.hide(document.hidden);
    this.playtest.start(level, this.isCustomLabLevel ? 'lab' : 'game', retry);
  }

  private launchLevel(level: LevelData): void {
    this.elVictoryModal.classList.add('hidden');
    this.elDefeatModal.classList.add('hidden');
    this.elPauseModal.classList.add('hidden');

    this.elToast.classList.add('hidden');
    this.elCombo.classList.add('hidden');
    this.engine = new GameEngine(level);
    this.track(level);
    const initialState = this.engine.getState();
    this.sceneCtrl.loadLevelScene(level, initialState, true);
    this.showScreen('gameplay');
    this.syncHud(level, initialState);

    if (level.tutorialHint) {
      this.showToast(level.tutorialHint, 4200);
    }
  }

  private restartCurrentLevel(): void {
    if (!this.engine) return;
    this.stopAutoSolve();
    const level = this.engine.getLevel();
    this.track(level, true);
    const fresh = this.engine.reset();
    this.sceneCtrl.loadLevelScene(level, fresh, true);
    this.sceneCtrl.setInputLocked(false);
    this.syncHud(level, fresh);
  }

  private returnToMenu(): void {
    this.playtest.end('quit');
    this.lesson = undefined;
    this.destination = undefined;
    cancelAnimationFrame(this.lessonFrame);
    this.stopAutoSolve();
    this.showScreen('menu');
  }

  private handleVehicleTap(vehicleId: string, automatic = false): void {
    if (!automatic) this.stopAutoSolve();
    if (!this.engine) return;
    const stateBefore = this.engine.getState();
    if (stateBefore.status !== 'playing') return;

    if (this.lesson && vehicleId !== this.target.dataset.vehicle) {
      this.prompt.textContent = 'Chạm xe có vòng sáng. ' + prompts[this.lesson][stateBefore.movesCount];
      return;
    }
    const { events } = this.engine.selectVehicle(vehicleId);
    const stateAfter = this.engine.getState();
    if (stateAfter.movesCount > stateBefore.movesCount) this.playtest.count('moves');
    if (stateAfter.status !== 'playing') this.playtest.end(stateAfter.status);

    this.sceneCtrl.handleGameEvents(events, stateAfter);
    this.syncHud(this.engine.getLevel(), stateAfter);

    for (const ev of events) {
      if (!this.lesson && ev.type === 'MATCH_CLEARED' && ev.comboCount >= 2) {
        this.showComboBadge(ev.comboCount);
      } else if (ev.type === 'LEVEL_WON') {
        this.stopAutoSolve();
        this.sceneCtrl.setInputLocked(true);
        if (this.lesson) {
          this.lessons.complete(this.lesson);
          const engine = this.engine;
          this.prompt.textContent = this.lessons.next(this.destination!)
            ? 'Giỏi lắm! Cùng thử tình huống tiếp theo.'
            : 'Hoàn thành hướng dẫn! Vào màn ' + (this.currentLevelIndex + 1) + '…';
          this.elHud.classList.add('lesson-won');
          this.sceneCtrl.afterDock(() => {
            this.elHud.classList.remove('lesson-won');
            if (this.engine === engine && this.lesson && this.destination) this.startNextLesson();
          });
        } else this.sceneCtrl.afterDock(() => {
          if (this.engine?.getState() === stateAfter && !this.elHud.classList.contains('hidden')) this.openVictoryModal(stateAfter);
        });
      } else if (ev.type === 'LEVEL_LOST') {
        this.stopAutoSolve();
        this.sceneCtrl.setInputLocked(true);
        this.sceneCtrl.afterDock(() => {
          if (this.engine?.getState() === stateAfter && !this.elHud.classList.contains('hidden')) this.openDefeatModal(ev.reason);
        });
      }
    }
  }

  private handleUndo(): void {
    if (!this.engine) return;
    this.stopAutoSolve();
    if (!this.engine.canUndo()) {
      this.showToast('Hết lượt Hoàn tác (Undo) hoặc chưa có bước để lùi!', 2000);
      return;
    }
    const { undone, events } = this.engine.undo();
    if (undone) {
      this.playtest.undo();
      const state = this.engine.getState();
      this.sceneCtrl.handleGameEvents(events, state);
      this.syncHud(this.engine.getLevel(), state);
      this.showToast(`Đã hoàn tác! Còn ${this.engine.getUndosRemaining()} lượt Undo.`, 1800);
    }
  }

  private async handleHint(): Promise<void> {
    if (!this.engine) return;
    const state = this.engine.getState();
    if (state.status !== 'playing') return;

    this.audio.playUiClick();
    this.stopAutoSolve();
    this.btnHint.disabled = true;
    try {
      const hint = await this.solver.findHintAsync(state);
      if (this.engine?.getState() !== state) return;
      if (hint.kind === 'move' && hint.vehicleId) {
        this.playtest.count('hints');
        this.sceneCtrl.showHintBeacon(hint.vehicleId);
        this.showToast(`${hint.reason}`, 3200);
      } else {
        this.showToast(`${hint.reason}`, 3600);
      }
    } finally {
      this.btnHint.disabled = false;
    }
  }

  private setAnalysisOpen(open: boolean): void {
    this.elSolverDrawer.classList.toggle('hidden', !open);
    this.btnAnalysis.setAttribute('aria-expanded', String(open));
    if (open) void this.analyzeCurrentStateInDrawer();
  }

  private async analyzeCurrentStateInDrawer(): Promise<void> {
    if (!this.engine) return;
    const state = this.engine.getState();
    this.elSolverStats.textContent = 'Đang tìm lời giải…';
    const res = await this.solver.solveStateAsync(state, { maxStates: 60_000, timeoutMs: 2_500 }).catch(() => null);
    if (this.engine?.getState() !== state || this.elSolverDrawer.classList.contains('hidden')) return;
    if (!res) {
      this.elSolverStats.textContent = 'Không thể phân tích. Hãy mở lại bảng để thử lại.';
      return;
    }
    const statusLabel =
      res.status === 'solvable'
        ? '<span style="color:#34d399">' + uiIcon(CircleCheck).outerHTML + ' CÓ LỜI GIẢI</span>'
        : res.status === 'unsolvable'
          ? '<span style="color:#fb7185">' + uiIcon(CircleX).outerHTML + ' VÔ NGHIỆM (Hãy Undo/Restart)</span>'
          : '<span style="color:#fbbf24">' + uiIcon(Timer).outerHTML + ' CHƯA XÁC ĐỊNH</span>';

    this.elSolverStats.innerHTML = [
      `Trạng thái: <strong>${statusLabel}</strong>`,
      `Số bước còn lại: <strong>${res.stepCount}</strong> | Đỉnh khay tối ưu: <strong>${res.minPeakDockUsed}/${state.dockCapacity}</strong>`,
      `Đã duyệt: <strong>${res.statesExplored.toLocaleString()}</strong> trạng thái (${res.elapsedMs}ms)`,
      `Nhánh bị cắt tỉa: <strong>${res.deadEndsPruned}</strong> | Rẽ nhánh TB: <strong>${res.metrics.avgBranchingFactor}</strong>`,
    ].join('<br>');
  }

  private async toggleAutoSolvePlayback(): Promise<void> {
    if (this.autoSolve) return this.stopAutoSolve();
    const snapshot = this.engine?.getState();
    if (!snapshot || snapshot.status !== 'playing' || this.lesson) return;

    this.setAnalysisOpen(false);
    // The same run owns both the pending solver request and its playback timer.
    const run: { timer?: number } = {};
    this.autoSolve = run;
    this.setPlaybackButton(true);
    const res = await this.solver.solveStateAsync(snapshot, { maxStates: 60_000, timeoutMs: 2_500 }).catch(() => null);
    if (this.autoSolve !== run) return;
    if (this.engine?.getState() !== snapshot) return this.stopAutoSolve();
    if (res?.status !== 'solvable' || !res.solutionMoves.length) {
      this.stopAutoSolve();
      this.showToast(res?.status === 'unsolvable'
        ? 'Không còn lời giải. Hãy lùi một bước hoặc chơi lại.'
        : 'Chưa tìm được lời giải. Hãy thử lại.', 2600);
      return;
    }

    this.playtest.exclude();
    const queue = [...res.solutionMoves];
    const stepNext = () => {
      if (this.autoSolve !== run) return;
      const nextId = queue.shift();
      if (!nextId || this.engine?.getState().status !== 'playing') return this.stopAutoSolve();
      this.handleVehicleTap(nextId, true);
      if (this.autoSolve === run) run.timer = window.setTimeout(stepNext, 620);
    };
    stepNext();
  }

  private setPlaybackButton(running: boolean): void {
    this.btnPlayback.classList.toggle('running', running);
    this.btnPlayback.title = running ? 'Dừng Auto-Solve' : 'Tự động giải từ vị trí hiện tại';
    this.btnPlayback.querySelector('.act-label')!.textContent = running ? 'Dừng' : 'Auto-Solve';
    const icon = running ? Square : Play;
    this.btnPlayback.querySelector('.act-icon')!.replaceChildren(createElement(icon, { width: 20, height: 20 }));
  }

  private stopAutoSolve(): void {
    if (!this.autoSolve) return;
    window.clearTimeout(this.autoSolve.timer);
    this.autoSolve = undefined;
    this.setPlaybackButton(false);
  }

  private syncStreet(): void {
    const playing = this.elPauseModal.classList.contains('hidden') && !this.elHud.classList.contains('hidden')
      && (this.engine?.getState().status === 'playing' || !!this.lesson);
    this.audio.setStreetTheme(playing ? this.engine?.getLevel().theme : undefined);
  }

  private syncHud(level: LevelData, state: GameState): void {
    if (state.status !== 'playing') this.setAnalysisOpen(false);
    else if (!this.elSolverDrawer.classList.contains('hidden')) void this.analyzeCurrentStateInDrawer();
    this.syncStreet();
    this.elHudLevelNum.textContent = this.isCustomLabLevel ? 'CUSTOM' : `MÀN ${level.order}`;
    this.elHudLevelName.textContent = level.name;
    const queued = state.garages.reduce((a, g) => a + g.remainingQueue.length, 0);
    const onStreet = state.boardVehicles.length;
    this.elHudRemaining.textContent = queued ? `${onStreet} trên phố · ${queued} trong gara` : `Còn ${onStreet} xe trên phố`;
    this.elHudRemaining.dataset.compact = queued ? `Phố ${onStreet} · Gara ${queued}` : `Còn ${onStreet} xe`;

    // Undo button counter
    const undosLeft = this.engine?.getUndosRemaining() ?? 0;
    this.elHudUndoLeft.textContent = String(undosLeft);
    this.btnUndo.disabled = !(this.engine?.canUndo() ?? false);
    this.guide(state);
  }

  private openVictoryModal(state: GameState): void {
    if (!this.engine) return;
    const level = this.engine.getLevel();
    const stars = this.loader.recordWin(level.id, state.peakDockUsed, level.parPeakDock ?? 5, state.undosUsed, !this.isCustomLabLevel);

    document.getElementById('victory-title')!.textContent = `${level.name}`;
    displayStars(document.getElementById('victory-stars')!, stars);
    document.getElementById('victory-stats')!.innerHTML = `
      <div class="stat-chip">Số bước<strong>${state.movesCount}</strong></div>
      <div class="stat-chip">Đỉnh khay<strong>${state.peakDockUsed}/${state.dockCapacity}</strong></div>
      <div class="stat-chip">Hoàn tác<strong>${state.undosUsed}</strong></div>
    `;

    const nextBtn = document.getElementById('btn-next-level')!;
    const total = this.loader.getManifestEntries().length;
    if (this.isCustomLabLevel) {
      nextBtn.textContent = 'Quay lại Puzzle Lab';
    } else if (this.currentLevelIndex + 1 < total) {
      nextBtn.replaceChildren(`Chơi Màn ${this.currentLevelIndex + 2}`, uiIcon(ArrowRight));
    } else {
      nextBtn.textContent = `Hoàn tất ${total} màn! Chọn màn`;
    }

    this.elVictoryModal.classList.remove('hidden');
  }

  private openDefeatModal(reason: 'lost_dock_full' | 'lost_gridlock'): void {
    document.getElementById('defeat-title')!.textContent =
      reason === 'lost_gridlock' ? 'Giao thông kẹt cứng!' : `Bãi xe đã đầy (${this.engine!.getLevel().dockCapacity} ô)!`;
    document.getElementById('defeat-reason')!.textContent =
      reason === 'lost_gridlock'
        ? 'Không còn phương tiện nào có lối thoát hợp lệ trên bàn chơi.'
        : 'Khay tập kết đã đầy mà chưa tạo được bộ 3 xe cùng màu.';
    this.btnDefeatUndo.classList.toggle('hidden', !(this.engine?.canUndo() ?? false));
    this.elDefeatModal.classList.remove('hidden');
  }

  private showToast(msg: string, durationMs = 2500): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.elToast.textContent = msg;
    this.elToast.classList.remove('hidden');
    this.toastTimer = window.setTimeout(() => {
      this.elToast.classList.add('hidden');
      this.toastTimer = null;
    }, durationMs);
  }

  private showComboBadge(combo: number): void {
    if (this.comboTimer !== null) window.clearTimeout(this.comboTimer);
    this.elCombo.replaceChildren(uiIcon(Flame), ` COMBO ×${combo}!`);
    this.elCombo.classList.remove('hidden');
    this.comboTimer = window.setTimeout(() => {
      this.elCombo.classList.add('hidden');
      this.comboTimer = null;
    }, 1100);
  }
}

const app = new SaigonRushApp();
void app.boot();


