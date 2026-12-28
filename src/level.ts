import type { WallHanging } from './wall-hangings';
import { BUSY_VISITOR_SCALE, shopFixtures, TOY_VISITOR_BODY, type FittedShopKind, type ShopFixture } from './shop-fixtures';
import { GARAGE_BAGS, GARAGE_CAST, GARAGE_DESKS, GARAGE_FIXTURES, GARAGE_HEIGHT, type Garage } from './garage-plan';
import { fitsWallHole, inWallHole, type WallHole } from './wall-hole';
import type { BreachRoute } from './breach-routes';
import { arrivalNear, passageTile, type PassageTone, type WallPassages } from './wall-passages';
import type { ApartmentResident } from './breach-apartments';

export const SIZE = 170;
export const EYE = 1.57;
export const PLAYER_RADIUS = .26;
export const PLATFORM_STEP_HEIGHT = .34;
export const RINK_TILE_SIZE = 3;
export const RINK_VOID_FLOOR = -12;
export const ICE_PIT_SPIKE_TIP = -7.05;
const CROSSING_LENGTH = 4;
export const BRIDGE_RAIL_HEIGHT = 1.56;
const BRIDGE_RAIL_COLLISION_HEIGHT = 3.25;
export const BRIDGE_RAIL_OFFSET = .46;

export function bridgeRise(offset: number) {
  return .42 * Math.sin(Math.PI * Math.max(0, Math.min(1, offset / CROSSING_LENGTH)));
}

export type Point = { x: number; y: number };
export type Vec = Point & { z: number };
type SkatePair = { center: Point; phase: number; side: -1 | 1 };
export const SYSADMIN_SEAT = { x: 1.02, y: .57, lift: .57 };
export const TANK_DEPTH = .94;
export type Sector = 'tower' | 'stairs' | 'street' | 'dodo';
export type Finish = 'teal' | 'wood' | 'concrete' | 'files' | 'glass' | 'metal' | 'brick' | 'orange' | 'navy' | 'rust' | 'violet' | 'sage' | 'pink' | 'coatroom' | 'locker' | 'shower' | 'server' | 'hedge' | 'aquarium' | 'garage' | 'plush' | 'grocery' | 'tobacco' | 'sludge' | 'rink';
export type Cell = { floor: number; ceiling: number; sector: Sector; finish: Finish; gallery?: 'ramp' | 'deck'; dim?: true; cover?: number; partition?: true; river?: 'water' | 'bridge' | 'slime'; bridgeRow?: number; secret?: true; iceTile?: number; passageTone?: PassageTone; apartment?: number };
export type Breed = 'scout' | 'roller' | 'heavy' | 'flyer' | 'crawler' | 'gunner' | 'rush' | 'rocketeer' | 'kamikaze';
export type Spawn = Point & { roomAmbush?: true; kind: Breed; first?: true; side?: number; post?: true; ambush?: true; guard?: number; smoke?: true; skater?: true; skatePair?: SkatePair; iceShooter?: true; iceCover?: Solid; kamikazeShop?: number; prank?: true; deskAdmin?: true; garageGuest?: number; gardener?: true; visitor?: 'diner' | 'shopper' | 'coffee'; visitorShop?: Shop['kind'] | Market['kind']; visitorWork?: { target: Vec; flight: Point } };
export type Prop = Point & { kind: keyof typeof PROP_SIZE; facing: number; breakable?: number; destroyed?: true };
export const PROP_SIZE = {
  desk: [1.18, 1.02], bigDesk: [2.50, 2.13], bench: [1.9, .68], plant: [.76, .76], tree: [1.96, 1.96],
  crate: [.82, .82], lamp: [.52, .50], counter: [2.90, 1.04], copier: [.84, .71], rack: [1, 1],
  cabinet: [.86, .73], locker: [.99, .63], shower: [1.88, 1.92], partition: [1.94, .31],
  column: [1, 1], car: [1.8, 3.65], rhino: [1.42, 3.3], sculpture: [1.10, 1.16], fountain: [3.76, 1.96],
} as const;
export const PROP_HEIGHT: Partial<Record<Prop['kind'], number>> = {
  desk: 1.02, bigDesk: 1.28, bench: .54, plant: 1.02, tree: 2.75, crate: .94, lamp: 2.74,
  car: 1.32, rhino: 1.74, sculpture: 1.78, fountain: .61, counter: 1.02, copier: 1.06, cabinet: 1.88, locker: 1.95, shower: 2.24, partition: 1.24,
};
export type FixtureState = { kind: Prop['kind'] | ShopFixture[0] | 'shelf'; breakable?: number; destroyed?: true };
export type Cocoa = Point & { cup: Vec };
export type Solid = Point & { w: number; d: number; bottom: number; top: number; breakable?: number; blocksShots?: true; roomWallAxis?: 'x' | 'y'; fixture?: FixtureState; resident?: ApartmentResident; hanging?: WallHanging; disabled?: true };
export type DestructibleWall = Solid & { wallMaterial: 'masonry' | 'panel'; axis: 'x' | 'y'; holes?: WallHole[]; lastBreachBlast?: number; chips?: number; machineGunChipAt?: number };
export type WallImpact = {
  hole: WallHole; normal: Vec; bottom: number; top: number; strength: number; blast: number; machineGunAt?: number;
};
export type WallBreach = { cell: Cell; holes: WallHole[]; cover?: number; originalCell?: Cell };
export type MovingPlatform = Solid & { axis: 'x' | 'y' | 'z'; amplitude: number; phase: number; speed: number };
export type PlatformRoom = { entry: Point; exit: Point; platforms: MovingPlatform[] };
export type SlimeCrossing = { from: Point; to: Point; halfWidth: number };
export type MarketFixture = Solid & { kind: 'shelf' | 'fridge' | 'till' | 'table'; damage?: FixtureState };
export type Market = Point & { kind: 'grocery' | 'tobacco'; entry: Point; exit: Point; fixtures: MarketFixture[] };
export type Breakable = Point & { kind: 'window' | 'crate' | 'monitor' | 'ice' | 'tank' | 'spikes' | 'ice-block' | 'barrel'; base: number; width: number; height: number; normal: number; axis?: 'x' | 'y'; storefront?: true };
export type ArenaTheme = 'plush' | 'locker-room' | 'factory' | 'gray' | 'cubicles' | 'rink';
export type Arena = Point & { width: number; depth: number; color: Finish; theme: ArenaTheme; roof: number; rail: Vec[];
  entry: Point; alternateEntry?: Point; exit: Point; upper: Vec[]; catwalk?: Solid; approaches?: [Point[], Point[]] };
export type CombatGate = Solid & { id: number };
export type Portal = Point & { floor: number; exit: boolean; upstairs?: true };
export type Opening = { axis: 'x' | 'y'; bottom: number; top: number };

export const isChangingRoom = (finish?: string) => finish === 'locker' || finish === 'shower';
const isPrivateRoom = (finish: Finish) => finish === 'rink' || finish === 'server' || finish === 'aquarium' || finish === 'garage' || finish === 'coatroom' || isChangingRoom(finish);
export type Sign = Point & { text: string; sub: string; dx: number; dy: number; width?: number };
export type ParkingBuilding = Point & { width: number; depth: number; height: number };
export type ShopPassage = { from: Point; to: Point };
export const SHOP_DOOR_HEIGHT = 2.26;
export const SHOP_WALL_THICKNESS = .18;
export type ShopRearWall = { width: number; height: number; doors: { offset: number; width: number }[] };
export type RoomWall = ShopRearWall & Vec & { facing: number };
type Waterfall = Vec & { width: number; height: number; style: 'curtain' | 'steps' | 'jets'; green: boolean };
export type AquariumLook = { murky: boolean; skeletons: boolean; dim: boolean };
export type Aquarium = { walls: RoomWall[]; doors: [Point, Point]; waterfalls: Waterfall[]; flowerBed: Vec; look?: AquariumLook; through?: true };
export type Shop = Point & { kind: FittedShopKind; facing: number; width: number; depth?: number; rearDepth: number; frontHeight?: number; rearWall?: ShopRearWall; sideWalls?: RoomWall[]; fitted?: true; expanded?: true; passage?: ShopPassage; fixtureDamage?: (FixtureState | undefined)[] };
const PAINTING_ART = ['pink-rabbit', 'mao', 'blue-rabbit', 'gachet'] as const;
type Painting = Vec & { art: (typeof PAINTING_ART)[number]; height: number };
type FeastPainting = Vec & { facing: number };
export type IceTile = Point & { cells: number[]; variant: number };
export type IceLayout = 'rink' | 'bridge';
type IceBounds = { left: number; right: number; top: number; bottom: number };
export type IceRoom = IceBounds & { ceiling: number };
export type IceRink = IceBounds & {
  layout: IceLayout; tree: Point; tiles: IceTile[]; pitFloor: number; spikeTip?: number; room?: IceRoom; detailedImpact?: true;
  bridgeLedges?: (Solid & { cover?: Solid })[];
  embedded?: { arena: Arena; floor: number; classic?: true };
};
type IceOptions = { layout?: IceLayout; rinkSpikes?: true; pitSpikes?: true; indoorIce?: true; iceArenaDetails?: true; mixedCombat?: true; kamikazeEnemies?: true; kamikazeAmbushes?: true; featuredRooms?: true; rinkArena?: true; iceRooms?: true; classicRink?: boolean; corridorVariety?: true; platformStep?: true };
export const PIT_STAKES = Array.from({ length: 9 }, (_, i) => ({
  x: (i % 3 - 1) * .94, y: (Math.floor(i / 3) - 1) * .94, tipOffset: i === 4 ? 0 : (i % 3) * .31 + .12,
}));
export type FloorArrow = { at: Point; direction: Point; floor: number; bridgeRow?: number };
export type Level = {
  seed: number; number: number; fitted?: true; toyVisitors?: true; busyVisitors?: true; wading?: true; grid: (Cell | undefined)[]; start: Point; goal: Point; heading: number;
  gun: Point; introPack: Point; packs: Point[]; heals: Cocoa[];
  spawns: Spawn[]; props: Prop[]; breakables: Breakable[]; arenas: Arena[]; portals: Portal[]; slits: Map<number, Opening>; signs: Sign[]; stepsToGoal: Int16Array;
  exit: Point; overlook: Point; windowAim: number; officeDoor: Point; sideHalls: Point[]; chalk: Point[]; floorArrows?: readonly FloorArrow[];
  solids: Map<number, Solid[]>; shops: Shop[]; paintings: Painting[]; feastPaintings?: FeastPainting[]; parkingBuildings: ParkingBuilding[];
  gates: CombatGate[]; migrationBooth: Vec; secretGarden?: Point; gardenWalls?: RoomWall[]; markets: Market[]; platformRoom?: PlatformRoom;
  aquarium?: Aquarium; mazeEncounters?: true; honorsBoard?: Vec & { facing?: number }; openCoatroom?: true; garage?: Garage; linearOpening?: true;
  serverWalls?: RoomWall[]; coatroomWall?: RoomWall;
  slimeCrossings: SlimeCrossing[]; caches: Point[]; iceRink?: IceRink; corridorVariety?: true; platformStep?: true;
  infernal?: true;
  lavaTiles?: Set<number>;
  lavaRiverTiles?: Set<number>;
  fireTiles?: Set<number>;
  wallHangings?: Map<object, WallHanging>;
  coatroomScreen?: WallHanging;
  destructibleWalls?: DestructibleWall[];
  wallBreaches?: Map<number, WallBreach>;
  wallImpacts?: Map<number | DestructibleWall, WallImpact>;
  breachRoutes?: BreachRoute[];
  wallPassages?: WallPassages;
};

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const at = (x: number, y: number) => y * SIZE + x;
export const isDestructibleWall = (solid: Solid): solid is DestructibleWall => 'wallMaterial' in solid;

export function indexSolid(level: Level, solid: Solid) {
  for (let row = Math.floor(solid.y - solid.d); row <= Math.floor(solid.y + solid.d); row++) {
    for (let col = Math.floor(solid.x - solid.w); col <= Math.floor(solid.x + solid.w); col++) {
      const key = at(col, row);
      const group = level.solids.get(key);
      if (group) group.push(solid);
      else level.solids.set(key, [solid]);
    }
  }
}

export function rng(seed: number) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function cellAt(level: Level, x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y);
  return i < 0 || j < 0 || i >= SIZE || j >= SIZE ? undefined : level.grid[at(i, j)];
}
export function wallOpening(level: Level, x: number, y: number, dx: number, dy: number) {
  const room = level.grid[at(x, y)];
  if (!room || room.sector === 'street' || level.grid[at(x + dx, y + dy)]) return;
  const opening = level.slits.get(at(x + dx, y + dy));
  if (!opening || (opening.axis === 'x' ? !dx : !dy)) return;
  return opening;
}

export function floorAt(level: Level, x: number, y: number) {
  const cell = cellAt(level, x, y);
  return cell?.bridgeRow !== undefined ? bridgeRise(y - cell.bridgeRow) : cell?.floor ?? 0;
}
export function terrainFree(level: Level, x: number, y: number, radius = PLAYER_RADIUS) {
  const c = cellAt(level, x, y);
  if (!c || c.cover) return false;
  const floor = c.bridgeRow === undefined ? c.floor : bridgeRise(y - c.bridgeRow);
  for (const dx of [-radius, radius]) for (const dy of [-radius, radius]) {
    const corner = cellAt(level, x + dx, y + dy);
    if (!corner || corner.cover) return false;
    const cornerFloor = corner.bridgeRow === undefined ? corner.floor : bridgeRise(y + dy - corner.bridgeRow);
    if (Math.abs(cornerFloor - floor) > .32) return false;
  }
  return true;
}
export function nearbySolids(level: Level, x: number, y: number, radius: number) {
  if (!level.solids.size) return [];
  const solids = new Set<Solid>();
  for (let row = Math.floor(y - radius); row <= Math.floor(y + radius); row++) {
    for (let col = Math.floor(x - radius); col <= Math.floor(x + radius); col++) {
      for (const solid of level.solids.get(at(col, row)) ?? []) {
        if (solid.disabled || solid.fixture?.destroyed || solid.resident?.hp === 0 || solid.hanging) continue;
        if (Math.abs(solid.x - x) < solid.w + radius && Math.abs(solid.y - y) < solid.d + radius) solids.add(solid);
      }
    }
  }
  return [...solids];
}
export function free(level: Level, x: number, y: number, radius = PLAYER_RADIUS, breakables?: readonly { broken: boolean }[]) {
  if (!terrainFree(level, x, y, radius)) return false;
  const floor = floorAt(level, x, y);
  const feet = { x, y, z: floor };
  return fitsTerrainBreach(level, feet, radius, 1.74) && !nearbySolids(level, x, y, radius).some((solid) =>
    solid.top > floor + .03 && solid.bottom < floor + 1.74
      && (solid.breakable === undefined || !breakables?.[solid.breakable]?.broken)
      && !(isDestructibleWall(solid) && solid.holes?.some((hole) => fitsWallHole(hole, feet, radius, 1.74))));
}
export function openAt(level: Level, p: Vec) {
  const c = cellAt(level, p.x, p.y);
  if (c) {
    if (p.z <= floorAt(level, p.x, p.y) + (c.cover ?? 0) || p.z >= c.ceiling) return false;
    const breach = level.wallBreaches?.get(at(Math.floor(p.x), Math.floor(p.y)));
    return !breach || (breach.cover !== undefined && p.z > c.floor + breach.cover)
      || breach.holes.some((hole) => inWallHole(hole, p));
  }
  const slit = level.slits.get(at(Math.floor(p.x), Math.floor(p.y)));
  return slit !== undefined && p.z > slit.bottom && p.z < slit.top;
}

export function fitsTerrainBreach(level: Level, feet: Vec, radius: number, height: number) {
  if (!level.wallBreaches?.size) return true;
  for (const dx of [-radius, radius]) for (const dy of [-radius, radius]) {
    const breach = level.wallBreaches.get(at(Math.floor(feet.x + dx), Math.floor(feet.y + dy)));
    if (breach && !(breach.cover !== undefined && feet.z >= breach.cell.floor + breach.cover)
      && !breach.holes.some((hole) => fitsWallHole(hole, feet, radius, height))) return false;
  }
  return true;
}
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const TERRAIN_SAMPLES = [.375, .50, .625];
const SOLID_SAMPLES = [0, .125, .25, .375, .50, .625, .75, .875, 1];
export function canCross(level: Level, x: number, y: number, dx: number, dy: number) {
  const furniture = level.solids.has(at(x, y)) || level.solids.has(at(x + dx, y + dy));
  return (furniture ? SOLID_SAMPLES : TERRAIN_SAMPLES).every((t) => free(level, x + .5 + dx * t, y + .5 + dy * t));
}

function followsPlatformRoute(level: Level, x: number, y: number, dx: number, dy: number) {
  const room = level.platformRoom;
  if (!room) return false;
  const vertical = room.entry.x === room.exit.x;
  if (vertical ? !dy || x !== Math.floor(room.entry.x) : !dx || y !== Math.floor(room.entry.y)) return false;
  const axis = vertical ? 'y' : 'x';
  const position = vertical ? y : x, next = position + (vertical ? dy : dx);
  const from = Math.floor(Math.min(room.entry[axis], room.exit[axis]));
  const to = Math.floor(Math.max(room.entry[axis], room.exit[axis]));
  return Math.min(position, next) >= from && Math.max(position, next) <= to;
}

function canRoute(level: Level, x: number, y: number, dx: number, dy: number) {
  if (level.grid[at(x, y)]?.finish === 'sludge' || level.grid[at(x + dx, y + dy)]?.finish === 'sludge') {
    return followsPlatformRoute(level, x, y, dx, dy);
  }
  if (level.grid[at(x, y)]?.river === 'slime' || level.grid[at(x + dx, y + dy)]?.river === 'slime') {
    return !!dx && level.slimeCrossings.some(({ from, to, halfWidth }) =>
      Math.abs(y + .5 - from.y) <= halfWidth
      && Math.min(x, x + dx) + .5 >= Math.min(from.x, to.x)
      && Math.max(x, x + dx) + .5 <= Math.max(from.x, to.x));
  }
  return canCross(level, x, y, dx, dy);
}

function linkedPassage(level: Level, tile: number) {
  const gate = level.wallPassages?.gates.get(tile);
  if (!gate || gate.tone === 'red' || !free(level, gate.position.x, gate.position.y)) return undefined;
  const arrival = arrivalNear(level, gate.destination);
  if (arrival) return { position: gate.position, target: passageTile(arrival) };
}

function flowField(level: Level, excludedRoom?: Finish) {
  const field = new Int16Array(SIZE * SIZE).fill(-1);
  const start = at(Math.floor(level.goal.x), Math.floor(level.goal.y));
  const queue = [start]; field[start] = 0;
  const passageSources = new Map<number, number[]>();
  if (!excludedRoom) for (const tile of level.wallPassages?.gates.keys() ?? []) {
    const link = linkedPassage(level, tile);
    if (!link) continue;
    const sources = passageSources.get(link.target) ?? [];
    sources.push(tile);
    passageSources.set(link.target, sources);
  }
  for (let i = 0; i < queue.length; i++) {
    const pos = queue[i]!, x = pos % SIZE, y = Math.floor(pos / SIZE);
    for (const [dx, dy] of DIRECTIONS) {
      const n = at(x + dx, y + dy);
      if (field[n] !== -1 || (excludedRoom && level.grid[n]?.finish === excludedRoom) || !canRoute(level, x, y, dx, dy)) continue;
      queue.push(n); field[n] = field[pos]! + 1;
    }
    for (const source of passageSources.get(pos) ?? []) if (field[source] === -1) {
      queue.push(source);
      field[source] = field[pos]! + 1;
    }
  }
  return field;
}

export function chalkRoute(level: Level, start = level.start) {
  let x = Math.floor(start.x), y = Math.floor(start.y);
  const path = [{ x: x + .5, y: y + .5 }];
  let straight: (typeof DIRECTIONS)[number] | undefined;
  for (let steps = level.stepsToGoal[at(x, y)]!; steps > 0; steps--) {
    const downhill = ([dx, dy]: (typeof DIRECTIONS)[number]) =>
      level.stepsToGoal[at(x + dx, y + dy)] === steps - 1 && canRoute(level, x, y, dx, dy);
    const next = straight && downhill(straight) ? straight : DIRECTIONS.find(downhill);
    if (!next) {
      const gate = linkedPassage(level, at(x, y));
      if (!gate || level.stepsToGoal[gate.target] !== steps - 1) break;
      x = gate.target % SIZE;
      y = Math.floor(gate.target / SIZE);
      path.push({ x: x + .5, y: y + .5 });
      straight = undefined;
      continue;
    }
    x += next[0]; y += next[1];
    straight = next;
    path.push({ x: x + .5, y: y + .5 });
  }
  return path;
}

export function routeDirection(level: Level, x: number, y: number) {
  const steps = level.stepsToGoal[at(x, y)]!;
  const next = steps > 0 && DIRECTIONS.find(([dx, dy]) =>
    level.stepsToGoal[at(x + dx, y + dy)] === steps - 1 && canRoute(level, x, y, dx, dy));
  if (next) return { x: next[0], y: next[1] };
}

function connectShopToRearRoom(level: Level, width: 1 | 2) {
  type Candidate = { shop: Shop; passage: ShopPassage; tiles: number[]; cell: Cell };
  const select = rng(level.seed ^ Math.imul(level.number, 0x5d70a369));
  const candidates: Candidate[] = [];
  for (const shop of level.shops) {
    if (!shop.depth) continue;
    const back = shop.depth, floor = floorAt(level, shop.x, shop.y);
    const half = Math.floor(shop.width / 2);
    const x = Math.floor(shop.x), y = Math.floor(shop.y);
    const id = (u: number, d: number) => at(x + u, y - d);
    const reachable = new Set([id(0, 0)]);
    const queue = [{ u: 0, d: 0 }];
    for (const { u, d } of queue) {
      for (const [du, dd] of DIRECTIONS) {
        const a = u + du, b = d + dd, key = id(a, b);
        if (Math.abs(a) > half || b < 0 || b > back || reachable.has(key)
          || !canCross(level, x + u, y - d, du, -dd)) continue;
        reachable.add(key);
        queue.push({ u: a, d: b });
      }
    }
    for (let u = -half; u <= half + 1 - width; u++) {
      const lanes = width === 1 ? [u] : [u, u + 1];
      if (!lanes.every((lane) => reachable.has(id(lane, back)))) continue;
      const entrance = level.grid[id(u, back)]!;
      const tiles: number[] = [];
      let glazed = false;
      for (let depth = back + 1; depth <= back + 7 && y - depth >= 1; depth++) {
        const row = lanes.map((lane) => id(lane, depth));
        const cells = row.map((tile) => level.grid[tile]);
        if (cells.some(Boolean)) {
          if (glazed && cells.every((cell, i) => cell?.floor === floor && cell.finish === cells[0]?.finish
            && cell.sector === 'tower' && !cell.secret && !cell.river && !cell.cover
            && free(level, x + lanes[i]! + .5, y - depth + .5))) {
            const center = x + u + width / 2;
            candidates.push({ shop, tiles, cell: { floor, ceiling: floor + 3.25, sector: 'tower',
              finish: width === 1 ? entrance.finish : 'sage' }, passage: {
              from: { x: center, y: y - back + .025 }, to: { x: center, y: y - depth + .975 },
            } });
          }
          break;
        }
        // Reject gaps that open sideways into a third room.
        if (level.grid[row[0]! - 1] || level.grid[row.at(-1)! + 1]) break;
        const slits = row.map((tile) => level.slits.get(tile));
        if (slits.some((opening) => opening && opening.axis !== 'y')) break;
        glazed ||= slits.some(Boolean);
        tiles.push(...row);
      }
    }
  }
  const chosen = candidates[Math.floor(select() * candidates.length)];
  if (!chosen) return;
  for (const tile of chosen.tiles) {
    level.slits.delete(tile);
    level.grid[tile] = { ...chosen.cell };
  }
  chosen.shop.passage = chosen.passage;
}

function glazeOpenings(level: Level) {
  for (const [index, { axis }] of level.slits) {
    const col = index % SIZE, row = Math.floor(index / SIZE);
    for (const normal of [-1, 1]) {
      const dx = axis === 'x' ? normal : 0, dy = axis === 'y' ? normal : 0;
      const opening = wallOpening(level, col + dx, row + dy, -dx, -dy);
      if (!opening) continue;
      level.breakables.push({ x: col + .5 + dx * .5, y: row + .5 + dy * .5, kind: 'window', axis, normal,
        base: opening.bottom, width: 1, height: opening.top - opening.bottom });
    }
  }
}

export function shopPoint(origin: Point & { facing: number }, offset: number, depth: number): Point {
  const cos = Math.round(Math.cos(origin.facing)), sin = Math.round(Math.sin(origin.facing));
  return { x: origin.x + offset * cos - depth * sin, y: origin.y - offset * sin - depth * cos };
}

export function insideShop(shop: Shop, point: Point): boolean {
  const x = point.x - shop.x, y = point.y - shop.y;
  const cos = Math.round(Math.cos(shop.facing)), sin = Math.round(Math.sin(shop.facing));
  const depth = -x * sin - y * cos;
  return depth >= .4 && depth < shop.rearDepth && Math.abs(x * cos - y * sin) < shop.width / 2;
}

export function shopWallSections(wall: ShopRearWall) {
  const sections: { offset: number; width: number; bottom: number; top: number }[] = [];
  let start = -wall.width / 2;
  for (const { offset, width } of wall.doors) {
    const edge = offset - width / 2;
    if (edge > start) sections.push({ offset: (start + edge) / 2, width: edge - start, bottom: 0, top: wall.height });
    sections.push({ offset, width, bottom: SHOP_DOOR_HEIGHT, top: wall.height });
    start = offset + width / 2;
  }
  const end = wall.width / 2;
  if (end > start) sections.push({ offset: (start + end) / 2, width: end - start, bottom: 0, top: wall.height });
  return sections;
}

function addRoomWall(wall: RoomWall, addSolid: (solid: Solid) => void) {
  const sideways = Math.abs(Math.sin(wall.facing)) > .5;
  for (const section of shopWallSections(wall)) {
    const p = shopPoint(wall, section.offset, 0);
    addSolid({ ...p, w: (sideways ? SHOP_WALL_THICKNESS : section.width) / 2,
      d: (sideways ? section.width : SHOP_WALL_THICKNESS) / 2,
      bottom: wall.z + section.bottom, top: wall.z + section.top, blocksShots: true, roomWallAxis: sideways ? 'x' : 'y' });
  }
}

function addShopRearWalls(level: Level, addSolid: (solid: Solid) => void, closeSparSides?: true, enclosedShops?: true) {
  for (const shop of level.shops) {
    const half = Math.floor(shop.width / 2);
    const floor = floorAt(level, shop.x, shop.y);
    const wall: ShopRearWall = { width: half * 2 + 1, height: 3.25, doors: [] };
    const through: number[][] = [];
    for (let offset = -half; offset <= half; offset++) {
      const inside = shopPoint(shop, offset, shop.rearDepth - .44);
      const outside = shopPoint(shop, offset, shop.rearDepth + .44);
      const tile = cellAt(level, inside.x, inside.y);
      if (tile && Number.isFinite(tile.ceiling)) wall.height = Math.max(wall.height, tile.ceiling - floor);
      if (!free(level, inside.x, inside.y) || !free(level, outside.x, outside.y)
        || cellAt(level, outside.x, outside.y)?.finish === 'server'
        || Math.abs(floorAt(level, outside.x, outside.y) - floor) > .32) continue;
      const run = through.at(-1);
      if (run?.at(-1) === offset - 1) run.push(offset);
      else through.push([offset]);
    }
    for (const run of through) {
      const preferred = shop.passage ? shop.passage.from.x - shop.x : 0;
      const offset = run.reduce((closest, x) => Math.abs(x - preferred) < Math.abs(closest - preferred) ? x : closest);
      const next = run.includes(offset + 1) ? 1 : run.includes(offset - 1) ? -1 : 0;
      wall.doors.push({ offset: offset + next / 2, width: next ? 2 : 1 });
    }
    shop.rearWall = wall;
    shop.frontHeight = wall.height;
    for (let offset = -half; offset <= half; offset++) {
      const { x, y } = shopPoint(shop, offset, -.52);
      const height = cellAt(level, x, y)?.ceiling;
      if (height !== undefined && Number.isFinite(height)) shop.frontHeight = Math.max(shop.frontHeight, height - floor);
    }
    const rear = shopPoint(shop, 0, shop.rearDepth);
    addRoomWall({ ...rear, ...wall, z: floor, facing: shop.facing }, addSolid);
    if (enclosedShops || (closeSparSides && shop.kind === 'eurospar')) {
      // The footprint owns these walls even when a corridor or another shop borders the side.
      shop.sideWalls = [-1, 1].map((side) => {
        const edge = side * (half + .5);
        let bottom = floor, top = floor + shop.frontHeight!;
        if (enclosedShops) {
          for (let depth = .25; depth < shop.rearDepth; depth += .5) {
            for (const offset of [-.30, .30]) {
              const point = shopPoint(shop, edge + offset, depth);
              const cell = cellAt(level, point.x, point.y);
              if (!cell || !Number.isFinite(cell.ceiling)) continue;
              bottom = Math.min(bottom, cell.floor);
              top = Math.max(top, cell.ceiling);
            }
          }
        }
        return { ...shopPoint(shop, edge, shop.rearDepth / 2), z: bottom, facing: shop.facing + Math.PI / 2,
          width: shop.rearDepth + .06, height: top - bottom, doors: [] };
      });
      for (const sideWall of shop.sideWalls) addRoomWall(sideWall, addSolid);
    }
    const sideways = Math.abs(Math.sin(shop.facing)) > .5;
    addSolid({ x: shop.x, y: shop.y, w: (sideways ? SHOP_WALL_THICKNESS : shop.width) / 2,
      d: (sideways ? shop.width : SHOP_WALL_THICKNESS) / 2, bottom: floor + 2.53,
      top: floor + shop.frontHeight, blocksShots: true });
  }
}

function partitionGarden(level: Level, garden: { left: number; right: number; top: number; bottom: number; floor: number; passageX?: number }, addSolid: (solid: Solid) => void) {
  const { left, right, top, bottom, floor } = garden;
  const centerY = (top + bottom) / 2;
  const height = 4.35;
  const walls: RoomWall[] = [];
  for (const [x, direction] of [[left, -1], [right, 1]] as const) {
    const facing = direction * Math.PI / 2;
    const openingRows = Array.from({ length: bottom - top }, (_, i) => top + i + .5)
      .filter((y) => free(level, x - .44, y) && free(level, x + .44, y))
      .sort((a, b) => Math.abs(a - centerY + 1.5) - Math.abs(b - centerY + 1.5));
    const row = openingRows[0];
    if (row === undefined) return;
    const adjacent = openingRows.find((candidate) => Math.abs(candidate - row) === 1);
    const center = adjacent === undefined ? row : (row + adjacent) / 2;
    walls.push({ x, y: centerY, z: floor, facing, width: bottom - top, height,
      doors: [{ offset: (centerY - center) * direction, width: adjacent === undefined ? 1 : 2 }] });
  }
  for (const y of [top, bottom]) walls.push({ x: (left + right) / 2, y, z: floor, facing: 0,
    width: right - left, height, doors: y === top && garden.passageX !== undefined
      ? [{ offset: garden.passageX - (left + right) / 2, width: 2 }] : [] });
  for (const wall of walls) addRoomWall(wall, addSolid);
  level.gardenWalls = walls;
}

function mazeBanks(from: number, to: number, edge: number, farEdge: number, count: number, random: () => number, minAisle = 1) {
  const spacing = minAisle + 1;
  const firstGap = random() < .5 ? 0 : 1;
  let previous = from;
  return Array.from({ length: count }, (_, i) => {
    const center = from + Math.round((to - from) * (i + 1) / (count + 1));
    const position = Math.max(previous + spacing, Math.min(to - spacing * (count - i), center + Number(random() < .5)));
    previous = position;
    const opening = minAisle + Number(random() < .58);
    const gapAtNearEdge = (i + firstGap) % 2 === 0;
    return { position, low: edge + (gapAtNearEdge ? opening : 0), high: farEdge - (gapAtNearEdge ? 0 : opening) };
  });
}

function addMazeEncounters(level: Level) {
  const random = rng(level.seed ^ Math.imul(level.number, 0x1261bac));
  const server = level.arenas.find(({ color }) => color === 'server')!;
  const racks = level.props.filter(({ kind }) => kind === 'rack').map(({ x }) => x);
  const tanks = level.breakables.filter(({ kind }) => kind === 'tank').map(({ y }) => y);
  const rooms = [
    { finish: 'server', doors: [server.entry, server.exit], axis: 'x', banks: racks },
    { finish: 'aquarium', doors: level.aquarium?.doors, axis: 'y', banks: tanks },
  ] as const;
  for (const { finish, doors, axis, banks } of rooms) {
    if (!doors || !banks.length) continue;
    const roll = random();
    if (roll >= .83) continue;
    const from = Math.min(...banks), to = Math.max(...banks);
    const aisles: Point[] = [];
    for (let id = 0; id < level.grid.length; id++) {
      if (level.grid[id]?.finish !== finish || level.stepsToGoal[id]! < 1) continue;
      const p = { x: id % SIZE + .5, y: Math.floor(id / SIZE) + .5 };
      if (p[axis] > from && p[axis] < to && doors.every((door) => distance(p, door) > 2.4) && free(level, p.x, p.y, .83)) {
        aisles.push(p);
      }
    }
    const enemies: Point[] = [];
    const count = roll < .29 && finish === 'server' ? 2 : roll < .65 ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const posts = aisles.filter((p) => [...level.spawns, ...level.packs, ...level.heals]
        .every((other) => distance(p, other) > 3.2));
      const spot = posts[Math.floor(random() * posts.length)];
      if (!spot) break;
      const kinds = finish === 'aquarium' ? ['scout', 'roller'] as const : ['roller', 'rush', 'gunner'] as const;
      level.spawns.push({ ...spot, kind: kinds[Math.floor(random() * kinds.length)]! });
      enemies.push(spot);
    }
    const loot = aisles.filter((p) => [...level.packs, ...level.heals].every((item) => distance(p, item) > 1.8)
      && enemies.every((e) => distance(p, e) > 2) && (!enemies.length || enemies.some((e) => distance(p, e) < 6.5)));
    const spot = loot[Math.floor(random() * loot.length)];
    if (!spot) continue;
    if (random() < .67) level.packs.push(spot);
    else level.heals.push({ ...spot, cup: { ...spot, z: floorAt(level, spot.x, spot.y) + 1.07 } });
  }
}

function placeBusyVisitors(level: Level) {
  const preferred: Record<Shop['kind'], ShopFixture[0]> = {
    drinkit: 'table', bakery: 'bread', confectionery: 'pastry', books: 'table', eurospar: 'produce', dumplings: 'table',
  };
  const surfaces = level.shops.flatMap((shop) => {
    const cos = Math.cos(shop.facing), sin = Math.sin(shop.facing);
    const floor = floorAt(level, shop.x, shop.y);
    return shopFixtures(shop.kind, shop.expanded)
      .filter(([kind]) => kind === preferred[shop.kind])
      .map(([kind, along, depth, width, span, top]) => ({
        shop: shop.kind, x: shop.x + along * cos - depth * sin, y: shop.y - along * sin - depth * cos,
        w: (Math.abs(cos) * width + Math.abs(sin) * span) / 2,
        d: (Math.abs(sin) * width + Math.abs(cos) * span) / 2,
        z: floor + (kind === 'produce' || kind === 'bread' || kind === 'pastry' ? .56 : top + .12),
      }));
  });
  const marketSurfaces = level.markets.flatMap((market) => market.fixtures
    .filter(({ kind }) => kind === 'table' || (market.kind === 'grocery' && kind === 'shelf'))
    .map((fixture) => ({ ...fixture, shop: market.kind, z: fixture.kind === 'table' ? fixture.top + .12 : fixture.bottom + .96 })));
  const radius = TOY_VISITOR_BODY.radius * BUSY_VISITOR_SCALE;
  const occupied: Point[] = [];
  for (const spawn of level.spawns) {
    if (!spawn.visitor || spawn.gardener) continue;
    const floor = floorAt(level, spawn.x, spawn.y);
    const room = cellAt(level, spawn.x, spawn.y);
    const clear = (x: number, y: number) => cellAt(level, x, y)?.finish === room?.finish
      && floorAt(level, x, y) === floor && free(level, x, y, radius);
    const candidates = [...surfaces, ...marketSurfaces].filter(({ shop }) => shop === spawn.visitorShop).flatMap((surface) =>
      DIRECTIONS.map(([dx, dy]) => {
        const extent = dx ? surface.w : surface.d;
        const outer = extent + radius + .10;
        const reach = Math.max(.03, extent - .23);
        return {
          x: surface.x + dx * outer, y: surface.y + dy * outer,
          target: { x: surface.x + dx * reach, y: surface.y + dy * reach, z: surface.z },
        };
      }));
    const station = candidates.filter((p) => clear(p.x, p.y) && occupied.every((q) => distance(p, q) >= radius * 2.2))
      .sort((a, b) => distance(a, spawn) - distance(b, spawn))[0];
    if (!station) {
      const safe = [-1.5, -1, -.5, 0, .5, 1, 1.5].flatMap((dx) => [-1.5, -1, -.5, 0, .5, 1, 1.5].map((dy) =>
        ({ x: spawn.x + dx, y: spawn.y + dy }))).filter((p) => clear(p.x, p.y))
        .sort((a, b) => distance(a, spawn) - distance(b, spawn))[0];
      if (safe) Object.assign(spawn, safe);
      continue;
    }
    const flight = [1.65, 1.14, .68].flatMap((length) => DIRECTIONS.map(([dx, dy]) => ({
      x: station.x + dx * length, y: station.y + dy * length,
    }))).find((end) => [0.125, .25, .375, .5, .625, .75, .875, 1].every((t) =>
      clear(station.x + (end.x - station.x) * t, station.y + (end.y - station.y) * t))) ?? station;
    occupied.push(station);
    spawn.x = station.x;
    spawn.y = station.y;
    spawn.visitorWork = { target: station.target, flight };
  }
}

export function refreshRinkRoute(level: Level) {
  level.stepsToGoal = flowField(level);
  level.chalk = chalkRoute(level);
}

export function addIceTiles(level: Level, rink: IceRink, detail: () => number) {
  const { left, right, top, bottom, tree } = rink;
  for (let y = top; y < bottom; y += RINK_TILE_SIZE) for (let x = left; x < right; x += RINK_TILE_SIZE) {
    const center = { x: x + RINK_TILE_SIZE / 2, y: y + RINK_TILE_SIZE / 2 };
    if (rink.layout === 'rink' && Math.abs(center.x - tree.x) < 3 && Math.abs(center.y - tree.y) < 3) continue;
    const cells = [];
    for (let dy = 0; dy < RINK_TILE_SIZE; dy++) for (let dx = 0; dx < RINK_TILE_SIZE; dx++) {
      const key = at(x + dx, y + dy);
      level.grid[key]!.iceTile = rink.tiles.length;
      cells.push(key);
    }
    rink.tiles.push({ ...center, cells, variant: Math.floor(detail() * 6) });
  }
}

export function addBarrel(level: Level, point: Point, addSolid: (solid: Solid) => void) {
  if (!free(level, point.x, point.y, .47)) return false;
  const { x, y } = point, base = floorAt(level, x, y), height = 1.04, width = .77;
  const breakable = level.breakables.length;
  level.breakables.push({ x, y, base, height, width, kind: 'barrel', normal: 1 });
  addSolid({ x, y, w: width / 2, d: width / 2, bottom: base, top: base + height, breakable });
  return true;
}

type Corridor = { axis: 'x' | 'y'; low: number; high: number; floor: number; points: Point[] };

function corridorPoint(point: Point, axis: Corridor['axis'], along: number, across: number): Point {
  return axis === 'x' ? { x: point.x + along, y: point.y + across } : { x: point.x + across, y: point.y + along };
}

function findCorridors(level: Level) {
  const corridors: Corridor[] = [];
  let previous: Corridor | undefined;
  for (let i = 1; i < level.chalk.length; i++) {
    const from = level.chalk[i - 1]!, point = level.chalk[i]!;
    const axis = from.x === point.x ? 'y' : 'x';
    const center = cellAt(level, point.x, point.y)!;
    const floor = center.floor;
    const corridorFloor = (cell?: Cell) => cell?.sector === 'tower' && cell.floor === floor
      && !cell.river && !cell.secret && !cell.gallery && !cell.cover && !isPrivateRoom(cell.finish)
      && !['sludge', 'grocery', 'tobacco'].includes(cell.finish);
    if (!corridorFloor(center) || distance(level.start, point) < 14) {
      previous = undefined;
      continue;
    }
    const edge = (side: number) => {
      for (let i = 1; i <= 7; i++) {
        const { x, y } = corridorPoint(point, axis, 0, i * side);
        const cell = cellAt(level, x, y);
        if (!cell && !level.slits.has(at(Math.floor(x), Math.floor(y)))) return (i - 1) * side;
        if (!corridorFloor(cell)) break;
      }
    };
    const low = edge(-1), high = edge(1);
    if (low === undefined || high === undefined || high - low > 6) {
      previous = undefined;
      continue;
    }
    if (previous?.axis === axis && previous.low === low && previous.high === high
      && previous.floor === floor && previous.points.at(-1) === from) {
      previous.points.push(point);
    } else {
      previous = { axis, low, high, floor, points: [point] };
      corridors.push(previous);
    }
  }
  return corridors.filter(({ points }) => points.length >= 7);
}

function addPlatformCrossing(level: Level, corridors: Corridor[], random: () => number) {
  const occupied = [level.gun, ...level.spawns, ...level.packs, ...level.heals.flatMap((heal) => [heal, heal.cup]),
    ...level.caches, ...level.props, ...level.breakables];
  const crossings = corridors.flatMap(({ axis, low, high, floor, points }) => {
    if (high - low < 2) return [];
    const center = Math.round((low + high) / 2);
    const options = [];
    const clear = points.map((point) => Array.from({ length: high - low + 1 }, (_, i) =>
      corridorPoint(point, axis, 0, low + i)).every(({ x, y }) =>
      !nearbySolids(level, x, y, .51).length && !occupied.some((p) => Math.abs(x - p.x) < .85 && Math.abs(y - p.y) < .85)));
    const longest = Math.min(points.length - 2, 8 + Math.floor(random() * Math.min(10, level.number + 4)));
    for (let start = 1; start + 7 < points.length; start++) {
      let length = 0;
      while (length < longest && start + length < points.length - 1 && clear[start + length]) length++;
      if (length < 7) continue;
      const entry = corridorPoint(points[start - 1]!, axis, 0, center);
      const exit = corridorPoint(points[start + length]!, axis, 0, center);
      if (level.gates.some((gate) => distance(gate, entry) < length + 4 && distance(gate, exit) < length + 4)) continue;
      if (!free(level, entry.x, entry.y) || !free(level, exit.x, exit.y)) continue;
      const strip = points.slice(start, start + length).flatMap((point) =>
        Array.from({ length: high - low + 1 }, (_, i) => corridorPoint(point, axis, 0, low + i)));
      options.push({ axis, floor, entry, exit, length, strip, side: low - center });
    }
    return options.length ? [options] : [];
  });
  const options = crossings[Math.floor(random() * crossings.length)];
  if (!options) return;
  const { axis, floor, entry, exit, length, strip, side } = options[Math.floor(random() * options.length)]!;
  const direction = Math.sign(exit[axis] - entry[axis]);
  for (const { x, y } of strip) {
    const cell = cellAt(level, x, y)!;
    cell.floor = floor - 2.45;
    cell.finish = 'sludge';
  }
  const count = Math.max(2, Math.round(length / 4));
  const weights = Array.from({ length: count }, () => .85 + random() * .30);
  const unit = length / weights.reduce((sum, weight) => sum + weight, 0);
  let edge = .5;
  const platforms = weights.map((weight, i): MovingPlatform => {
    const span = unit * weight;
    const extraGap = random() * .55, gap = (.95 + extraGap) / 2;
    const atBank = level.platformStep && (i === 0 || i === count - 1);
    const near = atBank && i === 0 ? .16 : gap;
    const far = atBank && i === count - 1 ? .16 : gap;
    const center = atBank ? (span + near - far) / 2 : span / 2;
    const point = corridorPoint(entry, axis, direction * (edge + center), 0);
    edge += span;
    const long = atBank ? (span - near - far) / 2 : (span - .95 - extraGap) / 2;
    const wide = .94 + random() * .14;
    const motion = i % 2 ? (axis === 'x' ? 'y' : 'x') : 'z';
    const lift = .04 + random() * .16;
    const movement = motion === 'z' ? .24 + random() * .23 : .28 + random() * .13;
    const top = floor + (atBank ? lift * .3 : lift);
    const amplitude = atBank && motion === 'z' ? Math.min(movement, PLATFORM_STEP_HEIGHT - .07) : movement;
    return { ...point, w: axis === 'x' ? long : wide, d: axis === 'x' ? wide : long,
      top, bottom: top - .27, axis: motion, amplitude, phase: random() * Math.PI * 2, speed: .85 + random() * .60 };
  });
  level.platformRoom = { entry, exit, platforms };
  for (const bank of [entry, exit]) {
    const wall = corridorPoint(bank, axis, 0, side);
    level.signs.push({ ...wall, dx: axis === 'y' ? 1 : 0, dy: axis === 'x' ? 1 : 0,
      text: 'ОСТОРОЖНО', sub: 'ПРЫГАЙ ПО ПЛАТФОРМАМ', width: 2 });
  }
}

function addCorridorVariety(level: Level, addSolid: (solid: Solid) => void) {
  const random = rng(level.seed ^ Math.imul(level.number, 0x2545f491));
  const corridors = findCorridors(level);
  addPlatformCrossing(level, corridors, random);
  const paintings: FeastPainting[] = level.feastPaintings = [];
  const rooms: Point[] = [];
  const choices = corridors.flatMap((corridor) => corridor.points.slice(3, -3).map((point) =>
    ({ corridor, point, rank: random() }))).sort((a, b) => a.rank - b.rank);
  for (const { corridor: { axis, low, high, floor, points }, point } of choices) {
    const cell = cellAt(level, point.x, point.y)!;
    if (cell.finish === 'sludge') continue;
    const side = random() < .5 ? -1 : 1;
    const edge = side === -1 ? low : high;
    const wall = corridorPoint(point, axis, 0, edge);
    if (rooms.length < (level.number === 1 ? 3 : 6) && rooms.every((room) => distance(room, point) >= 10)
      && [-2, -1, 0, 1, 2].every((offset) => {
        const p = corridorPoint(wall, axis, offset, 0);
        const c = cellAt(level, p.x, p.y);
        return c?.floor === floor && c.finish !== 'sludge';
      })) {
      const alcove = (along: number, out: number) => corridorPoint(wall, axis, along, side * out);
      const clear = Array.from({ length: 7 }, (_, i) => i - 3).every((along) =>
        [1, 2, 3, 4, 5, 6].every((out) => {
          const { x, y } = alcove(along, out);
          return x > 1 && x < SIZE - 2 && y > 1 && y < SIZE - 2 && !cellAt(level, x, y)
            && !level.slits.has(at(Math.floor(x), Math.floor(y)));
        }));
      if (clear) {
        const fill = (p: Point) => {
          level.grid[at(Math.floor(p.x), Math.floor(p.y))] = { floor, ceiling: cell.ceiling, sector: 'tower', finish: 'concrete', dim: true };
        };
        fill(alcove(0, 1));
        fill(alcove(1, 1));
        for (let along = -2; along <= 2; along++) for (let out = 2; out <= 5; out++) fill(alcove(along, out));
        const runner = level.number >= 5 && random() < .65 && level.spawns.every((spawn) =>
          spawn.kind !== 'kamikaze' || distance(spawn, point) >= 24);
        const corner = random() < .5 ? -1 : 2;
        const kind = runner ? 'kamikaze' : random() < .48 ? 'roller' : level.number >= 5 && random() < .28 ? 'rocketeer' : 'gunner';
        level.spawns.push({ ...alcove(corner, 3), kind, ambush: true, ...(runner ? {} : { post: true }) });
        addBarrel(level, alcove(corner === -1 ? 2 : -1, 3), addSolid);
        rooms.push(point);
        continue;
      }
    }
    if (points.length < 10 || paintings.length >= 18 || paintings.some((painting) => distance(painting, wall) < 4)
      || [...level.paintings, ...level.signs].some((item) => distance(item, wall) < 1.65)) continue;
    const outside = corridorPoint(wall, axis, 0, side);
    const inside = cellAt(level, wall.x, wall.y);
    if (!inside || inside.finish === 'sludge' || cellAt(level, outside.x, outside.y)) continue;
    paintings.push({ ...corridorPoint(wall, axis, 0, side * .43), z: floor + 1.65,
      facing: axis === 'x' ? (side === 1 ? Math.PI : 0) : -side * Math.PI / 2 });
  }
  // An alcove can cut a doorway into a wall already chosen for a portrait.
  level.feastPaintings = paintings.filter(({ x, y, facing }) =>
    !cellAt(level, x - Math.sin(facing) * .15, y - Math.cos(facing) * .15));

  const keepClear = [...level.chalk, ...level.packs, ...level.heals, ...level.caches, ...level.spawns];
  const placeBarrel = (spot: Point) => {
    const cell = cellAt(level, spot.x, spot.y);
    if (!cell || cell.river || cell.finish === 'sludge' || keepClear.some((p) => distance(p, spot) < .9)) return false;
    return addBarrel(level, spot, addSolid);
  };
  for (const gate of level.gates) {
    for (const x of [-1, 1]) for (const y of [1.35, 3.8]) {
      placeBarrel({ x: gate.x + x * (gate.w - .55), y: gate.y + y });
    }
  }
  for (const { axis, low, high, points } of corridors) {
    if (points.length < 9) continue;
    const point = points[2 + Math.floor(random() * (points.length - 4))]!;
    const side = random() < .5 ? low : high;
    if (Math.abs(side) >= 1) placeBarrel(corridorPoint(point, axis, 0, side));
  }
  for (const arena of level.arenas) {
    if (isPrivateRoom(arena.color)) continue;
    const offsets = random() < .5 ? [-3, 3] : [3, -3];
    for (const x of [arena.entry.x, (arena.exit.x + arena.x) / 2]) {
      offsets.some((dy) => placeBarrel({ x, y: arena.y + dy }));
    }
  }
  const outdoors = level.chalk.filter(({ x, y }) => {
    const cell = cellAt(level, x, y);
    return cell?.sector === 'street' && cell.finish === 'concrete' && !cell.river;
  });
  for (let i = 3; i < outdoors.length; i += 9) {
    const { x, y } = outdoors[i]!;
    [{ x: x + 1.25, y: y + 1.25 }, { x: x - 1.25, y: y - 1.25 }]
      .some((spot) => cellAt(level, spot.x, spot.y)?.sector === 'street' && placeBarrel(spot));
  }
}

function addIceEncounters(level: Level, rink: IceRink, addSolid: (solid: Solid) => void) {
  const random = rng(level.seed ^ Math.imul(level.number, 0x412ec3));
  const candidates = rink.tiles.map((tile) => ({ tile, rank: random() })).sort((a, b) => a.rank - b.rank);
  const runners: Point[] = [];
  const count = rink.layout === 'bridge' ? 3 : 4;
  for (const { tile } of candidates) {
    if (runners.length >= count) break;
    if (tile.y > rink.bottom - 4 || tile.y < rink.top + 2 || !kamikazeSpawnClear(level, tile)
      || runners.some((runner) => distance(tile, runner) < (rink.layout === 'bridge' ? 9 : 6))) continue;
    const { x, y } = tile;
    level.spawns.push({ x, y, kind: 'kamikaze' });
    runners.push(tile);
  }
  for (const runner of runners) {
    for (const side of [-1, 1]) {
      const spot = { x: runner.x + side * .95, y: runner.y + 1.55 };
      if (spot.x < rink.left + .5 || spot.x > rink.right - .5 || !kamikazeSpawnClear(level, spot)) continue;
      // Keep the bridge's two tile lanes open even with all barrels intact.
      if (rink.layout !== 'bridge' || Math.abs(spot.x - (rink.left + rink.right) / 2) > 2.3) addBarrel(level, spot, addSolid);
    }
  }
}

function kamikazeSpawnClear(level: Level, point: Point, occupied: readonly Point[] = level.spawns) {
  return free(level, point.x, point.y, .34)
    && occupied.every((spawn) => distance(spawn, point) > 1.65)
    && !level.breakables.some((item) => item.kind === 'spikes' && distance(item, point) < item.width * .6);
}

export function rinkKamikazePositions(level: Level, rink: IceRink, occupied?: readonly Point[]) {
  if (rink.layout !== 'rink') return [];
  const entry = rink.embedded?.arena.entry ?? level.start;
  const random = rng(level.seed ^ Math.imul(level.number, 0x375c9f));
  const candidates = rink.tiles
    .map((tile) => ({ tile, rank: Math.abs(distance(tile, entry) - 10) + random() }))
    .sort((a, b) => a.rank - b.rank);
  const runners: Point[] = [];
  for (const { tile } of candidates) {
    if (runners.length === 2) break;
    if (distance(tile, entry) < 4 || !kamikazeSpawnClear(level, tile, occupied)
      || runners.some((runner) => distance(runner, tile) < 5)) continue;
    runners.push({ x: tile.x, y: tile.y });
  }
  return runners;
}

function placeKamikazeInRoom(level: Level, runner: Spawn) {
  const random = rng(level.seed ^ Math.imul(level.number, 0x47b0ef));
  const reachable = (point: Point) => level.stepsToGoal[at(Math.floor(point.x), Math.floor(point.y))]! >= 0
    && kamikazeSpawnClear(level, point)
    && level.spawns.every((spawn) => spawn === runner || spawn.kind !== 'kamikaze' || distance(spawn, point) >= 18);

  if (random() < .28) {
    const shops = level.shops.map((shop, index) => ({ shop, index })).filter(({ shop }) => shop.fitted && shop.kind !== 'drinkit');
    const start = Math.floor(random() * shops.length);
    for (let i = 0; i < shops.length; i++) {
      const { shop, index } = shops[(start + i) % shops.length]!;
      const side = random() < .5 ? -1 : 1;
      const back = shop.rearDepth - 1.45, edge = Math.min(3.9, shop.width / 2 - 1.2);
      const points = [back, back - 1.2, back - 2.4].flatMap((depth) => [side * edge, -side * edge, side * edge * .66]
        .map((offset) => {
          const point = shopPoint(shop, offset, depth);
          return { x: Math.floor(point.x) + .5, y: Math.floor(point.y) + .5 };
        }));
      const hidden = points.find((point) => insideShop(shop, point) && reachable(point));
      if (hidden) {
        Object.assign(runner, hidden, { kamikazeShop: index });
        return true;
      }
    }
  }

  for (const arena of [...level.arenas].reverse()) {
    const x = Math.floor((arena.x + arena.exit.x) / 2) + .5;
    const offsets = [0, -1.5, 1.5, -3, 3];
    const points = offsets.flatMap((dy) => [0, -2, 2, -4, 4].map((dx) => ({ x: x + dx, y: arena.y + dy })));
    const spot = points.find((point) => Math.abs(point.x - arena.x) < arena.width / 2 - 1
      && Math.abs(point.y - arena.y) < arena.depth / 2 - 1
      && floorAt(level, point.x, point.y) === floorAt(level, arena.x, arena.y)
      && !cellAt(level, point.x, point.y)?.gallery && reachable(point));
    if (spot) {
      Object.assign(runner, spot);
      return true;
    }
  }
  return false;
}

export function rinkSkatePose(pair: SkatePair, elapsed: number) {
  const spin = pair.phase + elapsed * .83;
  const radius = 1.53 + pair.side * .68;
  return {
    x: pair.center.x + Math.cos(spin) * radius,
    y: pair.center.y + Math.sin(spin) * radius,
    facing: spin + Math.PI / 2,
  };
}

function buildRinkArena(level: Level, arena: Arena, addSolid: (solid: Solid) => void, ice: IceOptions, room?: IceRoom) {
  const floor = floorAt(level, arena.x, arena.y);
  const tree = { x: Math.floor(arena.x), y: Math.floor(arena.y) };
  const half = room ? 18 : Math.floor((arena.width - 6) / 6) * 3;
  const deep = room ? 18 : 6;
  const rink: IceRink = {
    layout: 'rink', left: tree.x - half, right: tree.x + half, top: tree.y - deep, bottom: tree.y + deep, room,
    tree, tiles: [], pitFloor: floor + (ice.pitSpikes ? -5.2 : RINK_VOID_FLOOR),
    spikeTip: ice.pitSpikes ? floor - 1.65 : undefined, detailedImpact: ice.iceArenaDetails,
    embedded: { arena, floor, classic: room ? true : undefined },
  };
  level.iceRink = rink;
  const detail = rng(level.seed ^ Math.imul(level.number, 0x75a82c));
  addIceTiles(level, rink, detail);
  addSolid({ ...tree, w: 1.28, d: 1.28, bottom: floor, top: floor + 2.8, blocksShots: true });

  const centers = (room ? [-12, 12] : [-6.6, 6.6]).flatMap((dx) =>
    (room ? [-12, 0, 12] : [-2.9, 2.9]).map((dy) => ({ x: tree.x + dx, y: tree.y + dy })));
  const pairCount = (room ? 3 : 2) + Math.floor(detail() * (room ? 4 : 3));
  for (let i = 0; i < pairCount; i++) {
    const [center] = centers.splice(Math.floor(detail() * centers.length), 1);
    const phase = detail() * Math.PI * 2;
    for (const side of [-1, 1] as const) {
      const skatePair = { center: center!, phase, side };
      level.spawns.push({ ...rinkSkatePose(skatePair, 0), kind: 'roller', skater: true, skatePair });
    }
  }
  const crowd: readonly Breed[] = ['rush', 'scout', 'gunner', 'heavy', 'rush', 'scout', 'rocketeer', 'roller'];
  const points = [rink.left + 1.5, rink.right - 1.5].flatMap((x) =>
    (room ? [-13.5, -6.5, 6.5, 13.5] : [-4.5, -.5, 4.5]).map((dy) => ({ x, y: tree.y + dy })));
  const count = (room ? 5 : 3) + Math.floor(detail() * 4);
  for (let i = 0; i < count; i++) {
    const [spot] = points.splice(Math.floor(detail() * points.length), 1);
    level.spawns.push({ ...spot!, kind: crowd[i]! });
  }
  if (ice.iceArenaDetails) {
    for (const [x, dy] of [[rink.left + 1.5, 2], [rink.right - 1.5, -2.5]] as const) {
      for (const [lift, width] of [[0, 1.46], [.74, 1.13]] as const) {
        level.breakables.push({ kind: 'ice-block', x, y: tree.y + dy, base: floor + lift, width, height: .74, normal: 1 });
      }
    }
  }
  if (room) {
    for (const x of [rink.left - 2.5, rink.right + 2.5]) {
      for (const y of [rink.top + 6.5, rink.bottom - 6.5]) level.packs.push({ x, y });
    }
    const bench = { x: rink.left - 2.8, y: tree.y + 4 };
    level.props.push({ ...bench, kind: 'bench', facing: Math.PI / 2 });
    level.heals.push({ ...bench, cup: { ...bench, z: floor + .4 } });
  }
}

function buildIceRink(level: Level, addSolid: (solid: Solid) => void, ice: IceOptions): Level {
  const shallowPit = ice.indoorIce && ice.pitSpikes;
  const rink: IceRink = {
    layout: 'rink', left: 68, right: 104, top: 68, bottom: 104, tree: { x: 86, y: 86 }, tiles: [],
    pitFloor: shallowPit ? -5.2 : RINK_VOID_FLOOR, detailedImpact: ice.iceArenaDetails,
    spikeTip: shallowPit ? -1.65 : ice.pitSpikes ? ICE_PIT_SPIKE_TIP : undefined,
  };
  const { left, right, top, bottom, tree } = rink;
  const detail = rng(level.seed ^ 0x75a82c);
  level.iceRink = rink;
  level.start = { x: 86.5, y: 108.5 };
  level.gun = { x: 86.5, y: 104.5 };
  level.introPack = { x: 86.5, y: 106.5 };
  level.officeDoor = level.exit = { x: 86.5, y: 66.5 };
  level.overlook = level.goal = { x: 86.5, y: 63.5 };
  const bounds = { left: left - 5, right: right + 5, top: top - 6, bottom: bottom + 6, ceiling: 11.6 };
  if (ice.indoorIce) rink.room = bounds;
  for (let y = bounds.top; y < bounds.bottom; y++) for (let x = bounds.left; x < bounds.right; x++) {
    level.grid[at(x, y)] = { floor: 0, ceiling: rink.room?.ceiling ?? Infinity, sector: 'street', finish: 'concrete' };
  }

  addIceTiles(level, rink, detail);
  addSolid({ ...tree, w: 1.42, d: 1.42, bottom: 0, top: 2.95, blocksShots: true });
  if (ice.rinkSpikes) {
    for (const [col, row] of [[6, 10], [2, 9], [9, 9], [4, 7], [9, 5], [2, 5], [6, 2], [10, 1]] as const) {
      level.breakables.push({ kind: 'spikes', x: left + (col + .5) * RINK_TILE_SIZE, y: top + (row + .5) * RINK_TILE_SIZE,
        base: 0, width: 1.52, height: .94, normal: 1 });
    }
    for (const [col, row] of [[3, 10], [8, 3]] as const) {
      const x = left + (col + .5) * RINK_TILE_SIZE, y = top + (row + .5) * RINK_TILE_SIZE;
      for (const [base, width] of [[0, 1.46], [.74, 1.13]] as const) {
        const height = .74;
        const breakable = level.breakables.length;
        level.breakables.push({ kind: 'ice-block', x, y, base, width, height, normal: 1 });
        addSolid({ x, y, w: width / 2, d: width / 2, bottom: base, top: base + height, breakable });
      }
    }
  }
  for (const x of [70.5, 101.5]) for (const y of [71.5, 82.5, 93.5, 101.5]) {
    level.packs.push({ x, y });
  }
  level.packs.unshift(level.introPack);
  for (const { x, y } of [{ x: 80.5, y: 106.5 }, { x: 64.5, y: 85.5 }, { x: 107.5, y: 84.5 }]) {
    level.heals.push({ x, y, cup: { x, y, z: .4 } });
    level.props.push({ x, y, kind: 'bench', facing: .5 * Math.PI });
  }
  for (const [i, offset] of [-14, -10, -5, 5, 10, 14].entries()) {
    const y = top + (i % 3) * 11 + 6;
    level.spawns.push({ x: tree.x + offset + detail() * .45, y, kind: 'roller', skater: true });
    level.spawns.push({ x: tree.x + offset, y: bottom - 8 - (i % 3) * 10, kind: i % 2 ? 'scout' : 'rush' });
  }
  level.spawns.push({ x: 81.5, y: 70.5, kind: 'heavy', guard: 1 }, { x: 91.5, y: 70.5, kind: 'gunner', guard: 1 });
  level.gates.push({ x: 86.5, y: 66.5, w: 2.9, d: .24, bottom: 0, top: 2.7, id: 1 });
  if (ice.iceArenaDetails) {
    if (!ice.kamikazeEnemies || level.number >= 5) level.spawns.push({ x: 94.5, y: 93.5, kind: 'rocketeer' });
    if (ice.kamikazeEnemies && level.number >= 5) {
      const runner = level.spawns.find((spawn) => spawn.kind === 'rush' && spawn.x > rink.tree.x);
      if (runner) {
        runner.kind = 'kamikaze';
        if (ice.kamikazeAmbushes) {
          const spot = [left + 8.5, right - 8.5, left + 6.5].map((x) => ({ x, y: top + 6.5 }))
            .find((point) => kamikazeSpawnClear(level, point));
          if (spot) Object.assign(runner, spot);
        }
      }
    }
    for (const [x, y] of [[81.5, 100.5], [78.5, 97.9], [97.5, 91.5], [71.5, 78.5], [93.5, 72.5]] as const) {
      addBarrel(level, { x, y }, addSolid);
    }
  }
  if (ice.corridorVariety) addIceEncounters(level, rink, addSolid);
  refreshRinkRoute(level);
  return level;
}

function addBridgeLedges(level: Level, rink: IceRink, addSolid: (solid: Solid) => void, ice: IceOptions, twoLedges: boolean, ceiling: number) {
  const { left, right } = rink;
  const floor = rink.embedded?.floor ?? 0;
  rink.bridgeLedges = [];
  for (const side of twoLedges ? [1, -1] : [1]) {
    const edge = side === 1 ? right : left, x = edge + side * 5.5;
    const cover: Solid | undefined = ice.iceArenaDetails
      ? { x: edge + side * 5, y: rink.tree.y, w: .36, d: 1.83, bottom: floor + .65, top: floor + 3.1, blocksShots: true } : undefined;
    const ledge = { x, y: rink.tree.y, w: 2.5, d: 3.5, bottom: floor + .05, top: floor + .65, cover };
    rink.bridgeLedges.push(ledge);
    for (let y = ledge.y - ledge.d; y < ledge.y + ledge.d; y++) for (let x = ledge.x - ledge.w; x < ledge.x + ledge.w; x++) {
      level.grid[at(x, y)] = { floor: ledge.top, ceiling, sector: rink.embedded ? 'tower' : 'street', finish: rink.embedded ? 'rink' : 'metal' };
    }
    if (cover) addSolid(cover);
    level.spawns.push({ x: cover ? cover.x + side * .86 : edge + side * 4.5, y: ledge.y,
      kind: 'gunner', iceShooter: true, iceCover: cover });
  }
}

function buildIceBridge(level: Level, addSolid: (solid: Solid) => void, ice: IceOptions): Level {
  const rink: IceRink = {
    layout: 'bridge', left: 83, right: 89, top: 65, bottom: 104, tree: { x: 86, y: 84.5 }, tiles: [],
    pitFloor: RINK_VOID_FLOOR, spikeTip: ice.pitSpikes ? (ice.iceArenaDetails ? -2.6 : ICE_PIT_SPIKE_TIP) : undefined,
    detailedImpact: ice.iceArenaDetails,
  };
  const { left, right, top, bottom } = rink;
  const twoLedges = ice.iceArenaDetails === true && rng(level.seed ^ 0x757cb0)() < (ice.featuredRooms ? .66 : .5);
  const bounds = { left: left - (twoLedges ? 8 : RINK_TILE_SIZE), right: right + 8, top: top - 7, bottom: bottom + 7, ceiling: 8.6 };
  if (ice.indoorIce) rink.room = bounds;
  const ceiling = rink.room?.ceiling ?? Infinity;
  level.iceRink = rink;
  level.start = { x: 86.5, y: 108.5 };
  level.gun = { x: 86.5, y: 105.5 };
  level.introPack = { x: 84.5, y: 106.5 };
  level.exit = level.officeDoor = { x: 86.5, y: 63.5 };
  level.goal = level.overlook = { x: 86.5, y: 60.5 };
  for (let y = bounds.top; y < bounds.bottom; y++) for (let x = left; x < right; x++) {
    level.grid[at(x, y)] = { floor: 0, ceiling, sector: 'street', finish: 'concrete' };
  }
  for (let y = top; y < bottom; y++) for (let x = left - RINK_TILE_SIZE; x < right + RINK_TILE_SIZE; x++) {
    if (x >= left && x < right) continue;
    level.grid[at(x, y)] = { floor: rink.pitFloor, ceiling, sector: 'street', finish: 'concrete' };
  }
  addBridgeLedges(level, rink, addSolid, ice, twoLedges, ceiling);
  addIceTiles(level, rink, rng(level.seed ^ 0x66359d));
  level.packs.push(level.introPack, { x: 87.5, y: 105.5 }, { x: 85.5, y: 83.5 },
    { x: 87.5, y: 72.5 }, { x: 84.5, y: 62.5 });
  level.heals.push({ x: 87.5, y: 108.5, cup: { x: 87.5, y: 108.5, z: .40 } });
  if (ice.iceArenaDetails) {
    for (const [x, y] of [[84.2, 102.2], [87.7, 91.5], [84.3, 74.4], [87.7, 63.1]] as const) {
      addBarrel(level, { x, y }, addSolid);
    }
  }
  if (ice.featuredRooms && level.number >= 5) {
    level.spawns.push(
      { x: right - .8, y: top - 4.5, kind: 'rocketeer' },
      { x: left + 1.3, y: top - 2.5, kind: 'kamikaze' },
    );
  }
  if (ice.corridorVariety) addIceEncounters(level, rink, addSolid);
  refreshRinkRoute(level);
  return level;
}

function buildBridgeArena(level: Level, arena: Arena, room: IceRoom, addSolid: (solid: Solid) => void, ice: IceOptions) {
  const floor = floorAt(level, arena.x, arena.y);
  const rink: IceRink = {
    layout: 'bridge', left: arena.x - 3, right: arena.x + 3, top: room.top + 4, bottom: room.bottom - 4,
    tree: arena, tiles: [], room, pitFloor: floor + RINK_VOID_FLOOR,
    spikeTip: ice.pitSpikes ? floor - 2.6 : undefined, detailedImpact: ice.iceArenaDetails, embedded: { arena, floor },
  };
  level.iceRink = rink;
  for (let y = room.top; y < room.bottom; y++) for (let x = room.left; x < room.right; x++) {
    if (x >= rink.left && x < rink.right) continue;
    level.grid[at(x, y)]!.floor = rink.pitFloor;
  }
  const twoLedges = rng(level.seed ^ 0x757cb0)() < .66;
  addBridgeLedges(level, rink, addSolid, ice, twoLedges, floor + room.ceiling);
  addIceTiles(level, rink, rng(level.seed ^ 0x66359d));
  level.packs.push({ x: arena.x + 1.5, y: rink.bottom + 1.5 }, { x: arena.x - 1.5, y: rink.top - 1.5 });
}

export function generateLevel(seed: number, number = 1, fitted?: true, toyVisitors?: true, busyVisitors?: true, shopPassages?: true, wading?: true, expandedShops?: true, variedRoutes?: true, furnishedRooms?: true, mazeEncounters?: true, wideServerAisles?: true, coatroomDoorway?: true, garageGuests?: true, revisedStart?: true, enclosedShops?: true, linearOpening?: true, progressiveRoutes?: true, reachableSecrets?: true, ice?: IceOptions): Level {
  const random = rng(seed);
  const routes = rng(seed ^ Math.imul(number, 0x4ab3d71));
  const int = (a: number, b: number) => a + Math.floor(random() * (b - a + 1));
  const mirror = random() < .5;
  const vx = (x: number) => mirror ? SIZE - x - 1 : x;
  const point = (x: number, y: number) => ({ x: vx(x) + .5, y: y + .5 });
  const left = int(15, 20), right = int(76, 82);
  const lanes = [int(132, 134)];
  for (let i = 1; i < 6; i++) lanes.push(lanes[i - 1]! - int(20, 21));
  const xs = [left, ...lanes.map((_, i) => (i % 2 ? left : right) + int(-3, 3))];
  const overlookY = lanes[2]!, doorX = right + 26, door = overlookY - 17;
  const outsideX = right + 7, serviceX = right + 8, approachY = overlookY - 5;
  const galleryRow = number > 1 ? 15 : 16;
  const houseY = door - 8;
  const lookoutX = right + 5;
  const level: Level = {
    seed, number, fitted, toyVisitors, busyVisitors, wading, mazeEncounters, corridorVariety: ice?.corridorVariety, platformStep: ice?.platformStep, grid: Array<Cell | undefined>(SIZE * SIZE).fill(undefined),
    start: point(left, 167), gun: point(left, 146), introPack: point(left, 140), heading: -Math.PI / 2,
    goal: point(doorX, houseY + 2), officeDoor: point(doorX, door), exit: point(serviceX, approachY + 8),
    overlook: point(lookoutX, overlookY), windowAim: mirror ? -1 : 1, sideHalls: [], chalk: [], packs: [], heals: [],
    spawns: [], props: [], breakables: [], arenas: [], portals: [], slits: new Map(), signs: [], stepsToGoal: new Int16Array(), solids: new Map(), shops: [], paintings: [], parkingBuildings: [],
    gates: [], markets: [], caches: [], slimeCrossings: [], migrationBooth: { x: 0, y: 0, z: 0 },
  };
  const simple = linearOpening === true && !progressiveRoutes && number <= 2;
  const directOpening = progressiveRoutes === true && number === 1;
  const roomDetours = !progressiveRoutes || number >= 3;
  const sideHallLimit = progressiveRoutes ? Math.min(12, (number - 1) * 2) : Infinity;
  const startingSideHalls = roomDetours ? 2 : Math.min(1, sideHallLimit);
  const fill = (x1: number, y1: number, x2: number, y2: number, floor: number, sector: Sector, finish: Finish, roomHeight = sector === 'dodo' ? 3.7 : 3.35) => {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) {
      if (x <= 0 || x >= SIZE - 1 || y <= 0 || y >= SIZE - 1) continue;
      level.grid[at(vx(x), y)] = { floor, sector, finish, ceiling: sector === 'street' ? Infinity : floor + roomHeight };
    }
  };
  const addSolid = (solid: Solid) => indexSolid(level, solid);
  if (ice?.layout === 'bridge' && !ice.iceRooms) return buildIceBridge(level, addSolid, ice);
  if (ice?.layout === 'rink' && !ice.rinkArena) return buildIceRink(level, addSolid, ice);
  const addCoatRacks = () => {
    const floor = floorAt(level, level.start.x, level.start.y);
    for (const side of [-1, 1]) addSolid({
      x: level.start.x + side * 2.95, y: level.start.y - .75, w: .34, d: 2.325,
      bottom: floor, top: floor + 2.84, blocksShots: true,
    });
  };
  const fullIceRoom = ice?.iceRooms && (ice.classicRink || ice.layout === 'bridge');
  let iceRoom: IceRoom | undefined;
  function addIceRoomBetweenHalls(corridor: number, entryRow: number, exitRow: number, floor: number) {
    const bridge = ice?.layout === 'bridge';
    const near = right + 12, width = bridge ? 22 : 46, far = near + width;
    const top = exitRow + 3, depth = bridge ? 47 : 48, bottom = top + depth;
    const door = near + width / 2, turn = near - 5, entry = bottom + 2;
    const roof = bridge ? 8.6 : 11.6;
    fill(corridor, entryRow - 1, turn + 1, entryRow + 1, floor, 'tower', 'teal');
    fill(turn - 1, entryRow, turn + 1, entry + 1, floor, 'tower', 'teal');
    fill(turn, entry - 1, door + 1, entry + 1, floor, 'tower', 'teal');
    fill(door - 2, bottom, door + 1, entry + 1, floor, 'tower', 'teal');
    fill(corridor, exitRow - 1, door + 1, exitRow + 1, floor, 'tower', 'files');
    fill(door - 2, exitRow, door + 1, top - 1, floor, 'tower', 'files');
    fill(near, top, far - 1, bottom - 1, floor, 'tower', 'rink', roof);
    const x = (point(near, top).x + point(far - 1, top).x) / 2;
    iceRoom = { left: x - width / 2, right: x + width / 2, top, bottom, ceiling: roof };
    level.arenas.push({
      x, y: (top + bottom) / 2, width, depth, roof, color: 'rink', theme: 'rink', rail: [], upper: [],
      entry: { x: x + .5, y: bottom - 1.5 }, exit: { x: x + .5, y: top + 1.5 },
    });
  }
  const galleryDecor = rng(seed ^ 0x591740);
  const layout = rng(seed ^ 0x75b9ba);
  const changes = rng(seed ^ Math.imul(number, 0x7eab31));
  const waterRoom = rng(seed ^ Math.imul(number, 0x75a1d1));
  const serverMaze = rng(seed ^ Math.imul(number, 0x1bb65a7));
  const groceryFirst = number >= 5 && changes() < .5;
  const storefronts: Shop['kind'][] = ['bakery', fitted ? 'confectionery' : 'bakery', 'books', 'dumplings', 'eurospar'];
  for (let i = storefronts.length - 1; i > 0; i--) {
    const j = Math.floor(galleryDecor() * (i + 1));
    [storefronts[i], storefronts[j]] = [storefronts[j]!, storefronts[i]!];
  }
  const paintingWalls: Point[][] = [];

  function stream(col: number, row: number, width: number) {
    for (let x = col; x < col + 2; x++) for (let y = row - width; y <= row + width; y++) {
      const c = level.grid[at(vx(x), y)]!;
      c.river = 'slime';
      c.floor -= .85;
    }
    level.slimeCrossings.push({ from: point(col - 1, row), to: point(col + 2, row), halfWidth: width });
  }

  function shopAt(x: number, front: number, floor: number, hall: number) {
    const kind = storefronts.shift()!;
    const depth = (fitted ? (front > 100 ? 8 : 7) : front > 100 ? 6 : 5) + Number(Boolean(furnishedRooms));
    const half = expandedShops ? 6 + Number(Boolean(furnishedRooms)) : fitted ? 5 : 4;
    const finish = kind === 'bakery' ? 'rust' : kind === 'confectionery' ? 'pink'
      : fitted && kind === 'eurospar' ? 'grocery' : fitted && kind === 'books' ? 'navy' : 'violet';
    fill(x - half, front - depth, x + half, fitted ? front : hall, floor, 'tower', finish, expandedShops ? 4.58 : 4.17);
    if (fitted) {
      const shopper = kind === 'eurospar' || kind === 'books';
      level.spawns.push({ ...point(x + (shopper ? 1 : -2), front - 2), kind: 'flyer', visitor: shopper ? 'shopper' : 'diner', visitorShop: kind });
      level.spawns.push({ ...point(x + 2, front - 5), kind: 'flyer', visitor: 'shopper', visitorShop: kind });
    } else if (number > 1) level.spawns.push({ x: vx(x) + 3, y: front - depth + 1.5, kind: 'flyer',
      visitor: kind === 'eurospar' || kind === 'books' ? 'shopper' : 'diner' });
    const position = point(x, front);
    level.shops.push({ ...position, y: position.y + .48, kind, width: fitted ? 2 * half + .95 : 8.2,
      depth, rearDepth: depth + .98, facing: 0, fitted, expanded: expandedShops });
  }

  function marketAt(x: number, hallY: number, floor: number, kind: Market['kind'], lower = false) {
    const y = lower ? hallY - 3 : hallY;
    const half = lower ? 6 : 8, depth = lower ? 7 : 8;
    const left = x - half, right = x + half;
    const side = lower ? -1 : 1, exitX = x + 3, exitY = y + side * depth;
    const bendY = exitY + side * 3, returnX = right + 2;
    const fixtures: MarketFixture[] = [];

    fill(left, y - depth, right, y + depth, floor, 'tower', kind, 4.2);
    // Leave a wall between the store and its return corridor, then cut the two doors.
    for (const col of [left - 1, right + 1]) for (let row = y - depth - 1; row <= y + depth + 1; row++) {
      level.grid[at(vx(col), row)] = undefined;
    }
    for (const row of [y - depth - 1, y + depth + 1]) for (let col = left; col <= right; col++) {
      level.grid[at(vx(col), row)] = undefined;
    }
    fill(left - 1, hallY - 1, left - 1, hallY + 1, floor, 'tower', 'sage');
    fill(exitX - 1, Math.min(exitY + side, bendY), exitX + 1, Math.max(exitY + side, bendY), floor, 'tower', 'sage');
    fill(exitX - 1, bendY - 1, returnX + 1, bendY + 1, floor, 'tower', 'sage');
    fill(returnX, Math.min(hallY - 1, bendY), returnX + 1, Math.max(hallY + 1, bendY), floor, 'tower', 'sage');

    const fixture = (kind: MarketFixture['kind'], col: number, row: number, w: number, d: number, height: number) =>
      fixtures.push({ ...point(col, row), w, d, bottom: floor, top: floor + height, kind });
    const wallRacks = lower ? [-3, 0, 3] : [-5, -2, 1, 4];
    for (const edge of [-1, 1]) for (const offset of wallRacks) {
      if (edge === side && Math.abs(x + offset - exitX) < 2.7) continue;
      const fridge = kind === 'grocery' && edge < 0;
      fixture(fridge ? 'fridge' : 'shelf', x + offset, y + edge * (depth - 1), 1.15, .45, fridge ? 2.2 : 1.72);
    }
    for (const row of [y - 2, y + 2]) for (const offset of [-2, 1]) {
      fixture('shelf', x + offset, row, 1.15, .50, 1.72);
    }
    fixture('table', x - 4, y + side * (depth - 3), .65, .38, .73);
    fixture('till', x + 4, y - side * (depth - 2), .70, .47, .98);
    level.markets.push({ ...point(x, y), kind, entry: point(left, hallY), exit: point(exitX, exitY), fixtures });
    level.spawns.push({ ...point(x + 3, y - side * (depth - 3)), kind: 'flyer', visitor: 'shopper', visitorShop: kind },
      { ...point(x - 4, y + side * (depth - 2)), kind: 'flyer', visitor: 'diner', visitorShop: kind });
    if (kind === 'tobacco') {
      level.spawns.push({ ...point(x - 2, y), kind: 'scout', smoke: true },
        { ...point(x + 1, y + 1), kind: 'gunner', post: true, smoke: true });
    }
  }

  const furniture: Prop[] = [];
  const firstAidStops: Point[] = [];
  const alternateApproaches: Point[] = [];
  const introCocoa = point(left, 153);
  const inward: 1 | -1 = mirror ? -1 : 1;
  const cocoaStops: Point[] = [];
  const prop = (kind: Prop['kind'], x: number, y: number, facing = 0) =>
    furniture.push({ ...point(x, y), kind, facing: mirror ? -facing : facing });
  const sign = (x: number, y: number, dx: number, dy: number, text: string, sub: string, width?: number) =>
    level.signs.push({ ...point(x, y), dx: mirror ? -dx : dx, dy, text, sub, ...(width && { width }) });
  const themes: { theme: ArenaTheme; color: Finish; title: string; enemies: readonly [Breed, Breed] }[] = [
    { theme: 'plush', color: 'plush', title: 'РЕСЕПШЕН', enemies: ['roller', 'rush'] },
    { theme: 'locker-room', color: 'locker', title: 'РАЗДЕВАЛКА', enemies: ['rush', 'flyer'] },
    { theme: 'factory', color: 'metal', title: 'МАШИННЫЙ ЗАЛ', enemies: ['scout', 'gunner'] },
    { theme: 'gray', color: 'server', title: 'СЕРВЕРНАЯ', enemies: ['gunner', 'roller'] },
    { theme: 'cubicles', color: layout() < .5 ? 'navy' : 'violet', title: 'ОПЕНСПЕЙС', enemies: ['rush', 'scout'] },
  ];
  for (let i = themes.length - 1; i > 0; i--) {
    const j = Math.floor(layout() * (i + 1));
    [themes[i], themes[j]] = [themes[j]!, themes[i]!];
  }
  const halls: readonly (readonly Finish[])[] = [
    ['concrete', 'glass'], ['teal', 'files'], ['sage', 'teal'],
    ['navy', 'sage', 'pink'], ['violet', 'navy', 'rust'], ['rust', 'violet', 'pink'],
  ];
  const shift = int(0, themes.length - 1);
  const entryY = lanes[0]!;
  const hasGarage = !simple && roomDetours && mazeEncounters && rng(seed ^ Math.imul(number, 0x5ca8db))() < .48;
  const throughAquarium = ice?.featuredRooms && number >= 5;
  const hasAquarium = !simple && roomDetours && furnishedRooms && (waterRoom() < .62 || throughAquarium);
  const closedAquariumBypass = new Map<number, Cell>();
  const aquariumWidth = hasAquarium ? 10 + Math.floor(waterRoom() * 4) : 0;
  function aquariumAt(near: number, far: number, top: number, bottom: number, floor: number) {
    const side = Math.sign(far - near), facing = -inward * side;
    const minX = Math.min(near, far), maxX = Math.max(near, far), height = 4.65;
    const entranceRows = [top + 2, bottom - 2] as const;
    fill(minX, top, maxX, bottom, floor, 'tower', 'aquarium', height);
    const aquariumLook = rng(seed ^ Math.imul(number, 0x61d76b));
    const look = mazeEncounters ? { murky: aquariumLook() < .43, skeletons: aquariumLook() < .34, dim: aquariumLook() < .36 } : undefined;
    if (look?.dim) {
      for (let row = top; row <= bottom; row++) for (let col = minX; col <= maxX; col++) level.grid[at(vx(col), row)]!.dim = true;
    }
    const edgeX = (point(near, top).x + point(near - side, top).x) / 2;
    const edgeY = (top + bottom + 1) / 2;
    const doors = entranceRows.map((row) => ({ offset: (edgeY - row - .5) * facing, width: 1.86 }))
      .sort((a, b) => a.offset - b.offset);
    const outerX = point(far, top).x - .5 * facing, centerX = (edgeX + outerX) / 2;
    const walls: RoomWall[] = [{ x: edgeX, y: edgeY, z: floor, facing: facing * Math.PI / 2,
      width: bottom - top + 1, height, doors }];
    walls.push({ x: centerX, y: bottom + 1, z: floor, facing: 0, width: maxX - minX + 1, height, doors: [] });
    const waterfalls = (['curtain', 'steps', 'jets'] as const).map((style, i) => ({
      x: outerX + facing * (1.7 + i * 2.8), y: top + .67, z: floor, style,
      width: [2.4, 1.95, 2.15][i]!, height: [3.65, 2.5, 1.63][i]!, green: Boolean(look && aquariumLook() < (look.murky ? .78 : .14)),
    }));
    const flowerBed = { ...point(far - 2 * side, bottom - 1), z: floor };
    const gardener = point(far - 2 * side, bottom - 3);
    gardener.y += .68;
    level.aquarium = { walls, doors: [{ x: edgeX, y: entranceRows[0] + .5 }, { x: edgeX, y: entranceRows[1] + .5 }],
      waterfalls, flowerBed, look };
    level.spawns.push({ ...gardener, kind: 'flyer', visitor: 'shopper', gardener: true,
      visitorWork: { target: { ...flowerBed, y: flowerBed.y - .38, z: floor + 1.09 }, flight: { x: gardener.x + facing * 1.2, y: gardener.y } } });
    const fourthBank = waterRoom() < .40 && bottom - top >= 15;
    for (const { position, low, high } of mazeBanks(top + 2, bottom - 3, minX, maxX, 3 + Number(fourthBank), waterRoom)) {
      const a = point(low, position), b = point(high, position);
      level.breakables.push({ x: (a.x + b.x) / 2, y: a.y, base: floor, width: high - low + 1.018,
        height: 2.74, kind: 'tank', normal: 1 });
    }
  }
  if (hasAquarium && !revisedStart) aquariumAt(left - 2, left - aquariumWidth - 1,
    entryY + 3, 156 + Number(waterRoom() < .5), 3.5);

  function garageAt(near: number, far: number, top: number, bottom: number, floor: number) {
    fill(Math.min(near, far), top, Math.max(near, far), bottom, floor, 'tower', 'garage', GARAGE_HEIGHT);
    level.garage = { x: (point(near, top).x + point(far, top).x) / 2,
      y: (top + bottom + 1) / 2, z: floor, direction: (far > near) === !mirror ? 1 : -1, guests: garageGuests };
  }
  fill(left - 1, entryY + 1, left + 1, 168, 3.5, 'tower', 'teal');
  const coatroomFront = mazeEncounters ? 158 : 163;
  fill(left - 3, coatroomFront, left + 3, 168, 3.5, 'tower', fitted ? 'coatroom' : 'glass');
  if (fitted) {
    for (let y = mazeEncounters ? 162 : 163; y <= 168; y++) for (let x = left - 3; x <= left + 3; x++) {
      level.grid[at(vx(x), y)]!.dim = true;
    }
  }
  if (mazeEncounters) level.honorsBoard = { x: point(left - 2, coatroomFront).x - .5 * inward, y: coatroomFront + .055, z: 5.24 };
  if (coatroomDoorway) {
    const center = { x: level.start.x, y: coatroomFront + .30 };
    const cell = cellAt(level, center.x, center.y)!;
    level.coatroomWall = { ...center, z: cell.floor, width: 7.04, height: cell.ceiling - cell.floor, facing: 0,
      doors: [{ offset: 0, width: 2.44 }] };
    level.honorsBoard = { x: center.x + 2.32, y: center.y + SHOP_WALL_THICKNESS / 2 + .046, z: cell.floor + 1.74 };
  } else {
    if (wideServerAisles) {
      for (let x = left - 3; x <= left; x++) level.grid[at(vx(x), 160)] = undefined;
      level.honorsBoard = { x: level.start.x - .52 * inward, y: 161.055, z: 5.24 };
    }
    fill(left - 3, 158, left - 2, wideServerAisles ? 159 : 161, 3.5, 'tower', 'wood');
  }
  for (const side of [-1, 1]) {
    prop('bench', left + side * 2, 165, Math.PI / 2);
    prop('plant', left + side * 3, 163);
  }
  prop('plant', left - 3, 160);
  if (simple) {
    const hallLength = number === 1 ? 12 : 15;
    const hallEnd = entryY - hallLength + 1;
    const landing = hallEnd - 14;
    const officeDoor = landing - 9;
    const officeBack = officeDoor - 8;
    const roof = 4.65;
    fill(left - 4, hallEnd, left + 4, entryY, 3.5, 'tower', 'plush', roof);
    level.arenas.push({
      x: level.start.x, y: (hallEnd + entryY + 1) / 2, width: 9, depth: hallLength, color: 'plush',
      theme: 'plush', roof, entry: point(left, entryY), exit: point(left, hallEnd), rail: [], upper: [],
    });
    for (let step = 1; step <= 14; step++) {
      const row = hallEnd - step;
      fill(left - 1, row, left + 1, row, 3.5 - step * .25, 'stairs', 'concrete');
    }
    fill(left - 2, officeDoor + 1, left + 2, landing - 1, 0, 'street', 'metal');
    fill(left - 1, officeDoor, left + 1, officeDoor, 0, 'dodo', 'orange');
    fill(left - 5, officeBack, left + 5, officeDoor - 1, 0, 'dodo', 'orange');

    level.linearOpening = true;
    level.officeDoor = point(left, officeDoor);
    level.goal = point(left, officeBack + 2);
    level.exit = point(left, landing);
    level.overlook = level.exit;
    level.props.push(...furniture);
    level.heals.push({ ...introCocoa, cup: { x: introCocoa.x + inward * .92, y: introCocoa.y, z: 4.57 } });
    addSolid({ x: introCocoa.x + inward * 1.11, y: introCocoa.y, w: .38, d: .55, bottom: 3.5, top: 4.57 });
    level.packs.push(level.introPack, point(left, hallEnd + 2));
    level.spawns.push({ ...point(left, entryY + 1), kind: 'roller', first: true },
      { ...point(left + int(-2, 2), hallEnd + 2), kind: 'scout' });
    if (number === 2) {
      level.spawns.push({ ...point(left - 2, hallEnd + 5), kind: 'roller' },
        { ...point(left, officeDoor + 5), kind: 'rush' });
    }
    if (fitted) addCoatRacks();
    if (level.coatroomWall) addRoomWall(level.coatroomWall, addSolid);
    level.stepsToGoal = flowField(level);
    level.chalk = chalkRoute(level);
    return level;
  }
  const cafeHalf = expandedShops ? 4 : fitted ? 3 : 2;
  const cafeBack = expandedShops ? 10 : fitted ? 8 : 5;
  fill(left + 2, 153 - cafeHalf, left + cafeBack, 153 + cafeHalf, 3.5, 'tower', 'glass',
    expandedShops ? 4.58 : fitted ? 4.17 : 3.35);
  if (fitted) {
    level.spawns.push({ ...point(left + 4, 151), kind: 'flyer', visitor: 'coffee', visitorShop: 'drinkit' },
      { ...point(left + 6, 155), kind: 'flyer', visitor: 'coffee', visitorShop: 'drinkit' });
  }
  level.shops.push({ ...point(left + 2, 153), kind: 'drinkit', facing: -inward * Math.PI / 2,
    width: fitted ? 2 * cafeHalf + .95 : 4.8, rearDepth: cafeBack - 1.02, fitted, expanded: expandedShops });
  level.shops[0]!.x -= inward * .48;
  level.spawns.push({ ...point(left + 7, entryY), kind: 'roller', first: true });
  level.packs.push(level.introPack);
  sign(left + 1, 160, -1, 0, 'ОМЕГА ПЛАЗА', 'БЛОК B / ЭТАЖ 02');
  if (fitted) sign(left + 3, 165, -1, 0, 'ГАРДЕРОБ', 'ВЕРХНЯЯ ОДЕЖДА');
  sign(left - 1, 141, 1, 0, 'ВЫХОД', 'ЛЕСТНИЦА');
  for (const [row, side] of [[144, 1], [138, -1]] as const) {
    if (level.sideHalls.length >= startingSideHalls) break;
    if (!revisedStart && hasAquarium && side === -1) continue;
    if (!revisedStart && hasGarage && side === 1) {
      fill(left, 143, left + 4, 145, 3.5, 'tower', 'teal');
      continue;
    }
    const far = left + side * 5;
    fill(Math.min(left, far), row - 1, Math.max(left, far), row, 3.5, 'tower', 'teal');
    const reward = point(far, row);
    level.sideHalls.push(reward);
    (side > 0 ? cocoaStops : level.packs).push(reward);
    if (number > 1 && side < 0) level.spawns.push({ ...point(far, row - 1), kind: 'scout', post: true, ambush: true });
    else prop(side > 0 ? 'plant' : 'crate', far, row - 1);
  }
  if (hasGarage && !revisedStart) garageAt(left + 5, left + 14, 140, 147, 3.5);

  let height = 3.5;
  const widths = lanes.map(() => int(1, 2));
  const interiorStair = 3;
  for (let i = 0; i < lanes.length; i++) {
    const startX = xs[i]!, endX = xs[i + 1]!, y = lanes[i]!;
    const lo = Math.min(startX, endX), hi = Math.max(startX, endX), dir = Math.sign(endX - startX);
    const width = widths[i]!;
    const tones = halls[i]!;
    const finish = tones[(i + shift) % tones.length]!;
    fill(lo - 1, y - width, hi + 1, y + width, height, 'tower', finish);
    const mid = Math.round((lo + hi) / 2);
    let closedExit: readonly [number, number] | undefined;
    let packX = startX + Math.round((endX - startX) * .51);
    if (i === 0) {
      if (number >= 5) {
        marketAt(mid, y, height, groceryFirst ? 'grocery' : 'tobacco');
        if (groceryFirst) level.spawns.push({ ...point(mid, y), kind: 'scout' });
      } else {
        shopAt(lo + 17, y - width - 1, height, y - width);
        shopAt(hi - 14, y - width - 1, height, y - width);
        prop('cabinet', lo + 4, y - width);
        fill(mid - 6, y - 4, mid + 6, y + 4, height, 'tower', finish);
        prop('copier', mid - 4, y - 3);
        prop('cabinet', mid - 4, y - 2);
        level.spawns.push({ ...point(mid, y), kind: 'scout' });
      }
      paintingWalls.push(
        [5, 7, 9, 11, 13, 15, 17, 19].map((offset) => point(lo + offset, y + width)),
        [5, 7, 9, 11, 13, 15, 17, 19].map((offset) => point(hi - offset, y + width)),
      );
      if (number >= 5) prop('cabinet', lo + 4, y - width);
      if (number > 1 && !mazeEncounters) stream(number >= 5 && (seed & 1) ? hi - 13 : lo + 11, y, width);
    } else if (!fullIceRoom || themes[i - 1]!.theme !== 'cubicles') {
      const original = themes[i - 1]!;
      const rink = ice?.rinkArena && ice.layout === 'rink' && original.theme === 'cubicles';
      const { theme, color, title, enemies } = rink
        ? { ...original, theme: 'rink', color: 'rink', title: 'КАТОК' } as const : original;
      const twoApproaches = number > 1 && theme === 'factory' && roomDetours;
      const half = Math.min(Math.floor((hi - lo) / 2) - (twoApproaches ? 12 : 8), theme === 'factory' ? int(21, 23) : int(17, 20));
      const deep = int(7, 9);
      const depth = rink ? 8 : twoApproaches ? 6 : deep;
      let high = y + (theme === 'locker-room' ? 4 : depth);
      let low = Math.max(20, y - (theme === 'locker-room' ? 5 : depth));
      if (furnishedRooms && theme === 'gray') {
        // Keep the rack aisles inside the server room, clear of the backs of shops and the lower gallery.
        if (i === lanes.length - 1) low = Math.max(low, galleryRow + 7);
        for (let row = y + 4; row <= high + 1; row++) {
          if (Array.from({ length: half * 2 + 1 }, (_, index) => mid - half + index)
            .some((col) => level.grid[at(vx(col), row)])) high = row - 2;
        }
      }
      const tallRoof = theme === 'factory' ? 7.25 : theme === 'gray' ? 4.4 : 5.7 + layout() * 1.25;
      const roof = rink ? 7.5 : theme === 'locker-room' ? 3.45 : tallRoof;
      for (let x = mid - half; x <= mid + half; x++) {
        const dx = x - mid;
        const edge = Math.abs(dx) - (half - 6);
        const bevel = Math.max(0, edge);
        let top = low, bottom = high;
        switch (theme) {
          case 'plush':
            top += Math.min(4, bevel); bottom -= Math.min(4, bevel);
            break;
          case 'cubicles':
            if (Math.abs(dx) < 5) { top += 2; bottom -= 2; }
            break;
          default:
            break;
        }
        const walls = theme === 'cubicles' && Math.abs(dx) > 4 ? dx < 0 ? 'violet' : 'rust' : color;
        fill(x, top, x, bottom, height, 'tower', walls, roof);
      }
      const exit = mid + dir * half;
      const entry = mid - dir * half;
      const arena: Arena = { ...point(mid, y), width: half * 2 + 1, depth: high - low + 1, color, theme, roof,
        entry: point(entry, y), exit: point(exit, y), rail: [], upper: [] };
      level.arenas.push(arena);
      if (twoApproaches) {
        const fork = entry - dir * 8;
        const doorX = entry + dir;
        for (let x = fork + dir * 2; x !== entry; x += dir) for (let row = y - width; row <= y + width; row++) {
          level.grid[at(vx(x), row)] = undefined;
        }
        const approach = (side: -1 | 1) => {
          const bend = y + side * 8, doorY = y + side * depth;
          fill(fork - 1, Math.min(y, bend), fork + 1, Math.max(y, bend), height, 'tower', finish);
          fill(Math.min(fork, doorX) - 1, bend - 1, Math.max(fork, doorX) + 1, bend + 1, height, 'tower', finish);
          const path = Array.from({ length: 9 }, (_, j) => point(fork, y + side * j));
          for (let x = fork + dir; x !== doorX + dir; x += dir) path.push(point(x, bend));
          path.push(point(doorX, bend - side), point(doorX, doorY));
          alternateApproaches.push(...path);
          return path;
        };
        arena.approaches = [approach(-1), approach(1)];
        arena.entry = arena.approaches[0].at(-1)!;
        arena.alternateEntry = arena.approaches[1].at(-1)!;
        sign(fork + dir, y, -dir, 0, 'МАШИННЫЙ ЗАЛ', '← ВХОДЫ →', 2.4);
      } else if (!rink && roomDetours && theme !== 'gray' && (layout() < .52 || (i === lanes.length - 1 && !level.arenas.some((room) => room.alternateEntry)))) {
        const approach = entry - dir * 6;
        const secondRow = y + (theme === 'locker-room' ? 4 : -4);
        const second = point(entry, secondRow);
        if (cellAt(level, second.x, second.y)) {
          fill(approach - 1, Math.min(y, secondRow) - 1, approach + 1, Math.max(y, secondRow) + 1, height, 'tower', finish);
          fill(Math.min(approach, entry - dir), secondRow - 1, Math.max(approach, entry - dir), secondRow + 1, height, 'tower', finish);
          arena.alternateEntry = second;
          for (let x = 0; x <= 6; x++) alternateApproaches.push(point(entry - dir * x, secondRow));
          for (let row = Math.min(y, secondRow); row <= Math.max(y, secondRow); row++) alternateApproaches.push(point(approach, row));
        }
      }

      const exterior = i % 2 === 0 ? high : low;
      const inward = exterior === low ? 1 : -1;
      sign(mid, exterior, 0, inward, title, 'ОМЕГА ПЛАЗА');

      function gallery(from: number, to: number, row: number, steps: number, outer: -1 | 1, suspended = false) {
        const breadth = 3, center = row + 1;
        for (let x = from; x <= to; x++) {
          const traverse = Math.min(x - from, to - x);
          const lift = Math.min(steps, traverse) * .25;
          if (!suspended || traverse < steps) {
            fill(x, row, x, row + breadth - 1, height + lift, 'tower', color, roof - lift);
            for (let j = 0; j < breadth; j++) level.grid[at(vx(x), row + j)]!.gallery = traverse < steps ? 'ramp' : 'deck';
          }
          arena.upper.push({ ...point(x, center), z: height + lift });
          if (lift > .76) {
            const edge = point(x, outer > 0 ? row + breadth - 1 : row);
            arena.rail.push({ ...edge, y: edge.y + outer * .43, z: height + lift });
          }
        }
        if (suspended) {
          const a = point(from + steps, center), b = point(to - steps, center);
          const top = height + steps * .25;
          arena.catwalk = { x: (a.x + b.x) / 2, y: a.y, w: Math.abs(a.x - b.x) / 2 + .5, d: 1.5, bottom: top - .10, top };
        }
        if (dir < 0) arena.upper.reverse();
      }

      const from = mid - half + 2, to = mid + half - 2;
      if (theme === 'factory') {
        const raisedRow = layout() < .5 ? y - 5 : y + 3;
        if (roomDetours) gallery(from, to, raisedRow, Math.min(15, Math.floor((to - from - 4) / 2)), raisedRow < y ? 1 : -1, true);
        packX = mid - 2;
        prop('cabinet', mid - 15, y + 5, Math.PI);
        prop('cabinet', mid - 14, y + 5, Math.PI);
      } else if (theme === 'plush') {
        if (roomDetours && layout() < .45) gallery(from, to, y + 4, 11, -1);
        prop('counter', mid - 6, y - 5);
        for (const x of [mid + 2, mid + 5, mid + 8]) prop('bench', x, y - 5);
      } else if (theme === 'locker-room') {
        for (const bank of [-14, -6, 3, 11]) {
          for (let x = bank; x < bank + 4; x++) prop('locker', mid + x, low);
          prop('bench', mid + bank + 1, y - 2);
        }
        for (const x of [-13, -8, -3]) prop('bench', mid + x, y + 2);
        // The wet room is separated by a full wall with one clear doorway.
        fill(mid + 3, y + 6, mid + 14, y + 9, height, 'tower', 'shower', 3.2);
        fill(mid + 8, y + 5, mid + 9, y + 5, height, 'tower', 'shower', 3.2);
        for (const x of [mid + 5, mid + 7, mid + 9, mid + 11]) prop('shower', x, y + 8, Math.PI);
        sign(mid + 10, y + 4, 0, -1, 'ДУШЕВЫЕ', '');
      } else if (theme === 'gray') {
        const doorX = startX + dir * Math.max(5, Math.abs(entry - startX) - 5);
        const alcoveY = y + 5;
        fill(doorX - 2, y + 1, doorX + 2, alcoveY + 2, height, 'tower', 'concrete', 3.55);
        level.migrationBooth = { ...point(doorX, alcoveY), z: height };
        const rack = (x: number, row: number, facing: number) => {
          const cell = level.grid[at(vx(x), row)]!;
          cell.cover = cell.ceiling - cell.floor;
          prop('rack', x, row, facing);
        };
        if (furnishedRooms) {
          level.serverWalls = [low, high + 1].map((row) => ({ x: arena.x, y: row, z: height, facing: 0,
            width: arena.width, height: roof, doors: [] }));
          if (directOpening) {
            for (const side of [-1, 1]) for (let col = mid - half + 4; col <= mid + half - 4; col++) {
              if (Math.abs(col - mid) > 1) rack(col, y + side * 3, side > 0 ? Math.PI : 0);
            }
            level.spawns.push({ ...point(mid, y), kind: 'scout' });
          } else {
            const banks = progressiveRoutes && number === 2 ? 3 : 3 + Math.floor(serverMaze() * 3);
            for (const { position, low: from, high: to } of mazeBanks(mid - half + 2, mid + half - 2, low, high,
              banks, serverMaze, wideServerAisles ? 3 : 1)) {
              for (let row = from; row <= to; row++) rack(position, row, dir * Math.PI / 2);
            }
          }
        } else if (number === 1) {
          const crossAisles = [-(half - 8), 0, half - 8];
          for (const dy of [-3, 1, 5]) for (let dx = 2 - half; dx <= half - 2; dx++) {
            if (!crossAisles.some((aisle) => Math.abs(dx - aisle) <= 1)) rack(mid + dx, y + dy, dy === 1 ? Math.PI : 0);
          }
        } else {
          const banks = number >= 6 ? 4 : 3;
          const pattern = Math.floor(changes() * 3);
          const firstGap = changes() < .5 ? 1 : -1;
          for (let j = 0; j < banks; j++) {
            const col = mid - half + Math.round((2 * half * (j + 1)) / (banks + 1)) + Math.floor(changes() * 5) - 2;
            const side = firstGap * (j % 2 ? -1 : 1);
            const door = pattern === 0 ? (side < 0 ? low + 1 : high - 1)
              : pattern === 1 ? y + side * 3 : (j % 2 === 0 ? y : y + side * 4);
            const width = pattern === 0 ? 2 : 1 + Math.floor(changes() * 2);
            for (let row = low; row <= high; row++) {
              if (Math.abs(row - door) <= width || (pattern === 2 && j % 2 === 0 && row === (side < 0 ? high : low))) continue;
              rack(col, row, side * Math.PI / 2);
            }
          }
        }
      } else if (theme === 'cubicles') {
        packX = mid;
        level.packs.push(point(mid - half + 4, y));
        for (const dx of [-9, -5, 3, 7, 11]) {
          prop('bigDesk', mid + dx, y + (dx < 0 ? 5 : -5), dx < 0 ? Math.PI : 0);
        }
        prop('copier', mid + 14, y + 4, Math.PI);
      } else if (rink) {
        packX = entry + dir;
      }

      const columns = theme === 'plush' ? [[-13, -2], [-5, -2], [5, -2], [13, -2]]
        : theme === 'factory' ? [[-12, -2], [-8, 3], [8, -2], [15, 3]]
        : theme === 'cubicles' ? [[-10, 2], [-3, 4], [4, -3], [10, -2]] : [];
      for (const [dx, dy] of columns) {
        const col = mid + dx!, row = y + dy!;
        const cell = level.grid[at(vx(col), row)];
        if (!cell || cell.gallery) continue;
        cell.cover = cell.ceiling - cell.floor;
        prop('column', col, row);
      }

      const ambushes: [number, number][] = !rink && theme !== 'gray' && layout() < .32 ? [[mid + 10, y - 3]] : [];
      for (const [x, row] of ambushes) {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const p = point(x + dx, row + dy), cell = cellAt(level, p.x, p.y);
          if (cell && !cell.gallery) cell.dim = true;
        }
        const p = point(x, row);
        if (free(level, p.x, p.y) && cellAt(level, p.x, p.y)?.dim) level.spawns.push({ ...p, kind: 'gunner', ambush: true });
      }
      if (!rink && theme !== 'gray') {
        const ice = point(mid - 3, y - depth + 2);
        if (theme !== 'locker-room' && free(level, ice.x, ice.y)) level.breakables.push({ ...ice, kind: 'ice', base: floorAt(level, ice.x, ice.y), width: .96, height: 1.45, normal: 1 });
        level.spawns.push({ ...point(mid - dir * 5, y), kind: enemies[0] }, { ...point(mid + dir * 6, y + 1), kind: enemies[1] });
      }
      if (theme === 'factory' || theme === 'cubicles') {
        const side = layout() < .5 ? 1 : -1;
        // Short wings give cover at either side of the hall and leave the
        // center aisle open from entrance to exit.
        for (const dx of [-7, 7]) {
          const edge = Math.sign(dx) * side;
          const x = mid + dx;
          for (let reach = 3; reach <= 5; reach++) {
            const row = y + edge * reach, cell = level.grid[at(vx(x), row)];
            if (!cell || cell.gallery || cell.cover) continue;
            const p = point(x, row);
            if (level.spawns.some((spawn) => distance(spawn, p) < 1)
              || level.packs.some((pack) => distance(pack, p) < 1)
              || furniture.some((piece) => distance(piece, p) < .99)) continue;
            cell.cover = 2.18;
            cell.partition = true;
          }
        }
      }
      const wallX = mid + (theme === 'locker-room' ? 2 : 5);
      const wallRow = [0, 1, 2, 3, 4, 5, 6].map((step) => exterior + step * inward)
        .find((row) => {
          const atWall = point(wallX, row);
          return Boolean(cellAt(level, atWall.x, atWall.y)) && !cellAt(level, atWall.x, atWall.y - inward);
        });
      if (wallRow !== undefined && (theme === 'locker-room' || theme === 'cubicles') && layout() < .5) {
        level.spawns.push({ ...point(wallX, wallRow), kind: 'crawler', side: -inward });
      }
      if (theme !== 'gray') {
        const cocoa = point(mid + dir * (half - 3), y + 2);
        if (free(level, cocoa.x, cocoa.y)) cocoaStops.push(cocoa);
      }
      if (variedRoutes && roomDetours && ((theme === 'plush' && routes() < .82) || (theme === 'cubicles' && i > 1 && depth <= 7 && routes() < .51))) {
        const side = routes() < .5 ? -1 : 1;
        const doorX = exit - dir * 2;
        const wall = y + side * (theme === 'plush' ? depth - 4 : depth);
        const bend = y + side * (theme === 'plush' ? depth - 1 : depth + 1);
        const corridor = exit + dir * 4;
        closedExit = [exit + dir, exit + dir * 2];
        for (const x of closedExit) {
          for (let row = y - width; row <= y + width; row++) level.grid[at(vx(x), row)] = undefined;
        }
        fill(doorX - 1, Math.min(wall, bend), doorX + 1, Math.max(wall, bend), height, 'tower', finish);
        fill(Math.min(doorX, corridor), Math.min(bend, bend - side), Math.max(doorX, corridor), Math.max(bend, bend - side), height, 'tower', finish);
        fill(corridor - 1, Math.min(bend, y), corridor + 1, Math.max(bend, y), height, 'tower', finish);
        arena.exit = point(doorX, wall);
        const plaqueX = doorX - dir * 2;
        const plaqueRow = y + side * (theme === 'plush' ? depth - 2 : depth);
        sign(plaqueX, plaqueRow, 0, -side, 'ВЫХОД', 'ДАЛЬШЕ');
      }
    }
    for (const [x, side] of [[lo + int(7, 10), -1], [hi - int(7, 10), 1]] as const) {
      const edge = y + side * int(4, 6);
      if (level.sideHalls.length >= sideHallLimit) continue;
      if (closedExit?.some((col) => col === x || col === x - 1)) continue;
      if (number > 1 && !level.grid[at(vx(x), y)]) continue;
      const rows = Array.from({ length: Math.abs(edge - y) + 1 }, (_, i) => y + i * side);
      if (rows.some((row) => [x - 1, x].some((col) => {
        const cell = level.grid[at(vx(col), row)];
        const booth = level.migrationBooth;
        return cell?.gallery || (cell && isPrivateRoom(cell.finish))
          || (Math.abs(vx(col) + .5 - booth.x) <= 2 && row + .5 >= booth.y - 4 && row + .5 <= booth.y + 2);
      }))) continue;
      fill(x - 1, Math.min(y, edge), x, Math.max(y, edge), height, 'tower', finish);
      level.sideHalls.push(point(x, edge));
      prop(side > 0 ? 'crate' : 'plant', x - 1, edge);
      const rewards = (i + side + shift) % 2 === 0 ? cocoaStops : level.packs;
      rewards.push(point(x, edge));
    }

    if (i === 2) {
      fill(endX - 1, y - 3, lookoutX, y + 3, height, 'tower', 'glass');
      for (let row = y - 3; row <= y + 3; row++) {
        level.slits.set(at(vx(lookoutX + 1), row), { axis: 'x', bottom: height + .25, top: height + 2.97 });
      }
      sign(lookoutX, y + 3, 0, -1, 'ВИД НА ДВОР', 'СТАРЫЙ ОФИС ДОДО');
    }

    const supply = point(packX, y);
    if (free(level, supply.x, supply.y) && cellAt(level, supply.x, supply.y)?.finish !== 'server') level.packs.push(supply);
    if (i === 2 || i === 4) firstAidStops.push(point(endX, y));
    sign(endX + dir, y, -dir, 0, i === interiorStair ? 'ЛЕСТНИЦА' : 'ВЫХОД', i === interiorStair ? '↓ ВНИЗ' : 'ДАЛЬШЕ');
    const end = i === lanes.length - 1 ? galleryRow : lanes[i + 1]!;
    if (i === interiorStair) {
      const lastStep = end + widths[i + 1]!;
      const span = y - 1 - lastStep;
      for (let row = y - 1; row > end; row--) {
        const h = height - Math.min(7, Math.floor((y - row - 1) * 7 / span)) * .25;
        fill(endX - 1, row, endX + 1, row, h, 'stairs', 'metal');
        if (row >= y - 2) fill(endX - 2, row, endX + 2, row, h, 'stairs', 'metal');
      }
      level.portals.push(
        { ...point(endX, y - 1), y, floor: height, exit: false },
        { ...point(endX, lastStep), y: lastStep, floor: height - 1.75, exit: false, upstairs: true },
      );
      height -= 1.75;
    } else if (i === 0 && fullIceRoom) {
      addIceRoomBetweenHalls(endX, y, end, height);
    } else {
      fill(endX - 1, end, endX + 1, y - 1, height, 'tower', finish);
    }
    if (i === 1 || i === 4) {
      const id = level.gates.length, row = y - 8;
      level.gates.push({ ...point(endX, row), id, w: 1.5, d: .14, bottom: height, top: height + 3.35 });
      const kind = layout() < .55 ? 'heavy' : 'gunner';
      const guardRandom = rng(seed ^ Math.imul(number, 0x37534d) ^ Math.imul(i, 0x993bd1));
      const wide = level.corridorVariety && guardRandom() < .45
        && [-3, -2, 2, 3].every((side) => [-2, -1, 0, 1, 2, 3, 4].every((offset) =>
          !level.grid[at(vx(endX + side), row + offset)]));
      if (wide) {
        fill(endX - 2, row - 2, endX + 2, row + 4, height, 'tower', finish);
        level.gates.at(-1)!.w = 2.5;
        level.spawns.push({ ...point(endX - 1, row + 3), kind, guard: id, post: true },
          { ...point(endX + 1, row + 2), kind: number >= 5 && guardRandom() < .42 ? 'rocketeer' : 'gunner', guard: id, post: true });
      } else {
        const breed = level.corridorVariety && number >= 5 && guardRandom() < .27 ? 'rocketeer' : kind;
        level.spawns.push({ ...point(endX, row + 3), kind: breed, guard: id, post: true });
      }
      level.packs.push(point(endX, y - 1));
    }
  }

  // A lower retail gallery connects the last hall to the near wing of the parking exit.
  const finalX = xs[6]!;
  fill(finalX - 2, galleryRow - 4, serviceX + 1, galleryRow + 2, height, 'tower', 'sage', 4.17);
  fill(serviceX - 1, galleryRow, serviceX + 1, approachY - 1, height, 'tower', 'navy');
  for (const offset of [13, 32, 60]) {
    if ((offset === 32 && number >= 3) || (offset === 60 && number >= 4)) continue;
    shopAt(finalX + offset, galleryRow - 5, height, galleryRow - 4);
  }
  paintingWalls.push(
    [7, 10, 14, 17].map((offset) => point(finalX + offset, galleryRow + 2)),
    [47, 49, 51, 53, 55, 57].map((offset) => point(finalX + offset, galleryRow + 2)),
  );
  for (const offset of [9, 25, 52, 68]) {
    const x = finalX + offset;
    if (x < serviceX - 4) prop('plant', x, galleryRow - 3);
  }
  let garden: Parameters<typeof partitionGarden>[1] | undefined;
  if (variedRoutes && roomDetours && routes() < .56) {
    const gardenX = finalX + 19;
    const top = galleryRow - 4, bottom = galleryRow + (furnishedRooms ? 5 : 2);
    fill(gardenX - 4, top, gardenX + 4, bottom, height, 'tower', 'hedge', 4.35);
    if (furnishedRooms) garden = { left: Math.min(vx(gardenX - 4), vx(gardenX + 4)),
      right: Math.max(vx(gardenX - 4), vx(gardenX + 4)) + 1, top, bottom: bottom + 1, floor: height };
    for (const dx of [-3, 0, 3]) {
      prop('plant', gardenX + dx, galleryRow - 3);
      prop('plant', gardenX + dx, galleryRow + 1);
    }
    if (!furnishedRooms) sign(gardenX, galleryRow + 2, 0, -1, 'ЗИМНИЙ САД', 'ПРОХОД К ВЫХОДУ', 2.4);
  }
  const branchShape = rng(seed ^ 0x437ac0);
  const spareRooms = [23, 50, 70].filter((offset) => finalX + offset + 4 < serviceX);
  const secretSlot = branchShape() < .65 ? number >= 4 ? 0 : Math.floor(branchShape() * 2) : -1;
  for (const [index, offset] of spareRooms.entries()) {
    if (!roomDetours && level.sideHalls.length >= sideHallLimit) break;
    if (offset === 50 && number >= 4) continue;
    if (index > 1 && branchShape() < .42) continue;
    const x = finalX + offset;
    // The first side corridor meets the north wall of the winter garden.
    if (reachableSecrets && garden && index === 0) garden.passageX = point(x - .5, galleryRow - 4).x;
    const end = 6 + Math.floor(branchShape() * 2);
    const finish = (['plush', 'navy', 'pink', 'brick'] as const)[Math.floor(branchShape() * 4)]!;
    const roomLeft = x - (index === 0 ? 4 : 5), roomRight = x + (index === 0 ? 0 : 3);
    if (index === secretSlot) {
      // Unmarked dogleg off the shops. The only connection is back into
      // the gallery, so the garden can never become a route to the exit.
      fill(x - 1, 9, x, galleryRow - 4, height, 'tower', 'sage');
      fill(roomLeft + 1, 8, x, 9, height, 'tower', 'sage');
      fill(roomLeft + 1, 7, roomLeft + 2, 7, height, 'tower', 'sage');
      fill(roomLeft, 2, roomRight, 6, height, 'tower', 'hedge', 3.75);
      for (let row = 2; row <= 6; row++) for (let col = roomLeft; col <= roomRight; col++) {
        level.grid[at(vx(col), row)]!.secret = true;
      }
      const garden = point(roomLeft + 2, 4);
      level.secretGarden = garden;
      level.sideHalls.push(garden);
      cocoaStops.push(garden);
      for (const col of [roomLeft, roomRight]) for (const row of [2, 4, 6]) prop('plant', col, row);
      sign(roomLeft + 2, 2, 0, 1, 'СЕКРЕТНЫЙ САД', 'ПОЛИВАТЬ ПО ПЯТНИЦАМ');
      level.caches.push(point(roomLeft + 2, 3));
      continue;
    }
    fill(x - 1, end + 1, x, galleryRow - 4, height, 'tower', 'sage');
    fill(roomLeft, 2, roomRight, end, height, 'tower', finish, 4.1);
    const corner = point(x - 1, end - 1);
    level.sideHalls.push(corner);
    (index % 2 ? cocoaStops : level.packs).push(corner);
    const roomProp = finish === 'plush' ? 'bench' : finish === 'navy' ? 'cabinet' : finish === 'pink' ? 'sculpture' : 'crate';
    for (const row of [2, 4, 6]) prop(roomProp, roomLeft, row);
    if (number > 1) level.spawns.push({ ...point(x - 1, 3), kind: index % 2 ? 'roller' : 'gunner', post: true, ambush: true });
    if (branchShape() < .7) level.caches.push(point(roomLeft + 2, 3));
  }
  if (number >= 3) marketAt(finalX + 31, galleryRow - 1, height, groceryFirst ? 'tobacco' : 'grocery', true);
  if (number >= 4 && !level.corridorVariety) {
    const count = progressiveRoutes ? Math.min(4, number - 2) : 4;
    const near = finalX + 41, far = near + count * 4 - 1, row = galleryRow - 1;
    fill(near, galleryRow - 4, far, galleryRow + 2, height - 2.05, 'tower', 'sludge', 6.22);
    const entry = point(near - 1, row), exit = point(far + 1, row);
    const offsets = mazeEncounters ? [1, 5.12, 9.24, 13.36] : [1, 5, 9, 13];
    const platforms = offsets.slice(0, count).map((offset, i): MovingPlatform => {
      const axis = i % 2 ? 'z' : 'y';
      return { ...point(near + offset, row), w: mazeEncounters ? 1.13 : 1.24, d: 1.36, top: height + .05, bottom: height - .28,
        axis, amplitude: axis === 'z' ? .43 : .76 + Math.min(5, number - 4) * .045,
        phase: changes() * Math.PI * 2, speed: .92 + changes() * .3 };
    });
    level.platformRoom = { entry, exit, platforms };
    sign(near - 2, galleryRow + 2, 0, -1, 'ОСТОРОЖНО', 'ПРЫГАЙ ПО ПЛАТФОРМАМ', 2.25);
  } else if (number > 1 && number < 4) {
    stream(finalX + 43, galleryRow - 1, 3);
  } else if (number === 1) {
    // The first mission still introduces the bridge at street level.
    for (let x = finalX + 42; x < finalX + 46; x++) for (let y = galleryRow - 4; y <= galleryRow + 2; y++) {
      const cell = level.grid[at(vx(x), y)]!;
      cell.river = Math.abs(y - (galleryRow - 1)) <= 1 ? 'bridge' : 'water';
      if (cell.river === 'water') cell.floor -= .94;
    }
  }
  // The ramp meets the parking deck at ground level with no shared side openings next to the building.
  fill(outsideX + 7, door + 1, right + 38, overlookY + 6, 0, 'street', 'concrete');
  for (let step = 0; step <= 7; step++) {
    const row = approachY + step;
    fill(serviceX - 1, row, serviceX + 1, row, height - step * .25, 'street', 'metal');
  }
  fill(serviceX - 1, approachY + 7, outsideX + 7, overlookY + 6, 0, 'street', 'concrete');
  const officeBlock = (x1: number, y1: number, x2: number, y2: number, height: number) => {
    level.parkingBuildings.push({ ...point((x1 + x2) / 2, (y1 + y2) / 2), width: x2 - x1 + 1, depth: y2 - y1 + 1, height });
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) {
      const index = at(vx(x), y);
      if (level.grid[index]?.sector === 'street') level.grid[index] = undefined;
    }
  };
  officeBlock(right + 10, door + 1, right + 13, overlookY - 4, 16);
  officeBlock(right + 14, overlookY - 6, right + 18, overlookY - 4, 16);
  officeBlock(right + 33, overlookY - 13, right + 38, overlookY - 10, 19);
  officeBlock(right + 39, door - 2, right + 41, overlookY - 1, 19);
  officeBlock(right + 15, overlookY + 7, right + 31, overlookY + 9, 23);
  officeBlock(right + 32, overlookY + 7, right + 38, overlookY + 9, 18);
  // The bridge and the final paved approach align with the office entrance.
  const bridgeRow = door + 6;
  fill(doorX - 2, door + 1, doorX + 2, bridgeRow + CROSSING_LENGTH + 2, 0, 'street', 'metal');
  for (let y = bridgeRow; y < bridgeRow + CROSSING_LENGTH; y++) {
    for (let x = outsideX + 7; x <= right + 38; x++) {
      const cell = level.grid[at(vx(x), y)];
      if (cell?.sector !== 'street') continue;
      if (Math.abs(x - doorX) <= 2) {
        cell.river = 'bridge';
        cell.bridgeRow = bridgeRow;
      } else {
        cell.river = 'water';
        cell.floor = -.94;
      }
    }
  }
  sign(doorX + 3, bridgeRow + CROSSING_LENGTH + 2, -1, 0, 'МОСТ', 'К ОФИСУ ДОДО');
  fill(doorX - 1, door, doorX + 1, door, 0, 'dodo', 'orange');
  fill(doorX - 5, houseY, doorX + 5, door - 1, 0, 'dodo', 'orange');
  sign(doorX, houseY, 0, 1, 'ДОДО', 'СТАРЫЙ ОФИС / ТЫ ДОМА');
  level.portals.push({ ...point(serviceX, approachY), y: approachY, floor: height, exit: true });
  level.packs.push(point(finalX + 24, galleryRow), point(serviceX, approachY - 10), point(doorX, bridgeRow + CROSSING_LENGTH + 1));
  cocoaStops.push(level.platformRoom?.exit ?? point(finalX + 55, galleryRow), point(serviceX, approachY + 8), point(doorX - 4, door + 3));
  level.spawns.push(
    { ...point(serviceX, 24), kind: 'rush' },
    { ...point(serviceX, approachY - 3), kind: 'roller' },
    { ...point(right + 32, overlookY - 4), kind: 'flyer' },
    { ...point(doorX + 3, door + 1), kind: 'heavy' },
  );
  for (const x of [outsideX + 9, right + 37]) {
    prop('tree', x, door + 5);
    prop('lamp', x, overlookY - 3);
  }
  for (const [side, angle] of [[-1, 0], [1, Math.PI]] as const) {
    const x = doorX + side * 4;
    prop('desk', x, houseY + 3, angle);
    prop('desk', x, houseY + 6, angle);
    prop('partition', x, houseY + 4);
    prop('partition', x, houseY + 1);
    prop('partition', doorX + side * 3, houseY + 2, Math.PI / 2);
    prop('partition', doorX + side * 3, houseY + 5, Math.PI / 2);
  }
  for (const [x, y, turn] of [
    [right + 18, overlookY + 4, true], [right + 27, overlookY + 4, true],
    [right + 35, overlookY + 2, false], [right + 36, overlookY - 3, true],
    [right + 32, overlookY - 3, true], [right + 20, overlookY + 1, false],
    [right + 30, door + 1, true], [right + 35, door + 1, true],
  ] as const) prop('car', x, y, turn ? Math.PI / 2 : 0);
  for (const [x, y] of [[right + 37, overlookY - 7], [right + 16, door + 3], [right + 34, overlookY + 4]] as const) {
    prop('lamp', x, y);
  }

  if (revisedStart) {
    const hallSite = (segment: number) => ({
      corridor: xs[segment + 1]!, lower: lanes[segment + 1] ?? galleryRow, upper: lanes[segment]!,
      outward: Math.sign(xs[segment + 1]! - xs[segment]!),
    });
    const parkingSite = { corridor: serviceX, lower: galleryRow + 12,
      upper: Math.min(approachY - 4, galleryRow + 48), outward: 1 };
    const findSite = (sites: readonly ReturnType<typeof hallSite>[], span: number, depth: number, entrances: readonly number[]) => {
      for (const { corridor, lower, upper, outward } of sites) {
        for (const side of [outward, -outward]) {
          const near = corridor + 2 * side, far = near + (span - 1) * side;
          const min = Math.min(near, far + side), max = Math.max(near, far + side);
          if (min < 1 || max >= SIZE - 1) continue;
          for (let top = lower + 1; top + depth < upper; top++) {
            const bottom = top + depth - 1;
            const doorCells = entrances.flatMap((offset) => [-1, 0, 1].map((delta) =>
              level.grid[at(vx(corridor + side), top + offset + delta)]));
            const floor = doorCells[0]?.floor;
            if (floor === undefined || !doorCells.every((cell) =>
              cell?.sector === 'tower' && cell.floor === floor && !cell.cover && !cell.river && !isPrivateRoom(cell.finish))) continue;
            const occupied = Array.from({ length: depth + 2 }, (_, row) => top + row - 1).some((row) =>
              Array.from({ length: max - min + 1 }, (_, col) => at(vx(min + col), row))
                .some((key) => level.grid[key] || level.slits.has(key)));
            if (!occupied) return { near, far, top, bottom, floor };
          }
        }
      }
    };
    if (hasGarage) {
      const site = findSite([hallSite(4), hallSite(5)], 10, 8, [4]);
      if (site) garageAt(site.near, site.far, site.top, site.bottom, site.floor);
    }
    if (hasAquarium) {
      const site = findSite([parkingSite], aquariumWidth, 18, [2, 15]);
      if (site) {
        aquariumAt(site.near, site.far, site.top, site.bottom, site.floor);
        // Keep both door approaches dead level, with the old hall interrupted between them.
        if (throughAquarium) for (let y = site.top + 6; y <= site.top + 11; y++) {
          for (let x = serviceX - 1; x <= serviceX + 1; x++) {
            const key = at(vx(x), y);
            const cell = level.grid[key];
            if (cell?.sector !== 'tower' || cell.floor !== site.floor) continue;
            closedAquariumBypass.set(key, cell);
            level.grid[key] = undefined;
          }
        }
      }
    }
  }

  for (const arena of level.arenas) {
    if (isPrivateRoom(arena.color)) continue;
    const row = Math.floor(arena.y);
    const col = Math.floor(arena.x);
    for (const dir of [-1, 1]) {
      let made = false;
      for (const offset of [0, -4, 4, -8, 8]) {
        const x = col + offset;
        let edge = row;
        while (level.grid[at(x, edge + dir)]?.sector === 'tower' && Math.abs(edge - row) < 10) edge += dir;
        const here = level.grid[at(x, edge)];
        if (!here || isPrivateRoom(here.finish) || here.partition) continue;
        for (let gap = 1; gap <= 6; gap++) {
          const other = level.grid[at(x, edge + dir * (gap + 1))];
          if (!other) continue;
          if (other.sector !== 'tower' || isPrivateRoom(other.finish) || other.partition) break;
          const openings = Array.from({ length: gap }, (_, index) => at(x, edge + dir * (index + 1)));
          if (openings.some((key) => level.grid[key] || level.slits.has(key))) break;
          const bottom = Math.max(here.floor, other.floor) + .43;
          const top = Math.min(here.ceiling, other.ceiling, bottom + 2.12) - .10;
          if (top - bottom < 1.24) break;
          for (const key of openings) level.slits.set(key, { axis: 'y', bottom, top });
          made = true;
          break;
        }
        if (made) break;
      }
    }
  }

  if (!shopPassages) glazeOpenings(level);

  const rinkArena = level.arenas.find(({ theme }) => theme === 'rink');
  if (rinkArena && ice) {
    if (iceRoom && ice.layout === 'bridge') buildBridgeArena(level, rinkArena, iceRoom, addSolid, ice);
    else buildRinkArena(level, rinkArena, addSolid, ice, iceRoom);
  }
  firstAidStops.push(level.exit);
  level.stepsToGoal = flowField(level);
  level.chalk = chalkRoute(level);
  const reachableCache = ({ x, y }: Point) => free(level, x, y) && level.stepsToGoal[at(Math.floor(x), Math.floor(y))]! > 0;
  if (!reachableSecrets) level.caches = level.caches.filter(reachableCache);
  const chalk = new Set(level.chalk.map((p) => at(Math.floor(p.x), Math.floor(p.y))));
  for (const stop of firstAidStops) {
    const closest = level.chalk.reduce((a, b) => distance(a, stop) <= distance(b, stop) ? a : b);
    if (!cocoaStops.some((heal) => distance(heal, closest) < 1.5)) cocoaStops.push(closest);
  }
  const protectedSpots = [...alternateApproaches, ...level.spawns, ...level.packs, introCocoa, ...cocoaStops, ...level.arenas.flatMap((arena) => [arena, ...arena.upper])];
  for (const arena of level.arenas) {
    for (let i = 1; i < arena.upper.length; i++) {
      const a = arena.upper[i - 1]!, b = arena.upper[i]!;
      protectedSpots.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
    for (const [landing, gate] of [[arena.upper[0], arena.entry], [arena.upper.at(-1), arena.exit]] as const) {
      if (!landing) continue;
      for (let y = Math.min(landing.y, gate.y); y <= Math.max(landing.y, gate.y); y += .5) protectedSpots.push({ x: landing.x, y });
    }
  }
  const protects = (solid: { x: number; y: number; w: number; d: number }, p: Point) =>
    Math.abs(solid.x - p.x) < solid.w + PLAYER_RADIUS + .015 && Math.abs(solid.y - p.y) < solid.d + PLAYER_RADIUS + .015;
  for (let index = 0; index < level.grid.length; index++) {
    const bridge = level.grid[index];
    if (bridge?.river !== 'bridge' || (wading && bridge.bridgeRow === undefined)) continue;
    const x = index % SIZE, y = Math.floor(index / SIZE);
    for (const [dx, dy] of DIRECTIONS) {
      if (level.grid[at(x + dx, y + dy)]?.river !== 'water') continue;
      addSolid({
        x: x + .5 + dx * BRIDGE_RAIL_OFFSET, y: y + .5 + dy * BRIDGE_RAIL_OFFSET,
        w: dx ? .09 : .78, d: dy ? .09 : .78,
        bottom: bridge.floor - 1.03, top: bridge.floor + BRIDGE_RAIL_COLLISION_HEIGHT,
      });
    }
  }
  level.breakables = level.breakables.filter((item) => item.kind !== 'ice'
    || ![...level.chalk, ...protectedSpots].some((p) => protects({ ...item, w: .50, d: .35 }, p)));
  for (const shop of level.shops) {
    const base = floorAt(level, shop.x, shop.y) + .065;
    const sin = Math.round(Math.sin(shop.facing)), cos = Math.round(Math.cos(shop.facing));
    const opening = shop.kind === 'drinkit' ? 1.8 : 3.8;
    const width = (shop.width - opening) / 2 - .14;
    for (const side of [-1, 1]) {
      const along = side * (opening + width) / 2;
      if (shop.fitted) {
        const post = side * (shop.width / 2 - .09);
        const threshold = floorAt(level, shop.x, shop.y);
        addSolid({ x: shop.x + post * cos, y: shop.y - post * sin,
          w: sin ? .17 : .18, d: sin ? .18 : .17, bottom: threshold, top: threshold + 2.88, blocksShots: true });
        addSolid({ x: shop.x + along * cos, y: shop.y - along * sin,
          w: sin ? .16 : width / 2 + .09, d: sin ? width / 2 + .09 : .16,
          bottom: threshold, top: base + .035, blocksShots: true });
      }
      level.breakables.push({
        x: shop.x + along * cos + sin * .047, y: shop.y - along * sin + cos * .047,
        kind: 'window', storefront: true, axis: sin ? 'x' : 'y', normal: sin || cos, base, width, height: 2.64,
      });
    }
  }
  level.breakables.forEach((item, breakable) => {
    const size = item.kind === 'ice' ? { w: .46, d: .32 }
      : item.kind === 'ice-block' ? { w: item.width / 2, d: item.width / 2 }
      : item.kind === 'tank' ? { w: item.width / 2, d: TANK_DEPTH / 2 }
      : item.storefront ? item.axis === 'x' ? { w: .062, d: item.width / 2 } : { w: item.width / 2, d: .062 } : null;
    if (size) addSolid({ ...item, ...size, bottom: item.base, top: item.base + item.height, breakable });
  });
  const booth = level.migrationBooth;
  addSolid({ x: booth.x, y: booth.y - .16, w: 1.99, d: .39, bottom: booth.z, top: booth.z + 1.05 });
  for (const arena of level.arenas) {
    if (arena.catwalk) {
      const deck = arena.catwalk;
      addSolid(deck);
      for (const side of [-1, 1]) {
        addSolid({ x: deck.x, y: deck.y + side * (deck.d - .06), w: deck.w, d: .055, bottom: deck.top, top: deck.top + .96 });
      }
    }
    arena.rail.forEach((post, i) => {
      const next = arena.rail[i + 1];
      addSolid({ ...post, w: .038, d: .044, bottom: post.z, top: post.z + .89 });
      if (!next) return;
      for (const t of [.25, .50, .75]) {
        const z = post.z + (next.z - post.z) * t;
        addSolid({ x: post.x + (next.x - post.x) * t, y: post.y + (next.y - post.y) * t,
          w: .13, d: .052, bottom: z + .80, top: z + .90 });
      }
    });
  }
  const occupied: (Prop & { w: number; d: number })[] = [];
  function placeProp(p: Prop) {
    const cell = cellAt(level, p.x, p.y);
    if (!cell || cell.gallery || cell.sector === 'stairs' || cell.finish === 'sludge' || cell.finish === 'grocery' || cell.finish === 'tobacco') return false;
    if (cell.finish === 'server' && p.kind !== 'rack') return false;
    if ((cell.finish === 'locker' || cell.finish === 'coatroom') && p.kind !== 'locker' && p.kind !== 'bench') return false;
    if (cell.finish === 'shower' && p.kind !== 'shower') return false;
    const [width, depth] = PROP_SIZE[p.kind];
    const turn = Math.abs(Math.sin(p.facing)) > .9;
    const w = (turn ? depth : width) / 2 - .012, d = (turn ? width : depth) / 2 - .012;
    let fits = true;
    for (let row = Math.floor(p.y - d); row <= Math.floor(p.y + d); row++) {
      for (let col = Math.floor(p.x - w); col <= Math.floor(p.x + w); col++) {
        const nearby = cellAt(level, col, row);
        if (!nearby || nearby.floor !== cell.floor || nearby.sector !== cell.sector || nearby.gallery || nearby.river
          || (isPrivateRoom(nearby.finish) && nearby.finish !== cell.finish)
          || (nearby.cover && p.kind !== 'rack' && p.kind !== 'column') || (p.kind !== 'car' && chalk.has(at(col, row)))) fits = false;
      }
    }
    const height = PROP_HEIGHT[p.kind];
    if (height && protectedSpots.some((spot) => protects({ ...p, w, d }, spot))) return false;
    if (!fits || occupied.some((o) => {
      const joinedScreens = p.kind === 'partition' && o.kind === 'partition' && Math.abs(Math.sin(p.facing - o.facing)) > .9;
      return !joinedScreens && Math.abs(o.x - p.x) < o.w + w && Math.abs(o.y - p.y) < o.d + d;
    })) return false;
    occupied.push({ ...p, w, d });
    if (p.kind === 'crate' || p.kind === 'desk' || p.kind === 'bigDesk') {
      const crate = p.kind === 'crate', large = p.kind === 'bigDesk';
      p.breakable = level.breakables.length;
      level.breakables.push({ ...p, kind: crate ? 'crate' : 'monitor', base: cell.floor + (crate ? 0 : .8),
        width: crate ? .76 : large ? .78 : .48, height: crate ? .94 : large ? .56 : .35, normal: p.facing === 0 ? 1 : -1 });
    }
    if (height) addSolid({ ...p, w, d, bottom: cell.floor, top: cell.floor + height, breakable: p.kind === 'crate' ? p.breakable : undefined });
    level.props.push(p);
    return true;
  }
  const sculptureHalls = level.arenas.filter(({ color }) => color === 'rink' || !isPrivateRoom(color));
  const sculptures = [['rhino', -4, Math.PI / 2], ['sculpture', 8, 0], ['fountain', 0, 0]] as const;
  for (const [index, [kind, offset, facing]] of sculptures.entries()) {
    const hall = sculptureHalls[(shift + index) % sculptureHalls.length]!;
    if (hall.theme === 'rink') continue;
    const positions = [-4, 4, -5, 5, -3, 3, -6, 6, -2, 2, -1, 1, 0].flatMap((dy) =>
      [0, -2, 2, -4, 4, -7, 7, -10, 10, -13, 13].map((dx) => ({
        x: hall.x + (offset + dx) * inward, y: hall.y + dy, kind, facing,
      })));
    const nearDoor = [3, 5, 7].flatMap((dx) => [-1, 1].map((dy) => ({
      x: hall.entry.x - Math.sign(hall.exit.x - hall.entry.x) * dx,
      y: hall.entry.y + dy, kind, facing,
    })));
    (kind === 'fountain' ? positions : [...nearDoor, ...positions]).some(placeProp);
  }
  for (const p of furniture) placeProp(p);
  for (const market of level.markets) for (const fixture of market.fixtures) {
    addSolid(fitted ? { ...fixture, blocksShots: true } : fixture);
  }
  for (const shop of level.shops) {
    const h = floorAt(level, shop.x, shop.y);
    const sin = Math.sin(shop.facing), cos = Math.cos(shop.facing);
    const fixture = (along: number, depth: number, width: number, span: number, height: number) => {
      addSolid({ x: shop.x + along * cos - depth * sin, y: shop.y - along * sin - depth * cos,
        w: (Math.abs(cos) * width + Math.abs(sin) * span) / 2, d: (Math.abs(sin) * width + Math.abs(cos) * span) / 2,
        bottom: h, top: h + height, ...(shop.fitted ? { blocksShots: true } : {}) });
    };
    if (shop.fitted) {
      for (const [, along, depth, width, span, top] of shopFixtures(shop.kind, shop.expanded)) {
        fixture(along, depth, width, span, top);
      }
      continue;
    }
    if (shop.depth) fixture(-2.65, shop.depth - 1, 1.38, .62, .73);
    if (shop.kind === 'drinkit') fixture(0, 2.36, 3.65, .72, 1.03);
    else if (shop.kind === 'dumplings') {
      fixture(0, 2.62, 6.42, .72, 1.13);
      for (const along of [-2.28, 0, 2.28]) fixture(along, 1.48, 1.54, .90, .82);
    } else {
      for (const along of [-2.42, 0, 2.42]) fixture(along, 2.70, 1.94, .46, 2.15);
      fixture(-1.42, 1.18, 1.62, .57, .85);
    }
  }
  const introCup = { x: introCocoa.x + inward * .78, y: introCocoa.y };
  level.heals.push({ ...introCocoa, cup: { ...introCup, z: floorAt(level, introCup.x, introCup.y) + 1.07 } });
  for (const p of cocoaStops) {
    if (level.heals.some((item) => item.x === p.x && item.y === p.y)) continue;
    level.heals.push({ ...p, cup: { ...p, z: floorAt(level, p.x, p.y) + 1.07 } });
  }
  const paintings = [...PAINTING_ART];
  for (const anchors of paintingWalls) {
    const walls = anchors.filter(({ x, y }) => {
      const finish = cellAt(level, x, y)?.finish;
      return finish !== undefined && finish !== 'grocery' && finish !== 'tobacco' && finish !== 'sludge' && [-1.5, -.5, .5, 1.5].every((dx) =>
        cellAt(level, x + dx, y)?.finish === finish && !cellAt(level, x + dx, y + 1));
    });
    if (!walls.length) continue;
    const wall = walls[Math.floor(galleryDecor() * walls.length)]!;
    const [art] = paintings.splice(Math.floor(galleryDecor() * paintings.length), 1);
    const cell = cellAt(level, wall.x, wall.y)!;
    level.paintings.push({
      x: wall.x, y: wall.y + .443, z: (cell.floor + cell.ceiling) / 2, art: art!, height: (cell.ceiling - cell.floor) * .84,
    });
  }
  if (fitted) {
    addCoatRacks();
    for (const spawn of level.spawns) {
      if (!spawn.visitor || free(level, spawn.x, spawn.y, .24)) continue;
      const room = cellAt(level, spawn.x, spawn.y);
      let nearest: Point | undefined;
      let distance = Infinity;
      for (let dx = -2; dx <= 2; dx += .5) for (let dy = -2; dy <= 2; dy += .5) {
        const x = spawn.x + dx, y = spawn.y + dy, d = dx * dx + dy * dy;
        const cell = cellAt(level, x, y);
        if (d >= distance || cell?.finish !== room?.finish || cell?.floor !== room?.floor || !free(level, x, y, .28)) continue;
        nearest = { x, y };
        distance = d;
      }
      if (nearest) Object.assign(spawn, nearest);
    }
  }
  if (shopPassages) {
    if (roomDetours) connectShopToRearRoom(level, wading ? 1 : 2);
    glazeOpenings(level);
  }
  if (furnishedRooms) addShopRearWalls(level, addSolid, revisedStart, enclosedShops);
  if (level.coatroomWall) addRoomWall(level.coatroomWall, addSolid);
  if (garden) partitionGarden(level, garden, addSolid);
  for (const wall of level.serverWalls ?? []) addRoomWall(wall, addSolid);
  if (level.aquarium) {
    for (const wall of level.aquarium.walls) addRoomWall(wall, addSolid);
    for (const fall of level.aquarium.waterfalls) addSolid({ ...fall, w: fall.width / 2, d: .60, bottom: fall.z,
      top: fall.z + .42 });
    const bed = level.aquarium.flowerBed;
    addSolid({ ...bed, w: 1.52, d: .64, bottom: bed.z, top: bed.z + .44 });
  }
  if (level.garage) {
    const { x, y, z, direction } = level.garage;
    addRoomWall({ x: x - 5 * direction, y, z, width: 8, height: GARAGE_HEIGHT, facing: direction * Math.PI / 2,
      doors: [{ offset: -.5 * direction, width: 3 }] }, addSolid);
    const fixtures = [
      ...Object.values(GARAGE_FIXTURES),
      ...GARAGE_DESKS.flatMap((desk) => [
        { x: desk - .10, y: 2.30, width: .8, depth: 1.40, height: 1.83 },
        { x: desk + .78, y: 2.30, width: .44, depth: .44, height: .71 },
      ]),
      ...GARAGE_BAGS.map((bag) => ({ ...bag, width: .9, depth: .9, height: .62 })),
      { x: -4.22, y: -3.4, width: 1.20, depth: .80, height: 2.20 },
    ];
    for (const fixture of fixtures) addSolid({ x: x + fixture.x * direction, y: y - fixture.y,
      w: fixture.width / 2, d: fixture.depth / 2, bottom: z, top: z + fixture.height, blocksShots: true });
  }
  if (busyVisitors) placeBusyVisitors(level);
  if (expandedShops) {
    const prank = rng(seed ^ Math.imul(number, 0x7d66289));
    const shop = level.shops[Math.floor(prank() * level.shops.length)];
    if (shop && prank() < .78) {
      const spot = { x: shop.x - 5.3 * Math.sin(shop.facing), y: shop.y - 5.3 * Math.cos(shop.facing) };
      if (free(level, spot.x, spot.y, .35)) level.spawns.push({ ...spot, kind: 'roller', prank: true });
    }
  }
  if (furnishedRooms) level.spawns.push({ x: booth.x + SYSADMIN_SEAT.x, y: booth.y + SYSADMIN_SEAT.y,
    kind: 'flyer', visitor: 'coffee', deskAdmin: true });
  level.stepsToGoal = flowField(level);
  if (level.aquarium && closedAquariumBypass.size) {
    const start = at(Math.floor(level.start.x), Math.floor(level.start.y));
    if (level.stepsToGoal[start]! >= 0 && flowField(level, 'aquarium')[start]! < 0) {
      level.aquarium.through = true;
    } else {
      for (const [key, cell] of closedAquariumBypass) level.grid[key] = cell;
      level.stepsToGoal = flowField(level);
    }
  }
  level.chalk = chalkRoute(level);
  if (reachableSecrets) level.caches = level.caches.filter(reachableCache);
  if (furnishedRooms && mazeEncounters && !directOpening) addMazeEncounters(level);
  if (level.garage?.guests) {
    const room = level.garage;
    for (const [garageGuest, { x, y }] of GARAGE_CAST.entries()) {
      level.spawns.push({ x: room.x + x * room.direction, y: room.y - y, kind: 'flyer', visitor: 'shopper', garageGuest });
    }
  }
  if (ice?.iceArenaDetails && number >= (ice.mixedCombat ? 2 : 5)) {
    if (number >= (ice.kamikazeEnemies ? 5 : 3)) {
      const gunners = level.spawns.filter((spawn) => spawn.kind === 'gunner' && !spawn.guard && !spawn.visitor && !spawn.iceShooter);
      const guard = gunners[0];
      if (guard) {
        guard.kind = 'rocketeer';
        if (ice.featuredRooms && rng(seed ^ Math.imul(number, 0x0511f5))() < .55) {
          const second = gunners.find((spawn) => distance(spawn, guard) >= 30);
          if (second) second.kind = 'rocketeer';
        }
      }
    }
    for (const arena of level.arenas) {
      const spot = [-2.5, 2.5, -3.5, 3.5].map((dy) => ({ x: (arena.entry.x + arena.x) / 2, y: arena.entry.y + dy }))
        .find((point) => free(level, point.x, point.y, .56) && level.spawns.every((spawn) => distance(spawn, point) > 2.1));
      if (spot) addBarrel(level, spot, addSolid);
    }
    if (level.breakables.some(({ kind }) => kind === 'barrel')) refreshRinkRoute(level);
  }
  if (ice?.kamikazeEnemies && number >= 5) {
    const runners = level.spawns.filter((spawn) => spawn.kind === 'rush' && !spawn.guard && !spawn.first && !spawn.ambush);
    const [runner, second] = runners;
    if (runner) {
      runner.kind = 'kamikaze';
      if (ice.kamikazeAmbushes) placeKamikazeInRoom(level, runner);
    }
    if (ice.featuredRooms && second && rng(seed ^ Math.imul(number, 0x197c93))() < .42 && placeKamikazeInRoom(level, second)) {
      second.kind = 'kamikaze';
    }
  }
  if (level.corridorVariety) {
    addCorridorVariety(level, addSolid);
    if (level.iceRink) addIceEncounters(level, level.iceRink, addSolid);
    refreshRinkRoute(level);
  }
  return level;
}
