import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { nextOmegaSeed, omegaIceLayout, OMEGA_COMBAT_RULES } from './combat-rules';
import { DEBUG_BRIDGE_DUO_SEED, DEBUG_KAMIKAZE_ROOM, DEBUG_LEVEL, DEBUG_ROCKETEER_ROOM, DEBUG_SEED, debugRooms } from './debug-rooms';
import { at, cellAt, distance, EYE, floorAt, free, insideShop, ICE_PIT_SPIKE_TIP, refreshRinkRoute, RINK_VOID_FLOOR } from './level';
import { kit, Resources } from './models';
import { makeRink, makeRinkSkater } from './rink-art';
import { OMEGA_TICK_SECONDS, OmegaRecorder, replayOmega } from './replay';
import { newRun, step, type Controls, type OmegaRules, type Run } from './simulation';

const rules = {
  weaponSlots: true, weaponLoadout: 'random', rocketJump: true, rocketImpact: true, rocketKnockback: true,
  startingLoadout: true, progressiveRoutes: true, linearOpening: true,
} as const satisfies OmegaRules;
const idle: Controls = { forward: 0, strafe: 0, turn: 0, fire: false, jump: false, sprint: false };
const tick = (run: Run, input?: Partial<Controls>) => step(run, OMEGA_TICK_SECONDS, { ...idle, ...input });
const level = (seed: number, number: number, rinkPreview?: true) => newRun(
  seed, number, [], true, undefined, undefined, undefined, undefined, { ...rules, rinkPreview },
);

describe('оружие на уровнях «Омеги»', () => {
  it('рандомит старт до пятого уровня и всегда выдает двустволку с пятого', () => {
    const earlier = new Set<boolean>();
    const layouts = new Set<boolean>();
    for (let seed = 0; seed < 12; seed++) {
      earlier.add(level(seed, 4).rocketSelected);
      const later = level(seed, 5);
      layouts.add(Boolean(later.level.iceRink));
      expect(later.rocketSelected).toBe(false);
      expect(later.ammo).toBeGreaterThan(0);
      expect(later.spareWeapon).toEqual({ kind: 'rocket', taken: false });
      expect(later.level.stepsToGoal[at(Math.floor(later.level.gun.x), Math.floor(later.level.gun.y))]).toBeGreaterThan(0);
    }
    expect(earlier).toEqual(new Set([true, false]));
    expect(layouts).toEqual(new Set([true, false]));
  });

  it('подбирает ракетницу по пути, переключает слоты и меняет оружие после последнего заряда', () => {
    const run = level(16, 5, true);
    run.enemies = [];
    run.level.gates = [];
    tick(run, { weaponAction: 2, melee: true });
    expect(run.rocketSelected).toBe(false);
    expect(run.events).not.toContain('kick');
    for (let i = 0; i < 30 && !run.spareWeapon?.taken; i++) tick(run, { forward: 1 });
    expect(run.spareWeapon?.taken).toBe(true);
    expect(run.rocketAmmo).toBe(2);

    tick(run, { weaponAction: 2 });
    expect(run.rocketSelected).toBe(true);
    for (const weaponAction of [3, 4] as const) {
      tick(run, { weaponAction });
      expect(run.rocketSelected).toBe(true);
    }
    tick(run, { weaponAction: 'quick' });
    expect(run.rocketSelected).toBe(false);
    tick(run, { weaponAction: 'quick' });
    expect(run.rocketSelected).toBe(true);
    tick(run, { weaponAction: 1 });
    expect(run.rocketSelected).toBe(false);

    run.rocketAmmo = 1;
    tick(run, { weaponAction: 2, fire: true });
    expect(run.rocketAmmo).toBe(0);
    expect(run.rocketSelected).toBe(true);
    expect(run.events).toContain('rocket-fire');
    for (let i = 0; i < 15; i++) tick(run);
    expect(run.rocketSelected).toBe(false);

    const rockets = run.packs.find((pack) => pack.weapon === 'rocket')!;
    const shells = run.packs.filter((pack) => pack.weapon === 'shotgun');
    expect(shells.length).toBeGreaterThan(run.packs.length - shells.length);
    Object.assign(run.player, { x: rockets.x, y: rockets.y, vx: 0, vy: 0 });
    const shotgunAmmo = run.ammo;
    tick(run);
    expect(run.rocketAmmo).toBe(2);
    expect(run.ammo).toBe(shotgunAmmo);

    run.ammo = 1;
    tick(run, { fire: true });
    expect(run.ammo).toBe(0);
    for (let i = 0; i < 15; i++) tick(run);
    expect(run.rocketSelected).toBe(true);
  });

  it('пишет все цифровые команды и быструю смену в реплей', async () => {
    const config = { ...rules, seed: 16, level: 5, ownedCards: [], rinkPreview: true } as const;
    const run = newRun(config.seed, config.level, config.ownedCards, undefined, undefined, undefined, undefined, undefined, config);
    const recorder = new OmegaRecorder();
    for (let i = 0; i < 24; i++) recorder.step(run, { ...idle, forward: 1, yaw: run.player.a, pitch: 0 });
    expect(run.spareWeapon?.taken).toBe(true);
    for (const weaponAction of [2, 3, 4, 'quick', 2, 1, 2, 'quick'] as const) {
      recorder.step(run, { ...idle, weaponAction, yaw: run.player.a, pitch: 0 });
    }
    expect(run.rocketSelected).toBe(false);
    await expect(replayOmega(config, recorder.encode())).resolves.toMatchObject({ status: 'playing', ticks: recorder.length });
  });
});

describe('каток «Омеги»', () => {
  it('проламывает плиту одним выстрелом из двустволки и разбрасывает куски льда', () => {
    const run = newRun(16, 5, [], true, undefined, undefined, undefined, undefined,
      { ...rules, rinkPreview: true, iceBreakOnHit: true });
    const tile = run.level.iceRink!.tiles[37]!;
    run.enemies = [];
    Object.assign(run.player, { x: tile.x - 2.25, y: tile.y, a: 0, pitch: -Math.atan2(EYE, 2.25) });
    const ammo = run.ammo;

    tick(run, { fire: true });
    for (let i = 0; i < 5; i++) tick(run);

    expect(run.ammo).toBe(ammo - 1);
    expect(run.iceTiles[37]?.integrity).toBe(0);
    expect(floorAt(run.level, tile.x, tile.y)).toBe(RINK_VOID_FLOOR);
    expect(run.particles.filter(({ kind }) => kind === 'ice-slab')).toHaveLength(16);
    expect(run.events.filter((event) => event === 'shatter')).toHaveLength(1);
  });

  it('строит ровную арену и сбрасывает обоих типов врагов в пробитый лед', () => {
    const run = level(16, 5, true);
    const rink = run.level.iceRink!;
    expect(rink.tiles.length).toBeGreaterThan(120);
    expect(run.level.grid.filter(Boolean).every((cell) => cell?.floor === 0)).toBe(true);
    expect(run.level.stepsToGoal[at(Math.floor(run.player.x), Math.floor(run.player.y))]).toBeGreaterThan(30);

    const tile = rink.tiles[37]!;
    const skater = run.enemies.find(({ skater }) => skater)!;
    const snowman = run.enemies.find(({ kind }) => kind === 'heavy')!;
    Object.assign(skater, { x: tile.x + .95, y: tile.y, home: { x: tile.x, y: tile.y } });
    Object.assign(snowman, { x: tile.x - .95, y: tile.y, first: true });
    run.enemies = [skater, snowman];
    const pellet = { x: tile.x, y: tile.y, z: .20, vx: 0, vy: 0, vz: -30, hostile: false, life: .2, color: 0xffc777 };
    run.shots.push({ ...pellet, blast: 1 }, { ...pellet, blast: 1 });
    tick(run);
    expect(run.iceTiles[37]?.integrity).toBe(1);
    expect(floorAt(run.level, tile.x, tile.y)).toBe(0);

    run.shots.push({ ...pellet, blast: 2 });
    tick(run);
    expect(run.iceTiles[37]?.integrity).toBe(0);
    expect(floorAt(run.level, tile.x, tile.y)).toBe(RINK_VOID_FLOOR);
    for (let i = 0; i < 10; i++) tick(run);
    expect(skater.z).toBeLessThan(0);
    expect(snowman.z).toBeLessThan(0);
    for (let i = 0; i < 62; i++) tick(run);
    expect(run.enemies.map(({ hp }) => hp)).toEqual([0, 0]);
  });
});

describe('ледяные шипы на катке', () => {
  const rinkWithSpikes = () => newRun(16, 5, [], true, undefined, undefined, undefined, undefined,
    { ...rules, rinkPreview: true, iceBreakOnHit: true, rinkSpikes: true });

  it('ранит игрока и снеговика с брызгами воды, а конькобежец оставляет зеленую жижу', () => {
    const run = rinkWithSpikes();
    const [playerTrap, skaterTrap, snowmanTrap] = run.breakables.filter(({ kind }) => kind === 'spikes');
    const skater = run.enemies.find(({ skater }) => skater)!;
    const snowman = run.enemies.find(({ kind }) => kind === 'heavy')!;
    Object.assign(run.player, { x: playerTrap!.x, y: playerTrap!.y });
    Object.assign(skater, { x: skaterTrap!.x, y: skaterTrap!.y });
    Object.assign(snowman, { x: snowmanTrap!.x, y: snowmanTrap!.y, first: true });
    run.enemies = [skater, snowman];
    const hp = run.player.hp;

    tick(run);
    expect(run.player.hp).toBe(hp - 14);
    expect(skater.hp).toBe(0);
    expect(snowman.hp).toBe(2);
    expect(run.rinkLeaks.filter(({ goo }) => goo)).toHaveLength(1);
    expect(run.rinkLeaks.filter(({ goo }) => !goo)).toHaveLength(2);
    expect(run.particles.some(({ kind }) => kind === 'goo')).toBe(true);
    expect(run.particles.some(({ kind }) => kind === 'water')).toBe(true);
    expect(run.puddles).toHaveLength(2);
    expect(run.decals.some(({ color }) => color === 0xa9ff3d)).toBe(true);

    tick(run);
    expect(run.player.hp).toBe(hp - 14);
    expect(snowman.hp).toBe(2);
  });

  it('рассыпает шипы при попадании в них', () => {
    const run = rinkWithSpikes();
    run.enemies = [];
    const block = run.breakables.find(({ kind }) => kind === 'spikes')!;
    run.shots.push({ x: block.x - .95, y: block.y, z: .64, vx: 30, vy: 0, vz: 0, hostile: false, blast: 1, color: 0xffc777, life: .3 });
    tick(run);
    expect(block.broken).toBe(true);
    expect(run.particles.filter(({ kind }) => kind === 'ice-slab')).toHaveLength(12);
    expect(floorAt(run.level, block.x, block.y)).toBe(0);
  });

  it('роняет верхний блок на целый лед, если разбить нижний', () => {
    const run = rinkWithSpikes();
    run.enemies = [];
    const lower = run.breakables.find(({ kind, base }) => kind === 'ice-block' && base === 0)!;
    const upper = run.breakables.find(({ kind, base, x, y }) => kind === 'ice-block' && base > 0 && x === lower.x && y === lower.y)!;
    const height = upper.base;
    run.shots.push({ x: lower.x - 1.05, y: lower.y, z: .42, vx: 30, vy: 0, vz: 0, hostile: false, blast: 1, color: 0xffc777, life: .3 });
    tick(run);
    expect(lower.broken).toBe(true);
    expect(upper.broken).toBe(false);

    for (let i = 0; i < 10; i++) tick(run);
    expect(upper.base).toBeLessThan(height);
    expect(upper.base).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) tick(run);
    expect(upper.base).toBe(0);
    expect(upper.fallSpeed).toBeUndefined();
  });

  it('роняет целый блок и шипы, если выстрелить в плиту под ними', () => {
    const run = rinkWithSpikes();
    run.enemies = [];
    const spike = run.breakables.find(({ kind }) => kind === 'spikes')!;
    const block = { ...spike, kind: 'ice' as const, y: spike.y + .91 };
    run.breakables.push(block);
    run.shots.push({ x: spike.x + 1.12, y: spike.y, z: .22, vx: 0, vy: 0, vz: -24, hostile: false, blast: 1, color: 0xffc777, life: .3 });
    tick(run);
    expect(floorAt(run.level, spike.x, spike.y)).toBe(RINK_VOID_FLOOR);
    expect(spike).toMatchObject({ broken: false, fallSpeed: 0 });
    expect(block).toMatchObject({ broken: false, fallSpeed: 0 });
    for (let i = 0; i < 10; i++) tick(run);
    expect(spike.base).toBeLessThan(0);
    expect(block.base).toBeLessThan(0);
    expect(spike.broken).toBe(false);
    for (let i = 0; i < 61; i++) tick(run);
    expect(spike.broken).toBe(true);
    expect(block.broken).toBe(true);
  });
});

const pitRules = { ...rules, iceBreakOnHit: true, rinkSpikes: true, pitSpikes: true } as const;

describe('шипы подо льдом', () => {
  it.each([undefined, true] as const)('сбивает снеговика и конькобежца на острия с водой и зеленой жижей (зал: %s)', (indoorIce) => {
    const run = newRun(16, 5, [], true, undefined, undefined, undefined, undefined, { ...pitRules, rinkPreview: true, indoorIce });
    const rink = run.level.iceRink!;
    const tile = rink.tiles[37]!;
    const skater = run.enemies.find(({ skater }) => skater)!;
    const snowman = run.enemies.find(({ kind }) => kind === 'heavy')!;
    Object.assign(skater, { x: tile.x + .90, y: tile.y });
    Object.assign(snowman, { x: tile.x - .90, y: tile.y });
    run.enemies = [skater, snowman];
    run.shots.push({ x: tile.x, y: tile.y, z: .20, vx: 0, vy: 0, vz: -30, hostile: false, blast: 1, color: 0xffc777, life: .3 });

    for (let i = 0; i < 10; i++) tick(run);
    expect(run.iceTiles[37]?.integrity).toBe(0);
    expect(run.breakables.some(({ kind, broken, base }) => kind === 'spikes' && !broken && base === 0)).toBe(true);
    for (const enemy of run.enemies) {
      expect(enemy.hp).toBeGreaterThan(0);
      expect(enemy.z).toBeLessThan(0);
    }

    for (let i = 0; i < 65 && run.enemies.some(({ hp }) => hp); i++) tick(run);
    for (const enemy of run.enemies) {
      expect(enemy).toMatchObject({ hp: 0, z: rink.spikeTip, pitImpact: { at: run.elapsed }, shattered: true });
    }
    expect(run.rinkLeaks.map(({ goo }) => goo)).toEqual([true, false]);
    expect(run.puddles.some(({ z }) => z < rink.pitFloor + .08)).toBe(true);
    expect(run.decals.some(({ z, color }) => z < rink.pitFloor + .08 && color === 0xa9ff3d)).toBe(true);
  });
});

describe('ледяной мост', () => {
  const bridgeRun = () => newRun(16, 5, [], true, undefined, undefined, undefined, undefined, { ...pitRules, bridgePreview: true });

  it('создает прямой мост и добавляет его в локальную ротацию с пятого уровня', () => {
    const run = bridgeRun();
    const bridge = run.level.iceRink!;
    expect(bridge.layout).toBe('bridge');
    expect(run.level.start.x).toBe(run.level.goal.x);
    expect(bridge.tiles).toHaveLength(26);
    expect(new Set(bridge.tiles.map(({ x }) => x)).size).toBe(2);
    expect(new Set(bridge.tiles.map(({ y }) => y)).size).toBe(13);
    expect(floorAt(run.level, bridge.left - .5, bridge.top + 2.5)).toBe(RINK_VOID_FLOOR);
    expect(run.level.stepsToGoal[at(Math.floor(run.player.x), Math.floor(run.player.y))]).toBeGreaterThan(40);
    expect(run.enemies.filter(({ iceShooter }) => iceShooter)).toHaveLength(1);
    expect(run.spareWeapon?.kind).toBe('rocket');
    const order = Array.from({ length: 16 }, (_, seed) =>
      newRun(seed, 5, [], undefined, undefined, undefined, undefined, undefined, pitRules).level.iceRink?.layout);
    expect(new Set(order)).toEqual(new Set(['bridge', 'rink', undefined]));
    const bridgeSeed = order.indexOf('bridge');
    expect(level(bridgeSeed, 5).level.iceRink).toBeUndefined();
    expect(newRun(bridgeSeed, 4, [], undefined, undefined, undefined, undefined, undefined, pitRules).level.iceRink).toBeUndefined();
  });

  it('сначала отмечает плиту впереди, затем разбивает только ее без урона игроку от снаряда', () => {
    const run = bridgeRun();
    const bridge = run.level.iceRink!;
    const shooter = run.enemies[0]!;
    const player = run.player;
    player.y = bridge.bottom + .5;
    shooter.cooldown = 0;
    tick(run);
    const aimed = shooter.bridgeAim!.tile;
    const target = bridge.tiles[aimed]!;
    expect(target.y).toBeLessThan(player.y - 1.8);
    expect(run.shots).toHaveLength(0);
    expect(run.iceTiles[aimed]?.integrity).toBe(2);

    while (run.elapsed < .70) tick(run);
    expect(run.shots[0]?.bridgeTile).toBe(aimed);
    expect(run.iceTiles[aimed]?.integrity).toBe(2);
    // Stand between the shooter and the target to verify the shot is reserved for the ice.
    Object.assign(player, { x: (shooter.x + target.x) / 2, y: (shooter.y + target.y) / 2, z: .65 });
    const hp = player.hp;
    for (let i = 0; i < 45 && run.iceTiles[aimed]?.integrity; i++) tick(run);
    expect(player.hp).toBe(hp);
    expect(run.iceTiles[aimed]?.integrity).toBe(0);
    expect(run.iceTiles[aimed ^ 1]?.integrity).toBe(2);
    expect(run.events).toContain('shatter');
    const route = run.level.stepsToGoal[at(Math.floor(run.level.start.x), Math.floor(run.level.start.y))];
    expect(route).toBeGreaterThan(0);
  });

  it('сбрасывает игрока на шипы при сходе с края', () => {
    const run = bridgeRun();
    const bridge = run.level.iceRink!;
    run.enemies = [];
    Object.assign(run.player, { x: bridge.left + .40, y: bridge.bottom - 3.5, a: Math.PI });
    for (let i = 0; i < 100 && run.status === 'playing'; i++) tick(run, { forward: 1 });
    expect(run.status).toBe('lost');
    expect(run.player).toMatchObject({ hp: 0, z: ICE_PIT_SPIKE_TIP });
    expect(run.rinkLeaks.some(({ goo, z }) => !goo && z < -6)).toBe(true);
  });
});

describe('выбор комнат при разработке', () => {
  it('показывает ледовые комнаты и безопасные точки входа в комнаты карты', () => {
    const debug = newRun(DEBUG_SEED, DEBUG_LEVEL, [], true, true, true, true, true, {
      ...OMEGA_COMBAT_RULES, ...pitRules, expandedShops: true, variedRoutes: true, furnishedRooms: true, mazeEncounters: true,
      wideServerAisles: true, coatroomDoorway: true, garageGuests: true, enclosedShops: true, reachableSecrets: true, standardPreview: true,
    });
    const rooms = debugRooms(debug.level);
    expect(rooms.filter(({ arena }) => arena).map(({ id }) => id)).toEqual(['rink-classic', 'rink', 'bridge', 'bridge-duo']);
    const preview = rooms.find(({ id }) => id === DEBUG_ROCKETEER_ROOM)!;
    const rocketeer = debug.enemies.find(({ kind }) => kind === DEBUG_ROCKETEER_ROOM)!;
    expect(preview.focus).toBe(DEBUG_ROCKETEER_ROOM);
    expect(distance(preview.spawn!, rocketeer)).toBeGreaterThan(3);
    expect(preview.heading).toBe(Math.atan2(rocketeer.y - preview.spawn!.y, rocketeer.x - preview.spawn!.x));
    expect(rooms.find(({ id }) => id === DEBUG_KAMIKAZE_ROOM)).toMatchObject({ focus: DEBUG_KAMIKAZE_ROOM });
    expect(rooms.find(({ id }) => id === 'rotation')?.random).toBe(true);
    expect(rooms.map(({ label }) => label)).toEqual(expect.arrayContaining(['Гараж', 'Проходной аквариум', 'Тайный сад', 'Серверная', 'Офис Додо']));
    expect(new Set(rooms.map(({ id }) => id)).size).toBe(rooms.length);
    for (const room of rooms) {
      if (!room.spawn) continue;
      expect(free(debug.level, room.spawn.x, room.spawn.y)).toBe(true);
      expect(distance(room.spawn, debug.level.start)).toBeGreaterThan(0);
    }
  });
});

describe('ледовые залы «Омеги»', () => {
  const indoorRun = (layout: 'rink' | 'bridge') => newRun(16, 5, [], true, true, true, true, true, {
    ...pitRules, indoorIce: true, rinkPreview: layout === 'rink' ? true : undefined, bridgePreview: layout === 'bridge' ? true : undefined,
  });

  it.each(['rink', 'bridge'] as const)('закрывает комнату стенами и потолком (%s)', (layout) => {
    const run = indoorRun(layout);
    const rink = run.level.iceRink!;
    const room = rink.room!;
    expect(cellAt(run.level, run.level.start.x, run.level.start.y)?.ceiling).toBe(room.ceiling);
    expect(cellAt(run.level, run.level.goal.x, run.level.goal.y)?.ceiling).toBe(room.ceiling);
    expect(cellAt(run.level, room.left - .1, rink.tree.y)).toBeUndefined();
    expect(cellAt(run.level, room.right + .1, rink.tree.y)).toBeUndefined();
    expect(run.level.stepsToGoal[at(Math.floor(run.level.start.x), Math.floor(run.level.start.y))]).toBeGreaterThan(30);
  });

  it('показывает игроку острия в одной пробитой плите с соседнего целого льда', () => {
    const context = new Proxy({}, { get: (_, key) => key === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
    const resources = new Resources();
    try {
      const run = indoorRun('rink');
      const rink = run.level.iceRink!;
      const tile = rink.tiles[37]!;
      const scene = new T.Scene();
      const update = makeRink(resources, kit(resources), scene, rink, run.level.seed);
      const eye = new T.Vector3(tile.x - 2.37, EYE, tile.y);
      const direction = new T.Vector3(2.37, rink.spikeTip! - .18 - EYE, 0).normalize();
      const view = new T.Raycaster(eye, direction);
      function sight() {
        update(run, true);
        scene.updateMatrixWorld(true);
        const meshes: T.Object3D[] = [];
        scene.traverseVisible((object) => { if (object instanceof T.Mesh) meshes.push(object); });
        return view.intersectObjects(meshes, false);
      }

      const sealed = sight();
      const iceMaterials = new Set();
      scene.traverseVisible((object) => {
        if (object.name === 'ice-tile' && object instanceof T.Mesh) iceMaterials.add(object.material);
      });
      expect(iceMaterials.size).toBe(1);
      expect(sealed[0]?.point.y).toBeCloseTo(0);
      expect((sealed[0]?.object as T.Mesh).material).toMatchObject({ transparent: true });
      const spikes = sealed.find(({ object }) => object.name === 'ice-pit-spikes')?.object;
      expect(spikes).toBeDefined();
      run.enemies = [];
      run.shots.push({ x: tile.x, y: tile.y, z: .20, vx: 0, vy: 0, vz: -30, hostile: false, blast: 1, color: 0xffc777, life: .3 });
      tick(run);
      expect(run.iceTiles[37]?.integrity).toBe(0);
      expect(floorAt(run.level, tile.x, tile.y)).toBe(rink.pitFloor);
      expect(sight()[0]?.object).toBe(spikes);
      const walls: T.Object3D[] = [];
      scene.traverseVisible((object) => { if (object.name === 'ice-pit-wall') walls.push(object); });
      expect(walls).toHaveLength(4);
      // The void continues underneath the neighboring plate until the outer wall.
      view.set(new T.Vector3(tile.x, -1, tile.y), new T.Vector3(-1, 0, 0));
      expect(view.intersectObjects(walls, false)[0]?.point.x).toBeCloseTo(rink.left);

      const room = scene.getObjectByName('omega-ice-room')!;
      view.set(new T.Vector3(run.level.start.x, EYE, run.level.start.y), new T.Vector3(-1, 0, 0));
      expect(view.intersectObject(room)[0]?.point.x).toBeCloseTo(rink.room!.left, 0);
      view.set(new T.Vector3(run.level.start.x, EYE, run.level.start.y), new T.Vector3(0, 1, 0));
      expect(view.intersectObject(room)[0]?.point.y).toBeCloseTo(rink.room!.ceiling, 0);
    } finally {
      resources.dispose();
      vi.unstubAllGlobals();
    }
  });
});

describe('укрытия, шипы и взрывы в ледовых залах', () => {
  const localRun = (layout: 'rink' | 'bridge', seed = DEBUG_SEED) => newRun(seed, 5, [], true, true, true, true, true, {
    ...pitRules, indoorIce: true, iceArenaDetails: true,
    rinkPreview: layout === 'rink' ? true : undefined, bridgePreview: layout === 'bridge' ? true : undefined,
  });

  it('прикрывает снеговика от выстрелов, затем он выходит из-за укрытия и возвращается', () => {
    const run = localRun('bridge');
    const shooter = run.enemies[0]!;
    const cover = shooter.iceCover!;
    const bridge = run.level.iceRink!;
    const hp = shooter.hp;
    run.shots.push({ x: cover.x - 1.15, y: cover.y, z: shooter.z + .7,
      vx: 46, vy: 0, vz: 0, hostile: false, blast: 1, color: 0xffc777, life: .3 });
    for (let i = 0; i < 10; i++) tick(run);
    expect(run.shots).toHaveLength(0);
    expect(shooter.hp).toBe(hp);

    run.player.y = bridge.bottom + .48;
    shooter.cooldown = 0;
    tick(run);
    expect(shooter.bridgeAim?.fireAt).toBeUndefined();
    expect(shooter.y).toBe(shooter.home.y);
    for (let i = 0; i < 78 && !run.shots.some(({ bridgeTile }) => bridgeTile !== undefined); i++) tick(run);
    expect(run.shots.some(({ bridgeTile }) => bridgeTile !== undefined)).toBe(true);
    expect(Math.abs(shooter.y - cover.y)).toBeGreaterThan(cover.d);
    for (let i = 0; i < 38; i++) tick(run);
    expect(shooter.y).toBeCloseTo(shooter.home.y);
    expect(shooter.bridgeAim).toBeUndefined();
  });

  it('выводит снеговиков на противоположные стороны и оставляет по одной плите в каждом ряду', () => {
    const run = localRun('bridge', DEBUG_BRIDGE_DUO_SEED);
    const bridge = run.level.iceRink!;
    expect(run.enemies).toHaveLength(2);
    expect(run.enemies.some(({ x }) => x < bridge.left)).toBe(true);
    expect(run.enemies.some(({ x }) => x > bridge.right)).toBe(true);
    run.player.y = bridge.bottom + .44;
    for (const enemy of run.enemies) enemy.cooldown = 0;
    tick(run);
    const aimed = run.enemies.map((enemy) => enemy.bridgeAim!.tile);
    expect(aimed[0]! >> 1).not.toBe(aimed[1]! >> 1);
    for (let i = 0; i < 105; i++) tick(run);
    expect(aimed.map((tile) => run.iceTiles[tile]?.integrity)).toEqual([0, 0]);
    expect(aimed.map((tile) => run.iceTiles[tile ^ 1]?.integrity)).toEqual([2, 2]);
  });

  it('сажает упавших врагов на острие и выпускает потоки от тела до дна', () => {
    const run = localRun('rink');
    const rink = run.level.iceRink!;
    const tile = rink.tiles[37]!;
    const skater = run.enemies.find(({ skater }) => skater)!;
    const snowman = run.enemies.find(({ kind }) => kind === 'heavy')!;
    Object.assign(skater, { x: tile.x + .91, y: tile.y });
    Object.assign(snowman, { x: tile.x - .91, y: tile.y });
    run.enemies = [skater, snowman];
    run.shots.push({ x: tile.x, y: tile.y, z: .20, vx: 0, vy: 0, vz: -30, hostile: false, blast: 1, color: 0xffc777, life: .3 });
    for (let i = 0; i < 50; i++) tick(run);
    for (const enemy of run.enemies) {
      expect(enemy.hp).toBe(0);
      expect(enemy.pitImpact!.seat!.z).toBeLessThan(enemy.z - .8);
      expect(Math.abs(Math.abs(enemy.pitImpact!.seat!.x - tile.x) - .94)).toBeLessThan(.001);
      expect(run.rinkLeaks.find(({ x, goo }) => x === enemy.pitImpact!.seat!.x && goo === Boolean(enemy.skater)))
        .toMatchObject({ ground: rink.pitFloor });
    }
    expect(run.particles.some(({ kind, vz, z }) => kind === 'goo' && vz < -1 && z < -2)).toBe(true);
    expect(run.particles.some(({ kind, vz, z }) => kind === 'water' && vz < -1 && z < -2)).toBe(true);
  });

  it('стреляет ракетой в сторону от игрока и может уничтожить другого снеговика', () => {
    const run = localRun('rink');
    const shooter = run.enemies.find(({ kind }) => kind === 'rocketeer')!;
    const ally = run.enemies.find(({ kind }) => kind === 'heavy')!;
    run.enemies = [shooter];
    Object.assign(run.player, { x: shooter.x - 9, y: shooter.y });
    Object.assign(shooter, { awake: true, windup: .001 });
    run.encountersAt = 0;
    tick(run);
    const rocket = run.shots.find(({ owner }) => owner === shooter)!;
    expect(rocket).toMatchObject({ rocket: true, hostile: true });
    expect(Math.abs(rocket.vy / rocket.vx)).toBeGreaterThan(.2);
    run.enemies.push(ally);
    Object.assign(ally, { x: rocket.x + rocket.vx * .12, y: rocket.y + rocket.vy * .12, z: 0 });
    for (let i = 0; i < 13; i++) tick(run);
    expect(ally.hp).toBe(0);
    expect(run.rocketBursts.length).toBeGreaterThan(0);
    expect(run.player.hp).toBe(95);
  });

  it('детонирует бочки цепочкой и пробивает лед тем же взрывом, что и ракета', () => {
    const run = localRun('rink');
    run.enemies = [];
    const barrels = run.breakables.filter(({ kind }) => kind === 'barrel');
    const [first, second] = barrels;
    run.shots.push({ x: first!.x + .7, y: first!.y, z: .54, vx: -38, vy: 0, vz: 0, hostile: false, blast: 1, color: 0xffc777, life: .3 });
    tick(run);
    expect(first?.broken && second?.broken).toBe(true);
    expect(run.events.filter((event) => event === 'rocket-impact')).toHaveLength(2);
    expect(run.iceTiles.some(({ integrity }) => integrity === 0)).toBe(true);
    expect(barrels.slice(2).every(({ broken }) => !broken)).toBe(true);
  });
});

it('открывает новых снеговиков и ледовые комнаты с пятого уровня в обычной ротации', () => {
  const ordinaryRules = {
    ...OMEGA_COMBAT_RULES, ...rules, expandedShops: true, variedRoutes: true, furnishedRooms: true, mazeEncounters: true,
    wideServerAisles: true, coatroomDoorway: true, garageGuests: true, enclosedShops: true, reachableSecrets: true,
  } as const;

  const lateLayouts = new Set<string>();
  for (let seed = 0; seed < 16; seed++) {
    for (const number of [2, 3, 4]) {
      const level = newRun(seed, number, [], true, true, true, true, true, ordinaryRules).level;
      expect(level.breakables.some(({ kind }) => kind === 'barrel')).toBe(true);
      expect(level.spawns.some(({ kind }) => kind === 'rocketeer' || kind === 'kamikaze')).toBe(false);
      expect(level.iceRink).toBeUndefined();
    }
    const level = newRun(seed, 5, [], true, true, true, true, true, ordinaryRules).level;
    lateLayouts.add(level.iceRink?.layout ?? 'standard');
    if (level.iceRink?.layout !== 'bridge') {
      expect(level.spawns.map(({ kind }) => kind)).toEqual(expect.arrayContaining(['rocketeer', 'kamikaze']));
    }
    expect(level.breakables.some(({ kind }) => kind === 'barrel')).toBe(true);
  }
  expect(lateLayouts).toEqual(new Set(['standard', 'rink', 'bridge']));
  const legacy = newRun(14, 3, [], true, true, true, true, true, { ...ordinaryRules, kamikazeEnemies: undefined });
  expect(legacy.enemies.some(({ kind }) => kind === 'rocketeer')).toBe(true);
  expect(legacy.enemies.some(({ kind }) => kind === 'kamikaze')).toBe(false);
});

describe('снеговик камикадзе', () => {
  it.each(['classicRinkPreview', 'rinkPreview', 'bridgePreview'] as const)('добавляет двух бегущих камикадзе на стекло катка (%s)', (preview) => {
    for (const seed of [3, 14, 16, 29]) {
      const setup = { ...OMEGA_COMBAT_RULES, [preview]: true, destructibleWalls: true, randomizedEncounters: true } as const;
      const previous = newRun(seed, 5, [], true, true, true, true, true, setup);
      const run = newRun(seed, 5, [], true, true, true, true, true, { ...setup, rinkKamikazes: true });
      const runners = run.enemies.slice(previous.enemies.length);
      expect(run.enemies.slice(0, previous.enemies.length)).toEqual(previous.enemies);
      expect(runners).toHaveLength(preview === 'bridgePreview' ? 0 : 2);
      for (const runner of runners) {
        expect(runner).toMatchObject({ kind: 'kamikaze', hat: null, hp: 1 });
        expect(runner.skater).toBeUndefined();
        expect(cellAt(run.level, runner.x, runner.y)?.iceTile).toBeDefined();
        expect(free(run.level, runner.x, runner.y, .34)).toBe(true);
      }
    }
  });

  function prepare() {
    const run = newRun(14, 5, [], true, true, true, true, true, { ...OMEGA_COMBAT_RULES, startingLoadout: true, rinkPreview: true, rinkArena: undefined });
    const enemy = run.enemies.find(({ kind }) => kind === 'kamikaze')!;
    run.enemies = [enemy];
    run.breakables = [];
    run.encountersAt = 0;
    Object.assign(enemy, { x: 83.5, y: 92.5, z: 0 });
    Object.assign(run.player, { x: 90.5, y: 92.5, z: 0 });
    return { run, enemy };
  }

  it('бежит с криком и взрывается ровно один раз вблизи игрока', () => {
    const { run, enemy } = prepare();
    const hp = run.player.hp;
    tick(run);
    expect(enemy.windup).toBeGreaterThan(.6);
    expect(enemy.charging).toBe(false);
    for (let i = 0; i < 35; i++) tick(run);
    expect(enemy.x).toBe(83.5);
    expect(run.player.hp).toBe(hp);
    for (let i = 0; i < 115 && enemy.hp; i++) {
      const x = enemy.x;
      tick(run);
      expect(enemy.x - x).toBeLessThanOrEqual(8.7 * OMEGA_TICK_SECONDS + .001);
    }
    expect(enemy).toMatchObject({ hp: 0, charging: false, shattered: true });
    expect(run.player.hp).toBeLessThan(hp);
    expect(run.events.filter((event) => event === 'rocket-impact')).toHaveLength(1);
    expect(run.melted).toBe(1);
  });

  it('не взрывается через стену и подрывается от попадания с безопасного расстояния', () => {
    const { run, enemy } = prepare();
    Object.assign(run.player, { x: 84.9, y: enemy.y });
    const cell = at(84, 92);
    run.level.solids.set(cell, [{ x: 84.17, y: enemy.y, w: .14, d: .5, bottom: 0, top: 2.5, blocksShots: true }]);
    for (let i = 0; i < 8; i++) tick(run);
    expect(enemy.charging).toBe(false);
    expect(enemy.hp).toBe(1);
    expect(run.events).not.toContain('rocket-impact');

    run.level.solids.delete(cell);
    run.player.x = 95.5;
    run.encountersAt = 99;
    run.shots.push({ x: enemy.x + .7, y: enemy.y, z: .76, vx: -35, vy: 0, vz: 0,
      hostile: false, life: .3, color: 0xffc777, blast: 1 });
    tick(run);
    expect(run.events.filter((event) => event === 'rocket-impact')).toHaveLength(1);
    expect(enemy.hp).toBe(0);
    expect(run.player.hp).toBe(95);
  });
});

describe('новая ротация «Омеги»', () => {
  const featuredRules = {
    ...OMEGA_COMBAT_RULES, ...rules, expandedShops: true, variedRoutes: true, furnishedRooms: true, mazeEncounters: true,
    wideServerAisles: true, coatroomDoorway: true, garageGuests: true, enclosedShops: true, reachableSecrets: true,
  } as const;

  it('после победы выбирает другой тип карты даже если новый сид дал ту же комнату', () => {
    for (const previous of ['rink', 'bridge', undefined] as const) {
      for (let seed = 0; seed < 32; seed++) {
        expect(omegaIceLayout(nextOmegaSeed(seed, 6, { layout: previous }), 6, featuredRules)).not.toBe(previous);
      }
    }
    expect(nextOmegaSeed(14, 4, {})).toBe(14);
    expect(nextOmegaSeed(14, 5)).toBe(14);
  });

  const rinkArenaRun = (seed: number) => newRun(seed, 8, [], true, true, true, true, true, { ...featuredRules, rinkPreview: true });

  it('в обычной ротации седьмого уровня проводит через большой каток, малый каток и мост до офиса', () => {
    const variants = new Set<string>();
    let bridges = 0, oldBridges = 0;
    for (let seed = 0; seed < 48; seed++) {
      const { level } = newRun(seed, 7, [], true, true, true, true, true, featuredRules);
      if (omegaIceLayout(seed, 7, { ...featuredRules, iceRooms: undefined }) === 'bridge') oldBridges++;
      const rink = level.iceRink;
      if (!rink) continue;
      const entry = level.chalk.findIndex(({ x, y }) => cellAt(level, x, y)?.finish === 'rink');
      const exit = level.chalk.findLastIndex(({ x, y }) => cellAt(level, x, y)?.finish === 'rink');
      expect(entry).toBeGreaterThan(20);
      expect(exit).toBeLessThan(level.chalk.length - 20);
      expect(level.chalk.at(-1)).toEqual(level.goal);
      expect(level.arenas).toHaveLength(5);
      expect(rink.embedded).toBeDefined();
      expect(level.spawns.some(({ kind }) => kind === 'rocketeer')).toBe(true);
      expect(level.spawns.some(({ kind }) => kind === 'kamikaze')).toBe(true);
      if (rink.layout === 'bridge') {
        expect(rink.bottom - rink.top).toBe(39);
        expect(level.spawns.some(({ iceShooter }) => iceShooter)).toBe(true);
        bridges++;
      } else if (rink.embedded?.classic) {
        expect(rink.right - rink.left).toBe(36);
        expect(rink.bottom - rink.top).toBe(36);
        expect(rink.room?.ceiling).toBe(11.6);
      }
      variants.add(rink.embedded?.classic ? 'classic' : rink.layout);
    }
    expect(bridges).toBeGreaterThan(oldBridges);
    expect(variants).toEqual(new Set(['classic', 'rink', 'bridge']));
  });

  it('дает снеговику на встроенном мосту разбить лед перед игроком на высоте этажа', () => {
    const run = newRun(1, 7, [], true, true, true, true, true, { ...featuredRules, bridgePreview: true });
    const rink = run.level.iceRink!;
    const floor = rink.embedded!.floor;
    expect(floor).toBeGreaterThan(0);
    run.enemies = [run.enemies.find(({ iceShooter }) => iceShooter)!];
    run.packs[0]!.taken = true;
    run.encountersAt = 0;
    Object.assign(run.player, { x: rink.left + 1.5, y: rink.bottom - 1.5, z: floor, eyeZ: floor });
    for (let tickIndex = 0; tickIndex < 180 && run.iceTiles.every(({ integrity }) => integrity === 2); tickIndex++) tick(run);
    const broken = run.iceTiles.findIndex(({ integrity }) => integrity === 0);
    expect(broken).toBeGreaterThanOrEqual(0);
    const tile = rink.tiles[broken]!;
    expect(tile.y).toBeLessThan(run.player.y);
    expect(floorAt(run.level, tile.x, tile.y)).toBe(rink.pitFloor);
    expect(run.iceTiles[broken ^ 1]?.integrity).toBe(2);
    expect(run.player.hp).toBe(95);
  });

  it('заменяет один зал катком и сохраняет маршрут до офиса при полностью разрушенном льде', () => {
    const counts = new Set<number>();
    for (let seed = 0; seed < 12; seed++) {
      const { level } = rinkArenaRun(seed);
      const { embedded, tiles, pitFloor, spikeTip } = level.iceRink!;
      expect(level.arenas).toHaveLength(5);
      expect(level.arenas.filter(({ theme }) => theme === 'rink')).toEqual([embedded!.arena]);
      expect(level.shops.length).toBeGreaterThan(0);
      expect(level.aquarium?.through).toBe(true);
      expect(level.chalk.findIndex((point) => cellAt(level, point.x, point.y)?.finish === 'rink')).toBeGreaterThan(20);
      expect(level.chalk.at(-1)).toEqual(level.goal);
      expect(level.breakables.some(({ kind }) => kind === 'spikes')).toBe(false);
      expect(spikeTip).toBeLessThan(embedded!.floor);
      expect(spikeTip).toBeGreaterThan(pitFloor);
      counts.add(level.spawns.filter((spot) => cellAt(level, spot.x, spot.y)?.finish === 'rink').length);
      for (const { cells } of tiles) for (const key of cells) level.grid[key]!.floor = pitFloor;
      refreshRinkRoute(level);
      expect(level.chalk.at(-1)).toEqual(level.goal);
    }
    expect(counts.size).toBeGreaterThan(3);
  });

  it('сохраняет нижние шипы на высоте встроенного катка и ловит игрока только в пробитой плите', () => {
    const run = rinkArenaRun(3);
    const rink = run.level.iceRink!;
    const floor = rink.embedded!.floor;
    const tile = rink.tiles[0]!;
    const context = new Proxy({}, { get: (_, key) => key === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
    const resources = new Resources();
    try {
      const scene = new T.Scene();
      makeRink(resources, kit(resources), scene, rink, run.level.seed)(run, true);
      scene.updateMatrixWorld(true);
      const spikes = scene.getObjectByName('ice-pit-spikes') as T.InstancedMesh;
      const centerSpike = new T.Matrix4();
      spikes.getMatrixAt(4, centerSpike);
      const tip = new T.Vector3(0, .5, 0).applyMatrix4(centerSpike).applyMatrix4(spikes.matrixWorld);
      expect(tip.toArray()).toEqual([tile.x, expect.closeTo(rink.spikeTip!), tile.y]);
      expect(scene.getObjectByName('ice-tile')?.getWorldPosition(new T.Vector3()).y).toBeCloseTo(floor - .09);
    } finally {
      resources.dispose();
      vi.unstubAllGlobals();
    }
    run.enemies = [];
    run.shots.push({ x: tile.x, y: tile.y, z: floor + .3, vx: 0, vy: 0, vz: -35,
      hostile: false, rocket: true, blast: 1, color: 0xffc777, life: .3 });
    tick(run);
    expect(run.iceTiles[0]?.integrity).toBe(0);
    expect(floorAt(run.level, tile.x, tile.y)).toBe(rink.pitFloor);
    const lowerHall = run.level.chalk.find((point) => {
      const cell = cellAt(run.level, point.x, point.y);
      return cell?.sector === 'tower' && !cell.river && cell.finish !== 'sludge'
        && cell.floor < rink.spikeTip! && free(run.level, point.x, point.y);
    })!;
    expect(lowerHall).toBeDefined();
    Object.assign(run.player, { ...lowerHall, z: floorAt(run.level, lowerHall.x, lowerHall.y) });
    tick(run);
    expect(run.player.hp).toBe(95);
    Object.assign(run.player, { x: tile.x, y: tile.y, z: floor, eyeZ: floor, grounded: false });
    for (let i = 0; i < 80 && run.status === 'playing'; i++) tick(run);
    expect(run.status).toBe('lost');
    expect(run.rinkLeaks.some(({ goo, ground }) => !goo && ground === rink.pitFloor)).toBe(true);
  });

  it('ставит конькобежцев парами, соединяет варежки и меняет выражение при падении', () => {
    const run = rinkArenaRun(3);
    const first = run.enemies.find(({ skatePair }) => skatePair?.side === -1)!;
    const second = run.enemies.find((enemy) => enemy !== first && enemy.skatePair?.center === first.skatePair?.center)!;
    expect(second.skatePair?.side).toBe(1);
    run.enemies = [first, second];
    const from = { x: first.x, y: first.y };
    for (let i = 0; i < 60; i++) tick(run);
    expect(distance(first, from)).toBeGreaterThan(.5);
    expect(distance(first, second)).toBeCloseTo(1.36);
    const scene = new T.Scene();
    const resources = new Resources();
    try {
      const k = kit(resources);
      const drawFirst = makeRinkSkater(k, scene, first, second);
      const drawSecond = makeRinkSkater(k, scene, second, first);
      drawFirst(first);
      drawSecond(second);
      scene.updateMatrixWorld(true);
      const firstHand = scene.children[0]!.getObjectByName('rink-mitten-right')!;
      const secondHand = scene.children[1]!.getObjectByName('rink-mitten-left')!;
      expect(firstHand.getWorldPosition(new T.Vector3()).distanceTo(secondHand.getWorldPosition(new T.Vector3()))).toBeLessThan(.25);
      const mouth = scene.children[0]!.getObjectByName('rink-skater-mouth')!;
      const calm = mouth.scale.y;
      second.iceFallSpeed = 1;
      drawFirst(first);
      expect(mouth.scale.y).toBeGreaterThan(calm);
    } finally {
      resources.dispose();
    }
  });

  it('ставит камикадзе в дальней комнате или внутри магазина и ведет основной маршрут сквозь аквариум', () => {
    let shops = 0;
    for (let seed = 0; seed < 24; seed++) {
      const { level } = newRun(seed, 8, [], true, true, true, true, true, { ...featuredRules, standardPreview: true });
      const [runner, second] = level.spawns.filter(({ kind }) => kind === 'kamikaze');
      expect(runner).toBeDefined();
      if (!runner) continue;
      if (runner.kamikazeShop !== undefined) {
        shops++;
        expect(insideShop(level.shops[runner.kamikazeShop]!, runner)).toBe(true);
      } else {
        const far = level.arenas.at(-1)!;
        expect(Math.abs(runner.x - far.x)).toBeLessThan(far.width / 2);
        expect(Math.abs(runner.y - far.y)).toBeLessThan(far.depth / 2);
      }
      if (second) expect(distance(runner, second)).toBeGreaterThanOrEqual(18);
      expect(level.aquarium?.through).toBe(true);
      expect(level.chalk.some((point) => cellAt(level, point.x, point.y)?.finish === 'aquarium')).toBe(true);
      expect(level.chalk.at(-1)).toEqual(level.goal);
    }
    expect(shops).toBeGreaterThan(0);
    expect(shops).toBeLessThan(12);
  });

  it('чаще выбирает каток, мост и аквариум и ставит оба новых вида снеговиков с пятого уровня', () => {
    function count(rotation: OmegaRules) {
      const totals = { rink: 0, bridge: 0, aquarium: 0, rocketeers: 0, kamikazes: 0 };
      for (let seed = 0; seed < 64; seed++) {
        const { level } = newRun(seed, 5, [], true, true, true, true, true, rotation);
        if (level.iceRink) totals[level.iceRink.layout]++;
        if (level.aquarium) totals.aquarium++;
        const rocketeers = level.spawns.filter(({ kind }) => kind === 'rocketeer');
        const kamikazes = level.spawns.filter(({ kind }) => kind === 'kamikaze');
        totals.rocketeers += rocketeers.length;
        totals.kamikazes += kamikazes.length;
        if (rotation.featuredRooms) {
          expect(rocketeers.length).toBeGreaterThan(0);
          expect(kamikazes.length).toBeGreaterThan(0);
          expect([...rocketeers, ...kamikazes].every(({ x, y }) => free(level, x, y, .24))).toBe(true);
        }
      }
      return totals;
    }

    const current = count(featuredRules);
    const previous = count({ ...featuredRules, featuredRooms: undefined, iceRooms: undefined });
    for (const kind of Object.keys(current) as (keyof typeof current)[]) {
      expect(current[kind]).toBeGreaterThan(previous[kind]);
    }
  });

  function rocketeer(roll: number) {
    const run = newRun(14, 5, [], true, true, true, true, true, { ...featuredRules, rinkPreview: true, rinkArena: undefined });
    const enemy = run.enemies.find(({ kind }) => kind === 'rocketeer')!;
    const ally = run.enemies.find(({ kind }) => kind === 'heavy')!;
    run.enemies = [enemy];
    run.breakables = [];
    run.encountersAt = 0;
    Object.assign(enemy, { x: 87.5, y: 94.5, z: 0, awake: true, windup: .001 });
    Object.assign(run.player, { x: 76.5, y: 94.5 });
    const choices = [.26, roll, .34];
    run.random = () => choices.shift() ?? .45;
    return { run, enemy, ally };
  }

  it.each([[.48, true], [.82, false]] as const)('пускает ракеты в потолок или стену с безопасного расстояния', (roll, up) => {
    const { run, enemy } = rocketeer(roll);
    tick(run);
    const shot = run.shots.find(({ owner }) => owner === enemy)!;
    expect(shot).toBeDefined();
    if (up) expect(shot.vz).toBeGreaterThan(5);
    else expect(Math.abs(shot.vz)).toBeLessThan(4);
    for (let i = 0; i < 115 && !run.events.includes('rocket-impact'); i++) tick(run);
    expect(run.events).toContain('rocket-impact');
    expect(enemy.hp).toBeGreaterThan(0);
  });

  it('может убить другого снеговика и изредка себя', () => {
    const { run, enemy, ally } = rocketeer(.20);
    Object.assign(ally, { x: 80.5, y: 93.5, z: 0, first: true });
    run.enemies.push(ally);
    tick(run);
    const shot = run.shots.find(({ owner }) => owner === enemy)!;
    expect(Math.atan2(shot.vy, shot.vx)).toBeCloseTo(Math.atan2(ally.y - enemy.y, ally.x - enemy.x));
    for (let i = 0; i < 50 && !run.events.includes('rocket-impact'); i++) tick(run);
    expect(ally.hp).toBe(0);
    expect(enemy.hp).toBeGreaterThan(0);

    const close = rocketeer(.04);
    for (let i = 0; i < 35 && !close.run.events.includes('rocket-impact'); i++) tick(close.run);
    expect(close.run.events).toContain('rocket-impact');
    expect(close.enemy.hp).toBe(0);
  });
});
