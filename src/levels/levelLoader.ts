/**
 * SAIGON RUSH — Dynamic External JSON Level Loader
 * Zero hardcoded level count or level data in TypeScript!
 * Adding `public/levels/level-06.json` + 1 entry in `public/levels/manifest.json`
 * makes Level 6 immediately playable with ZERO source code edits.
 */

import { LevelData, LevelManifest, LevelManifestEntry, validateLevelData } from '../core';

import { openCatalog, readCatalog, type PersonalCampaign } from '../lab/catalog';

export const localEditor = import.meta.env.DEV && import.meta.env.MODE !== 'device'
  && typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export interface LevelProgressRecord {
  completed: boolean;
  bestPeakDock: number;
  stars: number;
}

const PROGRESS_KEY = 'saigon_rush_progress_v1';

export function blankLevel(): LevelData {
  return {
    id: 'empty',
    order: 1,
    name: 'Màn mới',
    subtitle: '',
    theme: 'market',
    gridWidth: 5,
    gridHeight: 5,
    dockCapacity: 4,
    maxUndos: 3,
    vehicles: [],
    obstacles: [],
  };
}
export class LevelLoader {
  private manifest: LevelManifest | null = null;
  private original?: LevelManifest;
  public campaignRevision?: string;
  private cache = new Map<string, LevelData>();

  public async loadManifest(): Promise<LevelManifest> {
    if (this.manifest) return this.manifest;
    const res = await fetch('./levels/manifest.json', { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`Failed to load levels/manifest.json (HTTP ${res.status})`);
    }
    const data = (await res.json()) as LevelManifest;
    if (!data || !Array.isArray(data.levels)) {
      throw new Error('levels/manifest.json has no valid level entries.');
    }
    this.original = data;
    this.manifest = data;
    if (!localEditor && !(import.meta.env.MODE === 'device' && location.pathname.endsWith('/auto/'))) {
      try {
        const db = await openCatalog();
        try {
          const { campaign } = await readCatalog(db);
          if (campaign) this.useCampaign(campaign);
        } finally {
          db.close();
        }
      } catch {
        // Private browsing or unavailable storage must not prevent the original game from loading.
      }
    }
    return this.manifest;
  }

  public useCampaign(campaign?: PersonalCampaign) {
    if (!campaign) {
      this.replaceManifest(this.original!);
      this.campaignRevision = undefined;
      return;
    }
    const levels = campaign.rows.map(({ level, labKey, score }) => ({
      id: level.id, name: level.name, theme: level.theme, subtitle: level.subtitle,
      file: '', labKey, score,
    }));
    this.replaceManifest({ version: 1, levels });
    for (const { level } of campaign.rows) this.cache.set(level.id, level);
    this.campaignRevision = campaign.revision;
  }

  public replaceManifest(manifest: LevelManifest) {
    this.cache.clear();
    this.manifest = manifest;
  }

  public getManifestEntries(): LevelManifestEntry[] {
    return this.manifest?.levels ?? [];
  }

  public async loadLevelByIndex(index: number): Promise<LevelData> {
    const manifest = await this.loadManifest();
    const entry = manifest.levels[index];
    if (!entry) {
      throw new Error(`Level index ${index} out of bounds (manifest has ${manifest.levels.length} levels).`);
    }
    return this.loadLevelByEntry(entry);
  }

  public async loadLevelByEntry(entry: LevelManifestEntry): Promise<LevelData> {
    const cached = this.cache.get(entry.id);
    if (cached) return structuredClone(cached);

    const res = await fetch(`./levels/${entry.file}`, { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`Failed to load level file "./levels/${entry.file}" (HTTP ${res.status})`);
    }
    const level = (await res.json()) as LevelData;
    const validation = validateLevelData(level);
    if (!validation.valid) {
      const msg = validation.issues.map((i) => `[${i.code}] ${i.message}`).join('; ');
      throw new Error(`Level "${entry.file}" failed validation: ${msg}`);
    }
    this.cache.set(entry.id, level);
    return structuredClone(level);
  }

  public getProgress(): Record<string, LevelProgressRecord> {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (!raw) return {};
      return JSON.parse(raw) as Record<string, LevelProgressRecord>;
    } catch {
      return {};
    }
  }

  public recordWin(levelId: string, peakDockUsed: number, parPeakDock = 5, undosUsed = 0, persist = true): number {
    const stars = peakDockUsed <= parPeakDock && undosUsed === 0 ? 3 : peakDockUsed <= 6 ? 2 : 1;
    if (!persist) return stars;
    const progress = this.getProgress();
    const prev = progress[levelId];
    progress[levelId] = {
      completed: true,
      bestPeakDock: prev ? Math.min(prev.bestPeakDock, peakDockUsed) : peakDockUsed,
      stars: prev ? Math.max(prev.stars, stars) : stars,
    };
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
    return stars;
  }
}
