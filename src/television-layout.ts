import { cellAt, rng, type Level, type Vec } from './level';
import type { BreachApartment } from './breach-apartments';

export const COATROOM_TV_WIDTH = 1.72;
export const COATROOM_TV_HEIGHT = COATROOM_TV_WIDTH * 9 / 16;
export type CoatroomTelevision = Vec & { wallX: number; facing: number };

export function coatroomTelevision(level: Level): CoatroomTelevision | undefined {
  if (level.infernal || rng(level.seed ^ 0x4ea2be70)() >= .5) return;
  const { x, y } = level.start;
  const side = (level.honorsBoard?.x ?? x - 1) < x ? 1 : -1;
  for (const depth of [7.6, 6.8, 6]) {
    const wallX = x + side * 3.46, wallY = y - depth;
    const inside = cellAt(level, wallX, wallY);
    if (inside?.finish !== 'coatroom' || cellAt(level, wallX + side * .11, wallY)) continue;
    return { x: x + side * 3.08, y: wallY, z: inside.floor + 1.96, wallX, facing: -side * 1.16 };
  }
}

type TelevisionPlacement = {
  across: number; up: number; along: number; facing: number; pitch: number;
  width: number; height: number; depth: number; screenWidth: number; screenHeight: number;
  stand?: true;
};

export function apartmentTelevisions(room: BreachApartment): TelevisionPlacement[] {
  const width = room.width, depth = room.depth, height = room.height;
  if (room.layout === 'sofa') {
    return [{ across: 0, up: 1.27, along: depth / 2 - 1.06, facing: Math.PI, pitch: 0,
      width: 1.74, height: 1.16, depth: .50, screenWidth: 1.51, screenHeight: .85, stand: true }];
  }
  if (room.layout === 'lounge' && width >= 5) {
    return [{ across: width / 2 - .37, up: 1.04, along: room.theme === 'black' ? .92 : .51, facing: -Math.PI / 2, pitch: 0,
      width: .80, height: .56, depth: .54, screenWidth: .64, screenHeight: .36, stand: true }];
  }
  if (room.layout === 'dynasty') {
    const screenWidth = Math.min(3.84, width - 1.22), screenHeight = screenWidth * 9 / 16;
    return [{ across: 0, up: Math.min(2.32, height - screenHeight / 2 - .35), along: depth / 2 - .225,
      facing: Math.PI, pitch: 0, width: screenWidth + .16, height: screenHeight + .16, depth: .155, screenWidth, screenHeight }];
  }
  if (room.layout !== 'televisions') return [];

  const panels: TelevisionPlacement[] = [];
  function bank(x: number, y: number, z: number, length: number, span: number, columns: number, rows: number, facing = 0, pitch = 0) {
    const cellWidth = length / columns, cellHeight = span / rows;
    const screenHeight = Math.min(cellHeight - .13, (cellWidth - .11) * .5625);
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const alongBank = (column + .5) * cellWidth - length / 2;
      const upBank = (row + .5) * cellHeight - span / 2;
      const normalBank = upBank * Math.sin(pitch) + .025 * Math.cos(pitch);
      panels.push({
        across: x + Math.cos(facing) * alongBank + Math.sin(facing) * normalBank,
        up: y + upBank * Math.cos(pitch) - .025 * Math.sin(pitch),
        along: z - Math.sin(facing) * alongBank + Math.cos(facing) * normalBank,
        facing, pitch, width: cellWidth - .045, height: cellHeight - .045, depth: .14,
        screenWidth: screenHeight / .5625, screenHeight,
      });
    }
  }

  const across = Math.ceil(width / 1.9), along = Math.ceil(depth / 1.9);
  bank(0, height / 2, depth / 2 - .017, width, height, across, 3, Math.PI);
  for (const side of [-1, 1]) bank(side * (width / 2 - .017), height / 2, 0, depth, height, along, 3, -side * Math.PI / 2);
  bank(0, height - .44, -depth / 2 + .017, width, .88, across, 1);
  const wings = (width - 1.95) / 2;
  if (!room.sideEntry) for (const side of [-1, 1]) {
    bank(side * (width / 2 - wings / 2), (height - .88) / 2, -depth / 2 + .017, wings, height - .88, Math.ceil(wings / 1.9), 2);
  }
  for (const top of [false, true]) {
    bank(0, top ? height - .018 : -.063, 0, width, depth, across, Math.ceil(depth / 1.16), 0, (top ? 1 : -1) * Math.PI / 2);
  }
  return panels;
}
