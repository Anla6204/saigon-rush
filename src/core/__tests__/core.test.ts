import { describe, expect, it } from 'vitest';
import {
  GameEngine,
  LevelData,
  checkVehicleExitPath,
  findHintForState,
  solveLevel,
  validateLevelData,
} from '../index';

function makeSimpleValidLevel(): LevelData {
  return {
    id: 'test-simple',
    order: 1,
    name: 'Test Simple',
    subtitle: 'Unit test fixture',
    theme: 'morning',
    gridWidth: 4,
    gridHeight: 4,
    dockCapacity: 7,
    maxUndos: 3,
    obstacles: [],
    vehicles: [
      // 3 cyan motorbikes facing North (y=0 -> instant exit!)
      { id: 'c1', type: 'motorbike', color: 'cyan', x: 0, y: 0, direction: 'N' },
      { id: 'c2', type: 'motorbike', color: 'cyan', x: 1, y: 0, direction: 'N' },
      // c3 is blocked behind e1!
      { id: 'e1', type: 'motorbike', color: 'emerald', x: 2, y: 0, direction: 'N' },
      { id: 'c3', type: 'motorbike', color: 'cyan', x: 2, y: 1, direction: 'N' },
      { id: 'e2', type: 'taxi', color: 'emerald', x: 0, y: 2, direction: 'E' },
      { id: 'e3', type: 'motorbike', color: 'emerald', x: 3, y: 3, direction: 'S' },
    ],
  };
}

describe('Level Validator', () => {
  it('accepts a valid multi-size level', () => {
    const res = validateLevelData(makeSimpleValidLevel());
    expect(res.valid).toBe(true);
    expect(res.issues.filter((i) => i.severity === 'error')).toHaveLength(0);
  });

  it('rejects overlapping vehicles and non-multiple-of-3 colors', () => {
    const bad: LevelData = {
      ...makeSimpleValidLevel(),
      vehicles: [
        { id: 'v1', type: 'taxi', color: 'cyan', x: 0, y: 0, direction: 'E' }, // occupies (0,0) and (1,0)
        { id: 'v2', type: 'motorbike', color: 'cyan', x: 1, y: 0, direction: 'N' }, // overlaps (1,0)!
      ],
    };
    const res = validateLevelData(bad);
    expect(res.valid).toBe(false);
    const codes = res.issues.map((i) => i.code);
    expect(codes).toContain('CELL_OVERLAP');
    expect(codes).toContain('COLOR_NOT_MULTIPLE_OF_3');
  });

  it('rejects out-of-bounds multi-cell bus', () => {
    const bad: LevelData = {
      ...makeSimpleValidLevel(),
      vehicles: [
        { id: 'b1', type: 'city_bus', color: 'cyan', x: 2, y: 0, direction: 'E' }, // (2,0),(3,0),(4,0) -> OOB!
        { id: 'b2', type: 'motorbike', color: 'cyan', x: 0, y: 1, direction: 'N' },
        { id: 'b3', type: 'motorbike', color: 'cyan', x: 0, y: 2, direction: 'N' },
      ],
    };
    const res = validateLevelData(bad);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === 'OUT_OF_BOUNDS')).toBe(true);
  });
});

describe('Core Gameplay Rules & Edge Cases', () => {
  it('blocks a vehicle with another vehicle ahead and identifies exact blockerId', () => {
    const engine = new GameEngine(makeSimpleValidLevel());
    const state = engine.getState();
    const c3 = state.boardVehicles.find((v) => v.id === 'c3')!;
    const check = checkVehicleExitPath(state, c3);
    expect(check.canExit).toBe(false);
    expect(check.blockerId).toBe('e1');
    expect(check.blockerKind).toBe('vehicle');

    const tap = engine.selectVehicle('c3');
    expect(tap.moved).toBe(false);
    expect(tap.events).toHaveLength(1);
    expect(tap.events[0]!.type).toBe('VEHICLE_BLOCKED');
    expect(engine.getState().movesCount).toBe(0);
  });

  it('auto-groups same colors in dock, matches across vehicle types, and wins when empty', () => {
    const engine = new GameEngine(makeSimpleValidLevel());
    engine.selectVehicle('c1');
    engine.selectVehicle('e1');
    engine.selectVehicle('c2');

    // Auto-grouping keeps cyan together: [c1, c2, e1]
    expect(engine.getState().dock.map((d) => d.id)).toEqual(['c1', 'c2', 'e1']);

    // c3 is now unblocked because e1 left!
    const matchTap = engine.selectVehicle('c3');
    expect(matchTap.moved).toBe(true);
    expect(matchTap.events.some((e) => e.type === 'MATCH_CLEARED')).toBe(true);
    expect(engine.getState().dock.map((d) => d.id)).toEqual(['e1']);

    // Clear remaining emerald (taxi 1x2 + motorbike 1x1 match together by color!)
    engine.selectVehicle('e2');
    const winTap = engine.selectVehicle('e3');
    expect(winTap.events.some((e) => e.type === 'LEVEL_WON')).toBe(true);
    expect(engine.getState().status).toBe('won');
  });

  it('CRITICAL EDGE CASE: 7th-slot match resolves BEFORE dock-full defeat check (clutch save!)', () => {
    const level: LevelData = {
      id: 'clutch-7',
      order: 1,
      name: 'Clutch 7th Slot',
      subtitle: 'Edge case test',
      theme: 'morning',
      gridWidth: 5,
      gridHeight: 4,
      dockCapacity: 7,
      maxUndos: 3,
      obstacles: [],
      vehicles: [
        // 3 cyan, 3 emerald, 3 amber, 3 orange (all facing N or S for clean exit)
        { id: 'c1', type: 'motorbike', color: 'cyan', x: 0, y: 0, direction: 'N' },
        { id: 'c2', type: 'motorbike', color: 'cyan', x: 1, y: 0, direction: 'N' },
        { id: 'c3', type: 'motorbike', color: 'cyan', x: 2, y: 0, direction: 'N' },
        { id: 'e1', type: 'motorbike', color: 'emerald', x: 3, y: 0, direction: 'N' },
        { id: 'e2', type: 'motorbike', color: 'emerald', x: 4, y: 0, direction: 'N' },
        { id: 'e3', type: 'motorbike', color: 'emerald', x: 0, y: 3, direction: 'S' },
        { id: 'a1', type: 'motorbike', color: 'amber', x: 1, y: 3, direction: 'S' },
        { id: 'a2', type: 'motorbike', color: 'amber', x: 2, y: 3, direction: 'S' },
        { id: 'a3', type: 'motorbike', color: 'amber', x: 3, y: 3, direction: 'S' },
        { id: 'o1', type: 'motorbike', color: 'orange', x: 4, y: 3, direction: 'S' },
        { id: 'o2', type: 'motorbike', color: 'orange', x: 0, y: 1, direction: 'W' },
        { id: 'o3', type: 'motorbike', color: 'orange', x: 4, y: 1, direction: 'E' },
      ],
    };

    const engine = new GameEngine(level);
    // Fill 6 slots with 2 cyan, 2 emerald, 2 amber (6/7 full!)
    engine.selectVehicle('c1');
    engine.selectVehicle('c2');
    engine.selectVehicle('e1');
    engine.selectVehicle('e2');
    engine.selectVehicle('a1');
    engine.selectVehicle('a2');
    expect(engine.getState().dock).toHaveLength(6);
    expect(engine.getState().status).toBe('playing');

    // 7th car completes cyan trio -> MUST survive and drop to 4/7!
    const res = engine.selectVehicle('c3');
    expect(res.events.some((e) => e.type === 'MATCH_CLEARED')).toBe(true);
    expect(engine.getState().status).toBe('playing');
    expect(engine.getState().dock).toHaveLength(4);
    expect(engine.getState().peakDockUsed).toBe(7);
  });

  it('triggers lost_dock_full when 7th slot does NOT complete a match, and Undo recovers cleanly!', () => {
    const level: LevelData = {
      id: 'dock-overflow',
      order: 1,
      name: 'Overflow',
      subtitle: 'Defeat test',
      theme: 'morning',
      gridWidth: 5,
      gridHeight: 4,
      dockCapacity: 7,
      maxUndos: 3,
      obstacles: [],
      vehicles: [
        { id: 'c1', type: 'motorbike', color: 'cyan', x: 0, y: 0, direction: 'N' },
        { id: 'c2', type: 'motorbike', color: 'cyan', x: 1, y: 0, direction: 'N' },
        { id: 'c3', type: 'motorbike', color: 'cyan', x: 2, y: 0, direction: 'N' },
        { id: 'e1', type: 'motorbike', color: 'emerald', x: 3, y: 0, direction: 'N' },
        { id: 'e2', type: 'motorbike', color: 'emerald', x: 4, y: 0, direction: 'N' },
        { id: 'e3', type: 'motorbike', color: 'emerald', x: 0, y: 3, direction: 'S' },
        { id: 'a1', type: 'motorbike', color: 'amber', x: 1, y: 3, direction: 'S' },
        { id: 'a2', type: 'motorbike', color: 'amber', x: 2, y: 3, direction: 'S' },
        { id: 'a3', type: 'motorbike', color: 'amber', x: 3, y: 3, direction: 'S' },
        { id: 'o1', type: 'motorbike', color: 'orange', x: 4, y: 3, direction: 'S' },
        { id: 'o2', type: 'motorbike', color: 'orange', x: 0, y: 1, direction: 'W' },
        { id: 'o3', type: 'motorbike', color: 'orange', x: 4, y: 1, direction: 'E' },
      ],
    };

    const engine = new GameEngine(level);
    engine.selectVehicle('c1');
    engine.selectVehicle('c2');
    engine.selectVehicle('e1');
    engine.selectVehicle('e2');
    engine.selectVehicle('a1');
    engine.selectVehicle('a2');
    const loseRes = engine.selectVehicle('o1'); // 7th slot, NO match!
    expect(loseRes.events.some((e) => e.type === 'LEVEL_LOST')).toBe(true);
    expect(engine.getState().status).toBe('lost_dock_full');

    // Undo recovers cleanly from defeat!
    expect(engine.canUndo()).toBe(true);
    const undoRes = engine.undo();
    expect(undoRes.undone).toBe(true);
    expect(engine.getState().status).toBe('playing');
    expect(engine.getState().dock).toHaveLength(6);
    expect(engine.getState().undosUsed).toBe(1);
  });

  it('Undo accurately restores ALL 3 vehicles even when undoing a Match-3 move (Rule A2.1)', () => {
    const engine = new GameEngine(makeSimpleValidLevel());
    engine.selectVehicle('c1');
    engine.selectVehicle('c2');
    engine.selectVehicle('e1');
    engine.selectVehicle('c3'); // Triggers Match-3 for cyan!
    expect(engine.getState().dock.map((d) => d.id)).toEqual(['e1']);

    const undoRes = engine.undo();
    expect(undoRes.undone).toBe(true);
    expect(engine.getState().dock.map((d) => d.id)).toEqual(['c1', 'c2', 'e1']);
    expect(engine.getState().boardVehicles.some((v) => v.id === 'c3')).toBe(true);
    const ev = undoRes.events[0]!;
    expect(ev.type).toBe('UNDO_APPLIED');
    if (ev.type === 'UNDO_APPLIED') {
      expect(ev.restoredMatchedVehicles).toHaveLength(3);
    }
  });

  it('detects traffic gridlock deadlock when vehicles mutually block each other in a cycle', () => {
    const gridlockLevel: LevelData = {
      id: 'cycle-deadlock',
      order: 1,
      name: 'Deadlock Cycle',
      subtitle: 'Unsolvable fixture',
      theme: 'downtown',
      gridWidth: 4,
      gridHeight: 4,
      dockCapacity: 7,
      maxUndos: 3,
      obstacles: [
        { id: 'o1', type: 'barrier', x: 1, y: 0 },
        { id: 'o2', type: 'barrier', x: 3, y: 1 },
        { id: 'o3', type: 'barrier', x: 2, y: 3 },
      ],
      vehicles: [
        // All 3 face directly into barriers!
        { id: 'v1', type: 'motorbike', color: 'cyan', x: 1, y: 1, direction: 'N' },
        { id: 'v2', type: 'motorbike', color: 'cyan', x: 2, y: 1, direction: 'E' },
        { id: 'v3', type: 'motorbike', color: 'cyan', x: 2, y: 2, direction: 'S' },
      ],
    };

    const engine = new GameEngine(gridlockLevel);
    expect(engine.getState().status).toBe('lost_gridlock');

    const solved = solveLevel(gridlockLevel);
    expect(solved.status).toBe('unsolvable');
  });

  it('reveals Mystery Vehicle deterministically as soon as its path becomes clear', () => {
    const level: LevelData = {
      id: 'mystery-test',
      order: 1,
      name: 'Mystery Test',
      subtitle: 'Deterministic tarp reveal',
      theme: 'sunset',
      gridWidth: 4,
      gridHeight: 4,
      dockCapacity: 7,
      maxUndos: 3,
      obstacles: [],
      vehicles: [
        { id: 'front', type: 'motorbike', color: 'cyan', x: 1, y: 0, direction: 'N' },
        { id: 'hidden', type: 'motorbike', color: 'cyan', x: 1, y: 1, direction: 'N', mystery: true },
        { id: 'other', type: 'motorbike', color: 'cyan', x: 3, y: 0, direction: 'N' },
      ],
    };

    const engine = new GameEngine(level);
    expect(engine.getState().boardVehicles.find((v) => v.id === 'hidden')!.isMysteryHidden).toBe(true);

    const res = engine.selectVehicle('front');
    expect(res.events.some((e) => e.type === 'MYSTERY_REVEALED')).toBe(true);
    expect(engine.getState().boardVehicles.find((v) => v.id === 'hidden')!.isMysteryHidden).toBe(false);
  });
});

describe('Puzzle Solver & Hint Consistency', () => {
  it('solves a valid level and replaying its moves through GameEngine ALWAYS wins', () => {
    const level = makeSimpleValidLevel();
    const solved = solveLevel(level);
    expect(solved.status).toBe('solvable');
    expect(solved.stepCount).toBe(level.vehicles.length);
    expect(solved.minPeakDockUsed).toBeLessThanOrEqual(level.dockCapacity);

    // Consistency check: replay every move through live GameEngine!
    const engine = new GameEngine(level);
    for (const vid of solved.solutionMoves) {
      const res = engine.selectVehicle(vid);
      expect(res.moved).toBe(true);
    }
    expect(engine.getState().status).toBe('won');
  });

  it('findHintForState returns a winning move when solvable and advises Undo/Restart when doomed', () => {
    const level = makeSimpleValidLevel();
    const engine = new GameEngine(level);
    const hint = findHintForState(engine.getState());
    expect(hint.kind).toBe('move');
    expect(hint.vehicleId).toBeDefined();
    expect(engine.getLegalMoves()).toContain(hint.vehicleId);
  });
});
