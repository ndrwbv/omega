import { registerWallHangings } from './wall-hangings';
import { at, cellAt, floorAt, indexSolid, nearbySolids, PROP_HEIGHT, PROP_SIZE, refreshRinkRoute, shopPoint, SIZE, type Breakable, type Cell, type DestructibleWall, type Level, type Vec } from './level';
import { makeWallHole, WALL_HOLE_RADIUS } from './wall-hole';
import { addBreachRoutes } from './breach-routes';
import { shopFixtures } from './shop-fixtures';
import { collectPassageLandings, connectWallPassage, newWallPassages } from './wall-passages';

const PANEL_DEPTH = .16;

export function windowWallTile(item: Breakable) {
  const x = item.x - (item.axis === 'x' ? item.normal * .51 : 0);
  const y = item.y - (item.axis === 'y' ? item.normal * .51 : 0);
  return at(Math.floor(x), Math.floor(y));
}

function findFixture(level: Level, x: number, y: number, bottom: number, top: number) {
  return nearbySolids(level, x, y, .03).find((solid) =>
    !solid.roomWallAxis && !solid.fixture && Math.abs(solid.x - x) < .02 && Math.abs(solid.y - y) < .02
      && Math.abs(solid.bottom - bottom) < .02 && Math.abs(solid.top - top) < .02);
}

export function enableWallDestruction(level: Level, roomSeed = level.seed, startingPanels = true) {
  level.wallBreaches = new Map();
  level.wallPassages = newWallPassages(roomSeed);
  level.destructibleWalls = [];
  addBreachRoutes(level);
  const divider = level.coatroomWall;
  if (divider) {
    for (const solid of nearbySolids(level, divider.x, divider.y, divider.width / 2)) {
      if (solid.roomWallAxis === 'y' && Math.abs(solid.y - divider.y) < .02 && solid.bottom >= divider.z
        && solid.top <= divider.z + divider.height + .01) solid.disabled = true;
    }
    level.coatroomWall = undefined;
    level.openCoatroom = true;
    if (level.honorsBoard) {
      const wall = [7.6, 6.6, 5.6, 4.6].flatMap((depth) => [-1, 1].map((side) =>
        ({ x: level.start.x + side * 3.43, y: level.start.y - depth, side })))
        .find(({ x, y, side }) => [-.92, 0, .92].every((span) =>
          cellAt(level, x, y + span)?.finish === 'coatroom' && !cellAt(level, x + side * .17, y + span)));
      if (wall) level.honorsBoard = { x: wall.x, y: wall.y, z: divider.z + 1.74, facing: -wall.side * Math.PI / 2 };
    }
  }
  for (const solids of level.solids.values()) for (const solid of solids) {
    if (solid.roomWallAxis) Object.assign(solid, { wallMaterial: 'masonry', axis: solid.roomWallAxis });
  }
  for (const prop of level.props) {
    if (prop.kind === 'crate' && prop.breakable !== undefined) continue;
    const cell = cellAt(level, prop.x, prop.y);
    if (!cell) continue;
    const fixedCover = prop.kind === 'column' || prop.kind === 'rack';
    const height = fixedCover ? cell.ceiling - cell.floor : PROP_HEIGHT[prop.kind] ?? 1;
    if (!Number.isFinite(height) || height <= 0) continue;
    const solid = findFixture(level, prop.x, prop.y, cell.floor, cell.floor + height);
    if (solid) solid.fixture = prop;
    else {
      const [width, depth] = PROP_SIZE[prop.kind];
      const sideways = Math.abs(Math.sin(prop.facing)) > .5;
      indexSolid(level, { x: prop.x, y: prop.y, w: (sideways ? depth : width) / 2, d: (sideways ? width : depth) / 2,
        bottom: cell.floor, top: cell.floor + height, fixture: prop });
    }
    if (fixedCover) cell.cover = undefined;
  }
  for (const market of level.markets) for (const fixture of market.fixtures) {
    const solid = findFixture(level, fixture.x, fixture.y, fixture.bottom, fixture.top);
    if (solid) solid.fixture = fixture.damage = { kind: fixture.kind };
  }
  for (const shop of level.shops) {
    if (!shop.fitted) continue;
    const floor = floorAt(level, shop.x, shop.y);
    shop.fixtureDamage = shopFixtures(shop.kind, shop.expanded).map(([kind, along, depth, , , height]) => {
      const { x, y } = shopPoint(shop, along, depth);
      const solid = findFixture(level, x, y, floor, floor + height);
      if (solid) return solid.fixture = { kind };
      return undefined;
    });
  }

  // Older runs have two breakable panels just past the starting cloakroom.
  if (startingPanels) for (const side of [-1, 1]) {
    const w = .91, d = PANEL_DEPTH / 2;
    const rows = level.chalk.slice(8, 39).filter(({ y }) => y < level.start.y - 10.2);
    const spot = rows.flatMap(({ x, y }) => [2.05, 1.35].map((offset) => ({ x: x + side * offset, y })))
      .find(({ x, y }) => {
        const room = cellAt(level, x, y);
        return room?.sector === 'tower' && !nearbySolids(level, x, y, 1.10).length
          && [-w, w].every((offset) => [-.42, .42, 2].every((depth) => {
            const cell = cellAt(level, x + offset, y + depth);
            return cell?.floor === room.floor && cell.ceiling === room.ceiling && !cell.cover;
          }));
      });
    if (!spot) continue;
    const { x, y } = spot;
    const wall: DestructibleWall = { x, y, w, d, bottom: floorAt(level, x, y),
      top: cellAt(level, x, y)!.ceiling, axis: 'y', wallMaterial: 'panel' };
    level.destructibleWalls.push(wall);
    indexSolid(level, wall);
  }
  registerWallHangings(level);
  refreshRinkRoute(level);
  collectPassageLandings(level);
}

export function breachTerrainWall(level: Level, inside: Vec, outside: Vec, normal: Vec, blast: number, scale = 1): DestructibleWall | undefined {
  const breaches = level.wallBreaches;
  if (!breaches || level.infernal) return;
  const room = cellAt(level, inside.x, inside.y);
  const x = Math.floor(outside.x), y = Math.floor(outside.y), key = at(x, y);
  if (!room || x < 0 || x >= SIZE || y < 0 || y >= SIZE) return;
  const existing = breaches.get(key);
  const target = level.grid[key];
  if (target && !target.partition && !existing) return;
  const cover = existing?.cover ?? target?.cover;
  if (normal.z !== 0 && !cover) return;
  const bottom = room.floor;
  const top = cover ? bottom + cover : room.sector === 'street' ? bottom + 1.13 : room.ceiling;
  if (inside.z < bottom || inside.z > top || !Number.isFinite(top)) return;
  const axis = normal.x ? 'x' : normal.y ? 'y' : existing?.holes[0]?.axis ?? 'y';
  if (existing && cover === undefined && existing.holes[0]?.axis !== axis) return;
  const hole = makeWallHole(axis, cover === undefined && scale === 1 ? { ...inside, z: bottom + 1.53 } : inside, WALL_HOLE_RADIUS * scale, blast, scale);
  const min = Math.min(...hole.courses.map(({ left }) => left));
  const max = Math.max(...hole.courses.map(({ right }) => right));
  const affected: number[] = [];
  for (let col = Math.max(0, Math.floor(min)); col <= Math.min(SIZE - 1, Math.floor(max)); col++) {
    const tx = axis === 'x' ? x : col, ty = axis === 'x' ? col : y, tile = at(tx, ty);
    const prior = breaches.get(tile);
    if (prior) {
      if (tile !== key && prior.cover === undefined && !prior.holes.some((item) => item.axis === axis
        && Math.round(item.center[axis]) === Math.round(hole.center[axis]))) continue;
      prior.holes.push(hole);
      affected.push(tile);
      continue;
    }
    const cell = level.grid[tile];
    if (cell && !cell.partition) continue;
    const adjacent = cellAt(level, tx + .5 + normal.x, ty + .5 + normal.y);
    if (tile !== key && (!adjacent || adjacent.floor !== bottom || adjacent.ceiling !== room.ceiling)) continue;
    const opening: Cell = cell ? { ...cell, cover: undefined, partition: undefined }
      : { floor: bottom, ceiling: Math.min(room.ceiling, bottom + 3.35), sector: room.sector, finish: room.finish };
    breaches.set(tile, { cell: opening, holes: [hole], cover: cell?.cover, originalCell: cell });
    level.grid[tile] = opening;
    affected.push(tile);
  }
  connectWallPassage(level, key, { x: -normal.x, y: -normal.y }, hole, affected);
  return { x: axis === 'x' ? x + .5 : inside.x, y: axis === 'y' ? y + .5 : inside.y,
    w: axis === 'x' ? .5 : WALL_HOLE_RADIUS, d: axis === 'y' ? .5 : WALL_HOLE_RADIUS,
    bottom, top, axis, wallMaterial: 'masonry', holes: [hole] };
}

export function terrainBeforeBreaches(level: Level, x: number, y: number) {
  const cell = cellAt(level, x, y);
  if (!cell) return;
  const tile = at(Math.floor(x), Math.floor(y));
  const breach = level.wallBreaches?.get(tile);
  if (breach) return breach.originalCell;
  if (!level.wallPassages?.tiles.has(tile)) return cell;
}
