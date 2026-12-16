import { validateLevelData, type LevelData } from '../core';
export interface Edition {
  level: LevelData;
  score?: number;
  seed?: number;
  goal?: number;
}
export interface Item extends Edition {
  target?: string;
  key: string;
  previous?: Edition;
  special?: boolean;
}
export interface Chapter {
  generated?: boolean;
  name: string;
  items: Item[];
}
export interface PersonalCampaign {
  revision: string;
  rows: { level: LevelData; labKey?: string; score: number }[];
}
export interface Catalog {
  // Stored with drafts so applying a selection is one atomic IndexedDB write.
  campaign?: PersonalCampaign;
  chapters: Chapter[];
  version: number;
}
export function draftSafe(data: LevelData) {
  if (
    !data ||
    typeof data.name !== 'string' ||
    !Array.isArray(data.vehicles) ||
    !Array.isArray(data.obstacles) ||
    (data.garages !== undefined && !Array.isArray(data.garages))
  )
    return false;
  const coord = (n: number) => Number.isInteger(n) && n >= 0 && n < 12;
  const size = (n: number | undefined) => n === undefined || (Number.isInteger(n) && n >= 1 && n <= 12);
  if (
    [...data.vehicles, ...data.obstacles, ...(data.garages ?? [])].some(
      (p) => typeof p.id !== 'string' || !coord(p.x) || !coord(p.y),
    ) ||
    data.obstacles.some((o) => !size(o.width) || !size(o.height)) ||
    data.vehicles.some((v) => ![1, 2, 3].includes(v.length ?? 1))
  )
    return false;
  if (
    data.garages?.some(
      (g) =>
        !Array.isArray(g.queue) ||
        g.queue.some((q) => typeof q.id !== 'string' || ![1, 2, 3].includes(q.length ?? 1)),
    )
  )
    return false;
  return !validateLevelData(data).issues.some(
    (i) => i.severity === 'error' && !['NO_VEHICLES', 'COLOR_NOT_MULTIPLE_OF_3'].includes(i.code),
  );
}
export function openCatalog() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('saigon-rush-lab', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('catalog');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export function readCatalog(db: IDBDatabase) {
  return new Promise<Catalog>((resolve, reject) => {
    const request = db.transaction('catalog').objectStore('catalog').get('library');
    request.onsuccess = () => resolve(request.result ?? { chapters: [{ name: 'Bản nháp', items: [] }], version: 0 });
    request.onerror = () => reject(request.error);
  });
}
// Compare versions inside a single write transaction to avoid overwriting another tab.
export function writeCatalog(db: IDBDatabase, value: Catalog) {
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('catalog', 'readwrite');
    const store = tx.objectStore('catalog');
    const current = store.get('library');
    current.onsuccess = () => {
      if ((current.result?.version ?? 0) !== value.version) {
        tx.abort();
        return;
      }
      store.put({ ...value, version: value.version + 1 }, 'library');
    };
    tx.oncomplete = () => {
      value.version++;
      resolve();
    };
    tx.onabort = () => reject(tx.error ?? Error('Dữ liệu đã đổi ở tab khác. Hãy tải lại trang.'));
  });
}

export interface SavedScreen {
  live?: boolean;
  key: string;
  original: LevelData;
}

export async function saveScreen(level: LevelData, saved?: SavedScreen, score?: number): Promise<SavedScreen> {
  if (!draftSafe(level)) throw Error('Kiểm tra lại vị trí xe trước khi lưu.');
  const db = await openCatalog();
  try {
    const data = await readCatalog(db);
    const key = saved?.key ?? Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('-');
    const item = data.chapters.flatMap((c) => c.items).find((i) => i.key === key);
    if (saved?.live) {
      if (data.chapters.some((c) => c.items.some((i) => i.target === saved.key)))
        throw Error('Màn này đã có thay đổi chờ duyệt. Hãy mở lại danh sách.');
      const pending = { key: Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join('-'), target: saved.key, level, score };
      data.chapters[0]!.items.push(pending);
      await writeCatalog(db, data);
      return { key: pending.key, original: structuredClone(level) };
    }
    if (saved) {
      if (!item || JSON.stringify(item.level) !== JSON.stringify(saved.original)) {
        throw Error('Màn đã thay đổi hoặc bị xóa. Hãy lưu thành màn mới.');
      }
      const { level: before, score: prior, seed, goal } = item;
      item.previous = { level: before, score: prior, seed, goal };
      item.level = level;
      item.score = score;
      delete item.seed;
      delete item.goal;
    } else {
      data.chapters[0]!.items.push({ key, level, score });
    }
    await writeCatalog(db, data);
    return { key, original: structuredClone(level) };
  } finally {
    db.close();
  }
}
