import { at, cellAt, distance, free, PLAYER_RADIUS, refreshRinkRoute, rng, SIZE, type Cell, type DestructibleWall, type Level, type Point, type Vec } from './level';
import { fitBreachApartment, furnishBreachApartment, makeBreachRecess, type BreachApartment } from './breach-apartments';
import { fitsWallHole, inWallHole, type WallHole } from './wall-hole';

export type PassageTone = 'teal' | 'amber' | 'violet' | 'blue' | 'green' | 'red';
export const PASSAGE_COLORS: Record<PassageTone, number> = { teal: 0x37dfcc, amber: 0xffb456, violet: 0xb085ff, blue: 0x6bbdff, green: 0x54f16b, red: 0xff322f };
export type PassageAperture = { axis: 'x' | 'y'; plane: number; tiles: Set<number>; revision: number };
type LandingRange = { min: number; max: number };
type DirectionalTone = 'green' | 'blue';
type Landing = { center: Vec; forward: Point; tile: number; office?: true; indoor?: true;
  range?: LandingRange & { origin: Point }; routeProgress?: LandingRange };
export type PassageGate = { position: Vec; forward: Point; destination: Landing; tone: PassageTone; aperture: PassageAperture };
export type PassageReturn = { position: Vec; forward: Point; source: PassageGate };
export const RETURN_PORTAL_WIDTH = .98;
export const RETURN_PORTAL_HEIGHT = 1.94;
export type WallPassages = {
  roomSeed: number;
  redEnabled?: true;
  redChance?: number;
  ordinaryChance?: number;
  localWallPortals?: true;
  rollPortalsBeforeRooms?: true;
  separatePortalExits?: true;
  variedPortalDestinations?: true;
  routeSteps?: Level['stepsToGoal'];
  televisionRooms?: true;
  breakableTelevisions?: true;
  reliableRooms?: true;
  tiles: Map<number, Cell>;
  accents: Map<number, PassageTone>;
  gates: Map<number, PassageGate>;
  returns: PassageReturn[];
  opened: Set<number>;
  landings: Landing[];
  apartments: Map<number, BreachApartment>;
  roomOpenings: { aperture: PassageAperture; forward: Point; apartment?: number }[];
  checkedRoomEntrances?: Map<number, number>;
};

const ENDPOINT_CHANCE = .025;
const LOCAL_LANDING_RANGE = { min: 7, max: 16 };
const VARIED_LANDING_RANGE = { min: 20, max: 48 };
const SHORT_LANDING_RANGE = { min: 12, max: VARIED_LANDING_RANGE.min };
const LOCAL_ROUTE_RADIUS = 22;
const VARIED_ROUTE_RADIUS = 48;
const PORTAL_GOAL_MARGIN = 14;
const PORTAL_MIN_PROGRESS = 5;
const PORTAL_SPACING = 16;
const FORWARD_PORTAL_CHANCE = .75;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export const passageTile = (point: Point) => at(Math.floor(point.x), Math.floor(point.y));

export function newWallPassages(roomSeed: number): WallPassages {
  return { roomSeed, tiles: new Map(), accents: new Map(), gates: new Map(), returns: [], opened: new Set(), landings: [], apartments: new Map(), roomOpenings: [] };
}

function safeRoom(cell: Cell | undefined, office?: true): cell is Cell {
  return !!cell && !cell.cover && !cell.river && !cell.secret && cell.iceTile === undefined
    && cell.finish !== 'sludge' && cell.finish !== 'rink' && (office || cell.sector !== 'dodo') && cell.ceiling - cell.floor > 2.3;
}

function indoorPortalCell(cell: Cell | undefined): cell is Cell {
  return safeRoom(cell) && cell.sector !== 'street' && cell.finish !== 'garage';
}

export function collectPassageLandings(level: Level) {
  const passages = level.wallPassages;
  if (!passages) return;
  const landings: Landing[] = [];
  for (let tile = 0; tile < level.grid.length; tile++) {
    const cell = level.grid[tile], x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
    if (!safeRoom(cell) || cell.sector === 'stairs' || cell.passageTone || level.stepsToGoal[tile]! < 1 || !free(level, x, y)) continue;
    for (const [dx, dy] of SIDES) {
      if (cellAt(level, x + dx, y + dy) || !free(level, x - dx * .28, y - dy * .28)
        || !free(level, x + dx * .14, y + dy * .14)) continue;
      landings.push({ center: { x, y, z: cell.floor }, forward: { x: dx, y: dy }, tile });
      break;
    }
  }
  passages.landings = landings;
}

export function addSideTelevisionRoom(level: Level) {
  const passages = level.wallPassages;
  if (!passages?.televisionRooms || !passages.landings.length) return;
  const random = rng(passages.roomSeed ^ 0x3157fa29);
  if (random() >= .24) return;
  const first = Math.floor(random() * passages.landings.length);
  for (let i = 0; i < passages.landings.length; i++) {
    const { center, forward, tile } = passages.landings[(first + i) % passages.landings.length]!;
    if (level.grid[tile]?.sector !== 'tower' || distance(center, level.start) < 16 || distance(center, level.goal) < 18) continue;
    const apartment = fitBreachApartment(level, center, forward, tile, 'side');
    if (!apartment) continue;
    passages.apartments.set(tile, apartment.room);
    for (const [key, cell] of apartment.cells) level.grid[key] = cell;
    furnishBreachApartment(level, apartment.room);
    refreshRinkRoute(level);
    collectPassageLandings(level);
    return apartment.room;
  }
}

function passageTone(from: number, to: number): PassageTone {
  return to - from > .45 ? 'amber' : from - to > .45 ? 'violet' : 'teal';
}

function offset(point: Point, dir: Point, amount: number): Point {
  return { x: point.x + dir.x * amount, y: point.y + dir.y * amount };
}

function paintExit(level: Level, passages: WallPassages, exit: Point, tone: PassageTone) {
  passages.accents.set(passageTile(exit), tone);
  for (const [dx, dy] of SIDES) {
    const adjacent = { x: exit.x + dx, y: exit.y + dy }, cell = cellAt(level, adjacent.x, adjacent.y);
    if (safeRoom(cell) && Math.abs(cell.floor - (cellAt(level, exit.x, exit.y)?.floor ?? cell.floor)) < .32
      && !passages.accents.has(passageTile(adjacent))) passages.accents.set(passageTile(adjacent), tone);
  }
}

export function markRoomPassage(level: Level, wall: DestructibleWall, impact: Vec) {
  const passages = level.wallPassages;
  if (!passages) return;
  const atFace = wall.axis === 'x' ? impact.x - wall.x : impact.y - wall.y;
  const forward = (Math.sign(atFace) || 1) * -1;
  const exit = wall.axis === 'x' ? { x: wall.x + forward * (wall.w + .65), y: impact.y }
    : { x: impact.x, y: wall.y + forward * (wall.d + .65) };
  const room = cellAt(level, exit.x, exit.y);
  if (!safeRoom(room)) return;
  const tone = room.passageTone ?? passageTone(wall.bottom, room.floor);
  paintExit(level, passages, exit, tone);
}
function* portalCandidateOrder<T>(candidates: readonly T[], random: () => number, shuffle?: true) {
  if (!shuffle) {
    const start = Math.floor(random() * candidates.length);
    for (let i = 0; i < candidates.length; i++) yield candidates[(start + i) % candidates.length]!;
    return;
  }
  const remaining = [...candidates];
  while (remaining.length) {
    const index = Math.floor(random() * remaining.length);
    const candidate = remaining[index]!;
    remaining[index] = remaining.at(-1)!;
    remaining.pop();
    yield candidate;
  }
}

function approachSteps(level: Level, origin: Point, direction: Point) {
  return routeSteps(level, passageTile(offset(origin, direction, -1)));
}

function routeSteps(level: Level, tile: number) {
  return (level.wallPassages?.routeSteps ?? level.stepsToGoal)[tile]!;
}

function progressRange(steps: number, tone: DirectionalTone, shift = PORTAL_MIN_PROGRESS): LandingRange {
  return tone === 'green' ? { min: PORTAL_GOAL_MARGIN, max: steps - shift }
    : { min: steps + shift, max: Infinity };
}

function within(range: LandingRange, steps: number) {
  return steps >= range.min && steps <= range.max;
}

export function returnPortalTone(passages: WallPassages, { tone }: PassageGate): PassageTone {
  if (!passages.routeSteps) return tone;
  return tone === 'green' ? 'blue' : tone === 'blue' ? 'green' : tone;
}

function localLandingFor(level: Level, passages: WallPassages, origin: Vec, direction: Point, random: () => number, tone?: DirectionalTone) {
  const remaining = approachSteps(level, origin, direction);
  if (remaining < PORTAL_GOAL_MARGIN) return;
  const routeProgress = tone && progressRange(remaining, tone);
  const varied = passages.variedPortalDestinations;
  const routeRadius = varied ? VARIED_ROUTE_RADIUS : LOCAL_ROUTE_RADIUS;
  const select = (range: LandingRange) => {
    const eligible = (point: Point, tile: number) => {
      const steps = routeSteps(level, tile);
      const reach = distance(origin, point);
      return reach >= range.min && reach <= range.max && steps >= PORTAL_GOAL_MARGIN
        && Math.abs(steps - remaining) <= routeRadius && (!routeProgress || within(routeProgress, steps))
        && !passages.opened.has(tile) && indoorPortalCell(level.grid[tile]);
    };
    const usable = (landing: Landing) => {
      const arrival = arrivalNear(level, landing, true);
      return arrival && eligible(arrival, passageTile(arrival))
        && (!passages.separatePortalExits || returnPortalPosition(level, passages, landing, arrival, landing.forward));
    };
    const exitRange = passages.separatePortalExits ? { ...range, origin } : undefined;
    const candidates = varied ? passages.landings.filter(({ center, tile }) => eligible(center, tile)) : passages.landings;
    for (const candidate of portalCandidateOrder(candidates, random, varied)) {
      if (!varied && !eligible(candidate.center, candidate.tile)) continue;
      const landing: Landing = { ...candidate, indoor: true, range: exitRange, routeProgress };
      if (usable(landing)) return landing;
    }
    const route = varied
      ? portalCandidateOrder(level.chalk.filter((point) => eligible(point, passageTile(point))), random, true)
      : level.chalk;
    for (const point of route) {
      const tile = passageTile(point);
      if (!varied && !eligible(point, tile)) continue;
      const center = { ...point, z: level.grid[tile]!.floor };
      for (const [x, y] of SIDES) {
        const landing: Landing = { center, forward: { x, y }, tile, indoor: true, range: exitRange, routeProgress };
        if (usable(landing)) return landing;
      }
    }
  };
  if (varied) return select(VARIED_LANDING_RANGE) ?? select(SHORT_LANDING_RANGE);
  return select(passages.separatePortalExits ? LOCAL_LANDING_RANGE : { ...LOCAL_LANDING_RANGE, min: 4 });
}

function landingFor(level: Level, passages: WallPassages, origin: Vec, direction: Point, requireRoute = false, tone?: DirectionalTone) {
  const random = rng(passages.roomSeed ^ Math.imul(passageTile(origin) + 1, 0x9e3779b9));
  if (passages.localWallPortals) return localLandingFor(level, passages, origin, direction, random, tone);
  const roll = random();
  const endpoint = roll < ENDPOINT_CHANCE ? level.start : roll >= 1 - ENDPOINT_CHANCE ? level.goal : undefined;
  if (endpoint && distance(endpoint, origin) >= 3) {
    const landing: Landing = { center: { ...endpoint, z: cellAt(level, endpoint.x, endpoint.y)?.floor ?? 0 },
      forward: { x: 0, y: 1 }, tile: passageTile(endpoint), office: endpoint === level.goal ? true : undefined };
    if (arrivalNear(level, landing, requireRoute)) return landing;
  }
  const awayFromEnds = (spot: Point, margin: number) => distance(spot, level.start) > margin && distance(spot, level.goal) > margin;
  const start = Math.floor(random() * passages.landings.length);
  for (const minDistance of [14, 3]) for (let i = 0; i < passages.landings.length; i++) {
    const landing = passages.landings[(start + i) % passages.landings.length]!;
    if (passages.opened.has(landing.tile) || distance(landing.center, origin) < minDistance
      || !awayFromEnds(landing.center, minDistance > 3 ? 12 : 5)) continue;
    if (arrivalNear(level, landing, requireRoute)) return landing;
  }
  for (const point of level.chalk) {
    const tile = passageTile(point), room = cellAt(level, point.x, point.y);
    if (passages.opened.has(tile) || distance(origin, point) < 3 || !awayFromEnds(point, 5) || !safeRoom(room) || !free(level, point.x, point.y)) continue;
    for (const [dx, dy] of SIDES) {
      const landing = { center: { ...point, z: room.floor }, forward: { x: dx, y: dy }, tile };
      if (arrivalNear(level, landing, requireRoute)) return landing;
    }
  }
}

function straightPortalWall(level: Level, origin: Vec, direction: Point, hole: WallHole) {
  const approach = offset(origin, direction, -1);
  const room = cellAt(level, approach.x, approach.y);
  if (!indoorPortalCell(room) || !Number.isFinite(room.ceiling)) return false;
  const left = Math.min(...hole.courses.map((course) => course.left));
  const right = Math.max(...hole.courses.map((course) => course.right));
  if (right - left < 2.45) return false;

  // Keep masonry on both sides of the full opening, including its chipped edges.
  for (let across = Math.floor(left - .55); across <= Math.floor(right + .55); across++) {
    const point = hole.axis === 'x' ? { x: origin.x, y: across + .5 } : { x: across + .5, y: origin.y };
    const inside = offset(point, direction, -1);
    const adjacent = cellAt(level, inside.x, inside.y);
    const key = passageTile(point), breach = level.wallBreaches?.get(key);
    const original = breach ? breach.originalCell : cellAt(level, point.x, point.y);
    if (!adjacent || adjacent.floor !== room.floor || adjacent.ceiling !== room.ceiling
      || adjacent.cover !== undefined || adjacent.partition || level.slits.has(key)
      || (original && (!original.partition || original.cover !== undefined))
      || breach?.holes.some((cut) => cut.axis !== hole.axis)) return false;
  }
  return true;
}

export function connectWallPassage(level: Level, tile: number, direction: Point, hole: WallHole, affected: readonly number[]) {
  const passages = level.wallPassages, breach = level.wallBreaches?.get(tile);
  if (!passages || !breach || (!direction.x && !direction.y)) return;
  const origin = { x: tile % SIZE + .5, y: Math.floor(tile / SIZE) + .5, z: breach.cell.floor };
  const plane = (hole.axis === 'x' ? origin.x - direction.x * .5 : origin.y - direction.y * .5);
  const stride = hole.axis === 'x' ? SIZE : 1;
  const sameOpening = ({ aperture, forward }: { aperture: PassageAperture; forward: Point }) => aperture.axis === hole.axis
    && aperture.plane === plane && forward.x === direction.x && forward.y === direction.y
    && affected.some((key) => aperture.tiles.has(key)
      || (passages.reliableRooms && (aperture.tiles.has(key - stride) || aperture.tiles.has(key + stride))));
  const overlapping = [...passages.gates].filter(([, gate]) => sameOpening(gate));
  const previousRoom = passages.reliableRooms ? passages.roomOpenings.find(sameOpening) : undefined;
  const markRoom = (apartment?: number) => {
    passages.opened.add(tile);
    if (!passages.reliableRooms) return;
    const opening = previousRoom ?? { aperture: { axis: hole.axis, plane, tiles: new Set<number>(), revision: 0 },
      forward: direction, apartment };
    if (!previousRoom) passages.roomOpenings.push(opening);
    for (const key of affected) {
      opening.aperture.tiles.add(key);
      passages.opened.add(key);
      const cell = level.grid[key];
      if (cell && opening.apartment !== undefined && cell.apartment === undefined) cell.apartment = opening.apartment;
    }
  };
  if (previousRoom) {
    markRoom(previousRoom.apartment);
    for (const [otherTile, gate] of overlapping) {
      passages.gates.delete(otherTile);
      passages.returns = passages.returns.filter(({ source }) => source !== gate);
      for (const key of gate.aperture.tiles) passages.accents.delete(key);
    }
    return;
  }
  const existing = overlapping.at(0)?.[1];
  if (existing) {
    for (const key of affected) {
      existing.aperture.tiles.add(key);
      passages.opened.add(key);
    }
    for (const [otherTile, otherGate] of overlapping.slice(1)) {
      for (const key of otherGate.aperture.tiles) existing.aperture.tiles.add(key);
      for (const exit of passages.returns) if (exit.source === otherGate) exit.source = existing;
      passages.gates.delete(otherTile);
    }
    existing.aperture.revision++;
    return;
  }
  if (passages.opened.has(tile)) return;
  if (breach.cover !== undefined) {
    passages.opened.add(tile);
    paintExit(level, passages, origin, 'teal');
    return;
  }

  const passable = breach.cell.ceiling - origin.z >= 1.78
    && fitsWallHole(hole, { ...hole.center, z: origin.z }, PLAYER_RADIUS, 1.74);
  const portalWall = passable && (!passages.localWallPortals || straightPortalWall(level, origin, direction, hole));
  // Recorded runs without an explicit chance used a guaranteed first red portal.
  const wantsRed = portalWall && passages.redEnabled
    && ((passages.redChance === undefined && ![...passages.gates.values()].some(({ tone }) => tone === 'red'))
      || rng(passages.roomSeed ^ Math.imul(tile, 71546707))() < (passages.redChance ?? .68));
  const beyond = offset(origin, direction, 1);
  const room = cellAt(level, beyond.x, beyond.y);
  if (!wantsRed && safeRoom(room) && Math.abs(room.floor - origin.z) <= .29 && free(level, beyond.x, beyond.y)) {
    markRoom(room.apartment);
    if (room.apartment === undefined) {
      const tone = room.passageTone ?? passageTone(origin.z, room.floor);
      passages.accents.set(tile, tone);
      paintExit(level, passages, beyond, tone);
    }
    return;
  }
  const rollsOrdinary = passages.ordinaryChance === undefined
    || rng(passages.roomSeed ^ Math.imul(tile, 0x76513bd7))() < passages.ordinaryChance;
  const tryPortal = () => {
    let tone: PassageTone = wantsRed ? 'red' : (tile ^ passages.roomSeed) % 2 ? 'violet' : 'blue';
    let landing: Landing | undefined;
    if (passages.routeSteps && !wantsRed) {
      const remaining = approachSteps(level, origin, direction);
      if ([...passages.gates.values()].some((gate) => (gate.tone === 'green' || gate.tone === 'blue')
        && Math.abs(remaining - approachSteps(level, gate.position, gate.forward)) < PORTAL_SPACING)) return false;
      const forward = rng(passages.roomSeed ^ Math.imul(tile + 1, 0x44af21cd))() < FORWARD_PORTAL_CHANCE;
      const preferred: DirectionalTone = forward ? 'green' : 'blue';
      const alternative: DirectionalTone = forward ? 'blue' : 'green';
      landing = landingFor(level, passages, origin, direction, passages.reliableRooms, preferred);
      tone = preferred;
      if (!landing) {
        landing = landingFor(level, passages, origin, direction, passages.reliableRooms, alternative);
        tone = alternative;
      }
    } else {
      landing = landingFor(level, passages, origin, direction, passages.reliableRooms);
    }
    if (!landing) return false;
    const entry = { ...origin };
    if (direction.x) entry.y = Math.max(origin.y - .23, Math.min(origin.y + .23, hole.center.y));
    else entry.x = Math.max(origin.x - .23, Math.min(origin.x + .23, hole.center.x));
    const gate = { position: entry, forward: direction, destination: landing, tone,
      aperture: { axis: hole.axis, plane, tiles: new Set(affected), revision: 0 } };
    passages.gates.set(tile, gate);
    for (const key of affected) passages.opened.add(key);
    passages.accents.set(tile, tone);
    if (tone !== 'red') paintExit(level, passages, landing.center, returnPortalTone(passages, gate));
    return true;
  };
  if (passages.rollPortalsBeforeRooms) {
    // A chip stays backed by the wall shell until the player can fit through it.
    if (!passable) return;
    if (portalWall && (wantsRed || rollsOrdinary) && tryPortal()) return;
  }

  const checked = passages.reliableRooms ? (passages.checkedRoomEntrances ??= new Map()) : undefined;
  const shouldTryRoom = (!wantsRed || passages.rollPortalsBeforeRooms)
    && (!checked || !checked.has(tile) || checked.get(tile)! < affected.length);
  const apartment = shouldTryRoom && (fitBreachApartment(level, origin, direction, tile)
    ?? (passages.reliableRooms ? fitBreachApartment(level, origin, direction, tile, 'compact') : undefined));
  if (shouldTryRoom) checked?.set(tile, affected.length);
  if (apartment) {
    markRoom(tile);
    passages.apartments.set(tile, apartment.room);
    for (const [key, cell] of apartment.cells) {
      level.grid[key] = cell;
      passages.tiles.set(key, cell);
    }
    furnishBreachApartment(level, apartment.room);
    return;
  }

  if (!passable) return;
  if (passages.rollPortalsBeforeRooms || !portalWall || (!wantsRed && !rollsOrdinary)) {
    if (passages.reliableRooms) {
      if (makeBreachRecess(level, origin, direction, tile, affected)) {
        markRoom(tile);
        return;
      }
    } else {
      for (const key of affected) passages.opened.add(key);
      return;
    }
  }
  if (passages.rollPortalsBeforeRooms || !portalWall || tryPortal()) return;
  if (passages.reliableRooms && makeBreachRecess(level, origin, direction, tile, affected)) {
    markRoom(tile);
    return;
  }
  passages.accents.set(tile, 'teal');
}

export function arrivalNear(level: Level, { center, forward, office, indoor, range, routeProgress }: Landing, requireRoute = false) {
  const side = { x: -forward.y, y: forward.x };
  for (const depth of [0, .35, .59, .81, 1.11, 1.46]) for (const lateral of [0, -.26, .26, -.51, .51]) {
    const p = offset(offset(center, forward, -depth), side, lateral);
    const cell = cellAt(level, p.x, p.y);
    const tile = passageTile(p);
    if (range) {
      const reach = distance(range.origin, p);
      if (reach < range.min || reach > range.max) continue;
    }
    if (routeProgress && (level.lavaTiles?.has(tile) || !within(routeProgress, routeSteps(level, tile)))) continue;
    if (safeRoom(cell, office) && Math.abs(cell.floor - center.z) <= .32 && !level.wallBreaches?.has(tile)
      && (!requireRoute || level.stepsToGoal[tile]! >= 0)
      && (!indoor || (indoorPortalCell(cell) && level.stepsToGoal[tile]! >= PORTAL_GOAL_MARGIN))
      && free(level, p.x, p.y, PLAYER_RADIUS)) {
      return { ...p, z: cell.floor, a: Math.atan2(-forward.y, -forward.x) };
    }
  }
}

type PassageCrossing = { realmGate: PassageGate; tone: 'red' } | (Vec & { a: number; tone: PassageTone });

function returnPortalPosition(level: Level, passages: WallPassages, landing: Landing, arrival: Vec, forward: Point) {
  const sideways = { x: -forward.y, y: forward.x };
  const depths = passages.separatePortalExits ? [.35, .26, .18, .08] : [.26, .18, -.24, .08, -.08];
  for (const side of [0, -.62, .62]) for (const depth of depths) {
    const position = { ...offset(offset(arrival, sideways, side), forward, depth), z: arrival.z };
    const room = cellAt(level, position.x, position.y);
    if (!safeRoom(room, landing.office) || (landing.indoor && !indoorPortalCell(room))
      || !free(level, position.x, position.y)
      || passages.returns.some((exit) => distance(exit.position, position) < RETURN_PORTAL_WIDTH * .65)) continue;
    return position;
  }
}

export function addReturnPortal(level: Level, passages: WallPassages, source: PassageGate, arrival: Vec, forward: Point) {
  if (passages.returns.some((exit) => exit.source === source && distance(exit.position, arrival) < .75)) return true;
  const position = returnPortalPosition(level, passages, source.destination, arrival, forward);
  if (!position) return false;
  passages.returns.push({ position, forward, source });
  return true;
}

export function enterPortalDestination(level: Level, gate: PassageGate, requireRoute: boolean) {
  const passages = level.wallPassages;
  if (!passages) return;
  const arrive = (landing: Landing) => {
    const arrival = arrivalNear(level, landing, requireRoute);
    if (!arrival) return;
    if (requireRoute && !addReturnPortal(level, passages, gate, arrival, landing.forward) && passages.separatePortalExits) return;
    return arrival;
  };
  const tone = passages.routeSteps && (gate.tone === 'green' || gate.tone === 'blue') ? gate.tone : undefined;
  const arrival = arrive(gate.destination);
  if (arrival) return arrival;
  const landing = landingFor(level, passages, gate.position, gate.forward, requireRoute, tone);
  if (!landing) return;
  const fallback = arrive(landing);
  if (fallback && gate.tone !== 'red') {
    gate.destination = landing;
    paintExit(level, passages, landing.center, returnPortalTone(passages, gate));
  }
  return fallback;
}

function crossReturnPortal(exit: PassageReturn, previous: Point, player: Vec) {
  const { position, forward } = exit;
  const start = (previous.x - position.x) * forward.x + (previous.y - position.y) * forward.y;
  const end = (player.x - position.x) * forward.x + (player.y - position.y) * forward.y;
  if (start * end > 0 || start === end || Math.abs(player.z - position.z) > .34) return false;
  const t = start / (start - end);
  const x = previous.x + (player.x - previous.x) * t - position.x;
  const y = previous.y + (player.y - previous.y) * t - position.y;
  return Math.abs(y * forward.x - x * forward.y) <= RETURN_PORTAL_WIDTH * .5;
}

export function walkThroughPassage(level: Level, previous: Point, player: Vec, requireRoute = false): PassageCrossing | undefined {
  const passages = level.wallPassages;
  if (!passages || (!passages.gates.size && (!passages.separatePortalExits || !passages.returns.length))
    || distance(previous, player) < .001) return;
  for (const exit of passages.returns) {
    if (!crossReturnPortal(exit, previous, player)) continue;
    const { source } = exit;
    if (source.tone === 'red') return { realmGate: source, tone: 'red' };
    const center = { ...source.position, [source.aperture.axis]: source.aperture.plane };
    const tone = returnPortalTone(passages, source);
    const routeProgress = passages.routeSteps && (tone === 'green' || tone === 'blue')
      ? progressRange(routeSteps(level, passageTile(exit.position)), tone, 1) : undefined;
    const landing = { center, forward: source.forward, tile: passageTile(center), indoor: source.destination.indoor, routeProgress };
    const arrival = arrivalNear(level, landing, requireRoute);
    if (arrival) return { ...arrival, tone };
  }
  for (const gate of passages.gates.values()) {
    const { forward, aperture } = gate;
    const sign = forward.x || forward.y;
    const depth = (player[aperture.axis] - aperture.plane) * sign;
    if (depth < .008 || depth > 1 || Math.abs(player.z - gate.position.z) > .8) continue;
    const probe = { ...player, [aperture.axis]: aperture.plane + sign * .03, z: player.z + .92 };
    const key = passageTile(probe);
    if (!aperture.tiles.has(key) || !level.wallBreaches?.get(key)?.holes.some((hole) => hole.axis === aperture.axis
      && Math.round(hole.center[hole.axis]) === aperture.plane && inWallHole(hole, probe))) continue;
    if (gate.tone === 'red') return { realmGate: gate, tone: 'red' } as const;
    const arrival = enterPortalDestination(level, gate, requireRoute);
    if (arrival) return { ...arrival, tone: gate.tone };
  }
}
