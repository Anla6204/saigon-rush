import { createInitialGameState, type LevelData, type VehicleData } from '../core';

export type Lesson = 'basic' | 'mixed' | 'covered' | 'garage';
export const lessonTitles = {
  basic: 'Ghép 3 xe cùng màu',
  mixed: 'Cùng màu, khác loại',
  covered: 'Mở bạt xe',
  garage: 'Xe trong gara',
};

export function lessonsFor(level: LevelData): Lesson[] {
  const result: Lesson[] = ['basic'];
  const types = new Map<string, string>();
  for (const vehicle of [...level.vehicles, ...(level.garages ?? []).flatMap((g) => g.queue)]) {
    if (types.has(vehicle.color) && types.get(vehicle.color) !== vehicle.type) {
      result.push('mixed');
      break;
    }
    types.set(vehicle.color, vehicle.type);
  }
  // An unblocked mystery is uncovered by the engine before the first frame.
  if (
    level.vehicles.some((v) => v.mystery) &&
    createInitialGameState(level).boardVehicles.some((v) => v.isMysteryHidden)
  )
    result.push('covered');
  if (level.garages?.some((g) => g.queue.length > 0)) result.push('garage');
  return result;
}

export class Lessons {
  private learned = new Set<Lesson>();
  private key(id: Lesson) {
    return 'saigon_rush_tutorial_v1_' + id;
  }
  next(level: LevelData) {
    return lessonsFor(level).find((id) => {
      if (this.learned.has(id)) return false;
      try {
        return localStorage.getItem(this.key(id)) !== 'won';
      } catch {
        return true;
      }
    });
  }
  complete(id: Lesson) {
    this.learned.add(id);
    try {
      localStorage.setItem(this.key(id), 'won');
    } catch {
      /* In-memory progress still applies. */
    }
  }
}

export const prompts = {
  basic: [
    'Chạm taxi đỏ để xe chạy theo mũi tên.',
    'Xe đã vào ô chờ. Chạm thêm một taxi đỏ.',
    'Chọn taxi đỏ cuối cùng để ghép bộ 3 và giải phóng ô chờ.',
    'Đến lượt xe máy. Chạm xe máy xanh.',
    'Ghép đủ bộ trước khi hết ô chờ. Chọn thêm một xe xanh.',
    'Chạm xe xanh cuối cùng để dọn sạch đường.',
  ],
  mixed: [
    'Lần này, ba xe khác loại đều màu đỏ. Chạm taxi trước.',
    'Xe máy đỏ cũng ghép được với taxi đỏ. Chạm xe máy.',
    'Chọn xe bán tải đỏ để hoàn thành bộ ba cùng màu.',
  ],
  garage: [
    'Gara còn 2 xe. Chạm taxi chắn cửa để mở đường.',
    'Một xe vừa ra. Chạm xe đó để nhường chỗ cho xe cuối.',
    'Gara đã trống. Chạm taxi cuối cùng để ghép đủ 3 xe.',
  ],
  covered: [
    'Xe dưới bạt đang bị chắn. Chạm taxi phía trước để mở đường.',
    'Đường đã thông, bạt tự mở. Chạm xe vừa lộ màu.',
    'Chọn taxi cùng màu còn lại để ghép bộ 3.',
  ],
};

// Practice boards are independent of the campaign. Array order is the guided solution.
export function practice(id: Lesson, theme: LevelData['theme']): LevelData {
  const car = (
    x: number,
    y: number,
    direction: VehicleData['direction'],
    type: VehicleData['type'] = 'taxi',
    color: VehicleData['color'] = 'ruby',
  ): VehicleData => ({ id: 'practice-' + x + '-' + y, x, y, direction, type, color });
  if (id === 'garage') {
    return {
      id: 'practice-garage',
      order: 1,
      name: lessonTitles.garage,
      subtitle: 'Hướng dẫn',
      theme,
      gridWidth: 5,
      gridHeight: 5,
      dockCapacity: 4,
      maxUndos: 0,
      obstacles: [],
      vehicles: [car(1, 2, 'N')],
      garages: [
        {
          id: 'garage',
          x: 0,
          y: 2,
          direction: 'E',
          queue: [
            { id: 'queued-1', type: 'taxi', color: 'ruby' },
            { id: 'queued-2', type: 'taxi', color: 'ruby' },
          ],
        },
      ],
    };
  }
  const vehicles =
    id === 'basic'
      ? [
          car(1, 1, 'W'),
          car(3, 2, 'E'),
          car(1, 3, 'W'),
          car(3, 0, 'N', 'motorbike', 'emerald'),
          car(0, 2, 'W', 'motorbike', 'emerald'),
          car(3, 4, 'S', 'motorbike', 'emerald'),
        ]
      : id === 'mixed'
        ? [car(1, 1, 'W'), car(3, 2, 'E', 'motorbike'), car(2, 3, 'W', 'pickup_truck')]
        : [car(2, 1, 'E'), { ...car(2, 3, 'N'), mystery: true }, car(1, 4, 'W')];
  return {
    id: 'practice-' + id,
    order: 1,
    name: lessonTitles[id],
    subtitle: 'Hướng dẫn',
    theme,
    gridWidth: 5,
    gridHeight: 5,
    dockCapacity: 4,
    maxUndos: 0,
    obstacles: [],
    vehicles,
  };
}
