import { cellAt, floorAt, indexSolid, wallOpening, type Level, type Vec } from './level';
import type { WallHole } from './wall-hole';

export type WallHanging = Vec & {
  facing: number;
  width: number;
  height: number;
  fallAt?: number;
  television?: { depth: number; pitch: number; stand?: true };
  attachment?: Vec;
};

export function hangOnWall(level: Level, owner: object, position: Vec, facing: number, width: number, height: number) {
  const hanging = { ...position, facing, width, height };
  level.wallHangings?.set(owner, hanging);
  const sideways = Math.abs(Math.sin(facing)) > .5;
  indexSolid(level, { x: position.x, y: position.y, w: sideways ? .071 : width / 2, d: sideways ? width / 2 : .071,
    bottom: position.z - height / 2, top: position.z + height / 2, hanging });
  return hanging;
}

export function hangTelevision(level: Level, position: Vec, facing: number, width: number, height: number,
  television: NonNullable<WallHanging['television']>, attachment?: Vec) {
  const hanging: WallHanging = { ...position, facing, width, height, television, attachment };
  level.wallHangings?.set(hanging, hanging);
  const horizontal = television.pitch !== 0;
  const reach = horizontal ? height : television.depth;
  const w = (Math.abs(Math.cos(facing)) * width + Math.abs(Math.sin(facing)) * reach) / 2;
  const d = (Math.abs(Math.sin(facing)) * width + Math.abs(Math.cos(facing)) * reach) / 2;
  const vertical = (horizontal ? television.depth : height) / 2;
  indexSolid(level, { x: position.x, y: position.y, w, d, bottom: position.z - vertical, top: position.z + vertical, hanging });
  return hanging;
}

export function hitsTelevision(hanging: WallHanging, p: Vec) {
  const screen = hanging.television!;
  const dx = p.x - hanging.x, dy = p.y - hanging.y;
  const across = dx * Math.cos(hanging.facing) - dy * Math.sin(hanging.facing);
  const depth = dx * Math.sin(hanging.facing) + dy * Math.cos(hanging.facing);
  return Math.abs(across) <= hanging.width / 2 && Math.abs(depth) <= (screen.pitch ? hanging.height : screen.depth) / 2;
}

export function registerWallHangings(level: Level) {
  level.wallHangings = new Map();
  for (const painting of level.paintings) {
    const ratio = painting.art === 'gachet' ? 6 / 7 : .75;
    hangOnWall(level, painting, painting, Math.PI, (painting.height - .14) * ratio + .14, painting.height);
  }
  for (const photo of level.feastPaintings ?? []) hangOnWall(level, photo, photo, photo.facing, 1.32, .94);
  for (const sign of level.signs) {
    const width = sign.width ?? .92;
    if (![-width / 2 + .03, 0, width / 2 - .03].every((offset) => {
      const x = sign.x + sign.dy * offset, y = sign.y - sign.dx * offset;
      return !!cellAt(level, x, y) && !cellAt(level, x - sign.dx, y - sign.dy)
        && !wallOpening(level, Math.floor(x), Math.floor(y), -sign.dx, -sign.dy);
    })) continue;
    const x = sign.x - sign.dx * .488, y = sign.y - sign.dy * .488;
    hangOnWall(level, sign, { x, y, z: floorAt(level, sign.x, sign.y) + 2.23 },
      Math.atan2(sign.dx, sign.dy), sign.width ?? .92, sign.width ? .67 : .33);
  }
}

export function hangingOverHole(item: WallHanging, hole: WallHole) {
  if (item.television?.pitch) return false;
  const support = item.attachment ?? item;
  const sideways = Math.abs(Math.sin(item.facing)) > .5;
  if (sideways !== (hole.axis === 'x') || Math.abs(support[hole.axis] - hole.center[hole.axis]) > .36) return false;
  const across = sideways ? support.y : support.x;
  return hole.courses.some(({ left, right, bottom, top }) => left < across + item.width / 2 && right > across - item.width / 2
    && top > item.z - item.height / 2 && bottom < item.z + item.height / 2);
}

export function fallenHanging(level: Level, item: WallHanging, elapsed: number) {
  if (item.fallAt === undefined) return;
  const age = Math.max(0, elapsed - item.fallAt);
  const tv = item.television;
  if (tv) {
    const floor = floorAt(level, item.x, item.y);
    const duration = Math.sqrt(Math.max(.02, item.z - floor) / 5.2);
    const time = Math.min(1, age / duration);
    const travel = tv.pitch ? 0 : (tv.stand ? .78 : .58) * time;
    const x = item.x + Math.sin(item.facing) * travel, y = item.y + Math.cos(item.facing) * travel;
    const rest = floor + tv.depth / 2 + .024;
    const bounce = .12 * Math.sin(Math.PI * Math.min(1, Math.max(0, (age - duration) / .20)));
    const from = tv.pitch;
    const to = from > 0 ? Math.PI / 2 : -Math.PI / 2;
    const tilt = from + (to - from) * Math.min(1, time * 1.25);
    return { x, y, z: Math.max(rest, item.z - 5.2 * age ** 2) + bounce, tilt, roll: .095 * time };
  }
  const travel = Math.min(.60, age * 1.1);
  const x = item.x + Math.sin(item.facing) * travel, y = item.y + Math.cos(item.facing) * travel;
  const z = Math.max(floorAt(level, item.x, item.y) + .084, item.z - 5.2 * age ** 2);
  return { x, y, z, tilt: Math.min(1, age * 1.8) * -Math.PI / 2, roll: Math.min(.20, age * .44) };
}
