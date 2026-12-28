import { addBarrel, at, cellAt, free, indexSolid, rng, SIZE, type Level, type Point } from './level';

export type BreachRoute = { mouths: [Point, Point]; walls: [Point, Point]; path: Point[]; wallNormal: Point };

function findRoute(level: Level, start: number, length: number, side: number, depth: number): BreachRoute | undefined {
  const first = level.chalk[start], second = level.chalk[start + 1], end = level.chalk[start + length];
  if (!first || !second || !end) return;
  const dx = second.x - first.x, dy = second.y - first.y;
  if (end.x !== first.x + dx * length || end.y !== first.y + dy * length) return;
  const nx = -dy * side, ny = dx * side;
  const point = (along: number, across: number) => ({
    x: first.x + along * dx + across * nx, y: first.y + along * dy + across * ny,
  });
  const room = cellAt(level, first.x, first.y);
  if (room?.sector !== 'tower' || !Number.isFinite(room.ceiling)) return;
  const edge = (along: number) => {
    for (let across = 1; across <= 8; across++) {
      const { x, y } = point(along, across), cell = cellAt(level, x, y);
      if (!cell) return across;
      if (cell.floor !== room.floor || cell.sector !== 'tower' || cell.cover) return;
    }
    return undefined;
  };
  const a = edge(0), b = edge(length);
  if (a === undefined || b === undefined) return;
  const min = Math.max(a, b) + depth;
  const tunnel = new Map<number, Point>();
  const add = (along: number, across: number) => {
    const p = point(along, across);
    tunnel.set(at(Math.floor(p.x), Math.floor(p.y)), p);
  };
  const mouths: [Point, Point] = [point(0, a - 1), point(length, b - 1)];
  if (mouths.some(({ x, y }) => !free(level, x, y))) return;
  for (let along = 0; along <= length; along++) for (let across = min; across <= min + 2; across++) add(along, across);
  for (const [along, wall] of [[0, a], [length, b]] as const) {
    for (let across = wall + 1; across < min; across++) add(along, across);
  }
  for (const [key, { x, y }] of tunnel) {
    if (x < 2 || x > SIZE - 2 || y < 2 || y > SIZE - 2 || level.grid[key] || level.slits.has(key) || level.solids.has(key)) return;
    // Keep an intact wall between the tunnel and every existing room.
    if (cellAt(level, x + 1, y) || cellAt(level, x - 1, y) || cellAt(level, x, y + 1) || cellAt(level, x, y - 1)) return;
  }
  return { mouths, walls: [point(0, a), point(length, b)], path: [...tunnel.values()], wallNormal: { x: -nx, y: -ny } };
}

export function addBreachRoutes(level: Level) {
  if (level.chalk.length < 20) return;
  const random = rng(level.seed ^ Math.imul(level.number, 0x54f73d));
  const side = random() < .5 ? 1 : -1;
  for (const section of [{ from: 6, to: Math.min(65, level.chalk.length - 16) },
    { from: 65, to: level.chalk.length - 16 }]) {
    let route: BreachRoute | undefined;
    for (let start = section.from; start < section.to && !route; start++) {
      for (const direction of [side, -side]) {
        route = findRoute(level, start, 14, direction, 4) ?? findRoute(level, start, 10, direction, 3);
        if (route) break;
      }
    }
    if (!route) continue;
    (level.breachRoutes ??= []).push(route);
    const entry = cellAt(level, route.mouths[0].x, route.mouths[0].y)!;
    const passageTone = section.from === 6 ? 'teal' : 'violet';
    for (const { x, y } of route.path) {
      level.grid[at(Math.floor(x), Math.floor(y))] = { floor: entry.floor, ceiling: entry.ceiling, sector: 'tower', finish: 'brick', passageTone };
    }
    for (const mouth of route.mouths) level.signs.push({ ...mouth, dx: route.wallNormal.x, dy: route.wallNormal.y,
      text: 'ТЕХПРОХОД', sub: 'ЗА КИРПИЧНОЙ СТЕНОЙ', width: 1.28 });
    const { wallNormal } = route;
    const behind = (wall: Point, distance: number) => ({
      x: wall.x - wallNormal.x * distance, y: wall.y - wallNormal.y * distance,
    });
    const guard = behind(route.walls[0], 2);
    if (free(level, guard.x, guard.y)) level.spawns.push({ ...guard, kind: 'roller', post: true });
    const barrel = behind(route.walls[1], 2);
    addBarrel(level, barrel, (solid) => indexSolid(level, solid));
  }
}
