import { analyzeDifficulty } from '../core/difficulty';
import type { LevelData } from '../core';
self.onmessage = (e: MessageEvent<{ i: number; level: LevelData }[]>) => {
  for (const { i, level } of e.data) {
    try {
      self.postMessage({ i, report: analyzeDifficulty(level) });
    } catch {
      self.postMessage({ i, report: null });
    }
  }
};
