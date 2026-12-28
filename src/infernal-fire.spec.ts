import { describe, expect, it } from 'vitest';
import { OMEGA_COMBAT_RULES, OMEGA_INFERNAL_RULES, OMEGA_LOCAL_RULES } from './combat-rules';
import { FIRE_SPRITE, makeFireSprites } from './fire-sprites';
import { cellAt, floorAt, free, SIZE } from './level';
import { hitsSnowman, newRun, splitBallHeight, step, type Run } from './simulation';
import { SPLITTER_SECTIONS } from './snow-style';
import { passageTile } from './wall-passages';

const dt = 1 / 120;
const idle = { forward: 0, strafe: 0, turn: 0, jump: false, fire: false, sprint: false };
const rules = { ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, ...OMEGA_INFERNAL_RULES, standardPreview: true, breachSeed: 16 } as const;

function place(run: Run, x: number, y: number, a = 0) {
  const z = floorAt(run.level, x, y);
  Object.assign(run.player, { x, y, z, eyeZ: z, a, vx: 0, vy: 0, grounded: true });
}

function infernalRun(routeBalance?: true) {
  const run = newRun(14, 2, [], true, true, true, true, true, { ...rules, routeBalance });
  run.enemies = [];
  place(run, run.level.start.x, run.level.start.y, Math.PI / 2);
  step(run, dt, { ...idle, fire: true });
  for (let i = 0; i < 21; i++) step(run, dt, idle);
  for (let i = 0; i < 260 && !run.level.infernal; i++) step(run, dt, { ...idle, forward: 1 });
  expect(run.level.infernal).toBe(true);
  return run;
}

describe('infernal fire', () => {
  it('adds safe cocoa stops across the length of the hot route only', () => {
    const original = infernalRun();
    const balanced = infernalRun(true);
    const { level } = balanced;
    const added = balanced.heals.slice(original.heals.length);
    expect(added.length).toBeGreaterThan(5);
    expect(balanced.realms?.original?.heals).toEqual(original.realms?.original?.heals);
    const quarters = new Set<number>();
    for (const point of added) {
      const tile = passageTile(point);
      const index = level.chalk.findIndex((entry) => passageTile(entry) === tile);
      expect(index).toBeGreaterThanOrEqual(0);
      quarters.add(Math.floor(index * 4 / level.chalk.length));
      expect(level.lavaTiles?.has(tile)).toBe(false);
      expect(level.fireTiles?.has(tile)).toBe(false);
      expect(free(level, point.x, point.y)).toBe(true);
    }
    expect(quarters).toEqual(new Set([0, 1, 2, 3]));
  });

  it('animates opaque pixels rising from a hot base with a transparent outline', () => {
    const { width, height, variants } = FIRE_SPRITE;
    const sprite = makeFireSprites(14);
    const stride = width * variants;
    const alpha = (x: number, y: number) => sprite.rgba[(y * stride + x) * 4 + 3];
    for (let i = 0; i < variants; i++) {
      expect(alpha(i * width + width / 2, 4)).toBe(255);
      expect(alpha(i * width, height / 2 | 0)).toBe(0);
      expect(alpha(i * width + width / 2, height - 1)).toBe(0);
    }
    const before = sprite.rgba.slice();
    sprite.advance();
    expect(sprite.rgba.some((value, i) => value !== before[i])).toBe(true);
  });

  it('lets the floor traces stay walkable while the main river and heavy flames burn', () => {
    const run = infernalRun();
    const { level } = run;
    run.enemies = [];
    run.heals = [];
    for (const card of run.cards) card.taken = true;
    const choose = (tiles: Iterable<number>, accept: (tile: number) => boolean) => {
      for (const tile of tiles) {
        const x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
        if (accept(tile) && free(level, x, y)) return { x, y };
      }
      throw new Error('No safe test position');
    };
    const shallow = choose(level.lavaTiles!, (tile) => !level.lavaRiverTiles?.has(tile));
    place(run, shallow.x, shallow.y);
    const hp = run.player.hp;
    for (let i = 0; i < 105; i++) step(run, dt, idle);
    expect(run.player.hp).toBe(hp);

    const deep = choose(level.lavaRiverTiles!, () => true);
    expect(cellAt(level, deep.x, deep.y)?.river).toBe('water');
    place(run, deep.x, deep.y);
    run.riverHurtAt = 0;
    step(run, dt, idle);
    expect(run.player.hp).toBe(hp - 14);

    const flames = choose(level.fireTiles!, () => true);
    place(run, flames.x, flames.y);
    run.riverHurtAt = 0;
    step(run, dt, idle);
    expect(run.player.hp).toBe(hp - 24);
    run.harmlessFlames = true;
    for (let i = 0; i < 105; i++) step(run, dt, idle);
    expect(run.player.hp).toBe(hp - 24);
    place(run, deep.x, deep.y);
    step(run, dt, idle);
    expect(run.player.hp).toBe(hp - 38);
  });

  it('turns the same one-eyed locals into hostile shotgun users in the burning copy', () => {
    const run = infernalRun();
    const { level } = run;
    const visitor = run.enemies.find(({ visitor }) => visitor)!;
    expect(visitor.color).toBe('infernal');
    const { x, y } = level.start;
    Object.assign(visitor, { x, y: y - 2.85, z: floorAt(level, x, y - 2.85) + .27, cooldown: 0 });
    run.enemies = [visitor];
    place(run, x, y, -Math.PI / 2);
    const hp = run.player.hp;
    for (let i = 0; i < 60 && !run.shots.length; i++) step(run, dt, idle);
    expect(run.events).toContain('enemy-fire');
    expect(run.shots).toHaveLength(7);
    expect(new Set(run.shots.map(({ vx, vy }) => Math.atan2(vy, vx))).size).toBe(7);
    expect(run.shots.every(({ hostile, damage }) => hostile && damage === 2)).toBe(true);
    for (let i = 0; i < 30; i++) step(run, dt, idle);
    expect(hp - run.player.hp).toBeGreaterThanOrEqual(12);
  });

  it('stages the new snowman up ahead in its dedicated preview', () => {
    const run = newRun(14, 2, [], true, true, true, true, true, { ...rules, previewSplitter: true });
    expect(run.enemies).toHaveLength(1);
    expect(run.enemies[0]?.splitter).toBe(true);
    for (let i = 0; i < 210; i++) step(run, dt, idle);
    expect(run.enemies.map(({ splitPart }) => splitPart)).toEqual([0, 1, 2]);
  });

  it('varies openings and spawns splitters across the route on different maps', () => {
    const openings = new Set<string>(), lengths = new Set<number>(), splitterSections = new Set<number>();
    const breeds = new Set<string>();
    for (const seed of [1, 5, 14, 42, 99, 122]) {
      const { level, enemies } = newRun(seed, 2, [], true, true, true, true, true, rules);
      const steps = (point: { x: number; y: number }) => level.stepsToGoal[passageTile(point)]!;
      const route = enemies.filter((enemy) => !enemy.visitor && steps(enemy) >= 0);
      route.sort((a, b) => steps(b) - steps(a));
      expect(route.some(({ first }) => first)).toBe(false);
      openings.add(route.slice(0, 3).map(({ kind, splitter }) => splitter ? 'splitter' : kind).join(','));
      lengths.add(steps(level.start));
      for (const enemy of route) {
        breeds.add(enemy.kind);
        if (enemy.splitter) splitterSections.add(Math.min(2, Math.floor(steps(enemy) * 3 / steps(level.start))));
      }
    }
    expect(openings.size).toBeGreaterThan(3);
    expect(lengths.size).toBeGreaterThan(3);
    expect([...splitterSections].sort()).toEqual([0, 1, 2]);
    expect([...breeds]).toEqual(expect.arrayContaining(['kamikaze', 'rocketeer', 'gunner']));
  });

  it.each([0, 1] as const)('drops the surviving sections immediately when section %i is knocked out', (lost) => {
    const run = newRun(14, 2, [], true, true, true, true, true, { ...rules, previewSplitter: true });
    const snowman = run.enemies[0]!;
    const pelletAt = (x: number, y: number, z: number) => {
      run.shots.push({ x, y, z, vx: 0, vy: 0, vz: 0, life: .65, blast: ++run.blast, color: 0xa4e7ff, hostile: false });
      step(run, dt, idle);
    };
    const hit = { x: snowman.x, y: snowman.y, z: snowman.z + SPLITTER_SECTIONS[lost].center };
    pelletAt(hit.x, hit.y, hit.z);
    expect(snowman.lostSplitParts).toEqual([lost]);
    expect(hitsSnowman(snowman, hit)).toBe(false);
    expect(run.enemies.map(({ splitPart }) => splitPart)).toEqual([lost === 0 ? 1 : 0, 2]);
    expect(run.enemies.every(({ splitMotion }) => splitMotion?.falling && splitMotion.at === 0)).toBe(true);

    const top = run.enemies[1]!, { center, radius } = SPLITTER_SECTIONS[2];
    expect(splitBallHeight(top, radius)).toBeCloseTo(center);
    for (let i = 0; i < 23; i++) step(run, dt, idle);
    expect(splitBallHeight(top, radius)).toBeLessThan(center - .25);
    expect(Math.hypot(snowman.x - top.x, snowman.y - top.y)).toBeGreaterThan(.25);
    const firstRadius = SPLITTER_SECTIONS[snowman.splitPart!].radius;
    pelletAt(snowman.x, snowman.y, snowman.z + splitBallHeight(snowman, firstRadius));
    for (let i = 0; i < 110; i++) step(run, dt, idle);
    expect(run.enemies.filter(({ hp }) => hp > 0).map(({ splitPart }) => splitPart)).toEqual([2]);
    expect(top.splitMotion).toBeUndefined();
    expect(run.events).toContain('enemy-fire');
  });
});
