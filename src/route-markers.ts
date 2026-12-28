import { cellAt, distance, floorAt, routeDirection, SIZE, type Cell, type FloorArrow, type Level, type Point } from './level';

const MIN_MARKER_SPACING = 2.4;
const CORRIDOR_SAMPLE_SIZE = 6;
const CORRIDOR_ARROW_SPACING = 4.5;
const CORRIDOR_SAMPLES = Array.from({ length: CORRIDOR_SAMPLE_SIZE ** 2 }, (_, index) => {
  const x = index % CORRIDOR_SAMPLE_SIZE, y = Math.floor(index / CORRIDOR_SAMPLE_SIZE);
  const center = (CORRIDOR_SAMPLE_SIZE - 1) / 2;
  return { x, y, rank: (x - center) ** 2 + (y - center) ** 2 };
}).sort((a, b) => a.rank - b.rank);

function arrowSurface(cell: Cell | undefined): cell is Cell {
  return !!cell && cell.river !== 'water' && cell.river !== 'slime' && cell.finish !== 'sludge';
}

function mainRouteMarkers(level: Level) {
  const path = level.chalk;
  const markers: FloorArrow[] = [];
  const isTurn = (index: number) => {
    const at = path[index], next = path[index + 1], last = path[index - 1];
    return !!(at && next && last && (next.x !== 2 * at.x - last.x || next.y !== 2 * at.y - last.y));
  };
  let previous = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const turn = isTurn(i);
    if (i - previous < (turn ? 3 : 4) || (!turn && (isTurn(i + 1) || isTurn(i + 2)))) continue;
    const at = path[i]!, next = path[i + 1]!;
    if (distance(at, next) > 1.1) continue;
    const cell = cellAt(level, at.x, at.y);
    if (!arrowSurface(cell) || markers.some((marker) => distance(marker.at, at) < MIN_MARKER_SPACING)) continue;
    markers.push({ at, direction: { x: next.x - at.x, y: next.y - at.y },
      floor: floorAt(level, at.x, at.y), bridgeRow: cell.bridgeRow });
    previous = i;
  }
  return markers;
}

function corridorMarker(level: Level, markers: readonly FloorArrow[], column: number, row: number) {
  for (const sample of CORRIDOR_SAMPLES) {
    const x = column + sample.x, y = row + sample.y;
    const at: Point = { x: x + .5, y: y + .5 };
    const cell = cellAt(level, at.x, at.y);
    if (!arrowSurface(cell) || cell.secret || cell.cover !== undefined || cell.iceTile !== undefined
      || (cell.sector !== 'tower' && cell.sector !== 'stairs')) continue;
    const floor = cell.floor;
    if (markers.some((marker) => Math.abs(marker.at.x - at.x) < CORRIDOR_ARROW_SPACING
      && Math.abs(marker.floor - floor) < .7 && distance(marker.at, at) < CORRIDOR_ARROW_SPACING)) continue;
    const direction = routeDirection(level, x, y);
    if (direction) return { at, direction, floor };
  }
}

export function buildFloorRouteMarkers(level: Level) {
  const markers = mainRouteMarkers(level);
  for (let row = 0; row < SIZE; row += CORRIDOR_SAMPLE_SIZE) {
    for (let col = 0; col < SIZE; col += CORRIDOR_SAMPLE_SIZE) {
      const marker = corridorMarker(level, markers, col, row);
      if (marker) markers.push(marker);
    }
  }
  return markers;
}

export function routeArrowMarkers(level: Level): readonly FloorArrow[] {
  return level.floorArrows ?? mainRouteMarkers(level);
}
