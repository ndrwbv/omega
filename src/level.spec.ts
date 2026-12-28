import { describe, expect, it } from 'vitest';
import { at, canCross, cellAt, distance, floorAt, free, generateLevel, nearbySolids, openAt, shopPoint, SIZE, type Point } from './level';
import { OmegaRecorder, replayOmega } from './replay';
import { makeRouteArrowGeometry } from './route-arrows';
import { routeArrowMarkers } from './route-markers';
import { SNOW_LOOK, SNOW_SECTIONS } from './snow-style';
import { BUSY_VISITOR_SCALE, shopFixtures, TOY_VISITOR_BODY } from './shop-fixtures';
import { encounterReady, firstSnowmanInSight, FIRST_ENCOUNTER_DELAY, FIRE_TIME, hitsSnowman, INSPECT_TIME, LOAD_TIME, newRun, step, visitorSquash, type Controls, type Run } from './simulation';

const neutral: Controls = { forward: 0, strafe: 0, turn: 0, fire: false, jump: false, sprint: false };
const tick = (run: Run, seconds: number, input = neutral) => {
  const dt = 1 / 60;
  for (let i = 0; i < Math.round(seconds / dt); i++) step(run, dt, input);
};

describe('Омега Плаза', () => {
  const currentRules = {
    fitted: true, toyVisitors: true, busyVisitors: true, shopPassages: true, wading: true,
    expandedShops: true, interruptInspect: true, visitorReactions: true, variedRoutes: true, headBursts: true,
    furnishedRooms: true, mazeEncounters: true, wideServerAisles: true, coatroomDoorway: true, garageGuests: true,
    startingLoadout: true, enclosedShops: true, linearOpening: true,
  } as const;
  const progressiveRules = { ...currentRules, progressiveRoutes: true } as const;

  it('сохраняет короткий прямой маршрут в записи со старыми правилами', () => {
    for (let seed = 0; seed < 24; seed++) {
      for (const number of [1, 2]) {
        const { level, armed, ammo } = newRun(seed, number, [], true, true, true, true, true, currentRules);
        expect(level.chalk.at(-1)).toEqual(level.goal);
        expect(level.chalk).toHaveLength(level.start.y - level.goal.y + 1);
        expect(level.chalk.every(({ x }) => x === level.start.x)).toBe(true);
        expect(level.chalk.length).toBeLessThan(80);
        expect(level.sideHalls).toEqual([]);
        expect(level.shops).toEqual([]);
        expect(level.arenas).toHaveLength(1);
        expect(level.aquarium ?? level.garage ?? level.secretGarden).toBeUndefined();
        expect(armed).toBe(number === 2);
        expect(ammo).toBe(number === 2 ? 7 : 0);
      }
    }
    const { level } = newRun(5, 3, [], true, true, true, true, true, currentRules);
    expect(level.shops.length).toBeGreaterThan(1);
    expect(level.arenas.length).toBeGreaterThan(1);
    expect(level.chalk.some(({ x }) => x !== level.start.x)).toBe(true);
  });

  it('сохраняет полноценный первый уровень и постепенно добавляет дополнительные маршруты', () => {
    for (let seed = 0; seed < 24; seed++) {
      const getLevel = (number: number) => newRun(seed, number, [], true, true, true, true, true, progressiveRules).level;
      const first = getLevel(1), second = getLevel(2), third = getLevel(3);
      expect(first.arenas.map(({ theme }) => theme).sort()).toEqual(['cubicles', 'factory', 'gray', 'locker-room', 'plush']);
      expect(first.shops.length).toBeGreaterThan(3);
      expect(first.chalk.length).toBeGreaterThan(450);
      expect(new Set(first.chalk.map(({ x, y }) => cellAt(first, x, y)?.sector)))
        .toEqual(new Set(['tower', 'stairs', 'street', 'dodo']));
      expect(first.chalk.some(({ x }) => x !== first.start.x)).toBe(true);
      const markers = routeArrowMarkers(first);
      expect(markers[0]?.at).toEqual(first.chalk[4]);
      const firstBend = first.chalk.find(({ x }, i) => i > 0 && x !== first.chalk[i - 1]!.x)!;
      expect(markers.find(({ at }) => at === first.chalk[first.chalk.indexOf(firstBend) - 1])?.direction.y).toBe(0);
      expect(first.arenas.every(({ entry, exit, alternateEntry, upper }) =>
        entry.y === exit.y && alternateEntry === undefined && upper.length === 0)).toBe(true);
      expect(first.shops.every(({ passage }) => passage === undefined)).toBe(true);
      expect(first.garage ?? first.aquarium).toBeUndefined();
      const server = first.arenas.find(({ theme }) => theme === 'gray')!;
      for (let x = Math.min(server.entry.x, server.exit.x); x <= Math.max(server.entry.x, server.exit.x); x++) {
        expect(free(first, x, server.entry.y)).toBe(true);
      }
      expect(second.arenas.every(({ alternateEntry }) => alternateEntry === undefined)).toBe(true);
      expect(third.arenas.some(({ alternateEntry }) => alternateEntry)).toBe(true);
      for (const [index, level] of [first, second, third].entries()) {
        expect(level.chalk.at(-1)).toEqual(level.goal);
        if (index < 2) expect(level.sideHalls).toHaveLength(index * 2);
        else expect(level.sideHalls.length).toBeGreaterThan(second.sideHalls.length);
        expect(level.platformRoom).toBeUndefined();
        if (index >= 2) continue;
        const opponents = level.spawns.filter(({ visitor }) => !visitor);
        for (const p of [...level.sideHalls, ...opponents, ...level.packs, ...level.heals]) {
          expect(level.stepsToGoal[at(Math.floor(p.x), Math.floor(p.y))],
            `seed ${seed}, level ${level.number}, point ${JSON.stringify(p)}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('проходит обучение первого уровня и воспроизводит забег до офиса', async () => {
    const run = newRun(5, 1, [], true, true, true, true, true, currentRules);
    const recorder = new OmegaRecorder();
    const take = (until: () => boolean, controls: Partial<Controls>) => {
      for (let frame = 0; frame < 60 * 45 && run.status === 'playing' && !until(); frame++) {
        recorder.step(run, { ...neutral, ...controls, yaw: run.level.heading, pitch: 0 });
      }
      expect(until()).toBe(true);
    };
    take(() => run.player.y < run.level.start.y - 2, { forward: 1, intro: 'controls' });
    expect(run.heals[0]!.taken).toBe(false);
    take(() => run.heals[0]!.taken, { forward: 1, intro: 'cocoa' });
    expect(run.player.hp).toBe(100);
    take(() => run.armed, { forward: 1, intro: 'gun' });
    take(() => firstSnowmanInSight(run) && run.packs[0]!.taken, { forward: 1 });
    take(() => run.enemies[0]!.hp === 0, { fire: true });
    take(() => run.status === 'won', { forward: 1, fire: true });
    const replay = await replayOmega({ seed: 5, level: 1, ownedCards: [], ...currentRules }, recorder.encode());
    expect(replay).toMatchObject({ status: 'won', melted: run.melted, points: run.score });
  });

  it('проводит обучение до первого выстрела на полноценной карте', async () => {
    const seed = 5;
    const run = newRun(seed, 1, [], true, true, true, true, true, progressiveRules);
    const recorder = new OmegaRecorder();
    const target = run.enemies.find(({ first }) => first)!;
    const take = (until: () => boolean, controls: Partial<Controls>, yaw = () => run.level.heading) => {
      for (let frame = 0; frame < 300 && run.status === 'playing' && !until(); frame++) {
        recorder.step(run, { ...neutral, ...controls, yaw: yaw(), pitch: 0 });
      }
      expect(until(), `player (${run.player.x}, ${run.player.y}), target (${target.x}, ${target.y})`).toBe(true);
    };
    take(() => run.player.y < run.level.start.y - 2, { forward: 1, intro: 'controls' });
    take(() => run.heals[0]!.taken, { forward: 1, intro: 'cocoa' });
    take(() => run.armed, { forward: 1, intro: 'gun' });
    take(() => run.packs[0]!.taken && run.player.y <= target.y + 1.75, { forward: 1 });
    const aim = () => Math.atan2(target.y - run.player.y, target.x - run.player.x);
    take(() => firstSnowmanInSight(run), {}, aim);
    take(() => target.hp === 0, { fire: true }, aim);
    const replay = await replayOmega({ seed, level: 1, ownedCards: [], ...progressiveRules }, recorder.encode());
    expect(replay).toMatchObject({ status: 'playing', melted: run.melted, points: run.score });
  });

  it('выдает стартовый дробовик со второго уровня и дает выпить первое какао', () => {
    const rules = { startingLoadout: true, interruptInspect: true } as const;
    const first = newRun(5, 1, [], true, true, true, true, true, rules);
    expect(first.player.hp).toBe(95);
    expect(first.armed).toBe(false);
    expect(first.ammo).toBe(0);
    for (const number of [2, 4, 20]) {
      const run = newRun(5, number, [], true, true, true, true, true, rules);
      const { player } = run;
      expect(player.hp).toBe(95);
      expect(run.armed).toBe(true);
      expect(run.ammo).toBe(7);
      expect(run.inspect).toBe(0);
      expect(run.packs[0]!.taken).toBe(true);
      expect(encounterReady(run)).toBe(false);
      tick(run, .05, { ...neutral, fire: true });
      expect(run.events).toContain('fire');
      expect(run.ammo).toBe(6);

      const cocoa = run.heals[0]!;
      const z = floorAt(run.level, cocoa.x, cocoa.y);
      Object.assign(player, { x: cocoa.x, y: cocoa.y, z, eyeZ: z });
      tick(run, .05);
      expect(cocoa.taken).toBe(true);
      expect(player.hp).toBe(100);
      expect(run.events).toContain('heal');
      tick(run, FIRST_ENCOUNTER_DELAY);
      expect(encounterReady(run)).toBe(true);
    }
    const previous = newRun(5, 4, [], true, true, true, true, true);
    expect(previous.player.hp).toBe(100);
    expect(previous.armed).toBe(false);
  });

  it('ставит гараж и аквариум после середины маршрута и замыкает боковые стены всех магазинов', () => {
    let garageCount = 0, aquariumCount = 0;
    const enclosedKinds = new Set<string>();
    for (let seed = 0; seed < 32; seed++) {
      const { level } = newRun(seed, 1 + seed % 8, [], true, true, true, true, true, {
        expandedShops: true, variedRoutes: true, furnishedRooms: true, mazeEncounters: true,
        wideServerAisles: true, coatroomDoorway: true, garageGuests: true, startingLoadout: true, enclosedShops: true,
      });
      expect(level.chalk.at(-1), `seed ${seed}`).toEqual(level.goal);
      const progressAt = (p: Point) => {
        const steps = level.stepsToGoal[at(Math.floor(p.x), Math.floor(p.y))]!;
        expect(steps).toBeGreaterThan(0);
        return 1 - steps / (level.chalk.length - 1);
      };
      if (level.garage) {
        garageCount++;
        const { x, y, direction } = level.garage;
        const door = { x: x - direction * 5, y: y + .5 };
        expect(free(level, door.x, door.y)).toBe(true);
        expect(progressAt(door)).toBeGreaterThan(.50);
      }
      if (level.aquarium) {
        aquariumCount++;
        for (const door of level.aquarium.doors) {
          expect(free(level, door.x, door.y)).toBe(true);
          expect(progressAt(door)).toBeGreaterThan(.78);
        }
      }
      for (const shop of level.shops) {
        enclosedKinds.add(shop.kind);
        expect(shop.sideWalls).toHaveLength(2);
        for (const wall of shop.sideWalls!) {
          expect(wall.doors).toHaveLength(0);
          for (const at of [-wall.width / 2 + .07, 0, wall.width / 2 - .07]) {
            const point = shopPoint(wall, at, 0);
            expect(nearbySolids(level, point.x, point.y, .01).some((solid) =>
              solid.blocksShots && solid.bottom === wall.z && solid.top === wall.z + wall.height)).toBe(true);
          }
        }
        expect(free(level, shop.x, shop.y)).toBe(true);
      }
    }
    expect(garageCount).toBeGreaterThan(5);
    expect(aquariumCount).toBeGreaterThan(5);
    expect(enclosedKinds).toEqual(new Set(['drinkit', 'bakery', 'confectionery', 'books', 'eurospar', 'dumplings']));
  });

  it('проводит змейкой между стойками и оставляет оба входа аквариума проходимыми', () => {
    const rackLayouts = new Set<string>(), tankLayouts = new Set<string>();
    let withoutAquarium = 0;
    for (let seed = 0; seed < 32; seed++) {
      const level = generateLevel(seed, 1 + seed % 8, true, true, true, true, true, true, true, true);
      expect(level.chalk.at(-1)).toEqual(level.goal);
      const server = level.arenas.find(({ color }) => color === 'server')!;
      const route = level.chalk.filter(({ x, y }) => cellAt(level, x, y)?.finish === 'server');
      expect(Math.min(...route.map(({ y }) => y))).toBeLessThan(server.y - 3);
      expect(Math.max(...route.map(({ y }) => y))).toBeGreaterThan(server.y + 3);
      rackLayouts.add(level.props.filter(({ kind }) => kind === 'rack').map(({ x, y }) => [x - server.x, y - server.y]).join(';'));
      const room = level.aquarium;
      if (!room) {
        withoutAquarium++;
        continue;
      }

      const tanks = level.breakables.filter(({ kind }) => kind === 'tank');
      const [a, b] = room.doors;
      const side = Math.sign(tanks[0]!.x - a.x);
      expect(free(level, a.x, a.y)).toBe(true);
      expect(free(level, b.x, b.y)).toBe(true);
      expect(free(level, (a.x + b.x) / 2, (a.y + b.y) / 2)).toBe(false);
      const start = { x: Math.floor(a.x + .5 * side), y: Math.floor(a.y) };
      const exit = at(Math.floor(b.x + .5 * side), Math.floor(b.y));
      const pending = [start];
      const reached = new Set([at(start.x, start.y)]);
      for (let i = 0; i < pending.length; i++) {
        const { x, y } = pending[i]!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const next = at(x + dx, y + dy);
          if (reached.has(next) || cellAt(level, x + dx, y + dy)?.finish !== 'aquarium' || !canCross(level, x, y, dx, dy)) continue;
          reached.add(next);
          pending.push({ x: x + dx, y: y + dy });
        }
      }
      expect(reached.has(exit), `seed ${seed}`).toBe(true);
      expect(level.spawns.some((guest) => guest.gardener && free(level, guest.x, guest.y))).toBe(true);
      expect(room.waterfalls.map(({ style }) => style)).toEqual(['curtain', 'steps', 'jets']);
      tankLayouts.add(tanks.map(({ width, y }) => [width, y - a.y]).join(';'));
    }
    expect(rackLayouts.size).toBeGreaterThan(20);
    expect(tankLayouts.size).toBeGreaterThan(8);
    expect(withoutAquarium).toBeGreaterThan(0);
  });

  it('дает три метра на поворотах серверного лабиринта и ставит доску прямо перед стартом', () => {
    for (let seed = 0; seed < 32; seed++) {
      const level = generateLevel(seed, 1 + seed % 8, true, true, true, true, true, true, true, true, true, true);
      expect(level.chalk.at(-1), `seed ${seed}`).toEqual(level.goal);
      const racks = level.props.filter(({ kind }) => kind === 'rack');
      const columns = [...new Set(racks.map(({ x }) => x))].sort((a, b) => a - b);
      expect(columns.length).toBeGreaterThanOrEqual(3);
      expect(columns.slice(1).every((x, i) => x - columns[i]! >= 4)).toBe(true);
      const openings = columns.map((x) => {
        const rows = racks.filter((rack) => rack.x === x).map(({ y }) => y);
        const first = Math.min(...rows), last = Math.max(...rows);
        const near = [1, 2, 3].every((offset) => free(level, x, first - offset, .40));
        const far = [1, 2, 3].every((offset) => free(level, x, last + offset, .40));
        return near ? -1 : far ? 1 : 0;
      });
      expect(openings.every((side, i) => side && (i === 0 || side !== openings[i - 1]))).toBe(true);

      const board = level.honorsBoard!;
      expect(Math.abs(board.x - level.start.x) / (level.start.y - board.y)).toBeLessThan(.10);
      expect(cellAt(level, board.x, board.y)?.finish).toBe('coatroom');
      expect(cellAt(level, board.x, board.y - .1)).toBeUndefined();
      expect(level.chalk.find((p) => Math.floor(p.y) === 160)?.x).not.toBe(level.start.x);
    }
  });

  it('выводит из гардеробной прямо через единственную дверь в сплошной стене', () => {
    for (const seed of [0, 1, 5, 7]) {
      const run = newRun(seed, 4, [], true, true, true, true, true, {
        expandedShops: true, variedRoutes: true, furnishedRooms: true, mazeEncounters: true,
        wideServerAisles: true, coatroomDoorway: true,
      });
      const { level, player } = run;
      const wall = level.coatroomWall!;
      const { x, y, z } = wall;
      expect(wall.doors).toMatchObject([{ offset: 0 }]);
      expect(level.chalk.at(-1)).toEqual(level.goal);
      expect(level.chalk.filter((p) => p.y > y && p.y <= level.start.y).every((p) => p.x === x)).toBe(true);
      expect(level.honorsBoard!.x).toBeGreaterThan(x + wall.doors[0]!.width / 2);
      expect(nearbySolids(level, level.honorsBoard!.x, y, .01).some((solid) => solid.blocksShots && solid.bottom === z)).toBe(true);

      for (const dx of [-3.49, -2.4, -1.23, 1.23, 2.4, 3.49]) {
        expect(nearbySolids(level, x + dx, y, .005).some((solid) =>
          solid.blocksShots && solid.bottom === z && solid.top === z + wall.height)).toBe(true);
      }
      expect(nearbySolids(level, x, y, .005).filter(({ blocksShots }) => blocksShots)).toMatchObject([
        { top: z + wall.height },
      ]);
      run.enemies = [];
      for (const dx of [-2.4, -1.25, 0, 1.25, 2.4]) {
        for (const jump of [false, true]) {
          Object.assign(player, { x: x + dx, y: y + 1.1, z, eyeZ: z, a: -Math.PI / 2,
            vx: 0, vy: 0, vertical: 0, jumpHeld: false, grounded: true });
          tick(run, .85, { ...neutral, forward: 1, jump });
          // Jumping into the door header is blocked until the player lands.
          if (dx === 0) expect(player.y, `seed ${seed}, jump ${jump}`).toBeLessThan(y - .25);
          else expect(player.y, `seed ${seed}, offset ${dx}, jump ${jump}`).toBeGreaterThan(y);
        }
      }
    }
  });

  it('отмечает маршрут отдельными стрелками без дубликатов, с направлением через повороты', () => {
    const level = generateLevel(5, 4, true, true, true, true, true, true, true, true, true, true);
    const markers = routeArrowMarkers(level);
    expect(markers.length).toBeGreaterThan(30);
    expect(markers.length).toBeLessThan(level.chalk.length / 3);
    for (const [i, arrow] of markers.entries()) {
      const next = level.chalk[level.chalk.indexOf(arrow.at) + 1]!;
      expect({ x: arrow.at.x + arrow.direction.x, y: arrow.at.y + arrow.direction.y }).toEqual(next);
      expect(markers.slice(0, i).every(({ at }) => distance(at, arrow.at) >= 2.4)).toBe(true);
      expect(cellAt(level, arrow.at.x, arrow.at.y)?.finish).not.toBe('sludge');
    }
    const geometry = makeRouteArrowGeometry(level);
    expect(geometry.getIndex()!.count).toBe(markers.length * 18);
    geometry.dispose();
  });

  it('выстрел с прохода пробивает аквариум, выпускает воду и оставляет лужу', () => {
    const run = newRun(0, 1, [], true, true, true, true, true, { furnishedRooms: true });
    const { level, player } = run;
    const tank = run.breakables.find(({ kind }) => kind === 'tank')!;
    expect(tank).toBeDefined();
    expect(free(level, tank.x, tank.y)).toBe(false);
    run.enemies = [];
    run.armed = true;
    run.ammo = 2;
    Object.assign(player, { x: tank.x, y: tank.y + 1.5, z: tank.base, eyeZ: tank.base, a: -Math.PI / 2 });
    expect(free(level, player.x, player.y)).toBe(true);
    tick(run, .12, { ...neutral, fire: true });
    expect(tank.rupture?.outward).toEqual({ x: 0, y: 1 });
    expect(tank.broken).toBe(true);
    expect(run.events).toContain('shatter');
    expect(run.particles.some(({ kind }) => kind === 'water')).toBe(true);
    expect(run.puddles).toHaveLength(1);
    expect(free(level, tank.x, tank.y, undefined, run.breakables)).toBe(true);
  });

  it('второй аквариум остается целым до следующего выстрела', () => {
    const run = newRun(0, 1, [], true, true, true, true, true, { furnishedRooms: true, mazeEncounters: true });
    const [first, second] = run.breakables.filter(({ kind }) => kind === 'tank');
    const target = first!;
    const x = (target.x + second!.x) / 2;
    run.enemies = [];
    run.armed = true;
    run.ammo = 2;
    Object.assign(run.player, { x, y: target.y - 1.5, z: target.base, eyeZ: target.base, a: Math.PI / 2 });
    tick(run, .22, { ...neutral, fire: true });
    expect(target.broken).toBe(true);
    expect(second!.broken).toBe(false);
    expect(run.breakables.filter(({ kind, broken }) => kind === 'tank' && broken)).toHaveLength(1);
    tick(run, .80);
    tick(run, .22, { ...neutral, fire: true });
    expect(second!.broken).toBe(true);
    expect(run.breakables.filter(({ kind, broken }) => kind === 'tank' && broken)).toHaveLength(2);
  });

  it('попадает в пятерых кокодемонов в гараже, в том числе в движении', () => {
    for (const seed of [0, 3]) {
      const run = newRun(seed, 4, [], true, true, true, true, true, {
        furnishedRooms: true, mazeEncounters: true, wideServerAisles: true, coatroomDoorway: true,
        garageGuests: true, visitorReactions: true,
      });
      const room = run.level.garage!;
      const { player } = run;
      const guests = run.enemies.filter(({ garageGuest }) => garageGuest !== undefined);
      expect(guests).toHaveLength(5);
      run.enemies = guests;
      run.armed = true;
      run.ammo = 10;
      Object.assign(player, { x: room.x, y: room.y, z: room.z, eyeZ: room.z });
      tick(run, .05);
      const walking = guests[4]!;
      const from = { x: walking.x, y: walking.y };
      tick(run, 1.6);
      expect(distance(walking, from)).toBeGreaterThan(.3);

      for (const guest of guests) {
        for (let shot = 1; shot <= 2; shot++) {
          const y = guest.y + (guest.y - room.y > 1.7 ? -1.15 : 1.15);
          const targetZ = guest.z + TOY_VISITOR_BODY.height;
          Object.assign(player, { x: guest.x, y, z: room.z, eyeZ: room.z,
            a: Math.atan2(guest.y - y, 0), pitch: Math.atan2(targetZ - room.z - 1.57, Math.abs(guest.y - y)) });
          tick(run, .11, { ...neutral, fire: true });
          expect(guest.hp, `seed ${seed}, guest ${guest.garageGuest}, shot ${shot}`).toBe(2 - shot);
          tick(run, .75);
        }
        expect(guest.downAt).not.toBeNull();
      }
      expect(player.hp).toBe(100);
      expect(run.events).toContain('visitor-cry');
    }
  });

  it('после убийства кокодемона остальные бросаются на игрока и доводят засаду до поражения', () => {
    const run = newRun(14, 8, [], true, true, true, true, true, {
      ...progressiveRules, garageRetaliation: true, rocketJump: true, weaponSlots: true,
    });
    const room = run.level.garage!;
    const [target, ...survivors] = run.enemies.filter(({ garageGuest }) => garageGuest !== undefined);
    expect(survivors).toHaveLength(4);
    run.enemies = [target!, ...survivors];
    Object.assign(run.player, { x: target!.x, y: target!.y + 1.15, z: room.z, eyeZ: room.z,
      a: -Math.PI / 2, pitch: Math.atan2(1.29 - 1.57, 1.15) });
    tick(run, .15, { ...neutral, fire: true });
    expect(target!.hp).toBe(1);
    expect(run.garageRevenge).toBeUndefined();
    tick(run, .75);
    tick(run, .15, { ...neutral, fire: true });
    expect(target!.hp).toBe(0);
    expect(run.garageRevenge).toBeDefined();
    expect(run.player.hp).toBe(95);

    const start = { ...run.player }, ammo = run.ammo;
    const from = survivors.map((enemy) => ({ ...enemy }));
    run.spareWeapon!.taken = true;
    run.rocketAmmo = 2;
    const resisting = { ...neutral, fire: true, jump: true, forward: 1, strafe: 1, turn: 1, weaponAction: 2 } as const;
    tick(run, .55, resisting);
    expect(survivors.every((enemy) => enemy.awake)).toBe(true);
    expect(survivors.filter((enemy, index) => distance(enemy, from[index]!) > .2).length).toBeGreaterThanOrEqual(3);
    expect(survivors.some((enemy) => distance(enemy, run.player) < 1.35 && enemy.strike > 0)).toBe(true);
    tick(run, 2.5, resisting);
    expect(run.player).toMatchObject({ x: start.x, y: start.y, z: start.z, hp: 0 });
    expect(run.player.a).not.toBe(start.a);
    expect(run.ammo).toBe(ammo);
    expect(run.rocketAmmo).toBe(2);
    expect(run.rocketSelected).toBe(false);
    expect(run.status).toBe('lost');
    expect(run.events.filter((event) => event === 'hurt')).toHaveLength(6);
  });

  it('меняет лабиринты и комнаты между забегами и оставляет туннель до первого зала сухим', () => {
    const themes = new Set<string>(), rooms = new Set<boolean>(), populated = new Set<string>(), loot = new Set<string>();
    for (let seed = 0; seed < 32; seed++) {
      const level = generateLevel(seed, 4, true, true, true, true, true, true, true, true, true);
      expect(level.chalk.at(-1)).toEqual(level.goal);
      expect(level.slimeCrossings).toHaveLength(0);
      expect(level.platformRoom).toBeDefined();
      rooms.add(Boolean(level.garage));
      if (level.garage) {
        const { x, y, direction } = level.garage;
        const door = x - direction * 5;
        expect(free(level, door, y + .5)).toBe(true);
        expect(free(level, door, y - 2.5)).toBe(false);
      }
      if (level.aquarium?.look) themes.add(JSON.stringify(level.aquarium.look));
      for (const spawn of level.spawns) {
        if (spawn.visitor) continue;
        const finish = cellAt(level, spawn.x, spawn.y)?.finish;
        if (finish === 'server' || finish === 'aquarium') {
          expect(free(level, spawn.x, spawn.y, .83)).toBe(true);
          populated.add(finish);
        }
      }
      for (const p of [...level.packs, ...level.heals]) {
        const finish = cellAt(level, p.x, p.y)?.finish;
        if (finish === 'server' || finish === 'aquarium') loot.add(finish);
      }
    }
    expect(themes.size).toBeGreaterThan(3);
    expect(rooms).toEqual(new Set([true, false]));
    expect(populated).toEqual(new Set(['server', 'aquarium']));
    expect(loot).toEqual(populated);
  });

  it('обносит зимний сад стенами с двумя доступными дверями, сохраняет магазины и не дублирует следы', () => {
    let gardens = 0;
    let shopsWithPassages = 0;
    for (let seed = 0; seed < 30; seed++) {
      const number = 1 + seed % 6;
      const level = generateLevel(seed, number, true, true, true, true, true, true, true, true);
      expect(level.chalk.at(-1), `seed ${seed}, уровень ${number}`).toEqual(level.goal);
      for (const shop of level.shops) {
        expect(shop.frontHeight).toBeGreaterThan(3.19);
        expect(shop.rearWall?.height).toBeGreaterThan(3);
        if (shop.kind !== 'drinkit') expect(shop.width).toBeGreaterThan(13);
        if (!shop.passage) continue;
        shopsWithPassages++;
        expect(free(level, shop.passage.from.x, shop.passage.from.y)).toBe(true);
        expect(shop.rearWall!.doors).not.toHaveLength(0);
      }
      if (level.gardenWalls) {
        gardens++;
        const walls = level.gardenWalls;
        expect(walls).toHaveLength(4);
        const doorWalls = walls.filter(({ doors }) => doors.length);
        expect(doorWalls).toHaveLength(2);
        for (const wall of doorWalls) {
          const door = wall.doors[0]!;
          const { x, y } = shopPoint(wall, door.offset, 0);
          expect(free(level, x, y)).toBe(true);
          const solid = shopPoint(wall, -wall.width / 2 + .38, 0);
          expect(free(level, solid.x, solid.y)).toBe(false);
          expect(level.chalk.some((point) => distance(point, { x, y }) < 1)).toBe(true);
        }
      }
      const tracks = level.chalk;
      expect(tracks.length).toBeGreaterThan(15);
      expect(tracks.slice(1).every((p, i) => distance(p, tracks[i]!) === 1)).toBe(true);
      expect(new Set(tracks.map(({ x, y }) => at(Math.floor(x), Math.floor(y)))).size).toBe(tracks.length);
    }
    expect(gardens).toBeGreaterThan(5);
    expect(shopsWithPassages).toBeGreaterThan(0);
  });

  it('иногда проводит к выходу насквозь через сад и выводит из зала через обе боковые стены', () => {
    const directions = new Set<number>();
    const gardenVariants = new Set<boolean>();
    for (let seed = 0; seed < 24; seed++) {
      const number = 1 + seed % 6;
      const level = generateLevel(seed, number, true, true, true, true, true, true, true);
      expect(level.chalk.at(-1), `seed ${seed}, level ${number}`).toEqual(level.goal);
      const garden = level.chalk.filter(({ x, y }) => {
        const room = cellAt(level, x, y);
        return room?.finish === 'hedge' && !room.secret;
      });
      gardenVariants.add(garden.length > 0);
      if (garden.length) expect(Math.abs(garden[0]!.x - garden.at(-1)!.x)).toBeGreaterThan(5);
      for (const arena of level.arenas.filter(({ y, exit }) => exit.y !== y)) {
        directions.add(Math.sign((arena.exit.y - arena.y) * (arena.exit.x - arena.entry.x)));
        expect(level.chalk.some((point) => distance(point, arena.exit) < 3)).toBe(true);
      }
    }
    expect(directions).toEqual(new Set([-1, 1]));
    expect(gardenVariants).toEqual(new Set([true, false]));
  });

  it('walks through Omega Plaza and briefly through a parking lot on one route to the office', () => {
    for (let seed = 0; seed < 32; seed++) {
      const level = generateLevel(seed);
      const sectors = level.chalk.map((p) => cellAt(level, p.x, p.y)?.sector);
      const outdoor = sectors.indexOf('street');
      expect(outdoor).toBeGreaterThan(580);
      expect(level.chalk.length).toBeLessThan(770);
      const parking = level.chalk.filter((_, index) => sectors[index] === 'street');
      expect(parking.length).toBeLessThan(55);
      const crossings = parking.filter((p) => cellAt(level, p.x, p.y)?.river === 'bridge');
      expect(crossings).toHaveLength(4);
      expect(crossings.every((p) => p.x === level.officeDoor.x)).toBe(true);
      const approach = parking.slice(-5);
      expect(approach.every((p) => p.x === level.officeDoor.x && cellAt(level, p.x, p.y)?.finish === 'metal')).toBe(true);
      expect(parking.every((p) => cellAt(level, p.x, p.y)?.river !== 'water')).toBe(true);
      const xTravel = parking.slice(1).reduce((sum, point, index) => sum + Math.abs(point.x - parking[index]!.x), 0);
      expect(xTravel).toBe(Math.abs(parking[0]!.x - parking.at(-1)!.x));
      expect(level.parkingBuildings).toHaveLength(6);
      for (const { x, y, width, depth, height } of level.parkingBuildings) {
        expect(height).toBeGreaterThanOrEqual(16);
        for (let dx = -width / 2 + .5; dx < width / 2; dx++) {
          for (let dy = -depth / 2 + .5; dy < depth / 2; dy++) expect(cellAt(level, x + dx, y + dy)).toBeUndefined();
        }
      }
      expect(level.chalk.at(-1)).toEqual(level.goal);
      expect(sectors.slice(outdoor)).not.toContain('tower');
      expect(level.shops.map((shop) => shop.kind)).toEqual(expect.arrayContaining(['drinkit', 'bakery', 'books', 'eurospar']));
      expect(level.chalk.filter((p) => cellAt(level, p.x, p.y)?.sector === 'tower'
        && cellAt(level, p.x, p.y)?.river === 'bridge')).toHaveLength(4);
      expect(level.props.filter((prop) => prop.kind === 'car').length).toBeGreaterThan(3);
      expect(level.props.some((prop) => prop.kind === 'fountain')).toBe(true);
    }
  });

  it('can place the same shops and portraits in the early hall or the lower gallery', () => {
    const shopLocations = new Set<string>();
    const earlyPortraits = new Set<string>();
    for (let seed = 0; seed < 32; seed++) {
      const level = generateLevel(seed);
      const shop = level.shops.find((item) => item.kind === 'dumplings')!;
      shopLocations.add(shop.y > 100 ? 'early' : 'late');
      expect(free(level, shop.x, shop.y + .6)).toBe(true);
      expect(level.shops.filter(({ y }) => y > 100)).toHaveLength(3);
      expect(level.shops.filter(({ y }) => y < 25)).toHaveLength(3);

      expect(new Set(level.paintings.map(({ art }) => art)).size).toBe(4);
      const early = level.paintings.filter(({ y }) => y > 100);
      expect(early).toHaveLength(2);
      early.forEach(({ art }) => earlyPortraits.add(art));
      for (const { x, y, z, height } of level.paintings) {
        const gallery = cellAt(level, x, y)!;
        expect(cellAt(level, x, y + .08)).toBeUndefined();
        expect(height / (gallery.ceiling - gallery.floor)).toBeCloseTo(.84);
        expect(z + height / 2).toBeLessThan(gallery.ceiling);
        expect(free(level, x, y - .5)).toBe(true);
      }
    }
    expect(shopLocations).toEqual(new Set(['early', 'late']));
    expect(earlyPortraits.size).toBe(4);
  });

  it('adds two independent approaches, server mazes and new rooms as levels advance', () => {
    const rackLayouts = new Set<string>();
    const firstMarkets = new Set<string>();
    for (const seed of [0, 1, 2, 3, 6, 16, 64, 80, 123, 159]) {
      for (const number of [1, 2, 3, 4, 5, 6]) {
        const level = generateLevel(seed, number);
        expect(level.chalk.at(-1)).toEqual(level.goal);
        expect(level.markets.map((market) => market.kind).sort()).toEqual(number >= 5 ? ['grocery', 'tobacco'] : number >= 3 ? ['grocery'] : []);
        expect(Boolean(level.platformRoom)).toBe(number >= 4);
        if (number === 1) continue;
        const arena = level.arenas.find((room) => room.theme === 'factory')!;
        const [north, south] = arena.approaches!;
        expect(north[0]).toEqual(south[0]);
        expect(north.at(-1)!.y).toBeLessThan(arena.y);
        expect(south.at(-1)!.y).toBeGreaterThan(arena.y);
        expect(north).toHaveLength(south.length);
        expect(north.length).toBeGreaterThan(17);
        for (const path of [north, south]) for (let i = 1; i < path.length; i++) {
          const a = path[i - 1]!, b = path[i]!;
          expect(canCross(level, Math.floor(a.x), Math.floor(a.y), b.x - a.x, b.y - a.y)).toBe(true);
        }
        expect(north.slice(1).some((a) => south.slice(1).some((b) => distance(a, b) === 0))).toBe(false);
        expect(level.spawns.some((enemy) => enemy.post && enemy.ambush && free(level, enemy.x, enemy.y))).toBe(true);
        const shopsOnRoute = level.chalk.map(({ x, y }) => cellAt(level, x, y)?.finish);
        expect(shopsOnRoute).toEqual(expect.arrayContaining(level.markets.map((market) => market.kind)));
        if (level.platformRoom) expect(shopsOnRoute.filter((finish) => finish === 'sludge')).toHaveLength(16);
        if (number >= 5) {
          firstMarkets.add(level.markets[0]!.kind);
          const smokers = level.spawns.filter((spawn) => spawn.smoke);
          expect(smokers).toHaveLength(2);
          expect(smokers.every((spawn) => cellAt(level, spawn.x, spawn.y)?.finish === 'tobacco')).toBe(true);
        }
        const racks = level.props.filter((prop) => prop.kind === 'rack');
        expect(new Set(racks.map((rack) => rack.x)).size).toBe(number >= 6 ? 4 : 3);
        rackLayouts.add(racks.map(({ x, y }) => `${x},${y}`).join(' '));
      }
    }
    expect(rackLayouts.size).toBeGreaterThan(30);
    expect(firstMarkets).toEqual(new Set(['grocery', 'tobacco']));
  });

  it('keeps full-size shops on the route with only an entrance and a perpendicular exit', () => {
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    for (const seed of [0, 1, 2, 16, 64, 80, 123]) {
      for (const number of [3, 5]) {
        const level = generateLevel(seed, number);
        for (const market of level.markets) {
          const doors = new Map<string, number>();
          const rows = new Set<number>(), cols = new Set<number>();
          for (const [index, cell] of level.grid.entries()) {
            if (cell?.finish !== market.kind) continue;
            const x = index % SIZE, y = Math.floor(index / SIZE);
            rows.add(y); cols.add(x);
            for (const [dx, dy] of directions) {
              if (cellAt(level, x + dx, y + dy)?.finish === market.kind || !canCross(level, x, y, dx, dy)) continue;
              const wall = `${dx},${dy}`;
              doors.set(wall, (doors.get(wall) ?? 0) + 1);
            }
          }
          expect(rows.size).toBeGreaterThanOrEqual(13);
          expect(cols.size).toBeGreaterThanOrEqual(13);
          expect(doors).toEqual(new Map([
            [`${Math.sign(market.entry.x - market.x)},0`, 3],
            [`0,${Math.sign(market.exit.y - market.y)}`, 3],
          ]));
          const route = level.chalk.filter(({ x, y }) => cellAt(level, x, y)?.finish === market.kind);
          expect(route[0]!.x).toBe(market.entry.x);
          expect(route.at(-1)!.y).toBe(market.exit.y);
        }
        for (const p of [...level.spawns, ...level.packs, ...level.heals]) {
          expect(level.stepsToGoal[at(Math.floor(p.x), Math.floor(p.y))]).toBeGreaterThan(0);
          expect(cellAt(level, p.x, p.y)?.finish).not.toBe('sludge');
        }
      }
    }
  });

  it.each([
    { number: 4, rules: { furnishedRooms: true as const }, platforms: 4 },
    { number: 4, rules: { furnishedRooms: true as const, mazeEncounters: true as const }, platforms: 4 },
    { number: 4, rules: progressiveRules, platforms: 2 },
    { number: 5, rules: progressiveRules, platforms: 3 },
    { number: 6, rules: progressiveRules, platforms: 4 },
  ])('carries players across the sludge with $platforms moving platforms on level $number', ({ number, rules, platforms }) => {
    for (const seed of [0, 1, 64, 80]) {
      const run = newRun(seed, number, [], true, true, true, true, true, rules);
      const room = run.level.platformRoom!, player = run.player;
      expect(room.platforms).toHaveLength(platforms);
      expect(run.level.chalk.at(-1)).toEqual(run.level.goal);
      run.enemies = [];
      const z = floorAt(run.level, room.entry.x, room.entry.y);
      Object.assign(player, { ...room.entry, z, eyeZ: z, hp: 100 });
      const start = run.platforms.map(({ y, top }) => ({ y, top }));
      tick(run, .25);
      expect(run.platforms[0]!.y).not.toBeCloseTo(start[0]!.y, 4);
      expect(run.platforms[1]!.top).not.toBeCloseTo(start[1]!.top, 4);
      for (let i = 0; i <= room.platforms.length; i++) {
        const target = room.platforms[i] ?? room.exit;
        const jump = distance(player, target) / 14;
        player.a = Math.atan2(target.y - player.y, target.x - player.x);
        step(run, 1 / 60, { ...neutral, jump: true, forward: 1 });
        tick(run, jump - 1 / 60, { ...neutral, forward: 1 });
        tick(run, 1 - jump);
        expect(player.hp).toBe(100);
        expect(player.grounded).toBe(true);
        if (i < room.platforms.length) {
          const support = run.platforms[i]!;
          expect(player.z).toBeCloseTo(support.top);
          const before = { ...support };
          const origin = { ...player };
          tick(run, .16);
          expect(player.y - origin.y).toBeCloseTo(run.platforms[i]!.y - before.y, 2);
          expect(player.z - origin.z).toBeCloseTo(run.platforms[i]!.top - before.top, 2);
        }
      }
      expect(distance(player, room.exit)).toBeLessThan(.5);
    }
  });

  it('returns a missed landing to the bank with a health penalty', () => {
    const run = newRun(7, 4), room = run.level.platformRoom!;
    const x = (room.entry.x + room.exit.x) / 2, y = room.entry.y + 2.8;
    const z = floorAt(run.level, x, y);
    Object.assign(run.player, { x, y, z: z + .7, eyeZ: z + .7, grounded: false });
    tick(run, .5);
    expect(run.player).toMatchObject({ ...room.entry, hp: 88, grounded: true });
  });

  it('crosses the arch smoothly and prevents stepping or jumping through either rail', () => {
    for (const seed of [0, 1, 12]) {
      const run = newRun(seed);
      run.enemies = [];
      const door = run.level.officeDoor;
      const middle = door.y + 7.5;
      expect(floorAt(run.level, door.x, middle)).toBeCloseTo(.42);
      expect(floorAt(run.level, door.x, middle - 2)).toBe(0);
      expect(floorAt(run.level, door.x, middle + 2)).toBeCloseTo(0);
      for (const side of [-1, 1]) {
        for (const jump of [false, true]) {
          Object.assign(run.player, { x: door.x, y: middle, z: .42, eyeZ: .42,
            a: side === -1 ? Math.PI : 0, vx: 0, vy: 0, grounded: true, jumpHeld: false });
          tick(run, .9, { ...neutral, forward: 1, sprint: true, jump });
          expect(Math.abs(run.player.x - door.x)).toBeGreaterThan(1.8);
          expect(Math.abs(run.player.x - door.x)).toBeLessThan(2.26);
          expect(cellAt(run.level, run.player.x, run.player.y)?.river).toBe('bridge');
          expect(run.player.hp).toBe(100);
        }
      }
    }
  });

  it('keeps both rail joints solid through a sprinting diagonal jump', () => {
    const run = newRun(12);
    run.enemies = [];
    const door = run.level.officeDoor;
    for (const exitSide of [-1, 1]) for (const bank of [-1, 1]) {
      const p = run.player;
      const y = door.y + 7.5 + bank * 1.7;
      const x = door.x + exitSide * 1.5;
      const a = Math.atan2(bank * .15, exitSide);
      const z = floorAt(run.level, x, y);
      Object.assign(p, { x, y, z, eyeZ: z, a, vx: Math.cos(a) * 18, vy: Math.sin(a) * 18,
        vertical: 0, grounded: true, jumpHeld: false });
      for (let frame = 0; frame < 24; frame++) {
        step(run, 1 / 45, { ...neutral, forward: 1, sprint: true, jump: true });
        if (Math.abs(p.y - (door.y + 7.5)) <= 2.4) expect(Math.abs(p.x - door.x)).toBeLessThan(2.24);
        expect(cellAt(run.level, p.x, p.y)?.river).not.toBe('water');
      }
    }
  });

  it('blocks both rails of the gallery bridge, including a sprinting jump at the seams', () => {
    for (const seed of [0, 1, 12]) {
      const run = newRun(seed);
      run.enemies = [];
      const crossing = run.level.chalk.filter((point) => {
        const cell = cellAt(run.level, point.x, point.y);
        return cell?.sector === 'tower' && cell.river === 'bridge';
      });
      expect(crossing).toHaveLength(4);
      const center = crossing[0]!;
      const y = [center.y - 1, center.y, center.y + 1].find((row) =>
        [-1, 0, 1].every((dy) => cellAt(run.level, center.x, row + dy)?.river === 'bridge'))!;
      expect(y).toBeDefined();
      for (const { x: tile } of crossing) for (const side of [-1, 1]) for (const jump of [false, true]) {
        const x = tile + (jump ? side * .47 : 0), z = floorAt(run.level, x, y);
        Object.assign(run.player, { x, y, z, eyeZ: z, a: side * Math.PI / 2, vx: 0, vy: 0,
          vertical: 0, grounded: true, jumpHeld: false });
        tick(run, .85, { ...neutral, forward: 1, sprint: true, jump });
        expect(cellAt(run.level, run.player.x, run.player.y)?.river).toBe('bridge');
        expect(Math.abs(run.player.y - y)).toBeLessThan(1.22);
      }
    }
  });

  it('hides the green room behind a single entrance off the main route', () => {
    let found = 0;
    for (let seed = 0; seed < 24; seed++) {
      const run = newRun(seed), { level } = run;
      const garden = level.secretGarden;
      if (!garden) continue;
      found++;
      expect(cellAt(level, garden.x, garden.y)).toMatchObject({ finish: 'hedge', secret: true });
      expect(level.chalk.every(({ x, y }) => !cellAt(level, x, y)?.secret)).toBe(true);
      expect(level.spawns.every(({ x, y }) => !cellAt(level, x, y)?.secret)).toBe(true);
      let doorway = 0;
      level.grid.forEach((cell, index) => {
        if (!cell?.secret) return;
        const x = index % SIZE, y = Math.floor(index / SIZE);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (!cellAt(level, x + dx, y + dy)?.secret && canCross(level, x, y, dx, dy)) doorway++;
        }
      });
      expect(doorway).toBe(2);
      expect(run.gardenFound).toBe(false);
      Object.assign(run.player, { ...garden, z: floorAt(level, garden.x, garden.y) });
      tick(run, 1 / 60);
      expect(run.gardenFound).toBe(true);
    }
    expect(found).toBeGreaterThan(0);
    expect(found).toBeLessThan(24);
  });

  it('keeps the enclosed stairwell and the parking ramp walkable', () => {
    for (let seed = 0; seed < 24; seed++) {
      const level = generateLevel(seed);
      const down = level.portals.find((portal) => !portal.exit && !portal.upstairs)!;
      const up = level.portals.find((portal) => portal.upstairs)!;
      const outside = level.portals.find((portal) => portal.exit)!;
      for (const index of level.slits.keys()) {
        const x = index % SIZE, y = Math.floor(index / SIZE);
        expect([cellAt(level, x, y - 1), cellAt(level, x, y + 1)].some((cell) => cell?.sector === 'stairs')).toBe(false);
      }
      for (const portal of [down, up, outside]) {
        const x = Math.floor(portal.x), y = Math.floor(portal.y);
        expect(canCross(level, x, y - 1, 0, 1)).toBe(true);
        if (portal === outside) {
          expect(canCross(level, x - 2, y - 1, 0, 1)).toBe(false);
          expect(canCross(level, x + 2, y - 1, 0, 1)).toBe(false);
        }
      }
    }
  });

  it('recognizes the first cocoa at full health and leaves the cup available', () => {
    const run = newRun(0);
    const cup = run.heals[0]!;
    Object.assign(run.player, { x: cup.x, y: cup.y, z: floorAt(run.level, cup.x, cup.y) });
    tick(run, .05);
    expect(run.cocoaSeen).toBe(true);
    expect(cup.taken).toBe(false);
  });

  it('picks up the introductory cocoa at full health in the live tutorial', () => {
    const run = newRun(0);
    const cup = run.heals[0]!;
    tick(run, 1.4, { ...neutral, forward: 1, intro: 'cocoa' });
    expect(cup.taken).toBe(true);
    expect(run.player.hp).toBe(100);
    expect(run.events).toEqual(['heal']);
    expect(run.status).toBe('playing');
    expect(run.player.y).toBeLessThan(cup.y);
  });

  it('crosses the corridor slime with one ordinary jump and returns a fallen player to a bank', () => {
    for (const seed of [0, 1, 2, 3]) {
      const run = newRun(seed, 3);
      run.enemies = [];
      const crossing = run.level.slimeCrossings[0]!;
      const { from, to } = crossing;
      const z = floorAt(run.level, from.x, from.y);
      const dir = Math.sign(to.x - from.x);
      const angle = dir > 0 ? 0 : Math.PI;
      expect(cellAt(run.level, from.x + dir, from.y)?.river).toBe('slime');
      expect(cellAt(run.level, from.x + dir, from.y + 1)?.river).toBe('slime');
      expect(run.level.chalk.some(({ x, y }) => x === from.x + dir && Math.abs(y - from.y) < 3)).toBe(true);
      Object.assign(run.player, { ...from, z, eyeZ: z, a: angle, vx: dir * 6 });
      tick(run, .42, { ...neutral, forward: 1, jump: true });
      expect((run.player.x - to.x) * dir).toBeGreaterThan(0);
      expect(run.player.hp).toBe(100);

      Object.assign(run.player, { ...from, z, eyeZ: z, a: angle, grounded: true, vertical: 0, vx: dir * 6 });
      for (let i = 0; i < 45 && run.player.hp === 100; i++) tick(run, 1 / 60, { ...neutral, forward: 1 });
      expect(run.player).toMatchObject({ x: from.x, y: from.y, hp: 91 });
    }
  });

  it.each([0, 3])('закрывает подбор через стену магазина и открывает путь из зимнего сада, seed %i', (seed) => {
    const run = newRun(seed, 3, [], true, true, true, true, true, { ...progressiveRules, reachableSecrets: true });
    const { level } = run;
    const card = run.cards.find(({ x, y }) => cellAt(level, x, y)?.secret)!;
    const shop = level.shops.reduce((a, b) => distance(a, card) < distance(b, card) ? a : b);
    const shopSide = Math.sign(shop.x - card.x);
    const z = floorAt(level, card.x, card.y);
    Object.assign(run.player, { x: card.x + shopSide, y: card.y, z, eyeZ: z });
    expect(free(level, run.player.x, run.player.y)).toBe(true);
    expect(canCross(level, Math.floor(card.x), Math.floor(card.y), shopSide, 0)).toBe(false);
    tick(run, .1);
    expect(card.taken).toBe(false);
    expect(run.cardInspection).toBeNull();

    const wall = level.gardenWalls!.find((w) => w.facing === 0 && w.doors.length)!;
    expect(wall).toBeDefined();
    let x = Math.floor(card.x), y = Math.floor(card.y);
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    while (y < wall.y) {
      const steps = level.stepsToGoal[at(x, y)]!;
      const next = directions.find(([dx, dy]) =>
        steps > 0 && level.stepsToGoal[at(x + dx, y + dy)] === steps - 1 && canCross(level, x, y, dx, dy));
      if (!next) throw new Error(`Проход из тайника прервался в клетке ${x},${y}`);
      x += next[0]; y += next[1];
    }
    expect(wall.doors.some((door) => Math.abs(shopPoint(wall, door.offset, 0).x - (x + .5)) < door.width / 2)).toBe(true);

    Object.assign(run.player, { x: card.x, y: card.y + 1 });
    tick(run, .1);
    expect(card.taken).toBe(true);
    expect(run.cardInspection?.id).toBe(card.id);
    expect(run.events.filter((event) => event === 'pickup')).toHaveLength(1);
  });

  it('only offers unowned cards, and freezes combat while the player inspects one', () => {
    const owned = Array.from({ length: 99 }, (_, id) => id + 1);
    const run = [0, 1, 2, 3, 6].map((seed) => newRun(seed, 3, owned)).find((candidate) => candidate.cards.length)!;
    expect(run.cards.map(({ id }) => id)).toEqual([100]);
    const card = run.cards[0]!;
    const z = floorAt(run.level, card.x, card.y);
    Object.assign(run.player, { x: card.x, y: card.y, z, eyeZ: z });
    run.armed = true;
    run.ammo = 9;
    run.packs[0]!.taken = true;
    tick(run, 1 / 60);
    expect(run.cardInspection).toMatchObject({ id: 100 });
    expect(card.taken).toBe(true);
    const time = run.elapsed;
    const player = { ...run.player };
    tick(run, 2, { ...neutral, forward: 1, turn: 1, fire: true });
    expect(run.elapsed).toBe(time);
    expect(run.player).toEqual(player);
    expect(run.shots).toEqual([]);
    expect(run.ammo).toBe(9);
    tick(run, .8);
    expect(run.cardInspection).toBeNull();
  });

  it('keeps market visitors harmless and moving even when the player is close', () => {
    const run = newRun(16, 5);
    const shopper = run.enemies.find((enemy) => enemy.visitor === 'shopper')!;
    run.enemies = [shopper];
    const z = floorAt(run.level, shopper.x, shopper.y);
    Object.assign(run.player, { x: shopper.x, y: shopper.y - .5, z, eyeZ: z });
    run.armed = true;
    run.packs[0]!.taken = true;
    tick(run, 3);
    expect(Math.hypot(shopper.x - shopper.home.x, shopper.y - shopper.home.y)).toBeGreaterThan(0);
    expect(run.shots).toEqual([]);
    expect(run.player.hp).toBe(100);

    shopper.hp = 1;
    run.shots.push({ x: shopper.x, y: shopper.y, z: shopper.z + .75,
      vx: 1, vy: 0, vz: 0, hostile: false, life: .3, color: 0xffdf57, blast: 1 });
    tick(run, 1 / 60);
    expect(shopper.hp).toBe(0);
    expect(run.particles.some((piece) => piece.kind === 'water' && piece.color === 0xa9ff3d)).toBe(true);
    expect(run.melted).toBe(0);
  });

  it('can jump a four-tile outdoor river and limits damage when landing in the water', () => {
    const run = newRun(0);
    run.enemies = [];
    const banks = run.level.grid.flatMap((cell, index) => {
      if (cell?.river !== 'water' || cell.sector !== 'street') return [];
      const x = index % SIZE + .5, y = Math.floor(index / SIZE) + .5;
      if (![0, 1, 2, 3].every((row) => cellAt(run.level, x, y - row)?.river === 'water')
        || [y + 1, y - 4, y - 5].some((row) => {
          const bank = cellAt(run.level, x, row);
          return bank?.sector !== 'street' || bank.river || !free(run.level, x, row);
        })) return [];
      return [{ x, y }];
    });
    const bank = banks[0]!;
    expect(bank).toBeDefined();
    Object.assign(run.player, { x: bank.x, y: bank.y + .78, z: 0, eyeZ: 0, a: -Math.PI / 2, vx: 0, vy: -8 });
    tick(run, .52, { ...neutral, forward: 1, jump: true });
    expect(run.player.y).toBeLessThan(bank.y - 3.5);
    expect(run.player.hp).toBe(100);
    Object.assign(run.player, { x: bank.x, y: bank.y, z: -.94, eyeZ: -.94, grounded: true, vx: 0, vy: 0 });
    tick(run, .04);
    expect(run.player.hp).toBe(98);
    tick(run, .5);
    expect(run.player.hp).toBe(98);
  });

  it('glazes each face of the openings between rooms', () => {
    for (let seed = 0; seed < 32; seed++) {
      const level = generateLevel(seed);
      const panes = level.breakables.filter((pane) => pane.kind === 'window' && !pane.storefront);
      let faces = 0;
      for (const [index, { axis, bottom, top }] of level.slits) {
        const col = index % SIZE + .5, row = Math.floor(index / SIZE) + .5;
        for (const normal of [-1, 1]) {
          const dx = axis === 'x' ? normal : 0, dy = axis === 'y' ? normal : 0;
          const neighbor = cellAt(level, col + dx, row + dy);
          if (!neighbor || neighbor.sector === 'street') continue;
          const x = col + dx / 2, y = row + dy / 2;
          const matching = panes.filter((pane) => pane.axis === axis && pane.x === x && pane.y === y);
          expect(matching, `seed ${seed}, window ${x},${y}`).toHaveLength(1);
          expect(matching[0]).toMatchObject({ normal, width: 1, base: bottom, height: top - bottom });
          faces++;
        }
      }
      expect(panes).toHaveLength(faces);
    }
  });

  it('fits showers into a tiled side room with one doorway from the locker room', () => {
    for (let seed = 0; seed < 32; seed++) {
      const level = generateLevel(seed);
      const lockerRoom = level.arenas.find((arena) => arena.theme === 'locker-room')!;
      expect(cellAt(level, lockerRoom.x, lockerRoom.y)?.finish).toBe('locker');
      expect(lockerRoom.roof).toBeLessThan(3.6);
      const stalls = level.props.filter((prop) => prop.kind === 'shower');
      expect(stalls).toHaveLength(4);
      expect(stalls.every((prop) => cellAt(level, prop.x, prop.y)?.finish === 'shower')).toBe(true);
      const lockers = level.props.filter((prop) => prop.kind === 'locker');
      expect(lockers).toHaveLength(16);
      expect(lockers.every((prop) => cellAt(level, prop.x, prop.y)?.finish === 'locker')).toBe(true);
      let doorway = 0;
      level.grid.forEach((cell, i) => {
        if (cell?.finish !== 'shower') return;
        const x = i % SIZE, y = Math.floor(i / SIZE);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const next = cellAt(level, x + dx, y + dy);
          if (!next || next.finish === 'shower') continue;
          expect(next.finish).toBe('locker');
          if (canCross(level, x, y, dx, dy)) doorway++;
        }
      });
      expect(doorway).toBe(2);
    }
  });

  it('keeps both floors, all pickups and the chalk route to Dodo reachable across random layouts', () => {
    const shapes = new Set<string>();
    const arenaOrders = new Set<string>();
    const deckSides = new Set<number>();
    const roomCounts = { oneEntry: 0, twoEntries: 0 };
    for (let seed = 0; seed < 160; seed++) {
      const level = generateLevel(seed);
      let x = Math.floor(level.start.x), y = Math.floor(level.start.y);
      const start = level.stepsToGoal[at(x, y)]!;
      expect(start, `seed ${seed}`).toBeGreaterThan(630);
      expect(start).toBeLessThan(770);
      let stairs = 0, inStairs = false, street = false;
      for (let left = start; left > 0; left--) {
        const next = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).find(([dx, dy]) =>
          level.stepsToGoal[at(x + dx, y + dy)] === left - 1 && canCross(level, x, y, dx, dy));
        if (!next) throw new Error(`Route for seed ${seed} ends at ${x},${y}`);
        for (let i = 1; i <= 8; i++) {
          if (!free(level, x + .5 + next[0] * i / 8, y + .5 + next[1] * i / 8)) {
            throw new Error(`Route for seed ${seed} hits an obstacle at ${x},${y}`);
          }
        }
        x += next[0]; y += next[1];
        const cell = cellAt(level, x, y)!;
        if (cell.sector === 'stairs' && !inStairs) stairs++;
        inStairs = cell.sector === 'stairs';
        if (cell.sector === 'street') street = true;
      }
      expect(stairs, `seed ${seed}`).toBe(1);
      expect(level.chalk).toHaveLength(start + 1);
      expect(level.sideHalls.filter((room) => room.y < 12).length).toBeGreaterThanOrEqual(2);
      for (const side of level.sideHalls) {
        expect([...level.packs, ...level.heals].some((item) => distance(item, side) < .1)).toBe(true);
      }
      expect(street).toBe(true);
      expect(new Set(level.arenas.map((arena) => arena.theme)).size).toBe(5);
      expect(level.props.filter((prop) => prop.kind === 'rhino' || prop.kind === 'sculpture')).toHaveLength(2);
      expect([...level.slits.values()].filter((opening) => opening.axis === 'x')).toHaveLength(7);
      arenaOrders.add(level.arenas.map((arena) => arena.theme).join(','));
      expect(level.spawns.length).toBeLessThanOrEqual(23);
      expect(level.gates).toHaveLength(2);
      expect(level.spawns.filter((spawn) => spawn.guard !== undefined)).toHaveLength(2);
      const factory = level.arenas.find((arena) => arena.theme === 'factory')!;
      const deck = factory.catwalk!;
      deckSides.add(Math.sign(deck.y - factory.y));
      const low = floorAt(level, deck.x, deck.y);
      expect(deck.top - low).toBeGreaterThan(2.5);
      expect(free(level, deck.x, deck.y)).toBe(true);
      expect(nearbySolids(level, deck.x, deck.y, .26)).toContain(deck);
      for (let i = 1; i < factory.upper.length; i++) {
        const a = factory.upper[i - 1]!, b = factory.upper[i]!;
        expect(distance(a, b)).toBe(1);
        expect(Math.abs(a.z - b.z)).toBeLessThanOrEqual(.25);
      }
      for (const arena of level.arenas) {
        const p = arena.alternateEntry;
        roomCounts[p ? 'twoEntries' : 'oneEntry']++;
        expect(arena.entry.y).toBe(arena.exit.y);
        const left = Math.min(arena.entry.x, arena.exit.x), right = Math.max(arena.entry.x, arena.exit.x);
        for (let x = left; x <= right; x += .25) {
          if (!free(level, x, arena.y)) throw new Error(`Blocked aisle for seed ${seed} at ${x},${arena.y}`);
        }
        if (p) {
          const dir = Math.sign(arena.exit.x - arena.entry.x);
          expect(free(level, p.x, p.y)).toBe(true);
          expect(free(level, p.x - dir, p.y)).toBe(true);
          expect(level.stepsToGoal[at(Math.floor(p.x), Math.floor(p.y))]).toBeGreaterThan(0);
        }
      }
      expect(level.breakables.some((pane) => pane.kind === 'window' && pane.axis === 'y')).toBe(true);
      expect(cellAt(level, level.migrationBooth.x, level.migrationBooth.y)?.finish).toBe('concrete');
      const racks = level.props.filter((prop) => prop.kind === 'rack');
      const serverRoom = level.arenas.find((arena) => arena.theme === 'gray')!;
      expect(new Set(racks.map((rack) => rack.y)).size).toBe(3);
      expect(racks).toHaveLength((serverRoom.width - 13) * 3);
      expect(Math.max(...racks.map((rack) => rack.x)) - Math.min(...racks.map((rack) => rack.x))).toBe(serverRoom.width - 5);
      for (const rack of racks) {
        const cell = cellAt(level, rack.x, rack.y)!;
        expect(openAt(level, { ...rack, z: cell.ceiling - .2 })).toBe(false);
      }
      expect(level.props.filter((prop) => prop.kind === 'locker').length).toBeGreaterThanOrEqual(6);
      expect(level.props.filter((prop) => prop.kind === 'shower')).toHaveLength(4);
      expect(level.props.filter((prop) => prop.kind === 'partition')).toHaveLength(8);
      expect(level.props.every((prop) => !cellAt(level, prop.x, prop.y)?.gallery
        && cellAt(level, prop.x, prop.y)?.sector !== 'stairs')).toBe(true);
      const ambushes = level.spawns.filter((spawn) => spawn.ambush);
      expect(ambushes.every((spawn) => spawn.kind === 'gunner' && cellAt(level, spawn.x, spawn.y)?.dim)).toBe(true);
      expect(cellAt(level, x, y)?.sector).toBe('dodo');
      for (const point of [...level.spawns, ...level.packs, ...level.heals]) {
        expect(level.stepsToGoal[at(Math.floor(point.x), Math.floor(point.y))]!, `seed ${seed}`).toBeGreaterThan(0);
      }
      expect(level.props.filter((p) => cellAt(level, p.x, p.y)?.finish === 'server').every((p) => p.kind === 'rack')).toBe(true);
      expect([...level.spawns, ...level.packs, ...level.heals].every((p) => cellAt(level, p.x, p.y)?.finish !== 'server')).toBe(true);
      for (const stop of level.heals) {
        expect(stop.cup.z - floorAt(level, stop.x, stop.y)).toBeGreaterThan(.9);
        expect(nearbySolids(level, stop.cup.x, stop.cup.y, .001).some((solid) => solid.top === stop.cup.z)).toBe(false);
      }
      shapes.add(level.grid.map((c, i) => c ? i.toString(32) : '').join('|'));
    }
    expect(shapes.size).toBeGreaterThan(150);
    expect(arenaOrders.size).toBeGreaterThan(65);
    expect(deckSides).toEqual(new Set([-1, 1]));
    expect(roomCounts.oneEntry).toBeGreaterThan(200);
    expect(roomCounts.twoEntries).toBeGreaterThan(150);
  });

  it('reveals the first snowman around the corner and keeps it passive', () => {
    const run = newRun(16);
    tick(run, .5, { ...neutral, fire: true });
    expect(run.enemies.every((e) => !e.awake)).toBe(true);
    expect(run.shots).toHaveLength(0);
    expect(run.missionRead).toBe(false);
    tick(run, .35, { ...neutral, forward: 1 });
    expect(run.missionRead).toBe(false);
    tick(run, .90, { ...neutral, forward: 1 });
    expect(run.missionRead).toBe(true);
    expect(run.armed).toBe(false);
    tick(run, .29, { ...neutral, forward: 1 });
    expect(run.armed).toBe(true);
    expect(run.inspect).toBeGreaterThan(2.8);
    expect(run.ammo).toBe(0);
    expect(run.events).toEqual(['gun']);
    tick(run, .42, { ...neutral, forward: 1 });
    expect(run.encountersAt - run.elapsed).toBeGreaterThan(FIRST_ENCOUNTER_DELAY - .2);
    expect(encounterReady(run)).toBe(false);
    expect(run.enemies.every((e) => !e.awake)).toBe(true);
    expect(run.events.slice(-1)).toEqual(['pickup']);
    expect(run.subtitleUntil).toBeGreaterThan(run.elapsed);
    expect(run.ammo).toBe(7);
    const snowman = run.enemies.find((enemy) => enemy.first)!;
    run.enemies = [snowman];
    const origin = { x: snowman.x, y: snowman.y };
    tick(run, FIRST_ENCOUNTER_DELAY + .75);
    expect(encounterReady(run)).toBe(true);
    expect(snowman.awake).toBe(false);
    expect(firstSnowmanInSight(run)).toBe(false);
    expect({ x: snowman.x, y: snowman.y }).toEqual(origin);
    expect(run.shots.some((shot) => shot.hostile)).toBe(false);
    const meet = { x: run.level.start.x, y: snowman.y };
    const z = floorAt(run.level, meet.x, meet.y);
    Object.assign(run.player, { ...meet, z, eyeZ: z, a: Math.atan2(snowman.y - meet.y, snowman.x - meet.x), vx: 0, vy: 0 });
    tick(run, .65);
    expect(firstSnowmanInSight(run)).toBe(true);
    expect(snowman.awake).toBe(false);
    expect({ x: snowman.x, y: snowman.y }).toEqual(origin);
    expect(run.shots.some((shot) => shot.hostile)).toBe(false);
  });

  it('bursts a snowman into snow on the wall and ceiling and makes a heavy need three blasts', () => {
    const run = newRun(5);
    const e = run.enemies.find((e) => e.kind === 'heavy')!;
    run.enemies = [e];
    run.packs[0]!.taken = true;
    run.armed = true; run.ammo = 5;
    e.cooldown = 100;
    e.color = 'pink';
    e.x = run.level.start.x;
    e.y = run.level.start.y - 4;
    e.z = floorAt(run.level, e.x, e.y);
    const target: Point = { x: e.x, y: e.y + 2.5 };
    expect(free(run.level, target.x, target.y)).toBe(true);
    Object.assign(run.player, { ...target, z: floorAt(run.level, target.x, target.y), a: Math.atan2(e.y - target.y, e.x - target.x) });
    expect(distance(e, run.player)).toBeCloseTo(2.5);
    const expected = ['base', 'torso', 'head'];
    for (let strike = 0; strike < 3; strike++) {
      run.player.pitch = -.13 - strike * .145;
      tick(run, .16, { ...neutral, fire: true });
      expect(e.hp).toBe(2 - strike);
      expect(e.shed.map((part) => part.part)).toEqual(expected.slice(0, strike + 1));
      expect(run.particles.some((p) => p.kind === 'chunk' && p.color === SNOW_LOOK[e.color].body)).toBe(true);
      expect(run.puddles.length).toBeGreaterThan(0);
      e.stagger = 7;
      tick(run, .82);
      if (e.hp === 1) {
        expect(e.windup).toBe(0);
        expect(run.shots.some((shot) => shot.hostile)).toBe(false);
      }
    }
    tick(run, .8);
    expect(run.melted).toBe(1);
    expect(run.particles.some((p) => p.kind === 'chunk')).toBe(true);
    expect(run.decals.some((d) => d.normal.x !== 0 || d.normal.y !== 0)).toBe(true);
    expect(run.decals.some((d) => d.normal.z === -1)).toBe(true);
    expect(run.wetMarks.length).toBeGreaterThan(0);
    expect(run.events).toContain('melt-heavy');
    const downAt = e.downAt;
    expect(downAt).not.toBeNull();
    tick(run, 5);
    expect(e.downAt).toBe(downAt);
    expect(run.particles.some((p) => p.kind === 'chunk')).toBe(false);
    expect(run.puddles.length).toBeGreaterThan(2);
    expect(e.shed.every((part) => part.wet)).toBe(true);
    expect(e.hp).toBe(0);
  });

  it.each([undefined, true] as const)('разбивает голову с дымом по новым правилам забега: %s', (headBursts) => {
    const run = newRun(5, 1, [], true, undefined, undefined, undefined, undefined, { headBursts });
    const enemy = run.enemies.find(({ kind }) => kind === 'heavy')!;
    const { x, y } = run.level.start;
    Object.assign(enemy, { x, y: y - 3, z: floorAt(run.level, x, y - 3), gait: 0 });
    run.enemies = [enemy];
    const impact = { x: enemy.x, y: enemy.y, z: enemy.z + SNOW_SECTIONS.head.center * enemy.size };
    expect(hitsSnowman(enemy, impact, true)).toBe(true);
    run.shots.push({ ...impact, vx: 1, vy: 0, vz: 0, hostile: false, blast: 1, color: 0xffdf57, life: .3 });
    tick(run, 1 / 60);
    expect(enemy.hp).toBe(headBursts ? 0 : 2);
    if (headBursts) expect(enemy.shed.map(({ part }) => part)).toEqual(['torso', 'base']);
    expect(run.particles.some(({ kind, max }) => kind === 'snow-smoke' && max > 1)).toBe(Boolean(headBursts));
  });

  it('сисадмин поворачивается к игроку и погибает от выстрелов с другой стороны стойки', () => {
    const run = newRun(5, 1, [], true, true, true, true, true, { expandedShops: true, visitorReactions: true, furnishedRooms: true });
    const admin = run.enemies.find(({ deskAdmin }) => deskAdmin)!;
    const desk = run.level.migrationBooth;
    run.enemies = [admin];
    Object.assign(run.player, { x: admin.x + 1.1, y: desk.y + 1.5, z: desk.z, eyeZ: desk.z });
    tick(run, .5);
    expect(Math.cos(admin.facing - Math.atan2(run.player.y - admin.y, run.player.x - admin.x))).toBeGreaterThan(.99);

    const head = { x: admin.x, y: desk.y - .83, z: admin.z + TOY_VISITOR_BODY.height };
    for (let blast = 1; blast <= admin.maxHp; blast++) {
      run.shots.push({ ...head, vx: 0, vy: 103, vz: 0, hostile: false, life: .24, color: 0xffdf57, blast });
      tick(run, .06);
      expect(admin.hp).toBe(admin.maxHp - blast);
    }
    expect(admin.downAt).not.toBeNull();
    expect(run.particles.some(({ kind }) => kind === 'goo-chunk')).toBe(true);
  });

  it('reloads automatically with three distinct cues and can fire again inside one second', () => {
    const run = newRun(6);
    run.enemies = [];
    run.breakables = [];
    run.armed = true;
    run.ammo = 2;
    tick(run, 1 / 60, { ...neutral, fire: true });
    expect(run.events).toEqual(['fire']);
    tick(run, FIRE_TIME + LOAD_TIME + 1 / 60);
    expect(run.events).toEqual(['fire', 'open', 'feed', 'close']);
    expect(run.ammo).toBe(1);
    tick(run, 1 / 60, { ...neutral, fire: true });
    expect(run.blast).toBe(2);
    expect(run.ammo).toBe(0);
    expect(run.elapsed).toBeLessThan(1);
  });


  it('shatters a window on a cheese hit and leaves steam in the shot path', () => {
    const run = newRun(16), player = run.player;
    const pane = run.breakables.find((item) => item.kind === 'window' && item.axis === 'x')!;
    run.armed = true;
    run.ammo = 2;
    run.enemies = [];
    Object.assign(player, { x: pane.x + pane.normal * 1.8, y: pane.y, z: 3.5, a: pane.normal > 0 ? Math.PI : 0 });
    tick(run, .08, { ...neutral, fire: true });
    expect(pane.broken).toBe(true);
    expect(run.particles.some((p) => p.kind === 'shard')).toBe(true);
    expect(run.particles.some((p) => p.kind === 'steam')).toBe(true);
  });

  it('stops players at shop panes until a shot breaks them and keeps shop doors open', () => {
    for (const seed of [0, 1]) {
      const run = newRun(seed), { level, player } = run;
      run.enemies = [];
      run.armed = true;
      const panes = run.breakables.filter((item) => item.storefront);
      expect(panes).toHaveLength(level.shops.length * 2);
      for (const shop of level.shops) expect(free(level, shop.x, shop.y)).toBe(true);
      for (const pane of panes) {
        const nx = pane.axis === 'x' ? pane.normal : 0;
        const ny = pane.axis === 'y' ? pane.normal : 0;
        const x = pane.x + nx * .76, y = pane.y + ny * .76, z = floorAt(level, x, y);
        expect(free(level, x, y)).toBe(true);
        expect(free(level, pane.x, pane.y)).toBe(false);
        Object.assign(player, { x, y, z, eyeZ: z, a: Math.atan2(-ny, -nx), grounded: true,
          vx: 0, vy: 0, pitch: 0, vertical: 0, jumpHeld: false });
        const forward = { ...neutral, forward: 1 };
        const depth = () => (player.x - pane.x) * nx + (player.y - pane.y) * ny;
        tick(run, .28, forward);
        expect(depth()).toBeGreaterThan(.24);
        Object.assign(run, { ammo: 3, needsReload: false, reload: 0, firing: 0 });
        tick(run, .13, { ...neutral, fire: true });
        expect(pane.broken).toBe(true);
        expect(run.events).toContain('shatter');
        expect(free(level, pane.x, pane.y, undefined, run.breakables)).toBe(true);
        tick(run, .18, forward);
        expect(depth()).toBeLessThan(-.12);
      }
    }
  });

  it('warns before an icy volley and still falls after two blasts', () => {
    const run = newRun(16);
    const enemy = run.enemies.find((e) => e.kind === 'gunner' && !e.post && !e.ambush)!;
    run.enemies = [enemy];
    run.armed = true;
    run.ammo = 2;
    run.packs[0]!.taken = true;
    run.subtitleUntil = 0;
    run.missionRead = true;
    const offset = [3, -3].find((n) => free(run.level, enemy.x + n, enemy.y))!;
    const playerX = enemy.x + offset;
    Object.assign(run.player, { x: playerX, y: enemy.y, z: enemy.z, a: offset > 0 ? Math.PI : 0 });
    enemy.awake = true;
    enemy.cooldown = .04;
    tick(run, .16);
    expect(enemy.windup).toBeGreaterThan(0);
    expect(run.shots).toHaveLength(0);
    for (let i = 0; i < 18 && !run.events.includes('enemy-fire'); i++) tick(run, 1 / 60);
    expect(run.events).toContain('enemy-fire');
    expect(run.shots.filter((shot) => shot.damage === 4)).toHaveLength(7);
    tick(run, 1.05, { ...neutral, fire: true });
    expect(run.events).toContain('melt-gunner');
    expect(enemy.downAt).not.toBeNull();
  });

  it('winds up quickly and hits at close range without walking into the player', () => {
    const run = newRun(16);
    const rush = run.enemies.find((enemy) => enemy.kind === 'rush')!;
    const p = run.player;
    Object.assign(rush, { x: p.x, y: p.y - 2.7, z: p.z, cooldown: 0 });
    run.enemies = [rush];
    run.packs[0]!.taken = true;
    for (let i = 0; i < 28 && p.hp === 100; i++) tick(run, 1 / 60);
    expect(p.hp).toBe(91);
    expect(distance(rush, p)).toBeGreaterThan(2.5);
    expect(run.shots).toHaveLength(0);
    expect(run.events).toContain('hurt');
  });

  it('throws smaller and fewer pieces from a small snowman', () => {
    const burst = (size: number) => {
      const run = newRun(16), p = run.player;
      const enemy = run.enemies.find((enemy) => enemy.kind === 'roller')!;
      Object.assign(enemy, { x: p.x, y: p.y - 3.1, z: p.z, size, cooldown: 500, stagger: 5 });
      run.enemies = [enemy];
      run.packs[0]!.taken = true;
      run.armed = true; run.ammo = 1; p.pitch = -.26;
      tick(run, .12, { ...neutral, fire: true });
      expect(enemy.downAt).not.toBeNull();
      return run.particles.filter((part) => part.kind === 'chunk');
    };
    const small = burst(.68), large = burst(1.37);
    expect(small.length).toBeLessThan(large.length);
    expect(Math.max(...small.map((part) => part.size))).toBeLessThan(.15);
    expect(Math.max(...large.map((part) => part.size))).toBeGreaterThan(.23);
  });

  it('warms the player and plays the cocoa pickup cue just once', () => {
    const run = newRun(16);
    const cup = run.heals[0]!;
    run.enemies = [];
    Object.assign(run.player, { x: cup.x, y: cup.y, z: floorAt(run.level, cup.x, cup.y), hp: 61 });
    tick(run, .1);
    expect(run.player.hp).toBe(85);
    expect(run.player.heal).toBeGreaterThan(0);
    expect(cup.taken).toBe(true);
    expect(run.events).toEqual(['heal']);
  });


  it('lands after a jump and does not repeat it while Space is held', () => {
    const run = newRun(16), player = run.player, floor = player.z;
    tick(run, .08, { ...neutral, jump: true });
    expect(player.grounded).toBe(false);
    expect(player.z - floor).toBeGreaterThan(.4);
    tick(run, .27, { ...neutral, jump: true });
    expect(player.z - floor).toBeGreaterThan(1.15);
    tick(run, .65, { ...neutral, jump: true });
    expect(player.grounded).toBe(true);
    expect(player.z).toBeCloseTo(floor);
    tick(run, .5, { ...neutral, jump: true });
    expect(player.grounded).toBe(true);
  });

  it('lets the player walk under the floating cocoa and drink it before arming the shotgun', () => {
    const run = newRun(16);
    const stop = run.heals[0]!;
    const player = run.player;
    run.enemies = [];
    const floor = floorAt(run.level, stop.x, stop.y);
    const facing = Math.atan2(stop.cup.y - stop.y, stop.cup.x - stop.x);
    Object.assign(player, { x: stop.x, y: stop.y, z: floor, eyeZ: floor, a: facing });
    tick(run, .05, { ...neutral, intro: 'controls' });
    expect(stop.taken).toBe(false);
    Object.assign(player, run.level.gun);
    tick(run, .05, { ...neutral, intro: 'controls' });
    expect(run.armed).toBe(false);
    Object.assign(player, { x: stop.x, y: stop.y });
    tick(run, .16, { ...neutral, forward: 1, intro: 'cocoa' });
    expect(stop.taken).toBe(true);
    expect(distance(player, stop.cup)).toBeLessThan(.52);
    expect(player.z).toBe(floor);
    Object.assign(player, run.level.gun);
    tick(run, .05, { ...neutral, intro: 'gun' });
    expect(run.armed).toBe(true);
  });

  it('walks beneath the factory catwalk and onto it from the two stair flights', () => {
    for (const seed of [6, 16, 25, 150]) {
      const run = newRun(seed);
      run.enemies = [];
      const arena = run.level.arenas.find((item) => item.theme === 'factory')!;
      const deck = arena.catwalk!;
      const p = run.player;
      const ground = floorAt(run.level, deck.x, deck.y);
      Object.assign(p, { x: deck.x, y: deck.y, z: ground, eyeZ: ground, a: Math.PI / 2 });
      tick(run, .12, { ...neutral, forward: 1, jump: true });
      expect(p.y).toBeGreaterThan(deck.y + .35);
      expect(p.z).toBeLessThan(deck.bottom);

      for (const reverse of [false, true]) {
        const path = reverse ? [...arena.upper].reverse() : arena.upper;
        const start = path[0]!, end = path.at(-1)!;
        Object.assign(p, { ...start, eyeZ: start.z, grounded: true, vx: 0, vy: 0, vertical: 0, a: end.x > start.x ? 0 : Math.PI });
        for (let frame = 0; frame < 250 && Math.abs(p.x - end.x) > .35; frame++) {
          step(run, 1 / 60, { ...neutral, forward: 1 });
        }
        expect(Math.abs(p.x - end.x)).toBeLessThan(.35);
        expect(p.z).toBeLessThan(start.z + .8);
      }
    }
  });

  it('requires defeating the corridor guards to open their gates and finish', () => {
    const run = newRun(16);
    const gate = run.level.gates[0]!;
    const guard = run.enemies.find((enemy) => enemy.guard === gate.id)!;
    const p = run.player;
    run.enemies = [guard, ...run.enemies.filter((enemy) => enemy.guard === run.level.gates[1]!.id)];
    Object.assign(p, { x: gate.x, y: gate.y + 1.6, z: gate.bottom, eyeZ: gate.bottom, a: -Math.PI / 2 });
    tick(run, .8, { ...neutral, forward: 1, sprint: true, jump: true });
    expect(p.y).toBeGreaterThan(gate.y + .34);
    run.armed = true;
    run.ammo = 8;
    p.a = Math.PI / 2;
    tick(run, 2.6, { ...neutral, fire: true });
    expect(guard.hp).toBe(0);
    p.a = -Math.PI / 2;
    tick(run, .45, { ...neutral, forward: 1 });
    expect(p.y).toBeLessThan(gate.y - .5);
    Object.assign(p, { ...run.level.goal, z: 0, vx: 0, vy: 0 });
    tick(run, .05);
    expect(run.status).toBe('playing');
    for (const enemy of run.enemies) enemy.hp = 0;
    tick(run, .05);
    expect(run.status).toBe('won');
  });

  it('keeps snowmen on their side of a closed gate until the guard is defeated', () => {
    const run = newRun(16), gate = run.level.gates[0]!;
    const guard = run.enemies.find((enemy) => enemy.guard === gate.id)!;
    const scout = run.enemies.find((enemy) => enemy.kind === 'scout')!;
    run.enemies = [guard, scout];
    run.packs[0]!.taken = true;
    guard.cooldown = 100;
    Object.assign(scout, { x: gate.x, y: gate.y - 2.4, z: gate.bottom, awake: true, cooldown: 100 });
    Object.assign(run.player, { x: gate.x, y: gate.y + 7, z: gate.bottom, eyeZ: gate.bottom });
    tick(run, 1.5);
    expect(scout.y).toBeGreaterThan(gate.y - 1);
    expect(scout.y).toBeLessThan(gate.y - gate.d);
    guard.hp = 0;
    tick(run, 1.5);
    expect(scout.y).toBeGreaterThan(gate.y + gate.d);
  });

  it('builds speed progressively and coasts when the input is released', () => {
    const run = newRun(16);
    const p = run.player;
    tick(run, .05, { ...neutral, forward: 1 });
    const starting = Math.hypot(p.vx, p.vy);
    expect(starting).toBeGreaterThan(0);
    expect(starting).toBeLessThan(8);
    tick(run, .5, { ...neutral, forward: 1 });
    expect(Math.hypot(p.vx, p.vy)).toBeGreaterThan(12);
    const atRelease = p.y;
    tick(run, .16);
    expect(atRelease - p.y).toBeGreaterThan(.8);
    tick(run, 1);
    expect(Math.hypot(p.vx, p.vy)).toBeLessThan(.01);
  });

  it('can finish a full turn-by-turn walk once the guards are defeated', () => {
    const run = newRun(718);
    run.enemies = [];
    const p = run.player, route = run.level.chalk;
    let waypoint = 1;
    for (let frames = 0; frames < 60 * 120 && run.status === 'playing' && waypoint < route.length; frames++) {
      const target = route[waypoint]!;
      const previous = route[waypoint - 1]!, next = route[waypoint + 1];
      const remaining = distance(p, target);
      if (remaining < .19) { waypoint++; continue; }
      const bend = !next || next.x - target.x !== target.x - previous.x || next.y - target.y !== target.y - previous.y;
      p.a = Math.atan2(target.y - p.y, target.x - p.x);
      step(run, 1 / 60, { ...neutral, forward: bend ? Math.min(1, Math.max(.26, remaining * 1.3)) : 1, fire: true });
    }
    expect(run.status).toBe('won');
    expect(run.elapsed).toBeGreaterThan(42);
    expect(run.elapsed).toBeLessThan(120);
    expect(run.level.grid[at(Math.floor(p.x), Math.floor(p.y))]?.sector).toBe('dodo');
    expect(run.level.grid.length).toBe(SIZE * SIZE);
  });
});

describe('новая раскладка магазинов', () => {
  it.each([2, 16, 77, 212])('оставляет выход и входы в магазины на карте %i', (seed) => {
    const level = generateLevel(seed, 1, true);
    expect(cellAt(level, level.start.x, level.start.y)).toMatchObject({ finish: 'coatroom', dim: true });
    for (let distance = 0; distance < 5; distance += .25) {
      expect(free(level, level.start.x, level.start.y - distance)).toBe(true);
    }
    expect(level.chalk.length).toBeGreaterThan(600);
    expect(level.shops).toHaveLength(6);
    expect(new Set(level.shops.map(({ kind }) => kind)).size).toBe(6);
    for (const shop of level.shops) {
      expect(free(level, shop.x, shop.y), shop.kind).toBe(true);
      expect(nearbySolids(level, shop.x, shop.y, shop.width).some((item) => item.blocksShots), shop.kind).toBe(true);
    }
    const visitors = level.spawns.filter((enemy) => enemy.visitor);
    expect(visitors).toHaveLength(12);
    expect(visitors.every((enemy) => free(level, enemy.x, enemy.y, .23))).toBe(true);
  });
  it('различает игрушечных посетителей по магазинам и оставляет зеленые брызги на стенах', () => {
    const run = newRun(16, 1, [], true, true);
    for (const { kind } of run.level.shops) {
      expect(run.enemies.filter((enemy) => enemy.visitorShop === kind), kind).toHaveLength(2);
    }
    const toy = run.enemies.find(({ visitorShop }) => visitorShop === 'drinkit')!;
    const z = floorAt(run.level, toy.x, toy.y);
    Object.assign(run.player, { x: toy.x, y: toy.y - .5, z, eyeZ: z });
    run.enemies = [toy];
    tick(run, .5);
    expect(toy.gait).not.toBe(0);
    const center = { x: toy.x, y: toy.y, z: toy.z + TOY_VISITOR_BODY.height };
    expect(hitsSnowman(toy, center, true, true)).toBe(true);
    expect(hitsSnowman(toy, { ...center, z: z + .2 }, true, true)).toBe(false);
    toy.hp = 1;
    run.shots.push({ ...center, vx: 1, vy: 0, vz: 0, hostile: false, life: .3, color: 0xffdf57, blast: 1 });
    tick(run, 1 / 60);
    expect(toy.hp).toBe(0);
    expect(run.particles.some((part) => part.kind === 'goo')).toBe(true);
    tick(run, 1.5);
    expect(run.decals.some(({ normal, color }) => normal.z === 0 && color === 0xa9ff3d)).toBe(true);
    expect(run.melted).toBe(0);
  });

  it('размещает крупных посетителей у столов или витрин и дает им пролететь по свободному проходу', () => {
    const radius = TOY_VISITOR_BODY.radius * BUSY_VISITOR_SCALE;
    for (const [seed, number] of [[16, 1], [77, 3], [212, 5]] as const) {
      const level = generateLevel(seed, number, true, true, true);
      for (const spawn of level.spawns.filter(({ visitor }) => visitor)) {
        const { target, flight } = spawn.visitorWork!;
        const label = `${seed}/${number}/${spawn.visitorShop}`;
        expect(target.z, label).toBeGreaterThan(floorAt(level, spawn.x, spawn.y));
        expect(distance(spawn, flight), label).toBeGreaterThan(.6);
        for (let t = 0; t <= 1; t += 1 / 8) {
          expect(free(level, spawn.x + (flight.x - spawn.x) * t, spawn.y + (flight.y - spawn.y) * t, radius), label).toBe(true);
        }
      }
    }

    const run = newRun(16, 1, [], true, true, true);
    const visitor = run.enemies.find(({ visitorShop }) => visitorShop === 'drinkit')!;
    Object.assign(run.player, visitor.home);
    run.enemies = [visitor];
    const position = { x: visitor.x + radius * .9, y: visitor.y, z: visitor.z + TOY_VISITOR_BODY.height };
    expect(hitsSnowman(visitor, position, true, true, true)).toBe(true);
    expect(hitsSnowman(visitor, position, true, true)).toBe(false);
    let farthest = 0, highest = 0;
    for (let frame = 0; frame < 360; frame++) {
      step(run, 1 / 60, neutral);
      farthest = Math.max(farthest, distance(visitor, visitor.home));
      highest = Math.max(highest, visitor.z - floorAt(run.level, visitor.x, visitor.y));
      expect(free(run.level, visitor.x, visitor.y, radius)).toBe(true);
    }
    expect(farthest).toBeGreaterThan(.6);
    expect(highest).toBeGreaterThan(.6);
    expect(run.shots).toEqual([]);
  });

  it.each([1, 2] as const)('заменяет стекло прямым коридором шириной %d в существующий зал', (width) => {
    for (const [seed, number] of [[8, 1], [18, 2], [27, 3], [38, 4]] as const) {
      const original = generateLevel(seed, number, true, true, true);
      const current = generateLevel(seed, number, true, true, true, true, width === 1 ? true : undefined);
      expect(current.chalk.at(-1)).toEqual(current.goal);
      const exits = current.shops.flatMap(({ passage }) => passage ?? []);
      expect(exits, String(seed)).toHaveLength(1);
      const { from, to } = exits[0]!;
      expect(from.x).toBe(to.x);
      expect(from.y - to.y).toBeGreaterThan(1);
      expect(cellAt(original, to.x, to.y)).toBeDefined();
      expect(cellAt(current, to.x, to.y)).toEqual(cellAt(original, to.x, to.y));
      const added = new Set<number>();
      const left = from.x - width / 2;
      for (let x = left; x < left + width; x++) {
        for (let y = Math.floor(from.y); y > Math.floor(to.y); y--) {
          expect(canCross(current, x, y, 0, -1)).toBe(true);
          if (y - 1 === Math.floor(to.y)) continue;
          const index = at(x, y - 1);
          added.add(index);
          expect(original.grid[index]).toBeUndefined();
          expect(current.slits.has(index)).toBe(false);
        }
      }
      expect([...added].some((index) => original.slits.has(index))).toBe(true);
      expect(current.grid.flatMap((cell, index) => cell && !original.grid[index] ? [index] : []))
        .toEqual([...added].sort((a, b) => a - b));
    }
  });

  it('оставляет раскладку без подходящего стекла без нового коридора', () => {
    const original = generateLevel(16, 1, true, true, true);
    const current = generateLevel(16, 1, true, true, true, true, true);
    expect(current.shops.every((shop) => !shop.passage)).toBe(true);
    expect(current.grid).toEqual(original.grid);
    expect(current.slits).toEqual(original.slits);
  });

  it('дает сойти с мостика в галерее, слегка ранит в воде и позволяет выпрыгнуть', () => {
    const run = newRun(8, 1, [], true, true, true, true, true);
    const { level, player: p } = run;
    run.enemies = [];
    run.cards = [];
    const bridge = level.chalk.find(({ x, y }) => {
      const tile = cellAt(level, x, y);
      return tile?.sector === 'tower' && tile.river === 'bridge';
    })!;
    const z = floorAt(level, bridge.x, bridge.y);
    Object.assign(p, { ...bridge, z, eyeZ: z, a: Math.PI / 2 });
    tick(run, .22, { ...neutral, forward: 1 });
    expect(cellAt(level, p.x, p.y)?.river).toBe('water');
    expect(p.z).toBeLessThan(z);
    expect(p.grounded).toBe(false);
    tick(run, .46, { ...neutral, forward: 1 });
    expect(p.grounded).toBe(true);
    expect(p.hp).toBe(98);
    p.a = -Math.PI / 2;
    tick(run, .26, { ...neutral, forward: 1, jump: true });
    tick(run, .50);
    expect(cellAt(level, p.x, p.y)?.river).toBe('bridge');
    expect(p.z).toBeCloseTo(z);
    expect(p.hp).toBe(98);
  });

  it('дает приземлиться в жижу и выйти на сухой край своим прыжком', () => {
    const run = newRun(8, 3, [], true, true, true, true, true);
    const { level, player: p } = run;
    run.enemies = [];
    run.cards = [];
    const { from, to } = level.slimeCrossings[0]!;
    const z = floorAt(level, from.x, from.y);
    Object.assign(p, { ...from, z, eyeZ: z, a: to.x > from.x ? 0 : Math.PI });
    tick(run, .66, { ...neutral, forward: 1 });
    expect(p.hp).toBe(98);
    expect(p.grounded).toBe(true);
    expect(cellAt(level, p.x, p.y)?.river).toBe('slime');
    expect(p.z).toBeCloseTo(z - .85);
    tick(run, .36, { ...neutral, forward: 1, jump: true });
    tick(run, .38);
    expect(Math.abs(p.x - from.x)).toBeGreaterThan(3);
    expect(p.z).toBeCloseTo(z);
    expect(p.hp).toBe(98);
  });

  it('дает долететь до дна в яме с платформами и возвращает на край с небольшим уроном', () => {
    const run = newRun(8, 4, [], true, true, true, true, true);
    const { level, player: p } = run;
    run.enemies = [];
    run.cards = [];
    const { entry, exit } = level.platformRoom!;
    const z = floorAt(level, entry.x, entry.y);
    Object.assign(p, { x: entry.x, y: entry.y + 2.7, z, eyeZ: z, a: exit.x > entry.x ? 0 : Math.PI });
    tick(run, .68, { ...neutral, forward: 1 });
    expect(p.hp).toBe(98);
    expect(cellAt(level, p.x, p.y)?.finish).toBe('sludge');
    expect(p.z).toBeCloseTo(z - 2.05);
    tick(run, .6);
    expect(p).toMatchObject({ ...entry, grounded: true, hp: 98 });
  });

  it('попадает в видимое лицо большого снеговика', () => {
    const run = newRun(16, 1, [], true);
    const enemy = run.enemies.find(({ kind }) => kind === 'heavy')!;
    Object.assign(enemy, { hp: 3, facing: Math.PI / 2, gait: 0, stagger: 0, strike: 0 });
    const face = {
      x: enemy.x,
      y: enemy.y + (1.36 * Math.sin(.1) + .36 * Math.cos(.1)) * enemy.size,
      z: enemy.z + (1.36 * Math.cos(.1) - .36 * Math.sin(.1)) * enemy.size,
    };
    expect(hitsSnowman(enemy, face, true)).toBe(true);
    expect(hitsSnowman(enemy, { ...face, z: face.z + .8 }, true)).toBe(false);
  });

  it('ждёт нового нажатия после осмотра подобранной двустволки', () => {
    const run = newRun(16, 1, [], true);
    Object.assign(run.player, run.level.gun);
    run.ammo = 7;
    const holding = { ...neutral, fire: true };
    tick(run, INSPECT_TIME + .3, holding);
    expect(run.armed).toBe(true);
    expect(run.ammo).toBe(7);
    expect(run.events).not.toContain('fire');
    tick(run, .02);
    tick(run, .02, holding);
    expect(run.ammo).toBe(6);
  });

});

describe('Увеличенные магазины Омеги', () => {
  const rules = { expandedShops: true, interruptInspect: true, visitorReactions: true } as const;

  it('вмещает по шесть стеллажей, витрин или столов и оставляет центральный проход', () => {
    const legacy = generateLevel(8, 1, true, true, true, true, true);
    const level = generateLevel(8, 1, true, true, true, true, true, true);
    expect(level.chalk.at(-1)).toEqual(level.goal);
    for (const shop of level.shops) {
      expect(shop.width).toBeGreaterThan(legacy.shops.find(({ kind }) => kind === shop.kind)!.width);
      const local = (along: number, depth: number) => ({
        x: shop.x + along * Math.cos(shop.facing) - depth * Math.sin(shop.facing),
        y: shop.y - along * Math.sin(shop.facing) - depth * Math.cos(shop.facing),
      });
      const fittings = shopFixtures(shop.kind, shop.expanded)
        .filter(([kind]) => kind !== 'till' && kind !== 'oven' && kind !== 'coffee');
      expect(fittings.length, shop.kind).toBeGreaterThanOrEqual(6);
      for (const [, along, depth] of fittings) {
        const { x, y } = local(along, depth);
        expect(nearbySolids(level, x, y, .1).some((solid) => solid.x === x && solid.y === y && solid.blocksShots)).toBe(true);
      }
      for (let d = .5; d <= 6.5; d += .5) {
        const { x, y } = local(0, d);
        expect(free(level, x, y, .3), shop.kind).toBe(true);
      }
    }
  });

  it.each([false, true])('прерывает осмотр свежим выстрелом с подобранным зарядом, удержание при подборе: %s', (held) => {
    const run = newRun(16, 1, [], true, true, true, true, true, rules);
    const fire = { ...neutral, fire: true };
    Object.assign(run.player, run.level.gun);
    tick(run, .02, held ? fire : neutral);
    expect(run.ammo).toBe(1);
    expect(run.inspect).toBeGreaterThan(3);
    if (held) {
      tick(run, .16, fire);
      expect(run.blast).toBe(0);
      tick(run, .02);
    }
    tick(run, .02, fire);
    expect(run.inspect).toBe(0);
    expect(run.blast).toBe(1);
    expect(run.ammo).toBe(0);
    expect(run.events).toContain('fire');

    Object.assign(run.player, run.packs[0]);
    tick(run, .02);
    expect(run.ammo).toBe(6);
  });

  it('иногда устраивает бросок снежка в магазине, после которого монстрик плачет', () => {
    const run = newRun(0, 1, [], true, true, true, true, true, rules);
    const prankster = run.enemies.find(({ prank }) => prank)!;
    const shop = run.level.shops.find((item) => distance(item, prankster) < 5.35)!;
    const x = shop.x + Math.sin(shop.facing), y = shop.y + Math.cos(shop.facing);
    const z = floorAt(run.level, x, y);
    const visitors = run.enemies.filter(({ visitor }) => visitor);
    Object.assign(run.player, { x, y, z, eyeZ: z });
    run.enemies = [prankster, ...visitors];
    run.packs[0]!.taken = true;
    run.elapsed = 20;
    tick(run, .38);
    const snowball = run.shots.find(({ visitorTarget }) => visitorTarget);
    expect(snowball?.visitorTarget?.visitorShop).toBe(shop.kind);
    const toy = snowball!.visitorTarget!;
    tick(run, .34);
    expect(visitorSquash(toy)).toBeLessThan(1);
    expect(run.events).toContain('visitor-cry');
    expect(toy.hp).toBe(toy.maxHp);
    expect(run.player.hp).toBe(100);
    expect(newRun(1, 1, [], true, true, true, true, true, rules).enemies.some(({ prank }) => prank)).toBe(false);
  });

  it('съеживает монстрика от попадания и разбрасывает зеленые куски и брызги', () => {
    const run = newRun(16, 1, [], true, true, true, true, true, rules);
    const toy = run.enemies.find(({ visitorShop }) => visitorShop === 'drinkit')!;
    const z = floorAt(run.level, toy.x, toy.y);
    Object.assign(run.player, { x: toy.x, y: toy.y, z, eyeZ: z });
    run.enemies = [toy];
    const hit = (blast: number) => {
      run.shots.push({ x: toy.x, y: toy.y, z: toy.z + TOY_VISITOR_BODY.height,
        vx: 1, vy: 0, vz: 0, hostile: false, life: .3, color: 0xffdf57, blast });
      tick(run, .02);
    };
    hit(1);
    expect(toy.hp).toBe(1);
    expect(visitorSquash(toy)).toBeLessThan(.8);
    expect(run.events).toContain('visitor-cry');
    expect(run.particles.filter(({ kind }) => kind === 'goo-chunk')).toHaveLength(4);

    tick(run, 1.2);
    expect(visitorSquash(toy)).toBe(1);
    run.particles = [];
    run.decals = [];
    hit(2);
    expect(toy.hp).toBe(0);
    expect(run.particles.filter(({ kind }) => kind === 'goo-chunk')).toHaveLength(18);
    expect(run.particles.filter(({ kind }) => kind === 'goo').length).toBeGreaterThan(70);
    tick(run, 1.5);
    expect(run.decals.some(({ normal, color }) => normal.z === 0 && color === 0xa9ff3d)).toBe(true);
    expect(run.puddles).toHaveLength(0);
  });
});
