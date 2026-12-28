import { at, distance, floorAt, free, insideShop, SIZE, type Cell, type IceLayout, type Level, type Point } from './level';

export const DEBUG_LEVEL = 8;
export const DEBUG_SEED = 14;
export const DEBUG_BRIDGE_DUO_SEED = 1;
export const DEBUG_ROCKETEER_ROOM = 'rocketeer';
export const DEBUG_KAMIKAZE_ROOM = 'kamikaze';
export const ICE_ROOM_NAMES: Record<IceLayout, string> = { rink: 'Каток', bridge: 'Ледяной мост' };

export type DebugRoom = { id: string; label: string; arena?: IceLayout; classicRink?: true; seed?: number; random?: true; spawn?: Point; heading?: number; focus?: typeof DEBUG_ROCKETEER_ROOM | typeof DEBUG_KAMIKAZE_ROOM };

const arenaNames = {
  plush: 'Ресепшен', 'locker-room': 'Раздевалка', factory: 'Машинный зал', gray: 'Серверная', cubicles: 'Опенспейс', rink: 'Каток',
};
const shopNames = {
  drinkit: 'Кофейня', bakery: 'Пекарня', confectionery: 'Кондитерская', books: 'Книжный', eurospar: 'Супермаркет',
  dumplings: 'Пельменная', grocery: 'Продуктовый', tobacco: 'Табачный',
};
const roomNames = {
  teal: 'Бирюзовый коридор', wood: 'Деревянный зал', concrete: 'Бетонный коридор', files: 'Архив', glass: 'Стеклянная галерея',
  metal: 'Технический коридор', brick: 'Кирпичный зал', orange: 'Офис Додо', navy: 'Синий коридор', rust: 'Рыжий кабинет',
  violet: 'Фиолетовый кабинет', sage: 'Зеленая галерея', pink: 'Розовый кабинет', coatroom: 'Гардероб', locker: 'Раздевалка',
  shower: 'Душевая', server: 'Серверная', hedge: 'Зимний сад', aquarium: 'Аквариум', garage: 'Гараж', plush: 'Игрушечная',
  grocery: 'Продуктовый зал', tobacco: 'Табачный зал', sludge: 'Зал с платформами', rink: 'Каток',
};

const neighbors = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const interior = (cell?: Cell) => cell?.sector === 'tower' || cell?.sector === 'dodo';

export function debugRooms(level: Level): DebugRoom[] {
  const rooms: DebugRoom[] = [
    { id: 'rink-classic', label: 'Большой каток', arena: 'rink', classicRink: true },
    { id: 'rink', label: 'Малый каток', arena: 'rink' },
    { id: 'bridge', label: ICE_ROOM_NAMES.bridge, arena: 'bridge' },
    { id: 'bridge-duo', label: 'Ледяной мост · два снеговика', arena: 'bridge', seed: DEBUG_BRIDGE_DUO_SEED },
    { id: 'start', label: 'Старт' },
    { id: 'rotation', label: 'Обычная ротация', random: true },
  ];
  const enemyRooms = [
    { id: DEBUG_ROCKETEER_ROOM, label: 'Снеговик с ракетницей', ranges: [4.1, 3.4, 5] },
    { id: DEBUG_KAMIKAZE_ROOM, label: 'Снеговик камикадзе', ranges: [8, 6, 4.5, 3.5] },
  ] as const;
  const angles = Array.from({ length: 16 }, (_, i) => i * Math.PI / 8);
  for (const { id, label, ranges } of enemyRooms) {
    const enemy = level.spawns.find((spawn) => spawn.kind === id);
    if (!enemy) continue;
    const floor = floorAt(level, enemy.x, enemy.y);
    const hideout = enemy.kamikazeShop === undefined ? undefined : level.shops[enemy.kamikazeShop];
    const viewpoint = ranges.flatMap((range) => angles.map((angle) => ({
      x: enemy.x + Math.cos(angle) * range, y: enemy.y + Math.sin(angle) * range,
    }))).find((point) => (!hideout || insideShop(hideout, point)) && level.spawns.every((spawn) => distance(spawn, point) > 1.35)
      && Array.from({ length: 20 }, (_, i) => i / 20).every((t) => {
        const x = point.x + (enemy.x - point.x) * t, y = point.y + (enemy.y - point.y) * t;
        return Math.abs(floorAt(level, x, y) - floor) <= .32 && free(level, x, y);
      }));
    if (viewpoint) rooms.push({
      id, label, spawn: viewpoint, focus: id,
      heading: Math.atan2(enemy.y - viewpoint.y, enemy.x - viewpoint.x),
    });
  }
  const counts = new Map<string, number>();
  function add(id: string, title: string, anchor: Point, bearing?: Point) {
    const spawn = Array.from({ length: 49 }, (_, i) => ({
      x: Math.floor(anchor.x) + .5 + i % 7 - 3,
      y: Math.floor(anchor.y) + .5 + Math.floor(i / 7) - 3,
    })).filter((p) => free(level, p.x, p.y)).sort((a, b) => distance(a, anchor) - distance(b, anchor))[0];
    if (!spawn) return;
    const n = (counts.get(title) ?? 0) + 1;
    counts.set(title, n);
    rooms.push({ id, label: n === 1 ? title : `${title} ${n}`, spawn,
      heading: bearing ? Math.atan2(bearing.y - spawn.y, bearing.x - spawn.x) : undefined });
  }

  level.arenas.forEach((arena, i) => add(`arena-${i}`, arenaNames[arena.theme], arena.entry, arena));
  [...level.shops, ...level.markets].forEach((shop, i) => add(`shop-${i}`, shopNames[shop.kind], shop));
  add('parking-exit', 'Выход на парковку', level.exit, level.officeDoor);
  if (level.aquarium?.through) add('aquarium', 'Проходной аквариум', level.aquarium.doors[0], level.aquarium.doors[1]);
  if (level.garage) {
    const { x, y, direction } = level.garage;
    add('garage', 'Гараж', { x: x - 2 * direction, y: y + .5 }, { x, y: y - 2 });
  }
  if (level.platformRoom) add('platforms', 'Платформы над жижей', level.platformRoom.entry, level.platformRoom.exit);
  if (level.secretGarden) add('secret', 'Тайный сад', level.secretGarden);

  const visited = new Uint8Array(level.grid.length);
  level.grid.forEach((first, key) => {
    if (!first || !interior(first) || visited[key]) return;
    const queue = [key], points: Point[] = [];
    visited[key] = 1;
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i]!, x = current % SIZE, y = Math.floor(current / SIZE);
      if (free(level, x + .5, y + .5)) points.push({ x: x + .5, y: y + .5 });
      for (const [dx, dy] of neighbors) {
        const col = x + dx, row = y + dy;
        if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) continue;
        const next = at(col, row), cell = level.grid[next];
        if (visited[next] || !cell || cell.finish !== first.finish || cell.sector !== first.sector
          || Math.abs(cell.floor - first.floor) > .32) continue;
        visited[next] = 1;
        queue.push(next);
      }
    }
    if (points.length < 6) return;
    const center = {
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
    };
    const point = points.reduce((best, p) => distance(p, center) < distance(best, center) ? p : best);
    if (!rooms.some(({ spawn }) => spawn && points.some((p) => p.x === spawn.x && p.y === spawn.y))) {
      add(`room-${key}`, roomNames[first.finish], point);
    }
  });
  return rooms;
}
