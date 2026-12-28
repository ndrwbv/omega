import { hangOnWall, hangTelevision, type WallHanging } from './wall-hangings';
import { apartmentTelevisions } from './television-layout';
import { addIceTiles, at, cellAt, indexSolid, rng, SIZE, type Cell, type FixtureState, type IceRink, type Level, type Point, type Vec } from './level';

export type ApartmentTheme = 'pink' | 'green' | 'black' | 'brown' | 'blue' | 'violet';
export type ApartmentLayout = 'dining' | 'study' | 'lounge' | 'aquarium' | 'greenhouse' | 'rotating' | 'rink' | 'server' | 'wheel' | 'sofa' | 'shower' | 'holiday' | 'televisions' | 'dynasty' | 'supply';
export type ApartmentResident = Vec & {
  across: number; along: number; side: number; hp: number; facing?: number; lastBlast?: number; hitAt?: number; diedAt?: number;
};
export const APARTMENT_PALETTES: Record<ApartmentTheme, { wall: number; floor: number; ceiling: number; trim: number; fabric: number }> = {
  pink: { wall: 0xbb6486, floor: 0x7d463f, ceiling: 0xd5a7a5, trim: 0x62394b, fabric: 0xc24659 },
  green: { wall: 0x7d9853, floor: 0x62663a, ceiling: 0xbebc87, trim: 0x4a5835, fabric: 0xa57939 },
  black: { wall: 0x3e4452, floor: 0x4e3e3a, ceiling: 0x727078, trim: 0x242630, fabric: 0x9a654c },
  blue: { wall: 0x426e88, floor: 0x375369, ceiling: 0x9ac4c8, trim: 0x294457, fabric: 0x539f99 },
  violet: { wall: 0x735b94, floor: 0x4a3c69, ceiling: 0xba9ecc, trim: 0x453359, fabric: 0xba6379 },
  brown: { wall: 0xa48259, floor: 0x735038, ceiling: 0xc9ae87, trim: 0x58402f, fabric: 0x985e42 },
};

export type BreachApartment = {
  center: Vec; forward: Point; width: number; depth: number; height: number; theme: ApartmentTheme; seed: number;
  layout: ApartmentLayout; shape: number; asymmetry: number; tableAcross: number; tableAlong: number;
  lootPlaced?: true;
  sideEntry?: true;
  sofaAlong?: number;
  televisions?: WallHanging[];
  rink?: IceRink;
  racks: { across: number; along: number; fixture: FixtureState }[];
  table: FixtureState; cabinet: FixtureState; tank: FixtureState; residents: ApartmentResident[]; ambush?: Vec; pictures: { family: boolean; hanging: WallHanging }[];
};
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function rotatingRoomRadius(room: BreachApartment) {
  return Math.min(room.width / 2 - .16, room.height / 2 - .037);
}

export function apartmentPoint(room: BreachApartment, across: number, along: number): Point {
  const { center, forward } = room;
  return { x: center.x + forward.y * across + forward.x * along, y: center.y - forward.x * across + forward.y * along };
}

export const dynastyTableWidth = (room: BreachApartment) => Math.min(2.52, room.width - 1.6);

function addResident(level: Level, room: BreachApartment, across: number, along: number, side: number, facing?: number) {
  const resident = { ...apartmentPoint(room, across, along), z: room.center.z, across, along, side, hp: 2, facing };
  room.residents.push(resident);
  indexSolid(level, { x: resident.x, y: resident.y, w: .39, d: .39, bottom: resident.z + .18, top: resident.z + 1.63, resident });
}

function fitBreachRink(level: Level, entrance: Vec, forward: Point, salt: number, seed: number) {
  if (level.iceRink) return;
  const span = 36;
  for (const shift of [0, -6, 6, -11, 11]) for (const neck of [3, 5]) {
    const width = span + 5, depth = span + 6 + neck;
    const step = (depth + 1) / 2;
    const center = { x: entrance.x + forward.x * step + forward.y * shift,
      y: entrance.y + forward.y * step - forward.x * shift, z: entrance.z };
    const room: BreachApartment = { center, forward, width, depth, height: 11.6, theme: 'blue', seed, layout: 'rink',
      shape: 0, asymmetry: 1, tableAcross: 0, tableAlong: 0, table: { kind: 'table' }, cabinet: { kind: 'cabinet' },
      tank: { kind: 'shelf' }, racks: [], residents: [], pictures: [] };
    const cells = new Map<number, Cell>();
    let blocked = false;
    for (let row = 0; row < depth && !blocked; row++) for (let col = 0; col < width; col++) {
      const across = col - (width - 1) / 2;
      if (row < neck && Math.abs(across + shift) > 1) continue;
      const { x, y } = apartmentPoint(room, across, row - (depth - 1) / 2);
      const tile = at(Math.floor(x), Math.floor(y));
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || level.grid[tile] || level.slits.has(tile) || level.solids.has(tile)
        || SIDES.some(([dx, dy]) => cellAt(level, x + dx, y + dy) &&
          (row !== 0 || dx !== -forward.x || dy !== -forward.y
            || !level.wallBreaches?.has(at(Math.floor(x + dx), Math.floor(y + dy)))))) {
        blocked = true;
        break;
      }
      cells.set(tile, { sector: 'tower', finish: 'wood', floor: entrance.z, ceiling: entrance.z + room.height, apartment: salt });
    }
    if (blocked) continue;
    const middle = apartmentPoint(room, 0, neck / 2 + 1);
    const tree = { x: Math.floor(middle.x), y: Math.floor(middle.y) };
    const entry = { x: entrance.x + forward.x, y: entrance.y + forward.y };
    const arena = { ...center, theme: 'rink', color: 'rink', width, depth,
      roof: room.height, entry, exit: entry, rail: [], upper: [] } satisfies NonNullable<IceRink['embedded']>['arena'];
    room.rink = { layout: 'rink', tree, left: tree.x - span / 2, right: tree.x + span / 2,
      top: tree.y - span / 2, bottom: tree.y + span / 2, tiles: [], pitFloor: entrance.z - 5.2,
      spikeTip: entrance.z - 1.65, detailedImpact: true, embedded: { arena, floor: entrance.z } };
    return { room, cells };
  }
}

export function fitBreachApartment(level: Level, entrance: Vec, forward: Point, salt: number, variant?: 'side' | 'compact') {
  const sideEntry = variant === 'side' ? true : undefined;
  const compact = variant === 'compact';
  const passages = level.wallPassages!;
  const seed = passages.roomSeed ^ Math.imul(salt, 0x447abea9);
  const random = rng(seed);
  const rooms = [...passages.apartments.values()];
  const previous = rooms.at(-1);
  const layouts: ApartmentLayout[] = ['dining', 'study', 'lounge', 'aquarium', 'greenhouse', 'rotating', 'rink', 'server', 'wheel', 'sofa', 'shower', 'holiday'];
  if (passages.televisionRooms) layouts.push('televisions', 'dynasty');
  const recentLayouts = new Set(rooms.slice(1 - layouts.length).map(({ layout }) => layout));
  const candidates = layouts.filter((layout) => !recentLayouts.has(layout));
  const preferredLayout = sideEntry ? 'televisions' : compact ? 'supply' : candidates[Math.floor(random() * candidates.length)]!;
  const mediaRoom = preferredLayout === 'televisions' || preferredLayout === 'dynasty';
  const largeSofa = preferredLayout === 'sofa' && passages.reliableRooms;
  const rink = mediaRoom || compact || largeSofa ? undefined : fitBreachRink(level, entrance, forward, salt, seed);
  if (rink) return rink;
  const ordinary = candidates.filter((candidate) => candidate !== 'rink');
  const layout = preferredLayout === 'rink' ? ordinary[Math.floor(random() * ordinary.length)] ?? 'aquarium' : preferredLayout;
  const themes = (Object.keys(APARTMENT_PALETTES) as ApartmentTheme[]).filter((theme) => theme !== previous?.theme);
  const preferredThemes: Partial<Record<ApartmentLayout, ApartmentTheme>> = {
    greenhouse: 'green', aquarium: 'blue', server: 'black', televisions: 'black',
  };
  const preferred = preferredThemes[layout];
  const theme = layout === 'dynasty' ? 'black' : preferred && preferred !== previous?.theme ? preferred : themes[Math.floor(random() * themes.length)]!;
  const dimensions = compact ? [[3, 3], [3, 2], [2, 3], [2, 2], [3, 1], [2, 1]]
    : layout === 'televisions' ? [[7, 8], [7, 7], [5, 6], [5, 5], [3, 5], [3, 4]]
    : layout === 'dynasty' ? [[7, 7], [5, 6], [5, 5], [5, 4], [3, 5], [3, 4]]
    : layout === 'wheel' ? [[7, 8], [7, 7], [5, 7], [5, 6], [5, 5], [5, 4]]
    : largeSofa ? [[7, 9], [7, 8], [7, 7], [5, 8], [5, 7], [5, 6]]
    : [...(passages.reliableRooms ? [[7, 7], [7, 6]] : []), [5, 6], [5, 5], [5, 4], [3, 5], [3, 4], [3, 3]];
  const sizes = dimensions.map(([width, depth]) =>
    ({ width: width!, depth: depth!, rank: random() + (width === 3 || (largeSofa && width === 5) ? 1 : 0) + (depth === 1 ? 2 : 0) })).sort((a, b) => a.rank - b.rank);
  const shapes = [0, 1, 2].map((shape) => ({ shape, rank: random() + (shape === previous?.shape ? 1 : 0) }))
    .sort((a, b) => a.rank - b.rank);
  const asymmetry = random() < .5 ? -1 : 1;
  for (const { width, depth } of sizes) {
    const shifts = width % 2 === 0 ? [.5, -.5] : [0, asymmetry, -asymmetry];
    for (const shift of shifts) for (const { shape } of shapes) {
      if (compact ? shape !== 0 : (layout === 'rotating' || layout === 'server' || mediaRoom || largeSofa || width <= 3) && (shift || shape)) continue;
      const step = (depth + 1) / 2;
      const center = { x: entrance.x + forward.x * step + forward.y * shift,
        y: entrance.y + forward.y * step - forward.x * shift, z: entrance.z };
      const height = mediaRoom ? 3.74 : layout === 'wheel' ? 4.7 + random() * .45 : 3.04 + random() * .52;
      const tableAcross = width >= 5 && layout !== 'dining' && !mediaRoom ? asymmetry * .40 : 0;
      const room: BreachApartment = { center, forward, width, depth, height, theme, seed, layout, shape, asymmetry,
        sideEntry, ...(largeSofa ? { sofaAlong: -.24 * depth } : {}), tableAcross, tableAlong: layout === 'dynasty' ? .19 : depth / 2 - (layout === 'dining' ? 1.26 : 1.73),
        table: { kind: 'table' }, cabinet: { kind: 'cabinet' }, tank: { kind: 'shelf' }, racks: [], residents: [], pictures: [] };
      const cells = new Map<number, Cell>();
      let expected = 0;
      for (let row = 0; row < depth; row++) for (let col = 0; col < width; col++) {
        const edge = asymmetry > 0 ? col === 0 : col === width - 1;
        if ((shape === 1 && edge && row < depth - 2) || (shape === 2 && row === 0 && (col === 0 || col === width - 1))) continue;
        expected++;
        const { x, y } = apartmentPoint(room, col - (width - 1) / 2, row - (depth - 1) / 2);
        if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
        const key = at(Math.floor(x), Math.floor(y));
        if (level.grid[key] || level.slits.has(key) || level.solids.has(key)) continue;
        // Only the entrance wall can share an edge with the existing level.
        if (SIDES.some(([dx, dy]) => {
          const neighbor = cellAt(level, x + dx, y + dy);
          if (!neighbor) return false;
          if (row !== 0 || dx !== -forward.x || dy !== -forward.y) return true;
          return sideEntry ? neighbor.river || neighbor.cover || neighbor.apartment !== undefined
            || Math.abs(neighbor.floor - entrance.z) > .12 || neighbor.ceiling - neighbor.floor < 2.2
            : !level.wallBreaches?.has(at(Math.floor(x + dx), Math.floor(y + dy)));
        })) continue;
        cells.set(key, { sector: 'tower', finish: 'wood', floor: entrance.z, ceiling: entrance.z + height,
          apartment: salt });
      }
      if (cells.size !== expected) continue;
      if (layout !== 'wheel' && layout !== 'sofa' && layout !== 'shower' && layout !== 'holiday' && !mediaRoom && !compact && random() < .23) room.ambush = { ...apartmentPoint(room, -asymmetry * (width >= 5 ? .68 : 0), -.75), z: center.z };
      return { room, cells };
    }
  }
}

export function makeBreachRecess(level: Level, entrance: Vec, forward: Point, tile: number, affected: readonly number[]) {
  const cell = level.grid[tile];
  const passages = level.wallPassages;
  if (!cell || !passages) return;
  const stride = forward.x ? SIZE : 1;
  const sameWall = (key: number) => {
    const neighbor = level.grid[key];
    return affected.includes(key) && neighbor?.floor === cell.floor && neighbor.ceiling === cell.ceiling
      && neighbor.apartment === undefined;
  };
  if (!sameWall(tile)) return;
  let left = tile, right = tile;
  while (sameWall(left - stride)) left -= stride;
  while (sameWall(right + stride)) right += stride;
  const offset = ((right - tile) - (tile - left)) / (2 * stride);
  const center = { ...entrance, x: entrance.x + (forward.y ? offset : 0),
    y: entrance.y + (forward.x ? offset : 0) };
  const seed = passages.roomSeed ^ Math.imul(tile, 0x447abea9);
  const themes = Object.keys(APARTMENT_PALETTES) as ApartmentTheme[];
  const room: BreachApartment = { center, forward, width: (right - left) / stride + 1, depth: 1,
    height: cell.ceiling - cell.floor, theme: themes[Math.floor(rng(seed)() * themes.length)]!, seed, layout: 'supply',
    shape: 0, asymmetry: 1, tableAcross: 0, tableAlong: 0, table: { kind: 'table' }, cabinet: { kind: 'cabinet' },
    tank: { kind: 'shelf' }, racks: [], residents: [], pictures: [] };
  passages.apartments.set(tile, room);
  for (let key = left; key <= right; key += stride) {
    level.grid[key]!.apartment = tile;
    passages.opened.add(key);
  }
  return room;
}

export function furnishBreachApartment(level: Level, room: BreachApartment) {
  if (level.wallPassages?.breakableTelevisions && !room.televisions) {
    const displays = apartmentTelevisions(room);
    if (displays.length) room.televisions = displays.map(({ across, up, along, facing, pitch, width, height, depth, stand }) =>
      hangTelevision(level, { ...apartmentPoint(room, across, along), z: room.center.z + up },
        facing + Math.atan2(room.forward.x, room.forward.y), width, height, { pitch, depth, stand }));
  }
  if (room.rink) {
    level.iceRink = room.rink;
    addIceTiles(level, room.rink, rng(room.seed));
    indexSolid(level, { ...room.rink.tree, w: 1.28, d: 1.28, bottom: room.center.z, top: room.center.z + 2.8, blocksShots: true });
    return;
  }
  if (room.layout === 'rotating' || room.layout === 'televisions' || room.layout === 'supply') return;
  const sideways = !!room.forward.x;
  const forward = Math.atan2(room.forward.y, room.forward.x);
  const back = room.depth / 2 - 1.06;
  if (room.layout === 'dynasty') {
    const table = dynastyTableWidth(room) / 2, depth = .57;
    indexSolid(level, { ...apartmentPoint(room, room.tableAcross, room.tableAlong),
      w: sideways ? depth : table, d: sideways ? table : depth,
      bottom: room.center.z, top: room.center.z + .84, fixture: room.table });
    addResident(level, room, 0, room.tableAlong + .96, 1, forward + Math.PI);
    return;
  }
  if (room.layout === 'wheel') {
    addResident(level, room, .05, back - .77, 1, forward + Math.PI / 2);
    return;
  }
  if (room.layout === 'sofa') {
    for (const side of [-1, 1]) addResident(level, room, side * (room.sofaAlong === undefined ? .53 : .65), room.sofaAlong ?? -.13, side, forward);
    return;
  }
  if (room.layout === 'shower') {
    addResident(level, room, .17, back - .09, 1, forward + Math.PI);
    return;
  }
  if (room.layout === 'holiday') {
    for (const side of [-1, 1]) addResident(level, room, side * .72, back - .82, side, forward + side * Math.PI / 2);
    return;
  }
  if (room.layout === 'server') {
    for (const side of [-1, 1]) for (let bank = 0; bank < (room.depth >= 5 ? 2 : 1); bank++) {
      const across = side * (room.width / 2 - .47), along = room.depth / 2 - .72 - bank * 1.13;
      const fixture: FixtureState = { kind: 'rack' };
      room.racks.push({ across, along, fixture });
      indexSolid(level, { ...apartmentPoint(room, across, along), w: sideways ? .44 : .34, d: sideways ? .34 : .44,
        bottom: room.center.z, top: room.center.z + 2.43, fixture });
    }
    return;
  }
  const tableWidth = Math.min(1.75, room.width - 1.28);
  const { tableAcross, tableAlong } = room;
  const cabinetSide = room.shape === 1 ? room.asymmetry : -1;
  if (room.layout === 'aquarium') {
    const point = apartmentPoint(room, 0, room.depth / 2 - .64);
    indexSolid(level, { ...point, w: sideways ? .52 : 1.10, d: sideways ? 1.10 : .52,
      bottom: room.center.z + room.height - 1.35, top: room.center.z + room.height - .08, fixture: room.tank });
  }
  for (const [across, along, width, depth, height, fixture] of [
    [tableAcross, tableAlong, tableWidth, .92, .87, room.table],
    [cabinetSide * (room.width / 2 - .33), -.18, .56, 1.24, 1.94, room.cabinet],
  ] as const) {
    const point = apartmentPoint(room, across, along);
    indexSolid(level, { ...point, w: (sideways ? depth : width) / 2, d: (sideways ? width : depth) / 2,
      bottom: room.center.z, top: room.center.z + height, fixture });
  }
  const art = room.layout === 'dining' || room.layout === 'lounge' ? [[-.72, .62, true], [.10, .70, true], [.79, .58, true]] as const
    : room.layout === 'aquarium' ? [[0, 1.28, false]] as const
    : [[-.61, 1.02, false], [.59, .93, false]] as const;
  for (const [across, width, family] of art) {
    const position = apartmentPoint(room, across, room.depth / 2 - .071);
    const hanging = hangOnWall(level, {}, { ...position, z: room.center.z + (room.layout === 'aquarium' ? 1.60 : 1.99) },
      Math.atan2(-room.forward.x, -room.forward.y), width, family ? .62 : .83);
    room.pictures.push({ family, hanging });
  }
  if (room.ambush) return;
  const sides = room.layout === 'dining' || room.layout === 'aquarium' || room.layout === 'greenhouse' ? [-1, 1] : [room.asymmetry];
  for (const side of sides) {
    const across = tableAcross + side * (tableWidth / 2 + .31), along = tableAlong + .05;
    addResident(level, room, across, along, side);
  }
}
