import { batch, variant, type BatchInput, type Variant } from './production';
import type { LevelData } from '../core';
self.onmessage = (e: MessageEvent<BatchInput | { kind: Variant; seed: number; base: LevelData }>) => {
  try {
    const data = e.data;
    if ('kind' in data) self.postMessage({ variant: variant(data.base, data.kind, data.seed) });
    else self.postMessage({ result: batch(data, (done, kept) => self.postMessage({ done, kept })) });
  } catch {
    self.postMessage({ error: true });
  }
};
