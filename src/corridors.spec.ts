import { describe, expect, it } from 'vitest';
import { OMEGA_COMBAT_RULES } from './combat-rules';
import { at, cellAt, distance, floorAt, free, type Point } from './level';
import { gateClosed, newRun, step, type Controls } from './simulation';

const controls: Controls = { forward: 0, strafe: 0, turn: 0, fire: false, jump: false, sprint: false };
const rules = {
  ...OMEGA_COMBAT_RULES, expandedShops: true, interruptInspect: true, visitorReactions: true, variedRoutes: true,
  headBursts: true, furnishedRooms: true, mazeEncounters: true, wideServerAisles: true, coatroomDoorway: true,
  garageGuests: true, startingLoadout: true, enclosedShops: true, linearOpening: true, progressiveRoutes: true, reachableSecrets: true,
} as const;

describe('новые коридоры Снежного дума', () => {
  it.each([{ seed: 1, number: 4, axis: 'x' as const }, { seed: 1, number: 7, axis: 'y' as const }])(
    'дает сойти с края и приземлиться на подвижную платформу при переправе по $axis',
    ({ seed, number, axis }) => {
      const run = newRun(seed, number, [], true, true, true, true, true, { ...rules, platformStep: undefined });
      const { level, player } = run;
      const { entry, exit, platforms } = level.platformRoom!;
      expect(entry[axis]).not.toBe(exit[axis]);
      const z = floorAt(level, entry.x, entry.y);
      const bank = { ...entry, z, eyeZ: z, a: Math.atan2(exit.y - entry.y, exit.x - entry.x), grounded: true, vx: 0, vy: 0, vertical: 0 };
      run.enemies = [];
      Object.assign(player, bank);
      let fell = false;
      for (let i = 0; i < 20; i++) {
        step(run, 1 / 60, { ...controls, forward: 1 });
        fell ||= cellAt(level, player.x, player.y)?.finish === 'sludge' && player.z < z - .12 && !player.grounded;
      }
      expect(fell).toBe(true);

      Object.assign(player, { ...bank, hp: 100 });
      let landed = false;
      for (let i = 0; i < 100 && distance(player, exit) >= .9; i++) {
        step(run, 1 / 60, { ...controls, forward: 1, jump: true });
        landed ||= player.grounded && cellAt(level, player.x, player.y)?.finish === 'sludge'
          && run.platforms.some(({ top }) => Math.abs(player.z - top) < .028);
      }
      expect(landed).toBe(true);
      expect(player.z).toBeGreaterThanOrEqual(z - .05);
      expect(distance(player, exit)).toBeLessThan(.9);
      expect(platforms.some((platform, i) => platform.axis === 'z' && Math.abs(run.platforms[i]!.top - platform.top) > .05)).toBe(true);
    },
  );

  it.each([4, 7])('позволяет забежать на платформу с любого берега на уровне %d', (number) => {
    const run = newRun(1, number, [], true, true, true, true, true, rules);
    const { level, player } = run;
    const { entry, exit, platforms } = level.platformRoom!;
    run.enemies = [];
    for (const [from, to, index] of [[entry, exit, 0], [exit, entry, platforms.length - 1]] as const) {
      for (const elapsed of [0, 1, 2, 3, 4]) {
        run.elapsed = elapsed;
        const z = floorAt(level, from.x, from.y);
        Object.assign(player, { ...from, z, eyeZ: z, a: Math.atan2(to.y - from.y, to.x - from.x),
          grounded: true, vertical: 0, vx: 0, vy: 0 });
        let landed = false;
        for (let i = 0; i < 20 && !landed; i++) {
          step(run, 1 / 60, { ...controls, forward: 1, sprint: true });
          const platform = run.platforms[index]!;
          landed = player.grounded && cellAt(level, player.x, player.y)?.finish === 'sludge'
            && Math.abs(player.z - platform.top) < .028 && Math.abs(player.x - platform.x) < platform.w
            && Math.abs(player.y - platform.y) < platform.d;
        }
        expect(landed).toBe(true);
      }
    }
  });

  it('дает провалиться в настоящий зазор и не вытягивает на платформу снизу', () => {
    const run = newRun(1, 7, [], true, true, true, true, true, rules);
    const { entry, exit } = run.level.platformRoom!;
    const { player } = run;
    run.enemies = [];
    const direction = Math.sign(exit.y - entry.y);
    const bank = floorAt(run.level, entry.x, entry.y);
    const middle = (run.platforms[0]!.y + run.platforms[1]!.y) / 2;
    const gap = (run.platforms[0]!.y + direction * run.platforms[0]!.d
      + run.platforms[1]!.y - direction * run.platforms[1]!.d) / 2;
    expect(Math.abs(gap - middle)).toBeLessThan(1);
    Object.assign(player, { x: entry.x, y: gap, z: bank, eyeZ: bank, grounded: true });
    step(run, 1 / 60, controls);
    expect(player.grounded).toBe(false);
    expect(player.z).toBeLessThan(bank);

    const below = run.platforms[0]!.top - .65;
    Object.assign(player, { x: run.platforms[0]!.x, y: run.platforms[0]!.y, z: below, eyeZ: below, grounded: false, vertical: -1 });
    step(run, 1 / 60, controls);
    expect(player.z).toBeLessThan(below);
  });

  it('размещает переправы в начале, середине и конце и сохраняет проход к выходу', () => {
    const positions = new Set<number>(), sizes = new Set<number>();
    for (let seed = 0; seed < 24; seed++) {
      const { level } = newRun(seed, 7, [], true, true, true, true, true, rules);
      expect(level.chalk.at(-1)).toEqual(level.goal);
      const room = level.platformRoom;
      expect(room).toBeDefined();
      if (!room) continue;
      const index = level.chalk.findIndex((point) => distance(point, room.entry) < .1);
      expect(index).toBeGreaterThan(0);
      positions.add(Math.floor(index / level.chalk.length * 3));
      sizes.add(distance(room.entry, room.exit));
    }
    expect(positions).toEqual(new Set([0, 1, 2]));
    expect(sizes.size).toBeGreaterThan(4);
  });

  it('добавляет засады, бочки и портреты, а широкие ворота держит закрытыми до смерти обоих охранников', () => {
    const run = newRun(1, 7, [], true, true, true, true, true, rules);
    const { level } = run;
    const steps = ({ x, y }: Point) => level.stepsToGoal[at(Math.floor(x), Math.floor(y))]!;
    const alcoveEnemies = level.spawns.filter((p) => p.ambush && cellAt(level, p.x, p.y)?.dim
      && cellAt(level, p.x, p.y)?.finish === 'concrete');
    expect(alcoveEnemies.length).toBeGreaterThan(2);
    expect(alcoveEnemies.every((p) => steps(p) >= 0 && free(level, p.x, p.y))).toBe(true);
    expect(level.feastPaintings!.length).toBeGreaterThan(4);
    for (const { x, y, facing } of level.feastPaintings!) {
      expect(cellAt(level, x, y)).toBeDefined();
      expect(cellAt(level, x - Math.sin(facing) * .15, y - Math.cos(facing) * .15)).toBeUndefined();
    }

    const gate = level.gates.find(({ w }) => w === 2.5)!;
    const guards = run.enemies.filter(({ guard }) => guard === gate.id);
    expect(guards).toHaveLength(2);
    expect(level.breakables.filter((p) => p.kind === 'barrel' && distance(p, gate) < 4.4).length).toBeGreaterThan(2);
    expect(gateClosed(run, gate)).toBe(true);
    guards[0]!.hp = 0;
    expect(gateClosed(run, gate)).toBe(true);
    guards[1]!.hp = 0;
    expect(gateClosed(run, gate)).toBe(false);
  });

  it('ставит камикадзе на стеклянные плиты моста', () => {
    const { level } = newRun(1, 7, [], true, true, true, true, true, { ...rules, bridgePreview: true });
    const onGlass = level.spawns.filter((p) => p.kind === 'kamikaze' && cellAt(level, p.x, p.y)?.iceTile !== undefined);
    expect(onGlass.length).toBeGreaterThanOrEqual(3);
    expect(onGlass.every((p) => free(level, p.x, p.y))).toBe(true);
  });

  it('стреляет ракетой в первый кадр прямой видимости и выдерживает перезарядку', () => {
    const run = newRun(0, 7, [], true, true, true, true, true, rules);
    const gate = run.level.gates[0]!;
    const shooter = run.enemies.find(({ guard }) => guard === gate.id)!;
    shooter.kind = 'rocketeer';
    shooter.cooldown = .75;
    run.enemies = [shooter];
    run.encountersAt = 0;
    run.packs[0]!.taken = true;
    Object.assign(run.player, { x: gate.x, y: gate.y - 2, z: gate.bottom, eyeZ: gate.bottom });
    step(run, 1 / 60, controls);
    expect(shooter.awake).toBe(false);
    expect(run.shots).toHaveLength(0);

    run.player.y = gate.y + 5.5;
    step(run, 1 / 60, controls);
    expect(run.events).toContain('rocket-fire');
    expect(shooter.windup).toBe(0);
    expect(shooter.cooldown).toBeGreaterThan(2);
    const blast = run.blast;
    step(run, 1 / 60, controls);
    expect(run.blast).toBe(blast);
  });
});
