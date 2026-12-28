import { describe, expect, it } from 'vitest';
import { at, type Cell } from './level';
import { OMEGA_TICK_SECONDS } from './replay';
import { canSwitchWeapon, newRun, step, type Controls, type OmegaRules, type Run } from './simulation';

const idle: Controls = { forward: 0, strafe: 0, turn: 0, fire: false, jump: false, sprint: false };
const tick = (run: Run, input?: Partial<Controls>) => step(run, OMEGA_TICK_SECONDS, { ...idle, ...input });

function trainingArea(rocketJump?: true, weaponLoadout?: OmegaRules['weaponLoadout'], rocketImpact?: true, rocketKnockback?: true) {
  const run = newRun(16, 1, [], undefined, undefined, undefined, undefined, undefined,
    { rocketJump, weaponLoadout, rocketImpact, rocketKnockback });
  const tile: Cell = { floor: 0, ceiling: Infinity, sector: 'street', finish: 'concrete' };
  const enemy = run.enemies.find(({ first }) => first)!;
  run.level.grid.fill(undefined);
  for (let x = 20; x < 110; x++) for (let y = 20; y < 110; y++) run.level.grid[at(x, y)] = tile;
  run.level.solids.clear();
  run.level.gates = [];
  run.enemies = [];
  run.breakables = [];
  run.cards = [];
  Object.assign(run.player, { x: 45.5, y: 45.5, z: 0, eyeZ: 0, a: 0 });
  return { run, enemy };
}

describe('распрыжка и ракетница в «Омеге»', () => {
  it('сохраняет скорость в воздухе, разгоняется стрейфом и прыгает снова при удержании', () => {
    const { run } = trainingArea(true);
    for (let i = 0; i < 50; i++) tick(run, { forward: 1, sprint: true });
    const runningSpeed = run.player.vx;
    tick(run, { jump: true });
    expect(run.player.vx).toBeCloseTo(runningSpeed);
    for (let i = 0; i < 10; i++) tick(run, { jump: true, strafe: 1, sprint: true });
    expect(run.player.vx).toBeCloseTo(runningSpeed);
    expect(Math.hypot(run.player.vx, run.player.vy)).toBeGreaterThan(runningSpeed + 3);
    for (let i = 0; i < 60 && !run.player.grounded; i++) tick(run, { jump: true });
    expect(run.player.grounded).toBe(true);
    const landingSpeed = Math.hypot(run.player.vx, run.player.vy);
    tick(run, { jump: true });
    expect(run.player.vertical).toBeGreaterThan(0);
    expect(Math.hypot(run.player.vx, run.player.vy)).toBeCloseTo(landingSpeed);

    const legacy = trainingArea().run;
    for (let i = 0; i < 62; i++) tick(legacy, { jump: true });
    expect(legacy.player.grounded).toBe(true);
  });

  it('подбрасывает игрока одиночным выстрелом в пол и соблюдает потолок', () => {
    const { run } = trainingArea(true);
    run.player.pitch = -1.23;
    tick(run, { switchWeapon: true, fire: true });
    expect(run.shots.filter(({ rocket }) => rocket)).toHaveLength(1);
    expect(run.player.grounded).toBe(true);
    for (let i = 0; i < 12; i++) tick(run, { fire: true });
    expect(run.events.filter((event) => event === 'rocket-fire')).toHaveLength(1);
    expect(run.events).toContain('rocket-impact');
    expect(run.player.z).toBeGreaterThan(1.7);
    expect(run.player.hp).toBe(100);

    const indoor = trainingArea(true).run;
    for (let x = 40; x < 50; x++) for (let y = 40; y < 50; y++) {
      indoor.level.grid[at(x, y)] = { floor: 0, ceiling: 3, sector: 'tower', finish: 'concrete' };
    }
    indoor.player.pitch = -1.23;
    tick(indoor, { switchWeapon: true, fire: true });
    let peak = 0;
    for (let i = 0; i < 60; i++) {
      tick(indoor);
      peak = Math.max(peak, indoor.player.z);
    }
    expect(peak).toBeCloseTo(1.26);
    expect(indoor.player.grounded).toBe(true);
  });

  it('задевает соседнего снеговика взрывом и останавливает урон стеной', () => {
    const { run, enemy } = trainingArea(true);
    const direct = { ...enemy, x: 51.5, y: 45.5, z: 0 };
    const nearby = { ...enemy, x: 52.3, y: 45.5, z: 0 };
    const behindWall = { ...enemy, x: 51.5, y: 47.4, z: 0 };
    for (let x = 48; x <= 54; x++) run.level.grid[at(x, 46)] = undefined;
    run.enemies = [direct, nearby, behindWall];
    run.player.pitch = -.14;
    tick(run, { switchWeapon: true, fire: true });
    for (let i = 0; i < 20; i++) tick(run);
    expect(direct.hp).toBe(0);
    expect(nearby.hp).toBe(0);
    expect(behindWall.hp).toBe(enemy.maxHp);
    expect(run.player.grounded).toBe(true);
  });
});

describe('оружие и пинок в «Омеге»', () => {
  it('выдает стартовое оружие и позволяет переключиться после подбора второго по маршруту', () => {
    const loadout = (seed: number, weaponLoadout: OmegaRules['weaponLoadout']) => newRun(
      seed, 1, [], true, true, true, true, true,
      { rocketJump: true, weaponLoadout, startingLoadout: true, linearOpening: true, progressiveRoutes: true },
    );
    const options = new Set(Array.from({ length: 8 }, (_, seed) => loadout(seed, 'random').spareWeapon?.kind));
    expect(options).toEqual(new Set(['shotgun', 'rocket']));

    const run = loadout(16, 'rocket');
    expect(run.rocketSelected).toBe(true);
    expect(run.spareWeapon).toEqual({ kind: 'shotgun', taken: false });
    tick(run, { switchWeapon: true, fire: true });
    expect(run.rocketSelected).toBe(true);
    expect(run.events).toContain('rocket-fire');
    expect(canSwitchWeapon(run)).toBe(false);
    for (let i = 0; i < 110 && !canSwitchWeapon(run); i++) tick(run, { forward: 1 });
    expect(canSwitchWeapon(run)).toBe(true);
    expect(run.rocketSelected).toBe(true);
    expect(run.ammo).toBeGreaterThan(0);
    tick(run, { switchWeapon: true });
    expect(run.rocketSelected).toBe(false);
  });

  it('пинает ближайшего снеговика впереди и соблюдает преграды и перезарядку', () => {
    const { run, enemy } = trainingArea(true, 'rocket');
    const target = { ...enemy, kind: 'heavy' as const, size: 1.37, hp: 3, maxHp: 3, x: 47.1, y: 45.5, z: 0 };
    const behind = { ...enemy, x: 44.5, y: 45.5, z: 0 };
    run.enemies = [behind, target];
    tick(run, { melee: true });
    expect(target.hp).toBe(2);
    expect(target.x).toBeGreaterThan(47.1);
    expect(behind.hp).toBe(behind.maxHp);

    tick(run, { melee: true });
    expect(run.events.filter((event) => event === 'kick')).toHaveLength(1);
    expect(target.hp).toBe(2);

    run.level.grid[at(46, 45)] = undefined;
    target.x = 47.1;
    for (let i = 0; i < 30; i++) tick(run);
    tick(run, { melee: true });
    expect(run.events.filter((event) => event === 'kick')).toHaveLength(2);
    expect(target.hp).toBe(2);
    expect(run.shots).toHaveLength(0);
  });
});

describe('мощный взрыв ракетницы', () => {
  it('дает отдачу, разбивает тяжелых снеговиков и предметы в радиусе взрыва и учитывает стены', () => {
    const { run, enemy } = trainingArea(true, 'rocket', true);
    const heavy = { ...enemy, kind: 'heavy' as const, size: 1.37, hp: 3, maxHp: 3, x: 52.3, y: 45.5, z: 0 };
    const nearby = { ...heavy, x: 52.7, y: 43.9, shed: [] };
    const covered = { ...heavy, x: 52.7, y: 47.5, shed: [] };
    run.enemies = [heavy, nearby, covered];
    for (let x = 48; x <= 56; x++) run.level.grid[at(x, 46)] = undefined;
    run.breakables = [
      { x: 52, y: 42.8, base: 0, height: .94, width: .82, normal: 1, kind: 'crate', broken: false },
      { x: 52, y: 47.8, base: 0, height: .94, width: .82, normal: 1, kind: 'crate', broken: false },
    ];
    run.player.pitch = -.1;
    tick(run, { fire: true });
    expect(run.player.vx).toBeLessThan(-2);
    expect(run.shots.filter(({ rocket }) => rocket)).toHaveLength(1);
    expect(run.particles.some(({ kind }) => kind === 'rocket-smoke')).toBe(true);
    for (let i = 0; i < 17 && !run.rocketBursts.length; i++) tick(run);
    expect(run.rocketBursts).toHaveLength(1);
    expect(heavy).toMatchObject({ hp: 0, shattered: true, shed: [] });
    expect(nearby).toMatchObject({ hp: 0, shattered: true, shed: [] });
    expect(covered.hp).toBe(3);
    expect(run.breakables.map(({ broken }) => broken)).toEqual([true, false]);
    expect(run.particles.filter(({ kind }) => kind === 'rocket-fragment').length).toBeGreaterThan(100);
    expect(run.player.hp).toBe(100);
  });

  it.each([1.04, 2.05])('откидывает назад при попадании в снеговика на расстоянии %s, даже на бегу', (range) => {
    const { run, enemy } = trainingArea(true, 'rocket', true, true);
    const target = { ...enemy, kind: 'heavy' as const, size: 1.37, hp: 3, maxHp: 3, x: run.player.x + range, y: 45.5, z: 0 };
    run.enemies = [target];
    run.player.pitch = -.07;
    run.player.vx = 18;

    const sprint = { forward: 1, sprint: true };
    tick(run, { ...sprint, fire: true });
    for (let i = 0; i < 10 && !run.rocketBursts.length; i++) tick(run, sprint);
    expect(target.hp).toBe(0);
    expect(run.player.hp).toBeLessThan(100);
    expect(run.player.vx).toBeLessThan(-12);
    expect(run.player.grounded).toBe(false);

    const impactX = run.player.x;
    for (let i = 0; i < 12; i++) tick(run, sprint);
    expect(run.player.x).toBeLessThan(impactX - 1.5);
    expect(run.player.y).toBeCloseTo(45.5);
  });

  it.each([undefined, true] as const)('подбрасывает при выстреле под ноги (отбрасывание %s)', (rocketKnockback) => {
    const { run } = trainingArea(true, 'rocket', true, rocketKnockback);
    run.player.pitch = -1.23;
    tick(run, { fire: true });
    for (let i = 0; i < 16; i++) tick(run);
    expect(run.events).toContain('rocket-impact');
    expect(run.events).toContain('hurt');
    expect(run.player.hp).toBeLessThan(75);
    expect(run.player.hp).toBeGreaterThan(40);
    expect(run.player.z).toBeGreaterThan(2.5);
  });
});
