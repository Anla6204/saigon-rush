// Design targets in measured score points, not constraints on publishing.
export const STEP = 10;
export const ALERT = 12;

export function suggestedEnd(start: number, count: number, ceiling: number) {
  // The first two boards teach different silhouettes and are always 15 and 17.
  const reach = start === 15 && count > 1 ? 17 + (count - 2) * STEP : start + (count - 1) * STEP;
  return Math.min(ceiling, Math.max(start, reach));
}

export function recommendedCount(start: number, end: number) {
  if (start === end) return 1;
  if (start === 15) return 2 + Math.ceil(Math.max(0, end - 17) / STEP);
  return 1 + Math.ceil((end - start) / STEP);
}

export function maxStep(scores: number[]) {
  return scores.reduce((max, score, i) => i ? Math.max(max, score - scores[i-1]!) : 0, 0);
}

export interface Gap {
  index: number;
  from: number;
  to: number;
  delta: number;
  targets: number[];
}

export function gaps(scores: number[]): Gap[] {
  const result: Gap[] = [];
  for (let index = 1; index < scores.length; index++) {
    const from = scores[index - 1]!, to = scores[index]!, delta = to - from;
    if (delta <= ALERT) continue;
    const segments = Math.ceil(delta / ALERT);
    const targets = Array.from({ length: segments - 1 }, (_, i) =>
      Math.round(from + delta * (i + 1) / segments)).filter(x => x >= 15);
    result.push({ index, from, to, delta, targets });
  }
  return result.sort((a, b) => b.delta - a.delta);
}
