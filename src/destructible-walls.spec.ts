import { describe, expect, it } from 'vitest';
import { DoubleSide, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, Vector3 } from 'three';
import { OMEGA_BALANCE_RULES, OMEGA_BREACH_RULES, OMEGA_COMBAT_RULES, OMEGA_INFERNAL_RULES, OMEGA_LOCAL_RULES, OMEGA_PORTAL_FREQUENCY_RULES, OMEGA_SUPPLY_RULES } from './combat-rules';
import { addBarrel, at, canCross, cellAt, chalkRoute, distance, floorAt, free, indexSolid, nearbySolids, openAt, rng, SIZE } from './level';
import { gateClosed, hitsSnowman, MACHINE_GUN_MAGAZINE, MACHINE_GUN_RELOAD, newRun, populateBreachLoot, step, type OmegaRules, type Run } from './simulation';
import { clipWallGeometry, holesAtWallFace, wallHoleRim } from './wall-hole-art';
import { makeWallHole } from './wall-hole';
import { portalOpeningGeometry } from './liquid-portal';
import { breachTerrainWall, terrainBeforeBreaches } from './destructible-walls';
import { addSideTelevisionRoom, arrivalNear, passageTile, returnPortalTone, walkThroughPassage } from './wall-passages';
import { fallenHanging, hangTelevision } from './wall-hangings';
import { makeRouteArrowGeometry } from './route-arrows';
import { makeRouteGuide } from './route-guidance';
import { routeArrowMarkers } from './route-markers';
import { apartmentTelevisions, coatroomTelevision } from './television-layout';
import { fitBreachApartment } from './breach-apartments';

const idle = { forward: 0, strafe: 0, turn: 0, fire: false, jump: false, sprint: false };
const dt = 1 / 120;
const makeRun = (destructibleWalls?: true, breachSeed?: number) => newRun(14, 2, [], true, true, true, true, true, {
  ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, standardPreview: true, destructibleWalls, breachSeed,
});

function place(run: Run, x: number, y: number, a: number) {
  const z = floorAt(run.level, x, y);
  Object.assign(run.player, { x, y, a, z, eyeZ: z, vx: 0, vy: 0 });
}

function expectSupplyInCorner(level: Run['level'], point: { x: number; y: number }) {
  const x = Math.floor(point.x) + .5;
  const y = Math.floor(point.y) + .5;
  expect(cellAt(level, x + Math.sign(point.x - x), y)).toBeUndefined();
  expect(cellAt(level, x, y + Math.sign(point.y - y))).toBeUndefined();
  expect(free(level, point.x, point.y)).toBe(true);
}

function fire(run: Run) {
  step(run, dt, { ...idle, fire: true });
  for (let i = 0; i < 20; i++) step(run, dt, idle);
}

describe('destructible Omega walls', () => {
  it('opens a portal inside the breach and lands without placing a return portal', () => {
    const run = makeRun(true);
    run.enemies = [];
    const { x, y } = run.level.start;
    place(run, x, y, Math.PI / 2);
    expect(cellAt(run.level, x, y + 2)).toBeUndefined();
    fire(run);
    expect(run.events).toContain('wall-break');
    expect(run.events).toContain('rocket-impact');
    const height = floorAt(run.level, x, y);
    expect(openAt(run.level, { x, y: y + 2, z: height + 1.57 })).toBe(true);
    expect(openAt(run.level, { x: x + 1.80, y: y + 2, z: height + 1.57 })).toBe(false);
    expect(openAt(run.level, { x, y: y + 2, z: height + 3.27 })).toBe(false);
    expect(run.particles.some(({ kind }) => kind === 'rocket-fragment')).toBe(true);
    expect(free(run.level, x, y + 2)).toBe(true);
    const tile = at(Math.floor(x), Math.floor(y + 2));
    const passages = run.level.wallPassages!;
    const entry = passages.gates.get(tile)!;
    const exit = arrivalNear(run.level, entry.destination)!;
    expect(passages.gates.size).toBe(1);
    expect(['blue', 'violet']).toContain(entry.tone);
    expect(Math.hypot(exit.x - x, exit.y - y)).toBeGreaterThan(12);
    expect(passages.accents.get(tile)).toBe(entry.tone);
    run.player.x += .31;
    for (let i = 0; i < 240 && !run.passageTravel; i++) step(run, dt, { ...idle, forward: 1 });
    expect(run.passageTravel?.tone).toBe(entry.tone);
    expect(run.player.z).toBe(exit.z);
    expect(free(run.level, run.player.x, run.player.y)).toBe(true);
    expect(passages.gates.has(entry.destination.tile)).toBe(false);
  });

  it('keeps the original floor arrows and compass directions when a portal opens and when the player crosses it', () => {
    const run = makeRun(true);
    run.reliablePortalLanding = true;
    run.enemies = [];
    const { level } = run, { x, y } = level.start;
    const initialRoute = level.chalk;
    const guide = makeRouteGuide(level);
    const getGuidance = () => initialRoute.map((point) => [guide.targetAt(point), guide.stepsRemaining(point)]);
    const initialGuidance = getGuidance();
    const markers = routeArrowMarkers(level);
    const geometry = makeRouteArrowGeometry(level);
    place(run, x, y, Math.PI / 2);
    fire(run);
    expect(level.wallPassages?.gates.size).toBe(1);
    expect(getGuidance()).toEqual(initialGuidance);
    for (let i = 0; i < 240 && !run.passageTravel; i++) step(run, dt, { ...idle, forward: 1 });
    const trip = run.passageTravel!;
    expect(chalkRoute(level, trip.arrival).at(-1)).toEqual(level.goal);
    expect(level.chalk).not.toBe(initialRoute);
    expect(getGuidance()).toEqual(initialGuidance);
    expect(routeArrowMarkers(level)).toBe(markers);
    const afterTravel = makeRouteArrowGeometry(level);
    expect(afterTravel.getAttribute('position').array).toEqual(geometry.getAttribute('position').array);
    expect(afterTravel.getIndex()?.array).toEqual(geometry.getIndex()?.array);
    geometry.dispose();
    afterTravel.dispose();
    const exit = level.wallPassages!.returns[0]!;
    expect(exit).toBeDefined();
    const point = { x: exit.position.x + exit.forward.x * .055, y: exit.position.y + exit.forward.y * .055, z: exit.position.z };
    const previous = { x: exit.position.x - exit.forward.x * .055, y: exit.position.y - exit.forward.y * .055 };
    const back = walkThroughPassage(level, previous, point, true);
    expect(back).toBeDefined();
    expect(back && 'x' in back && Math.hypot(back.x - x, back.y - y)).toBeLessThan(3);
    expect(level.wallPassages!.returns).toContain(exit);
  });

  it('replays the rare office landing under the older portal rules', () => {
    const base = makeRun(true);
    const { x, y } = base.level.start;
    const source = at(Math.floor(x), Math.floor(y + 2));
    const hash = Math.imul(source + 1, 0x9e3779b9);
    const seeds = Array.from({ length: 220 }, (_, seed) => ({ seed, roll: rng(seed ^ hash)() }));
    for (const [seed, rare] of [[seeds.find(({ roll }) => roll > .4 && roll < .6)!.seed, false],
      [seeds.find(({ roll }) => roll >= .975)!.seed, true]] as const) {
      const run = makeRun(true, seed);
      run.enemies = [];
      place(run, x, y, Math.PI / 2);
      fire(run);
      const gate = run.level.wallPassages!.gates.get(source)!;
      const arrival = arrivalNear(run.level, gate.destination)!;
      const end = run.level.goal;
      const distanceFromEnd = Math.hypot(arrival.x - end.x, arrival.y - end.y);
      if (rare) expect(distanceFromEnd).toBeLessThan(1.43);
      else {
        expect(distanceFromEnd).toBeGreaterThan(5);
        expect(Math.hypot(arrival.x - x, arrival.y - y)).toBeGreaterThan(5);
      }
    }
  });

  it('replaces the old office landing with a nearby indoor exit and a return portal', () => {
    const run = makeRun(true, 3);
    const { level } = run, { x, y } = level.start;
    const source = at(Math.floor(x), Math.floor(y + 2));
    expect(rng(3 ^ Math.imul(source + 1, 0x9e3779b9))()).toBeGreaterThanOrEqual(.975);

    const passages = level.wallPassages!;
    passages.localWallPortals = true;
    passages.reliableRooms = true;
    passages.ordinaryChance = 1;
    run.reliablePortalLanding = true;
    run.enemies = [];
    place(run, x, y, Math.PI / 2);
    fire(run);
    const gate = passages.gates.get(source)!;
    const arrival = arrivalNear(level, gate.destination, true)!;
    expect(distance(gate.position, arrival)).toBeLessThanOrEqual(16);
    expect(cellAt(level, arrival.x, arrival.y)?.sector).toBe('tower');
    expect(chalkRoute(level, arrival).at(-1)).toEqual(level.goal);

    for (let i = 0; i < 240 && !run.passageTravel; i++) step(run, dt, { ...idle, forward: 1 });
    expect(run.passageTravel?.arrival).toMatchObject(arrival);
    const exit = passages.returns[0]!;
    const before = { x: exit.position.x - exit.forward.x * .055, y: exit.position.y - exit.forward.y * .055 };
    const after = { x: exit.position.x + exit.forward.x * .055, y: exit.position.y + exit.forward.y * .055, z: exit.position.z };
    const back = walkThroughPassage(level, before, after, true);
    expect(back && 'x' in back && distance(back, gate.position)).toBeLessThan(3);
  });

  it.each([{ across: 1.8, scale: 1 }, { across: 0, scale: .65 }])(
    'keeps a corner or a small chip open without making it a portal ($across, $scale)', ({ across, scale }) => {
      const { level } = makeRun(true, 3);
      const passages = level.wallPassages!;
      passages.localWallPortals = true;
      passages.rollPortalsBeforeRooms = true;
      passages.reliableRooms = true;
      passages.ordinaryChance = 1;
      passages.redEnabled = true;
      passages.redChance = 1;
      const x = level.start.x + across, wall = Math.floor(level.start.y) + 2;
      const z = floorAt(level, x, wall - .006) + 1.53;
      const breach = breachTerrainWall(level, { x, y: wall - .006, z }, { x, y: wall + .006, z }, { x: 0, y: -1, z: 0 }, 1, scale);
      expect(breach).toBeDefined();
      expect(passages.gates.size).toBe(0);
    },
  );

  it('falls back to a recess when nearby parking is the only landing', () => {
    const run = makeRun(true, 3);
    const { level } = run, { x, y } = level.start;
    const passages = level.wallPassages!;
    passages.localWallPortals = true;
    passages.rollPortalsBeforeRooms = true;
    passages.reliableRooms = true;
    passages.ordinaryChance = 1;
    const landing = passages.landings.find(({ center }) => distance(center, { x, y: y + 2 }) > 5
      && distance(center, { x, y: y + 2 }) < 12 && cellAt(level, center.x, center.y)?.sector === 'tower')!;
    level.grid[landing.tile]!.sector = 'street';
    passages.landings = [landing];
    level.chalk = [];
    run.enemies = [];
    place(run, x, y, Math.PI / 2);
    fire(run);
    expect(passages.gates.size).toBe(0);
    expect([...passages.apartments.values()][0]?.layout).toBe('supply');
  });

  it('teleports when the player enters the opening from the side', () => {
    const run = makeRun(true);
    run.enemies = [];
    const { level } = run, { x, y } = level.start;
    place(run, x, y, Math.PI / 2);
    fire(run);
    const gate = [...level.wallPassages!.gates.values()][0]!;
    for (const offset of [1.95, 3.02]) {
      const probe = { x: x + offset, y: gate.aperture.plane - .001, z: run.player.z + 1.57 };
      expect(breachTerrainWall(level, probe, { ...probe, y: probe.y + .012 }, { x: 0, y: -1, z: 0 }, 3)).toBeDefined();
    }
    const side = { x: x + 3.02, y: gate.aperture.plane + gate.forward.y * .62, z: run.player.z };
    expect(Math.abs(Math.floor(side.x) - Math.floor(gate.position.x))).toBeGreaterThan(2);
    const arrival = walkThroughPassage(level, { ...side, x: side.x - .1 }, side);
    expect(arrival).toMatchObject(arrivalNear(level, gate.destination)!);
  });

  it('removes the coatroom divider while keeping the honors board', () => {
    const level = makeRun(true).level;
    expect(level.coatroomWall).toBeUndefined();
    const board = level.honorsBoard!;
    expect(level.openCoatroom).toBe(true);
    expect(board.facing).toBeDefined();
    expect(nearbySolids(level, board.x, board.y, .02).some(({ roomWallAxis }) => roomWallAxis === 'y')).toBe(false);
    expect(level.destructibleWalls?.every(({ y }) => y < board.y - 1)).toBe(true);
  });

  it('rarely opens either kind of portal at eligible breaches', () => {
    const redSeeds: number[] = [];
    let withoutPortal = 0;
    for (let breachSeed = 10; breachSeed < 20; breachSeed++) {
      const run = newRun(14, 2, [], true, true, true, true, true, {
        ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_INFERNAL_RULES, standardPreview: true, breachSeed,
      });
      run.enemies = [];
      const { x, y } = run.level.start;
      place(run, x, y, Math.PI / 2);
      fire(run);
      const gate = run.level.wallPassages!.gates.get(at(Math.floor(x), Math.floor(y + 2)));
      if (!gate) withoutPortal++;
      if (gate?.tone === 'red') redSeeds.push(breachSeed);
    }
    expect(redSeeds).toEqual([16, 19]);
    expect(withoutPortal).toBeGreaterThan(0);
  });

  it('keeps the portal red and returns to the same burning map', () => {
    const run = newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_INFERNAL_RULES, standardPreview: true, localWallPortals: true, breachSeed: 16,
    });
    const surface = run.level, { x, y } = surface.start;
    const before = run.player.hp;
    run.enemies = [];
    place(run, x, y, Math.PI / 2);
    fire(run);
    const tile = at(Math.floor(x), Math.floor(y + 2));
    expect(surface.wallPassages?.gates.get(tile)?.tone).toBe('red');
    for (let i = 0; i < 240 && !run.level.infernal; i++) step(run, dt, { ...idle, forward: 1 });
    const infernal = run.level;
    expect(infernal).not.toBe(surface);
    expect(infernal.infernal).toBe(true);
    expect(infernal.start).toEqual(surface.start);
    expect(infernal.goal).toEqual(surface.goal);
    expect(infernal.lavaTiles?.size).toBeGreaterThan(30);
    expect(run.enemies.some((enemy) => enemy.color === 'infernal')).toBe(true);
    expect(run.player.hp).toBeGreaterThan(0);
    expect(run.player.hp).toBeLessThanOrEqual(before);
    expect(infernal.wallPassages?.gates.get(tile)?.tone).toBe('red');
    expect(cellAt(infernal, x, y + 2)).toBeDefined();
    expect(terrainBeforeBreaches(infernal, x, y + 2)).toBeUndefined();
    const mirroredGate = infernal.wallPassages!.gates.get(tile)!;
    const mirroredAperture = mirroredGate.aperture;
    const count = infernal.wallBreaches?.size;
    const p = run.player;
    expect(breachTerrainWall(infernal, { ...p, z: p.z + 1.57 }, { ...p, y: p.y + 2, z: p.z + 1.57 },
      { x: 0, y: -1, z: 0 }, 999)).toBeUndefined();
    expect(infernal.wallBreaches?.size).toBe(count);
    run.enemies = [];
    run.heals[0]!.taken = true;
    run.player.a = Math.PI / 2;
    for (let i = 0; i < 240 && run.level !== surface; i++) step(run, dt, { ...idle, forward: 1 });
    expect(run.level).toBe(surface);
    expect(run.enemies).toHaveLength(0);
    expect(surface.wallPassages?.gates.get(tile)?.tone).toBe('red');
    expect(run.heals[0]?.taken).toBe(false);
    const surfaceGate = surface.wallPassages!.gates.get(tile)!;
    const tip = { x: x + 1.95, y: surfaceGate.aperture.plane - .001, z: mirroredGate.position.z + 1.57 };
    expect(breachTerrainWall(surface, tip, { ...tip, y: tip.y + .012 }, { x: 0, y: -1, z: 0 }, ++run.blast)).toBeDefined();
    expect(surfaceGate.aperture.revision).toBeGreaterThan(mirroredAperture.revision);
    indexSolid(infernal, { x: mirroredGate.position.x, y: mirroredGate.aperture.plane - .7,
      w: 1.4, d: 1.75, bottom: mirroredGate.position.z, top: mirroredGate.position.z + 2.8 });
    run.player.a = Math.PI / 2;
    for (let i = 0; i < 240 && run.level !== infernal; i++) step(run, dt, { ...idle, forward: 1 });
    expect(run.level).toBe(infernal);
    expect(run.enemies).toHaveLength(0);
    expect(run.heals[0]?.taken).toBe(true);
    expect(infernal.wallPassages?.gates.get(tile)?.tone).toBe('red');
    expect(infernal.wallPassages?.gates.get(tile)).toBe(mirroredGate);
    expect(mirroredGate.aperture).toBe(mirroredAperture);
    expect(mirroredAperture.revision).toBe(surfaceGate.aperture.revision);
    const exit = infernal.wallPassages!.returns[0]!;
    expect(exit.source).toBe(surfaceGate);
    const { position, forward } = exit;
    const beyond = { x: position.x + forward.x * .055, y: position.y + forward.y * .055, z: position.z };
    const previous = { x: position.x - forward.x * .055, y: position.y - forward.y * .055 };
    expect(walkThroughPassage(infernal, previous, beyond, true)).toEqual({ realmGate: surfaceGate, tone: 'red' });
  });

  it('lands across the burning map and returns through the portal placed behind the player', () => {
    const run = newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_INFERNAL_RULES, ...OMEGA_BREACH_RULES, ...OMEGA_BALANCE_RULES,
      standardPreview: true, localWallPortals: true, rollPortalsBeforeRooms: true, separatePortalExits: true,
      variedPortalDestinations: true, infernalPortalChance: 1, breachSeed: 16,
    });
    const surface = run.level, { x, y } = surface.start;
    const source = at(Math.floor(x), Math.floor(y + 2));
    const originalArrows = routeArrowMarkers(surface);
    run.enemies = [];
    place(run, x, y, Math.PI / 2);
    const tryCard = (id: number) => {
      const { x, y, z } = run.player;
      const card = { x, y, z: z + .84, id, taken: false };
      run.cards.push(card);
      step(run, dt, idle);
      run.cardInspection = null;
      return card.taken;
    };
    expect(tryCard(1)).toBe(true);
    expect(tryCard(2)).toBe(true);
    fire(run);
    const gate = surface.wallPassages!.gates.get(source)!;
    expect(gate.tone).toBe('red');
    for (let i = 0; i < 240 && run.level === surface; i++) step(run, dt, { ...idle, forward: 1 });
    const infernal = run.level;
    const arrival = run.passageTravel!.arrival;
    expect(infernal.infernal).toBe(true);
    expect(routeArrowMarkers(infernal)).toBe(originalArrows);
    expect(distance(gate.position, arrival)).toBeGreaterThanOrEqual(20);
    expect(distance(gate.position, arrival)).toBeLessThanOrEqual(48);
    const exit = infernal.wallPassages!.returns[0]!;
    expect(exit.source).toBe(gate);
    expect(Math.hypot(exit.position.x - arrival.x, exit.position.y - arrival.y)).toBeLessThan(.75);
    expect(infernal.wallPassages!.gates.size).toBe(0);
    run.enemies = [];
    expect(tryCard(1)).toBe(false);
    expect(tryCard(3)).toBe(true);
    expect(tryCard(4)).toBe(false);
    for (let i = 0; i < 45; i++) step(run, dt, { ...idle, forward: 1 });
    expect(run.level).toBe(infernal);

    const { position, forward } = exit;
    place(run, position.x - forward.x * .46, position.y - forward.y * .46, Math.atan2(forward.y, forward.x));
    for (let i = 0; i < 80 && run.level === infernal; i++) step(run, dt, { ...idle, forward: 1 });
    expect(run.level).toBe(surface);
    expect(distance(gate.position, run.player)).toBeLessThan(3);
    expect(routeArrowMarkers(surface)).toBe(originalArrows);
    expect(surface.wallPassages?.gates.get(source)).toBe(gate);
    expect(tryCard(5)).toBe(false);
  });

  it('keeps the perpendicular wall at a corner intact when cutting a breach', () => {
    const hole = makeWallHole('y', { x: .5, y: .999, z: 1.53 });
    const front = new PlaneGeometry(1, 3).translate(.5, 1.5, 1);
    const side = new PlaneGeometry(1, 3).rotateY(Math.PI / 2).translate(1, 1.5, .5);
    const indices = [0, 1, 2, 1, 2, 3];
    const back = front.clone().translate(0, 0, 1);
    const tile = { x: .5, y: 1.5 };
    expect(holesAtWallFace(front, indices, [hole], tile)).toEqual([hole]);
    expect(holesAtWallFace(back, indices, [hole], tile)).toEqual([hole]);
    expect(holesAtWallFace(side, indices, [hole], tile)).toEqual([]);
  });

  it('covers the entire brick opening with liquid and widens the same portal after another hit', () => {
    const run = makeRun(true);
    run.enemies = [];
    const { level } = run, { x, y } = level.start;
    place(run, x, y, Math.PI / 2);
    fire(run);
    const tile = at(Math.floor(x), Math.floor(y + 2));
    const gate = level.wallPassages!.gates.get(tile)!;
    const aperture = gate.aperture!;
    const opening = level.wallBreaches!.get(tile)!;
    const hole = opening.holes[0]!;
    const expected = hole.courses.reduce((sum, { bottom, top, left, right }) => sum
      + (right - left) * Math.max(0, Math.min(top, opening.cell.ceiling) - Math.max(bottom, opening.cell.floor)), 0);
    const geometry = portalOpeningGeometry(level, aperture);
    const positions = geometry.attributes.position!;
    let area = 0;
    for (let i = 0; i < positions.count; i += 3) {
      const a = new Vector3().fromBufferAttribute(positions, i);
      const b = new Vector3().fromBufferAttribute(positions, i + 1);
      const c = new Vector3().fromBufferAttribute(positions, i + 2);
      area += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    expect(area).toBeCloseTo(expected, 4);
    geometry.computeBoundingBox();
    const right = geometry.boundingBox!.max.x;
    const second = { x: x + 1.95, y: y + 1.499, z: run.player.z + 1.57 };
    expect(breachTerrainWall(level, second, { ...second, y: y + 1.51 }, { x: 0, y: -1, z: 0 }, 2)).toBeDefined();
    expect(level.wallPassages!.gates.size).toBe(1);
    expect(gate.aperture?.revision).toBe(1);
    const expanded = portalOpeningGeometry(level, aperture);
    expanded.computeBoundingBox();
    expect(expanded.boundingBox!.max.x).toBeGreaterThan(right + 1);
  });

  it('opens into a full furnished apartment rather than an exposed hallway', () => {
    const run = makeRun(true);
    run.enemies = [];
    for (const prop of run.breakables) if (prop.kind === 'barrel') prop.broken = true;
    const { level } = run;
    const x = 76.5, from = 35.5, to = 46.5;
    const goal = { ...level.goal };
    expect(cellAt(level, x, from + 1)).toBeUndefined();
    expect(cellAt(level, x, to)).toBeDefined();
    place(run, x, from - .65, Math.PI / 2);
    fire(run);
    const apartment = [...level.wallPassages!.apartments.values()][0]!;
    expect(apartment.width).toBeGreaterThanOrEqual(4);
    expect(apartment.depth).toBeGreaterThanOrEqual(3);
    expect(['pink', 'green', 'black', 'brown', 'blue', 'violet']).toContain(apartment.theme);
    expect(level.wallPassages?.tiles.size).toBeGreaterThanOrEqual(9);
    expect(level.wallPassages?.gates.size).toBe(0);
    expect(free(level, apartment.center.x, apartment.center.y)).toBe(true);
    expect(cellAt(level, apartment.center.x, apartment.center.y + apartment.depth / 2 + .75)).toBeUndefined();
    for (let i = 0; i < 280 && cellAt(level, run.player.x, run.player.y)?.apartment === undefined; i++) {
      step(run, dt, { ...idle, forward: 1 });
    }
    expect(cellAt(level, run.player.x, run.player.y)?.apartment).toBeDefined();
    expect(run.passageTravel).toBeUndefined();
    expect(level.goal).toEqual(goal);
  });

  it('blocks walking through a seated resident until gunfire defeats it', () => {
    const run = makeRun(true);
    run.enemies = [];
    const { level } = run;
    place(run, 76.5, 34.85, Math.PI / 2);
    fire(run);
    const room = [...level.wallPassages!.apartments.values()][0]!;
    run.secretLauncher = undefined;
    run.grenadeSelected = false;
    for (const card of run.cards) card.taken = true;
    expect(room.residents.length).toBeGreaterThan(0);
    const resident = room.residents[0]!;
    const { x, y } = resident;
    const dx = room.forward.x, dy = room.forward.y, heading = Math.atan2(dy, dx);
    place(run, x - dx * 1.25, y - dy * 1.25, heading);
    for (let i = 0; i < 90; i++) step(run, dt, { ...idle, forward: 1 });
    expect(Math.hypot(run.player.x - x, run.player.y - y)).toBeGreaterThan(.50);
    expect(free(level, x, y)).toBe(false);
    run.rocketSelected = false;
    run.ammo = 2;
    fire(run);
    expect(resident.hp).toBe(1);
    expect(resident.hitAt).toBeDefined();
    expect(run.events).toContain('visitor-cry');
    for (let i = 0; i < 120 && (run.firing || run.needsReload || run.reload); i++) step(run, dt, idle);
    fire(run);
    expect(resident.hp).toBe(0);
    expect(resident.diedAt).toBeDefined();
    expect(run.particles.some(({ kind, color }) => kind === 'goo-chunk' && color === 0x79e835)).toBe(true);
    expect(free(level, x, y)).toBe(true);
    for (let i = 0; i < 60 && Math.hypot(run.player.x - x, run.player.y - y) > .3; i++) {
      step(run, dt, { ...idle, forward: 1 });
    }
    expect(Math.hypot(run.player.x - x, run.player.y - y)).toBeLessThan(.35);
  });

  it('drops a New Year table photo from its mount when shot', () => {
    const run = makeRun(true);
    run.enemies = [];
    run.rocketSelected = false;
    run.ammo = 2;
    const { level } = run;
    const photo = (level.feastPaintings ?? []).find((item) => {
      const x = item.x + Math.sin(item.facing) * 1.7, y = item.y + Math.cos(item.facing) * 1.7;
      return free(level, x, y) && Math.abs(floorAt(level, x, y) + 1.57 - item.z) < .24;
    })!;
    const hanging = level.wallHangings!.get(photo)!;
    place(run, photo.x + Math.sin(photo.facing) * 1.7, photo.y + Math.cos(photo.facing) * 1.7,
      Math.atan2(-Math.cos(photo.facing), -Math.sin(photo.facing)));
    fire(run);
    expect(hanging.fallAt).toBeDefined();
    expect(fallenHanging(level, hanging, run.elapsed + 1)?.z).toBeLessThan(photo.z);
  });

  it('varies the room footprint, colors and interior with randomized room seeds', () => {
    const layouts = new Set<string>(), themes = new Set<string>(), footprints = new Set<string>();
    let ambushes = 0;
    for (let seed = 0; seed < 96 && layouts.size < 11; seed++) {
      const run = makeRun(true, seed);
      run.enemies = [];
      place(run, 76.5, 34.85, Math.PI / 2);
      fire(run);
      const passages = run.level.wallPassages!;
      const room = [...passages.apartments.values()][0]!;
      layouts.add(room.layout);
      themes.add(room.theme);
      footprints.add([...passages.tiles.keys()].join(','));
      expect([...passages.gates.values()].some(({ position }) =>
        cellAt(run.level, position.x, position.y)?.apartment !== undefined)).toBe(false);
      const ambush = run.enemies.find(({ roomAmbush }) => roomAmbush);
      if (ambush) {
        expect(ambush.kind).toBe('kamikaze');
        expect(ambush.hp).toBeGreaterThan(0);
        ambushes++;
      }
    }
    expect([...layouts].sort()).toEqual(expect.arrayContaining(['dining', 'study', 'lounge', 'aquarium', 'greenhouse', 'rotating', 'server', 'wheel', 'sofa', 'shower', 'holiday']));
    expect(themes.size).toBeGreaterThan(3);
    expect(footprints.size).toBeGreaterThan(3);
    expect(ambushes).toBeGreaterThan(0);
  });

  it('sometimes mounts a breakable television opposite the honors board', () => {
    let count = 0;
    for (const seed of [14, 19, 84, 118, 203, 298, 301, 454]) {
      const run = newRun(seed, 2, [], true, true, true, true, true, {
        ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_INFERNAL_RULES, ...OMEGA_BREACH_RULES,
        ...OMEGA_SUPPLY_RULES, televisionRooms: true,
      });
      const television = coatroomTelevision(run.level);
      if (!television) {
        expect(run.level.coatroomScreen).toBeUndefined();
        continue;
      }
      expect(run.level.coatroomScreen?.television).toBeDefined();
      count++;
      expect(cellAt(run.level, television.x, television.y)?.finish).toBe('coatroom');
      expect(Math.abs(television.x - run.level.honorsBoard!.x)).toBeGreaterThan(1.05);
    }
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(8);
  });

  it('occasionally opens the television room directly off the main route', () => {
    const { level } = makeRun(true);
    const passages = level.wallPassages!;
    passages.televisionRooms = true;
    passages.breakableTelevisions = true;
    const original = level.grid.slice();
    let room;
    for (let seed = 0; seed < 42 && !room; seed++) {
      passages.roomSeed = seed;
      room = addSideTelevisionRoom(level);
    }
    expect(room?.sideEntry).toBe(true);
    expect(room?.televisions?.length).toBeGreaterThan(30);
    const key = [...passages.apartments.keys()][0]!;
    const x = key % SIZE, y = Math.floor(key / SIZE);
    expect(original[key]).toBeDefined();
    expect(canCross(level, x, y, room!.forward.x, room!.forward.y)).toBe(true);
    expect(level.stepsToGoal[key + room!.forward.x + room!.forward.y * SIZE]).toBeGreaterThan(0);
    expect(passages.gates.size).toBe(0);
  });

  it('adds both media rooms to the breach rotation and gives the Dynasty room a black interior', () => {
    const { level } = newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, destructibleWalls: true, standardPreview: true, televisionRooms: true,
    });
    const passages = level.wallPassages!;
    const types = new Set<string>();
    for (let seed = 0; seed < 100 && types.size < 2; seed++) {
      passages.roomSeed = seed;
      const fitted = fitBreachApartment(level, { x: 13.5, y: 151.5, z: 3.5 }, { x: 0, y: -1 }, 11_001);
      if (!fitted || (fitted.room.layout !== 'televisions' && fitted.room.layout !== 'dynasty')) continue;
      const { room, cells } = fitted;
      types.add(room.layout);
      expect(cells.size).toBe(room.width * room.depth);
      if (room.layout === 'dynasty') expect(room.theme).toBe('black');
    }
    expect(types).toEqual(new Set(['televisions', 'dynasty']));
  });

  it('gives a cramped exterior breach a lit recess when the portal does not roll', () => {
    const run = makeRun(true, 14);
    run.enemies = [];
    run.singleRoomReward = true;
    run.level.wallPassages!.reliableRooms = true;
    run.level.wallPassages!.ordinaryChance = 0;
    const { x, y } = run.level.start;
    place(run, x, y, Math.PI / 2);
    fire(run);
    const passages = run.level.wallPassages!;
    expect(passages.gates.size).toBe(0);
    const [room] = passages.apartments.values();
    expect(room?.layout).toBe('supply');
    expect(room?.lootPlaced).toBe(true);
    if (room) expect(free(run.level, room.center.x, room.center.y)).toBe(true);
  });

  it('opens a regular portal for a cramped breach that previously rolled a recess', () => {
    const breach = (ordinaryPortalChance: number) => {
      const run = makeRun(true, 1);
      run.enemies = [];
      const passages = run.level.wallPassages!;
      passages.reliableRooms = true;
      passages.ordinaryChance = ordinaryPortalChance;
      const { x, y } = run.level.start;
      place(run, x, y, Math.PI / 2);
      fire(run);
      return passages;
    };
    const previous = breach(OMEGA_BREACH_RULES.ordinaryPortalChance);
    expect(previous.gates.size).toBe(0);
    expect(previous.apartments.size).toBe(1);

    const latest = breach(OMEGA_PORTAL_FREQUENCY_RULES.ordinaryPortalChance);
    expect(latest.gates.size).toBe(1);
    expect(['blue', 'violet']).toContain(latest.gates.values().next().value?.tone);
    expect(latest.apartments.size).toBe(0);
  });

  function makePortalRoomRun(rules: Pick<OmegaRules, 'ordinaryPortalChance' | 'rollPortalsBeforeRooms' | 'variedPortalDestinations' | 'breachSeed' | 'routeBalance'> = {}) {
    const run = newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_BREACH_RULES, ...OMEGA_PORTAL_FREQUENCY_RULES,
      standardPreview: true, destructibleWalls: true, reliablePortalLanding: true,
      localWallPortals: true, separatePortalExits: rules.rollPortalsBeforeRooms, breachSeed: 2, ...rules,
    });
    run.enemies = [];
    place(run, 119.5, 131, -Math.PI / 2);
    return run;
  }

  it('rolls a nearby portal on a straight wall even when an aquarium would fit', () => {
    const previous = makePortalRoomRun();
    fire(previous);
    expect([...previous.level.wallPassages!.apartments.values()][0]?.layout).toBe('aquarium');
    expect(previous.level.wallPassages!.gates.size).toBe(0);

    const latest = makePortalRoomRun({ rollPortalsBeforeRooms: true });
    fire(latest);
    const passages = latest.level.wallPassages!;
    expect(passages.apartments.size).toBe(0);
    expect(passages.gates.size).toBe(1);
    const gate = [...passages.gates.values()][0]!;
    expect(['blue', 'violet']).toContain(gate.tone);
    const exit = arrivalNear(latest.level, gate.destination, true)!;
    expect(distance(gate.position, exit)).toBeGreaterThanOrEqual(7);
    expect(distance(gate.position, exit)).toBeLessThanOrEqual(16);
    expect(cellAt(latest.level, exit.x, exit.y)?.sector).toBe('tower');
    for (let i = 0; i < 240 && !latest.passageTravel; i++) step(latest, dt, { ...idle, forward: 1 });
    expect(latest.passageTravel?.arrival).toMatchObject(exit);
    expect(passages.returns).toHaveLength(1);
  });

  it('chooses different indoor destinations well away from the same breached wall', () => {
    const destinations = new Set<number>();
    const distances: number[] = [];
    for (const breachSeed of [0, 2, 7, 13, 16, 23]) {
      const run = makePortalRoomRun({
        rollPortalsBeforeRooms: true, variedPortalDestinations: true, ordinaryPortalChance: 1, breachSeed,
      });
      const arrows = routeArrowMarkers(run.level);
      fire(run);
      const gate = [...run.level.wallPassages!.gates.values()][0]!;
      const arrival = arrivalNear(run.level, gate.destination, true)!;
      const travel = distance(gate.position, arrival);
      expect(travel).toBeGreaterThanOrEqual(20);
      expect(travel).toBeLessThanOrEqual(48);
      expect(cellAt(run.level, arrival.x, arrival.y)?.sector).toBe('tower');
      expect(run.level.stepsToGoal[passageTile(arrival)]).toBeGreaterThanOrEqual(14);
      expect(arrows.some(({ at, floor }) => Math.abs(floor - arrival.z) < .7 && distance(at, arrival) < 7)).toBe(true);
      expect(routeArrowMarkers(run.level)).toBe(arrows);
      distances.push(travel);
      destinations.add(passageTile(arrival));
    }
    expect(destinations.size).toBeGreaterThanOrEqual(4);
    expect(Math.max(...distances) - Math.min(...distances)).toBeGreaterThan(10);
  });

  it('sends green forward, blue backward, and rolls more forward routes', () => {
    const counts = { green: 0, blue: 0 };
    for (let breachSeed = 0; breachSeed < 18; breachSeed++) {
      const run = makePortalRoomRun({
        rollPortalsBeforeRooms: true, variedPortalDestinations: true, ordinaryPortalChance: 1, routeBalance: true, breachSeed,
      });
      const { level } = run, passages = level.wallPassages!;
      fire(run);
      const gate = [...passages.gates.values()][0]!;
      const destination = arrivalNear(level, gate.destination, true)!;
      const approach = { x: gate.position.x - gate.forward.x, y: gate.position.y - gate.forward.y };
      const from = passages.routeSteps![passageTile(approach)]!;
      const to = passages.routeSteps![passageTile(destination)]!;
      expect(gate.tone).toBe(to < from ? 'green' : 'blue');
      expect(Math.abs(to - from)).toBeGreaterThanOrEqual(5);
      if (gate.tone === 'blue' || gate.tone === 'green') counts[gate.tone]++;
      for (let i = 0; i < 240 && !run.passageTravel; i++) step(run, dt, { ...idle, forward: 1 });
      expect(run.passageTravel?.tone).toBe(gate.tone);
      const [exit] = passages.returns;
      if (!exit) throw new Error('Missing return portal');
      const reverse = returnPortalTone(passages, gate);
      expect(reverse).toBe(gate.tone === 'green' ? 'blue' : 'green');
      const before = { x: exit.position.x - exit.forward.x * .12, y: exit.position.y - exit.forward.y * .12 };
      const after = { x: exit.position.x + exit.forward.x * .12, y: exit.position.y + exit.forward.y * .12, z: exit.position.z };
      expect(walkThroughPassage(level, before, after, true)?.tone).toBe(reverse);
    }
    expect(counts.blue).toBeGreaterThan(0);
    expect(counts.green).toBeGreaterThan(counts.blue);
  });

  it('leaves nearby breaches as rooms when a directional portal already serves that stretch', () => {
    const rules = { rollPortalsBeforeRooms: true, variedPortalDestinations: true, ordinaryPortalChance: 1, routeBalance: true } as const;
    const reference = makePortalRoomRun(rules);
    fire(reference);
    const [existing] = reference.level.wallPassages!.gates.values();
    if (!existing) throw new Error('Missing portal');
    const run = makePortalRoomRun(rules);
    const passages = run.level.wallPassages!;
    passages.gates.set(passageTile(existing.position) + 1, {
      ...existing, position: { ...existing.position, x: existing.position.x + 1 },
      aperture: { ...existing.aperture, tiles: new Set() },
    });
    fire(run);
    expect(passages.gates.size).toBe(1);
    expect(passages.apartments.size).toBeGreaterThan(0);
  });

  it('finds an indoor fallback on a smaller map without placing the exit by the entrance', () => {
    const run = makePortalRoomRun({ rollPortalsBeforeRooms: true, variedPortalDestinations: true, ordinaryPortalChance: 1 });
    const passages = run.level.wallPassages!;
    const origin = { x: 119.5, y: 128.5 };
    passages.landings = passages.landings.filter(({ center }) => distance(center, origin) >= 13 && distance(center, origin) < 19);
    run.level.chalk = [];
    fire(run);
    const gate = [...passages.gates.values()][0]!;
    const arrival = arrivalNear(run.level, gate.destination, true)!;
    expect(distance(gate.position, arrival)).toBeGreaterThanOrEqual(12);
    expect(distance(gate.position, arrival)).toBeLessThan(20);
  });

  it('keeps the portal roll available while a small wall cut is widened', () => {
    const { level, player } = makePortalRoomRun({ rollPortalsBeforeRooms: true });
    const passages = level.wallPassages!;
    const inside = { x: player.x, y: 129.006, z: player.z + 1.53 };
    const outside = { ...inside, y: 128.994 };
    const normal = { x: 0, y: 1, z: 0 };
    expect(breachTerrainWall(level, inside, outside, normal, 1, .44)).toBeDefined();
    expect(passages.gates.size + passages.apartments.size).toBe(0);
    expect(breachTerrainWall(level, inside, outside, normal, 2)).toBeDefined();
    expect(passages.gates.size).toBe(1);
  });

  it('drops the television and opens the wall behind its mount on a direct rocket hit', () => {
    const run = makeRun(true, 14);
    run.enemies = [];
    run.level.wallPassages!.reliableRooms = true;
    run.level.wallPassages!.ordinaryChance = 1;
    const { x, y } = run.level.start;
    const floor = floorAt(run.level, x, y), z = floor + 1.57;
    const wall = Math.floor(y) + 2;
    const television = hangTelevision(run.level, { x, y: wall - .42, z }, Math.PI, 1.4, 1.0,
      { pitch: 0, depth: .14 }, { x, y: wall - .05, z });
    place(run, x, y, Math.PI / 2);
    fire(run);
    expect(television.fallAt).toBeDefined();
    expect(run.level.wallBreaches?.has(at(Math.floor(x), wall))).toBe(true);
    expect(free(run.level, x, wall + .38)).toBe(true);
    expect(walkThroughPassage(run.level, { x, y: wall - .08 }, { x, y: wall + .14, z: floor })).toBeDefined();
  });

  it('widens one room entrance without spawning neighbors or portals inside it', () => {
    const run = makeRun(true, 14);
    run.enemies = [];
    run.singleRoomReward = true;
    const { level } = run, { x, y } = level.start;
    const passages = level.wallPassages!;
    passages.reliableRooms = true;
    passages.ordinaryChance = 0;
    place(run, x, y, Math.PI / 2);
    fire(run);
    const original = [...passages.apartments.keys()][0];
    expect(original).toBeDefined();
    const yFace = Math.floor(y) + 2;
    for (const across of [2.12, -2.12, 1.77]) {
      const inside = { x: x + across, y: yFace - .006, z: run.player.z + 1.57 };
      expect(breachTerrainWall(level, inside, { ...inside, y: yFace + .006 }, { x: 0, y: -1, z: 0 }, ++run.blast)).toBeDefined();
      expect(cellAt(level, inside.x, yFace + .20)?.apartment).toBe(original);
    }
    expect([...passages.apartments.keys()]).toEqual([original]);
    expect(passages.roomOpenings).toHaveLength(1);
    expect(passages.gates.size).toBe(0);
  });

  it('puts the sofa well back from the set in a full-sized lounge', () => {
    const { level } = makeRun(true);
    const passages = level.wallPassages!;
    passages.reliableRooms = true;
    let lounge;
    for (let seed = 0; seed < 100 && !lounge; seed++) {
      passages.roomSeed = seed;
      const room = fitBreachApartment(level, { x: 13.5, y: 151.5, z: 3.5 }, { x: 0, y: -1 }, 11_001)?.room;
      if (room?.layout === 'sofa') lounge = room;
    }
    expect(lounge?.width).toBeGreaterThanOrEqual(5);
    expect(lounge?.depth).toBeGreaterThanOrEqual(6);
    expect(apartmentTelevisions(lounge!)[0]!.along - lounge!.sofaAlong!).toBeGreaterThan(3.2);
  });

  it('places extra rocket packs on the traversable route and refills five rockets per pack', () => {
    const original = makeRun(true);
    const run = newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_BREACH_RULES, standardPreview: true, destructibleWalls: true,
    });
    const extra = run.packs.slice(original.packs.length);
    expect(extra.filter(({ weapon }) => weapon === 'rocket').length).toBeGreaterThan(4);
    expect(extra.filter(({ weapon }) => weapon === 'shotgun').length).toBeGreaterThan(1);
    expect(run.rocketAmmo).toBe(7);
    const pack = extra.find(({ weapon }) => weapon === 'rocket')!;
    expect(free(run.level, pack.x, pack.y)).toBe(true);
    run.enemies = [];
    run.rocketAmmo = 0;
    place(run, pack.x, pack.y, run.level.heading);
    step(run, dt, idle);
    expect(pack.taken).toBe(true);
    expect(run.rocketAmmo).toBe(5);
  });

  it('breaks the struck television and drops its cabinet while the next screen stays intact', () => {
    const run = makeRun(true);
    run.enemies = [];
    const { x, y } = run.level.start;
    const floor = floorAt(run.level, x, y);
    const first = hangTelevision(run.level, { x, y: y - 1.4, z: floor + 1.58 }, 0, 1.02, .92, { pitch: 0, depth: .13 });
    const other = hangTelevision(run.level, { x: x + 1.22, y: y - 1.4, z: floor + 1.58 }, 0, 1.02, .92,
      { pitch: 0, depth: .13 });
    run.shots.push({ x, y, z: floor + 1.58, vx: 0, vy: -58, vz: 0, hostile: false, blast: 1, color: 0xdd9955, life: .38 });
    for (let i = 0; i < 7; i++) step(run, dt, idle);
    expect(first.fallAt).toBeDefined();
    expect(other.fallAt).toBeUndefined();
    expect(run.events).toContain('shatter');
    const landed = fallenHanging(run.level, first, first.fallAt! + 1.1)!;
    expect(landed.z).toBeLessThan(floor + .16);
    expect(landed.y).toBeGreaterThan(first.y);
    expect(landed.tilt).toBeCloseTo(-Math.PI / 2);
  });

  it('leaves exactly one reward in each apartment even while several reward types are available', () => {
    const run = makeRun(true);
    run.singleRoomReward = true;
    run.secretMachineGun = true;
    const { level } = run;
    const passages = level.wallPassages!;
    const entrance = { x: 13.5, y: 151.5, z: 3.5 };
    const types = new Set<string>();
    for (let seed = 0; seed < 30 && types.size < 3; seed++) {
      passages.roomSeed = seed;
      const id = 11_001 + seed;
      const apartment = fitBreachApartment(level, entrance, { x: 0, y: -1 }, id, 'compact')!;
      for (const [tile, cell] of apartment.cells) level.grid[tile] = cell;
      passages.apartments.set(id, apartment.room);

      const before = [run.cards.length, run.packs.length, Number(Boolean(run.secretLauncher)), Number(Boolean(run.machineGunPickup))];
      populateBreachLoot(run);
      populateBreachLoot(run);
      const after = [run.cards.length, run.packs.length, Number(Boolean(run.secretLauncher)), Number(Boolean(run.machineGunPickup))];
      const added = after.map((count, i) => count - before[i]!);
      expect(added.reduce((sum, count) => sum + count, 0)).toBe(1);
      types.add(String(added.indexOf(1)));
      passages.apartments.delete(id);
      for (const tile of apartment.cells.keys()) level.grid[tile] = undefined;
    }
    expect(types.size).toBeGreaterThanOrEqual(3);
  });

  it.each([
    { rules: OMEGA_SUPPLY_RULES, min: 0, max: .30, cocoa: true },
    { rules: OMEGA_SUPPLY_RULES, min: .30, max: .55, cocoa: false },
    { rules: OMEGA_BALANCE_RULES, min: .30, max: .55, cocoa: true },
  ])('uses the room reward chance recorded for the run (cocoa $cocoa, roll $min to $max)', ({ rules, min, max, cocoa }) => {
    const run = newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_BREACH_RULES, ...rules,
      standardPreview: true, destructibleWalls: true,
    });
    run.enemies = [];
    run.breachCards = [];
    const id = 11_001;
    const { level } = run;
    const apartment = fitBreachApartment(level, { x: 13.5, y: 151.5, z: 3.5 }, { x: 0, y: -1 }, id, 'compact')!;
    const seed = Array.from({ length: 60 }, (_, i) => i).find((candidate) => {
      const random = rng(candidate ^ 0x4ea78529);
      const ammoReward = random() < .5;
      const healRoll = random();
      return ammoReward && healRoll >= min && healRoll < max;
    })!;
    level.wallPassages!.apartments.set(id, { ...apartment.room, seed });
    for (const [tile, cell] of apartment.cells) level.grid[tile] = cell;
    const previousCount = run.heals.length;
    const previousPacks = run.packs.length;
    populateBreachLoot(run);
    populateBreachLoot(run);
    if (!cocoa) {
      expect(run.heals).toHaveLength(previousCount);
      expect(run.packs).toHaveLength(previousPacks + 1);
      expectSupplyInCorner(level, run.packs.at(-1)!);
      return;
    }
    expect(run.heals).toHaveLength(previousCount + 1);
    const heal = run.heals.at(-1)!;
    if ('sparseSupplies' in rules) expectSupplyInCorner(level, heal.cup);
    place(run, heal.x, heal.y, 0);
    run.player.hp = 60;
    step(run, dt, idle);
    expect(heal.taken).toBe(true);
    expect(run.player.hp).toBe(84);
  });

  it('replaces scattered ammunition with cocoa and refills more ammo per pack', () => {
    const create = (rules: OmegaRules = {}) => newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_BREACH_RULES, ...rules, standardPreview: true, destructibleWalls: true,
    });
    const previous = create();
    const run = create(OMEGA_BALANCE_RULES);
    const sparse = create(OMEGA_SUPPLY_RULES);
    expect(run.packs.length).toBeLessThan(previous.packs.length);
    expect(run.heals.length).toBeGreaterThan(previous.heals.length);
    expect(run.packs[0]).toEqual(previous.packs[0]);
    expect(sparse.packs.length).toBeLessThan(run.packs.length);
    expect(sparse.packs[0]?.taken).toBe(run.packs[0]?.taken);
    expect(sparse.heals.length).toBeLessThan(run.heals.length);
    for (const point of [...sparse.packs, ...sparse.heals.map(({ cup }) => cup)]) expectSupplyInCorner(sparse.level, point);
    for (const [weapon, oldAmount, newAmount] of [['shotgun', 8, 12], ['rocket', 5, 8]] as const) {
      expect(run.packs.filter((pack) => pack.weapon === weapon && !pack.taken).length * newAmount)
        .toBeGreaterThanOrEqual(previous.packs.filter((pack) => pack.weapon === weapon && !pack.taken).length * oldAmount);
    }
    run.enemies = [];
    run.bombLauncherOwned = true;
    run.ammo = run.rocketAmmo = run.grenadeAmmo = 0;
    for (const weapon of ['shotgun', 'rocket', 'grenade'] as const) {
      run.packs.push({ ...run.level.start, taken: false, weapon });
    }
    step(run, dt, idle);
    expect([run.ammo, run.rocketAmmo, run.grenadeAmmo]).toEqual([12, 8, 10]);
  });

  it('lets the tutorial collect the first cocoa and ammo from their new corners', () => {
    const run = newRun(14, 1, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_BREACH_RULES, ...OMEGA_SUPPLY_RULES,
      standardPreview: true, destructibleWalls: true,
    });
    run.enemies = [];
    const cocoa = run.heals[0]!;
    place(run, cocoa.x, cocoa.y, 0);
    step(run, dt, { ...idle, intro: 'cocoa' });
    expect(cocoa.taken).toBe(true);

    const ammo = run.packs[0]!;
    place(run, ammo.x, ammo.y, 0);
    step(run, dt, idle);
    expect(ammo.taken).toBe(true);
  });

  it('removes the starting panels and lets machine-gun shots chip the masonry at a slower cadence', () => {
    const run = newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_BREACH_RULES, standardPreview: true, destructibleWalls: true,
    });
    expect(run.level.destructibleWalls?.some(({ wallMaterial }) => wallMaterial === 'panel')).toBe(false);
    run.enemies = [];
    const { x, y } = run.level.start;
    const z = floorAt(run.level, x, y);
    const wall = { x, y: y - 1.2, w: 1.41, d: .075, bottom: z, top: z + 3, axis: 'y', wallMaterial: 'masonry' } as const;
    indexSolid(run.level, wall);
    function shoot(offset: number) {
      run.shots.push({ x: x + offset, y, z: z + 1.58, vx: 0, vy: -60, vz: 0, hostile: false,
        blast: ++run.blast, color: 0xdd9955, life: .3, machineGun: true });
      for (let i = 0; i < 5; i++) step(run, dt, idle);
    }
    shoot(0);
    expect(run.level.wallImpacts?.get(wall)?.strength).toBe(1);
    expect(wall).not.toHaveProperty('holes');
    shoot(.35);
    expect(run.level.wallImpacts?.get(wall)?.strength).toBe(1);

    for (let i = 2; i <= 6; i++) {
      for (let wait = 0; wait < 36; wait++) step(run, dt, idle);
      shoot(.2);
      expect(run.level.wallImpacts?.get(wall)?.strength).toBe(i);
      if (i < 6) expect(wall).not.toHaveProperty('holes');
    }
    expect(wall).toMatchObject({ holes: expect.any(Array) });
    shoot(0);
    expect(run.shots.some((shot) => shot.machineGun && shot.y < wall.y - wall.d)).toBe(true);
  });

  it('keeps new shotgun chips opaque on both the first and second blast', () => {
    const run = newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_BREACH_RULES, standardPreview: true, destructibleWalls: true,
    });
    run.enemies = [];
    run.rocketAmmo = 0;
    run.rocketSelected = false;
    run.spareWeapon = undefined;
    run.ammo = 12;
    const { x, y } = run.level.start;
    place(run, x, y, Math.PI / 2);
    for (let blast = 1; blast <= 3; blast++) {
      fire(run);
      expect(run.level.wallBreaches!.size > 0).toBe(blast === 3);
      if (blast < 3) {
        expect([...run.level.wallImpacts!.values()].some(({ strength }) => strength === blast * 2)).toBe(true);
        for (let wait = 0; wait < 110; wait++) step(run, dt, idle);
      }
    }
  });

  it('unlocks the machine gun in a breach room and fires a long colorful burst before reloading', () => {
    const run = makeRun(true);
    run.secretMachineGun = true;
    run.enemies = [];
    run.secretLauncher = { x: 0, y: 0, z: 0, taken: true };
    step(run, dt, { ...idle, weaponAction: 4 });
    expect(run.machineGun).toBeUndefined();

    place(run, 76.5, 34.85, Math.PI / 2);
    fire(run);
    const pickup = run.machineGunPickup!;
    expect(pickup).toBeDefined();
    expect(cellAt(run.level, pickup.x, pickup.y)?.apartment).toBeDefined();
    for (const card of run.cards) card.taken = true;
    place(run, pickup.x, pickup.y, 0);
    step(run, dt, idle);
    const weapon = run.machineGun!;
    expect(pickup.taken).toBe(true);
    expect(weapon.selected).toBe(true);
    step(run, dt, { ...idle, weaponAction: 2 });
    expect(run.rocketSelected).toBe(true);
    expect(weapon.selected).toBe(false);

    place(run, run.level.start.x, run.level.start.y, run.level.heading);
    const began = run.elapsed;
    step(run, dt, { ...idle, weaponAction: 4, fire: true });
    const colors = new Set<number>();
    for (let tick = 0; tick < 600 && weapon.ammo > 0; tick++) {
      for (const shot of run.shots) if (shot.machineGun) colors.add(shot.color);
      step(run, dt, { ...idle, fire: true });
    }
    expect(colors.size).toBeGreaterThanOrEqual(4);
    expect(run.player.pitch).toBeGreaterThan(.6);
    expect(run.elapsed - began).toBeGreaterThan(3.9);
    expect(weapon.ammo).toBe(0);
    expect(weapon.reload).toBe(MACHINE_GUN_RELOAD);
    for (let tick = 0; tick < 360; tick++) step(run, dt, { ...idle, fire: true });
    expect(weapon.ammo).toBe(0);
    expect(weapon.reserve).toBe(MACHINE_GUN_MAGAZINE * 2);
    for (let tick = 0; tick < 160; tick++) step(run, dt, idle);
    expect(weapon.reload).toBe(0);
    expect(weapon.ammo).toBe(MACHINE_GUN_MAGAZINE);
    expect(weapon.reserve).toBe(MACHINE_GUN_MAGAZINE);
  });

  it('hides the bomb launcher with loot and lets several live bombs bounce before their fuses expire', () => {
    const run = makeRun(true);
    run.enemies = [];
    const { level } = run;
    step(run, dt, { ...idle, weaponAction: 3 });
    expect(run.grenadeSelected).toBe(false);
    expect(run.secretLauncher).toBeUndefined();

    const cards = run.cards.length;
    const packs = run.packs.length;
    place(run, 76.5, 34.85, Math.PI / 2);
    fire(run);
    const launcher = run.secretLauncher!;
    expect(cellAt(level, launcher.x, launcher.y)?.apartment).toBeDefined();
    expect(run.cards.length).toBeGreaterThan(cards);
    expect(run.packs.length).toBeGreaterThan(packs);
    expect(run.grenadeSelected).toBe(false);

    for (const card of run.cards) card.taken = true;
    place(run, launcher.x, launcher.y, 0);
    step(run, dt, idle);
    expect(launcher.taken).toBe(true);
    expect(run.grenadeSelected).toBe(true);
    const ammo = run.grenadeAmmo;
    const { x, y } = level.start;
    place(run, x, y, Math.PI / 2);
    for (let i = 0; i < 32; i++) step(run, dt, { ...idle, fire: true });
    expect(run.grenadeAmmo).toBe(ammo - 2);
    expect(run.grenades).toHaveLength(2);
    expect(run.grenades[0]!.vy).toBeLessThan(0);
    expect(run.events).not.toContain('grenade-pop');
    place(run, x, y - 5, 0);
    for (let i = 0; i < 160; i++) step(run, dt, idle);
    expect(run.events.filter((event) => event === 'grenade-pop')).toHaveLength(2);
    expect(run.grenades).toHaveLength(0);
  });

  it('puts a live guard on the approach side after a portal bypasses a gate', () => {
    const run = makeRun(true);
    const gate = run.level.gates[0]!;
    const guards = run.enemies.filter(({ guard }) => guard === gate.id);
    expect(guards.every(({ y }) => y > gate.y)).toBe(true);
    run.enemies = guards;
    place(run, gate.x, gate.y - 2, Math.PI / 2);
    step(run, dt, idle);
    const guard = guards.find(({ y }) => y < gate.y)!;
    expect(guard).toBeDefined();
    expect(free(run.level, guard.x, guard.y)).toBe(true);
    expect(gateClosed(run, gate)).toBe(true);
  });

  it('lets the local route finish from the office without revisiting skipped gates', () => {
    const run = makeRun(true);
    expect(run.level.gates.every((gate) => gateClosed(run, gate))).toBe(true);
    place(run, run.level.goal.x, run.level.goal.y, 0);
    step(run, dt, idle);
    expect(run.status).toBe('won');
  });

  it('reroutes a portal when its original landing becomes obstructed', () => {
    const run = makeRun(true);
    run.enemies = [];
    const { level } = run, { x, y } = level.start;
    place(run, x, y, Math.PI / 2);
    fire(run);
    const passages = level.wallPassages!, tile = at(Math.floor(x), Math.floor(y + 2));
    const entry = passages.gates.get(tile)!, oldTarget = entry.destination;
    const position = oldTarget.center;
    indexSolid(level, { x: position.x, y: position.y, w: 1.9, d: 1.9, bottom: position.z, top: position.z + 2.4 });
    for (let i = 0; i < 240 && !run.passageTravel; i++) step(run, dt, { ...idle, forward: 1 });
    expect(run.passageTravel).toBeDefined();
    expect(entry.destination).not.toBe(oldTarget);
    expect(passages.gates.size).toBe(1);
    expect(free(level, run.player.x, run.player.y)).toBe(true);
  });

  it('blocks movement until a shotgun blast opens the thin partition', () => {
    const run = makeRun(true);
    const { x, y } = run.level.gun;
    place(run, x, y, -Math.PI / 2);
    step(run, dt, { ...idle, weaponAction: 1 });
    expect(run.spareWeapon?.taken).toBe(true);
    expect(run.rocketSelected).toBe(false);
    const panel = run.level.destructibleWalls![0]!;
    place(run, panel.x, panel.y + 2, -Math.PI / 2);
    expect(free(run.level, panel.x, panel.y)).toBe(false);
    fire(run);
    expect(run.events.filter((event) => event === 'partition-break')).toHaveLength(1);
    expect(panel.holes).toHaveLength(1);
    expect(free(run.level, panel.x, panel.y)).toBe(true);
  });

  it('opens a shortcut between existing corridors by removing one wall section', () => {
    const run = makeRun(true);
    run.enemies = [];
    for (const prop of run.breakables) if (prop.kind === 'barrel') prop.broken = true;
    const { level } = run;
    place(run, 149.5, 104.5, 0);
    expect(cellAt(level, 150.5, 104.5)).toBeUndefined();
    expect(free(level, 151.5, 104.5)).toBe(true);
    fire(run);
    expect(free(level, 150.5, 104.5)).toBe(true);
    expect(run.events.filter((event) => event === 'wall-break')).toHaveLength(1);
  });

  it('builds a separate route with two breakable entrances and the same finish', () => {
    const run = makeRun(true);
    run.enemies = [];
    const { level } = run;
    const route = level.breachRoutes![0]!;
    const goal = { ...level.goal };
    const routeTile = route.path[Math.floor(route.path.length / 2)]!;
    const key = at(Math.floor(routeTile.x), Math.floor(routeTile.y));
    expect(level.stepsToGoal[key]).toBe(-1);
    expect(route.walls.every(({ x, y }) => cellAt(level, x, y) === undefined)).toBe(true);
    for (const [i, wall] of route.walls.entries()) {
      const mouth = route.mouths[i]!;
      const dx = wall.x - mouth.x, dy = wall.y - mouth.y;
      place(run, mouth.x - dx, mouth.y - dy, Math.atan2(dy, dx));
      run.rocketCooldown = 0;
      fire(run);
      expect(free(level, wall.x, wall.y)).toBe(true);
    }
    const tileOf = ({ x, y }: { x: number; y: number }) => at(Math.floor(x), Math.floor(y));
    const inside = new Set([...route.path, ...route.walls].map(tileOf));
    const seen = new Set([tileOf(route.walls[0])]);
    const queue = [route.walls[0]];
    for (const point of queue) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = { x: point.x + dx, y: point.y + dy }, tile = tileOf(next);
      if (!inside.has(tile) || seen.has(tile) || !canCross(level, Math.floor(point.x), Math.floor(point.y), dx, dy)) continue;
      seen.add(tile);
      queue.push(next);
    }
    expect(seen.has(tileOf(route.walls[1]))).toBe(true);
    expect(level.stepsToGoal[key]).toBeGreaterThan(0);
    expect(level.goal).toEqual(goal);
  });

  it.each([
    ['column', 134.5, 70.5],
    ['rack', 131.5, 86.5],
  ] as const)('breaks a %s and lets the player cross its footprint', (kind, x, y) => {
    const run = makeRun(true);
    run.enemies = [];
    const prop = run.level.props.find((item) => item.kind === kind && item.x === x && item.y === y)!;
    place(run, x + 2, y, Math.PI);
    expect(free(run.level, x, y)).toBe(false);
    fire(run);
    expect(prop.destroyed).toBe(true);
    expect(free(run.level, x, y)).toBe(true);
  });

  it('uses the barrel explosion to open masonry and kill an exposed snowman up close', () => {
    const run = makeRun(true);
    const { x, y } = run.level.start;
    const barrel = { x, y: y + .75 };
    expect(addBarrel(run.level, barrel, (solid) => indexSolid(run.level, solid))).toBe(true);
    // The test adds a barrel to a running map. A real round creates its state from the generated level.
    const item = run.level.breakables.at(-1)!;
    run.breakables.push({ ...item, broken: false });
    const source = run.enemies.find(({ kind, visitor }) => kind === 'scout' && !visitor)!;
    const enemy = { ...source, x: x + 1.4, y: barrel.y, z: item.base, home: { x: x + 1.4, y: barrel.y } };
    run.enemies = [enemy];
    place(run, x, y - 1.5, Math.PI / 2);
    run.player.pitch = -.37;
    fire(run);
    expect(run.breakables.at(-1)?.broken).toBe(true);
    expect(run.level.wallBreaches?.has(at(Math.floor(x), Math.floor(y + 2)))).toBe(true);
    expect(enemy.hp).toBe(0);
  });

  it('stuns a snowman shielded by the breached wall and kills it on a direct follow-up hit', () => {
    const run = makeRun(true);
    const route = run.level.breachRoutes![0]!;
    const { x, y } = route.walls[0];
    const mouth = route.mouths[0];
    const dx = x - mouth.x, dy = y - mouth.y;
    const source = run.enemies.find(({ kind, visitor }) => kind === 'scout' && !visitor)!;
    const enemy = { ...source, x: x + dx * 1.25, y: y + dy * 1.25, z: floorAt(run.level, mouth.x, mouth.y),
      home: { x: x + dx * 1.25, y: y + dy * 1.25 } };
    run.enemies = [enemy];
    place(run, mouth.x - dx, mouth.y - dy, Math.atan2(dy, dx));
    const hp = enemy.hp;
    fire(run);
    expect(enemy.hp).toBe(hp);
    expect(enemy.stagger).toBeGreaterThan(.6);
    const position = { x: enemy.x, y: enemy.y };
    for (let i = 0; i < 30; i++) step(run, dt, idle);
    expect({ x: enemy.x, y: enemy.y }).toEqual(position);
    place(run, mouth.x - dx, mouth.y - dy, Math.atan2(dy, dx));
    run.player.pitch = -.14;
    run.rocketCooldown = 0;
    fire(run);
    expect(enemy.hp).toBe(0);
  });

  it('removes collision only from the blasted part of a masonry divider', () => {
    const run = makeRun(true);
    const { level } = run;
    run.enemies = [];
    const { x, y } = level.start;
    const floor = floorAt(level, x, y);
    const divider = { x, y: y - 1.2, w: 2.75, d: .09, bottom: floor, top: floor + 3.1,
      axis: 'y', wallMaterial: 'masonry' } as const;
    indexSolid(level, divider);
    place(run, x, y, -Math.PI / 2);
    expect(free(level, x, divider.y)).toBe(false);
    fire(run);
    expect(run.events).toContain('wall-break');
    expect(free(run.level, x, divider.y)).toBe(true);
    expect(free(run.level, divider.x - 2, divider.y)).toBe(false);
  });

  it('chips masonry with a shotgun before a full opening and keeps existing levels intact without the flag', () => {
    const run = makeRun(true);
    const { x, y } = run.level.start;
    place(run, x, y, Math.PI / 2);
    run.rocketSelected = false;
    run.ammo = 2;
    fire(run);
    expect(run.level.wallBreaches?.size).toBeGreaterThan(0);
    expect(new Set([...run.level.wallBreaches!.values()].flatMap(({ holes }) => holes)).size).toBe(1);
    expect(run.level.wallPassages?.gates.size).toBe(0);
    expect(free(run.level, x, y + 2)).toBe(false);

    const regular = makeRun();
    place(regular, x, y, Math.PI / 2);
    fire(regular);
    expect(regular.events).toContain('rocket-impact');
    expect(regular.events).not.toContain('wall-break');
    expect(cellAt(regular.level, x, y + 2)).toBeUndefined();
  });

  it('opens the original 36 by 36 glass rink as a dead end and lets its panels break', () => {
    const run = makeRun(true);
    run.enemies = [];
    place(run, 86.5, 134.5, Math.PI);
    fire(run);
    const rink = run.level.iceRink!;
    expect(rink.right - rink.left).toBe(36);
    expect(rink.bottom - rink.top).toBe(36);
    expect(rink.spikeTip).toBeDefined();
    expect(rink.embedded?.arena.exit).toEqual(rink.embedded?.arena.entry);
    expect(run.level.wallPassages?.gates.size).toBe(0);
    expect(run.iceTiles).toHaveLength(rink.tiles.length);
    expect(run.secretLauncher).toBeDefined();
    expect(cellAt(run.level, run.secretLauncher!.x, run.secretLauncher!.y)?.apartment).toBeDefined();
    const { x, y } = rink.tiles[0]!;
    run.grenades.push({ x, y, z: (rink.embedded?.floor ?? 0) + .13, vx: 0, vy: 0, vz: 0, life: dt / 2 });
    step(run, dt, idle);
    expect(run.iceTiles[0]?.integrity).toBe(0);
    expect(floorAt(run.level, x, y)).toBe(rink.pitFloor);
  });

  it('spawns two headless runners on the hidden rink when the wall opens', () => {
    const run = makeRun(true);
    run.rinkKamikazes = true;
    run.enemies = [];
    place(run, 86.5, 134.5, Math.PI);
    fire(run);
    const rink = run.level.iceRink!;
    const runners = run.enemies.filter(({ roomAmbush }) => roomAmbush);
    expect(runners).toHaveLength(2);
    for (const runner of runners) {
      expect(runner).toMatchObject({ kind: 'kamikaze', hat: null, hp: 1, awake: true });
      expect(rink.tiles).toContainEqual(expect.objectContaining({ x: runner.home.x, y: runner.home.y }));
    }
    const runner = runners[0]!;
    const target = rink.tiles.find((tile) => Math.hypot(tile.x - runner.x, tile.y - runner.y) === 3)!;
    place(run, target.x, target.y, 0);
    step(run, dt, idle);
    expect(runner.windup).toBeGreaterThan(0);
    populateBreachLoot(run);
    expect(run.enemies.filter(({ roomAmbush }) => roomAmbush)).toEqual(runners);
  });

  it('detonates a bomb immediately when it touches a snowman', () => {
    const run = makeRun(true);
    const { level } = run, { x, y } = level.start;
    const actor = run.enemies.find(({ first }) => first)!;
    const floor = floorAt(level, x, y - 2);
    Object.assign(actor, { x, y: y - 2, z: floor });
    run.enemies = [actor];
    run.grenades.push({ x, y: y - 1.52, z: floor + .78, vx: 0, vy: -16, vz: 0, life: 1.1 });
    for (let i = 0; i < 6; i++) step(run, dt, idle);
    expect(run.events).toContain('grenade-pop');
    expect(run.grenades).toHaveLength(0);
    expect(actor.hp).toBe(0);
  });

  it('detonates on a grazing hit even when the center of the bomb misses', () => {
    const run = makeRun(true);
    run.grenadeContact = true;
    const { level } = run, { x, y } = level.start;
    const actor = run.enemies.find(({ first }) => first)!;
    const z = floorAt(level, x, y - 2);
    Object.assign(actor, { x, y: y - 2, z });
    run.enemies = [actor];
    const lane = x + actor.size * .59 + .07;
    expect(hitsSnowman(actor, { x: lane, y: actor.y, z: z + .78 }, level.fitted)).toBe(false);
    run.grenades.push({ x: lane, y: actor.y + .5, z: z + .78, vx: 0, vy: -16, vz: 0, life: 1.1 });
    for (let i = 0; i < 6; i++) step(run, dt, idle);
    expect(run.events).toContain('grenade-pop');
    expect(run.grenades).toHaveLength(0);
    expect(actor.hp).toBe(0);
  });

  it.each([{ rebalanced: false, damage: 4 }, { rebalanced: true, damage: 2 }])(
    'splits the stacked snowman into three armed sections (damage $damage)', ({ rebalanced, damage }) => {
    const run = newRun(14, 2, [], true, true, true, true, true, {
      ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, standardPreview: true, destructibleWalls: true,
      ...(rebalanced ? OMEGA_BALANCE_RULES : {}),
    });
    const { level } = run, { x, y } = level.start;
    const enemy = run.enemies.find(({ splitter }) => splitter)!;
    const floor = floorAt(level, x, y - 2.6);
    Object.assign(enemy, { x, y: y - 2.6, z: floor, first: undefined });
    run.enemies = [enemy];
    run.packs[0]!.taken = true;
    run.encountersAt = 0;
    run.player.hp = 150;
    const damagePerPellet = new Set<number | undefined>();
    for (let i = 0; i < 200; i++) {
      step(run, dt, idle);
      for (const shot of run.shots) if (shot.hostile) damagePerPellet.add(shot.damage);
    }
    expect(run.enemies.map(({ splitPart }) => splitPart)).toEqual([0, 1, 2]);
    expect(run.enemies.every(({ kind }) => kind === 'gunner')).toBe(true);
    expect(run.events).toContain('enemy-fire');
    expect(damagePerPellet).toEqual(new Set([damage]));
  });

  it('uses the heavy blast from a bomb to open a passable hole in masonry', () => {
    const run = makeRun(true);
    run.enemies = [];
    const { level } = run, { x, y } = level.start;
    const floor = floorAt(level, x, y);
    const origin = { x, y: y + 1.22, z: floor + .12 };
    place(run, x, y - 3.2, 0);
    run.grenades.push({ ...origin, vx: 0, vy: 0, vz: 0, life: dt / 2 });
    step(run, dt, idle);
    expect(run.events).toContain('grenade-pop');
    expect(run.events).toContain('wall-break');
    expect(level.wallPassages?.gates.size).toBeGreaterThan(0);
    expect(free(level, x, y + 2)).toBe(true);
  });

  it('consumes the standard rocket load and runs out of ammunition in the preview', () => {
    const run = makeRun(true);
    run.enemies = [];
    expect(run.rocketAmmo).toBe(3);
    for (let i = 0; i < 465; i++) step(run, dt, { ...idle, fire: true });
    expect(run.events.filter((event) => event === 'rocket-fire')).toHaveLength(3);
    expect(run.rocketAmmo).toBe(0);
    expect(run.events).toContain('empty');
  });

  it('cuts the rimmed opening into the original surface geometry', () => {
    const hole = makeWallHole('y', { x: .34, y: 0, z: 2.2 });
    const wall = new PlaneGeometry(6, 4);
    const cut = clipWallGeometry(wall, new Matrix4().makeTranslation(0, 2, 0), [hole]);
    const position = cut.attributes.position!;
    let area = 0;
    for (let i = 0; i < position.count; i += 3) {
      const a = new Vector3().fromBufferAttribute(position, i);
      const b = new Vector3().fromBufferAttribute(position, i + 1);
      const c = new Vector3().fromBufferAttribute(position, i + 2);
      area += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    const holeArea = hole.outline.reduce((sum, a, i) => {
      const b = hole.outline[(i + 1) % hole.outline.length]!;
      return sum + a.across * b.height - b.across * a.height;
    }, 0) / 2;
    expect(area).toBeCloseTo(24 - holeArea, 4);
    const rim = wallHoleRim({ x: 0, y: 0, w: 3, d: .5, bottom: 0, top: 4 }, [hole]);
    expect(rim.attributes.position!.count).toBeGreaterThan(hole.outline.length * 6);
  });

  it('clears a side-on backing face within a breakthrough and preserves the wall above it', () => {
    const hole = makeWallHole('y', { x: .25, y: 0, z: 1.54 }, undefined, 23);
    const side = new PlaneGeometry(1, 3.2).rotateY(Math.PI / 2).translate(.25, 1.6, .5);
    const clipped = clipWallGeometry(side, new Matrix4(), [hole]);
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const backing = new Mesh(clipped, material);
    const center = new Raycaster(new Vector3(-1, 1.54, .5), new Vector3(1, 0, 0));
    const top = new Raycaster(new Vector3(-1, 3.06, .5), new Vector3(1, 0, 0));
    expect(center.intersectObject(backing)).toHaveLength(0);
    expect(top.intersectObject(backing).length).toBeGreaterThan(0);
    side.dispose();
    clipped.dispose();
    material.dispose();
  });

  it('builds the same rim and wall cut for repeated hits inside one aperture', () => {
    const hole = makeWallHole('y', { x: .15, y: 0, z: 1.55 }, 1.41, 5);
    const wall = new PlaneGeometry(4, 3.2).translate(0, 1.6, 0);
    const bounds = { x: 0, y: .5, w: 2, d: .5, bottom: 0, top: 3.2 };
    const repeated = Array.from({ length: 34 }, () => hole);
    const oneRim = wallHoleRim(bounds, [hole]), burstRim = wallHoleRim(bounds, repeated);
    const oneCut = clipWallGeometry(wall, new Matrix4(), [hole]);
    const burstCut = clipWallGeometry(wall, new Matrix4(), repeated);
    expect(burstRim.attributes.position!.array).toEqual(oneRim.attributes.position!.array);
    expect(burstCut.attributes.position!.array).toEqual(oneCut.attributes.position!.array);
    [wall, oneRim, burstRim, oneCut, burstCut].forEach((geometry) => geometry.dispose());
  });

  it('breaks along varied courses of brick even at the same impact position', () => {
    const impact = { x: 2.8, y: 1, z: 2.1 };
    const first = makeWallHole('y', impact, undefined, 1);
    const second = makeWallHole('y', impact, undefined, 2);
    expect(first.outline).not.toEqual(second.outline);
    expect(first.outline.every(({ across, height }, i, outline) => {
      const previous = outline[(i + outline.length - 1) % outline.length]!;
      return across === previous.across || height === previous.height;
    })).toBe(true);
  });
});
