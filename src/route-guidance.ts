import { at, routeDirection, SIZE, type Level, type Point } from './level';

const BACKTRACK_STEPS = 2;
const MOVEMENT_TIMEOUT = .65;
const SAMPLE_TIMEOUT = .25;

export function makeRouteGuide(level: Level) {
  const distances = level.stepsToGoal;
  const nextTiles = Int32Array.from(distances, (steps, tile) => {
    if (steps < 1) return -1;
    const x = tile % SIZE, y = Math.floor(tile / SIZE);
    const direction = routeDirection(level, x, y);
    return direction ? at(x + direction.x, y + direction.y) : -1;
  });
  const room = level.platformRoom;
  const platformTiles = new Set<number>();
  if (room) for (const [tile, cell] of level.grid.entries()) {
    if (cell?.finish === 'sludge') platformTiles.add(tile);
  }
  const tileAt = ({ x, y }: Point) => at(Math.floor(x), Math.floor(y));

  return {
    targetAt(point: Point): Point | undefined {
      const tile = tileAt(point);
      if (room && platformTiles.has(tile)) return room.exit;
      const first = nextTiles[tile] ?? -1;
      if (first < 0) return;
      const direction = first - tile;
      let target = first;
      for (let lookahead = 0; lookahead < 2; lookahead++) {
        const next = nextTiles[target];
        if (next !== target + direction) break;
        target = next;
      }
      return { x: target % SIZE + .5, y: Math.floor(target / SIZE) + .5 };
    },
    stepsRemaining(point: Point) {
      let tile = tileAt(point);
      if (room && platformTiles.has(tile)) {
        tile = room.entry.x === room.exit.x
          ? tileAt({ x: room.entry.x, y: point.y }) : tileAt({ x: point.x, y: room.entry.y });
      }
      return distances[tile] ?? -1;
    },
  };
}

export function makeWrongWayWarning() {
  let previousDistance: number | undefined;
  let previousTime = -Infinity;
  let lastBacktrack = -Infinity;
  let backtrack = 0;

  return (distance: number, time: number, enabled = true) => {
    const valid = enabled && distance >= 0;
    const change = previousDistance === undefined ? 0 : distance - previousDistance;
    const continuous = valid && time - previousTime <= SAMPLE_TIMEOUT && Math.abs(change) <= 3;
    previousDistance = valid ? distance : undefined;
    previousTime = time;

    if (!continuous || change < 0 || time - lastBacktrack > MOVEMENT_TIMEOUT) backtrack = 0;
    if (continuous && change > 0) {
      backtrack += change;
      lastBacktrack = time;
    }
    return backtrack >= BACKTRACK_STEPS;
  };
}
