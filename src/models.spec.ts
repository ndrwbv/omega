import { Box3, Group, Matrix4, MeshBasicMaterial, PlaneGeometry, Raycaster, Scene, Texture, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { kit, makeGun, makeSnowman, makeSysadmin, makeToyVisitor, Resources } from './models';
import { newRun } from './simulation';
import { makeWallHole } from './wall-hole';
import { clipWallGeometry } from './wall-hole-art';

vi.mock('./art', async (original) => ({ ...await original<typeof import('./art')>(), gunTexture: () => new Texture() }));

const resources = new Resources();
afterEach(() => resources.dispose());

it('keeps the texture tint on rebuilt wall faces, including after another cut', () => {
  const scene = new Scene();
  const modelKit = kit(resources);
  const texture = resources.own(new Texture());
  const material = resources.own(new MeshBasicMaterial({ map: texture, vertexColors: true }));
  const plane = resources.own(new PlaneGeometry(1, 3).translate(.5, 1.5, 1));
  const mesh = modelKit.mesh(scene, plane, material, 0, 0, 0);
  const hole = makeWallHole('y', { x: .5, y: 1, z: 1.5 }, .25, 1, .16);
  const cut = resources.own(clipWallGeometry(mesh.geometry, new Matrix4(), [hole]));
  expect(plane.hasAttribute('color')).toBe(false);
  expect(mesh.material).toMatchObject({ map: texture });
  expect(cut.attributes.uv!.count).toBe(cut.attributes.position!.count);
  expect(cut.attributes.color!.count).toBe(cut.attributes.position!.count);
  expect(new Set(cut.attributes.color!.array)).toEqual(new Set([1]));
});

describe('Летающие посетители Омеги', () => {
  it('поворачивается к игроку с разных сторон и чередует жесты', () => {
    const scene = new Scene();
    const visitor = newRun(5, 1, [], true, true, true).enemies.find(({ visitorShop }) => visitorShop === 'drinkit')!;
    Object.assign(visitor, { x: 0, y: 0, z: 0, facing: 0, phase: 0, gait: .84 });
    const pose = makeToyVisitor(kit(resources), scene, visitor, true);
    const root = scene.children[0]!;
    for (const player of [{ x: 0, y: 2 }, { x: -2, y: 0 }, { x: 0, y: -2 }]) {
      pose(visitor, player);
      const forward = new Vector3(0, 0, 1).applyEuler(root.rotation);
      const towardPlayer = new Vector3(player.x, 0, player.y).normalize();
      expect(forward.dot(towardPlayer)).toBeCloseTo(1);
    }
    const poses = Array.from({ length: 3 }, (_, index) => {
      visitor.gait = .84 + 5.7 * index;
      pose(visitor, { x: 0, y: 2 });
      const { x, z } = root.children[0]!.rotation;
      return `${x.toFixed(2)},${z.toFixed(2)}`;
    });
    expect(new Set(poses).size).toBe(3);
    pose(visitor, { x: 0, y: -15 });
    expect(root.rotation.y).toBeCloseTo(Math.PI / 2);
  });

  it('показывает глаз и рот из прохода, моргает и печатает за ноутбуком', () => {
    const booth = new Group();
    const actors = new Group();
    const actor = newRun(5, 1, [], true, true, true, true, true, { furnishedRooms: true }).enemies.find(({ deskAdmin }) => deskAdmin)!;
    Object.assign(actor, { x: 1.02, y: .57, z: .57 });
    const pose = makeSysadmin(kit(resources), booth, actors, true);
    const admin = actors.children[0]!;
    const eye = admin.getObjectByName('sysadmin-eye')!;
    const mouth = admin.getObjectByName('sysadmin-mouth')!;
    const hand = actors.children[1]!;
    for (const player of [{ x: 1.02, y: -3 }, { x: -1.5, y: -2 }, { x: 1.02, y: 3 }]) {
      pose(1, player, actor);
      const forward = new Vector3(0, 0, 1).applyEuler(admin.rotation);
      const towardPlayer = new Vector3(player.x - actor.x, 0, player.y - actor.y).normalize();
      expect(forward.dot(towardPlayer)).toBeCloseTo(1);
      expect(eye.scale.y).toBe(1);
    }
    const front = { x: 1.02, y: -3 };
    pose(1, front, actor);
    actors.updateMatrixWorld(true);
    booth.updateMatrixWorld(true);
    const camera = new Vector3(front.x, 1.57, front.y);
    for (const feature of [eye, mouth]) {
      const target = feature.children.at(-1)!.getWorldPosition(new Vector3());
      const ray = new Raycaster(camera, target.clone().sub(camera).normalize(), 0, target.distanceTo(camera));
      expect(ray.intersectObject(booth)).toHaveLength(0);
    }
    pose(.7, front, actor, true);
    expect(eye.scale.y).toBeLessThan(.2);
    const height = admin.position.y;
    const handDepth = hand.position.z;
    pose(1.3, front, actor, true);
    expect(eye.scale.y).toBe(1);
    expect(admin.position.y).not.toBeCloseTo(height);
    expect(hand.position.z).not.toBeCloseTo(handDepth);
    actor.hp = 0;
    pose(2, front, actor);
    expect(admin.visible).toBe(false);
    expect(hand.visible).toBe(false);
  });
});

it('меняет выражение снеговика при обнаружении игрока, атаке и попадании', () => {
  const run = newRun(5);
  const scene = new Scene();
  const modelKit = kit(resources);
  const forms: string[] = [];
  modelKit.snow = (parent, form, _matter, color, _variation, x, y, z, rx, ry, rz) => {
    forms.push(form);
    return modelKit.orb(parent, color, x, y, z, rx, ry, rz);
  };
  const enemy = run.enemies[0]!;
  Object.assign(enemy, { x: run.player.x, y: run.player.y, form: 'square', hat: 'top' });
  const pose = makeSnowman(modelKit, scene, enemy);
  const brow = scene.getObjectByName('snowman-brow')!;
  const mouth = scene.getObjectByName('snowman-open-mouth')!;
  expect(forms.slice(0, 3)).toEqual(['square', 'square', 'lumpy']);
  const hat = new Box3().setFromObject(scene.getObjectByName('snowman-hat')!);
  expect(hat.getSize(new Vector3()).y).toBeLessThan(enemy.size * .26);
  const pupils = scene.getObjectsByProperty('name', 'snowman-pupil');
  expect(pupils).toHaveLength(2);
  const checkPupilBounds = () => {
    scene.updateMatrixWorld(true);
    for (const pupil of pupils) {
      const size = new Box3().setFromObject(pupil).getSize(new Vector3());
      expect(Math.max(size.x, size.y, size.z)).toBeLessThan(enemy.size * .15);
      expect(Math.min(size.x, size.y, size.z)).toBeGreaterThan(0);
    }
  };
  pose(enemy, run.player, true);
  checkPupilBounds();
  expect(mouth.visible).toBe(false);
  enemy.awake = true;
  pose(enemy, run.player, true);
  checkPupilBounds();
  expect(mouth.visible).toBe(true);
  const alert = { brow: brow.rotation.z, width: mouth.scale.x };
  enemy.windup = .25;
  pose(enemy, run.player, true);
  checkPupilBounds();
  expect(mouth.scale.x).toBeGreaterThan(alert.width);
  expect(brow.rotation.z * alert.brow).toBeLessThan(0);
  enemy.stagger = .28;
  pose(enemy, run.player, true);
  checkPupilBounds();
  expect(mouth.scale.y).toBeLessThan(.5);
  expect(mouth.children[1]!.visible).toBe(false);
});

it('выращивает тонкие руки на уцелевших секциях и держит общий дробовик при прицеливании и отдаче', () => {
  const run = newRun(5);
  const scene = new Scene();
  const modelKit = kit(resources);
  modelKit.snow = (parent, _form, _matter, color, _variation, x, y, z, rx, ry, rz) =>
    modelKit.orb(parent, color, x, y, z, rx, ry, rz);
  const playerGun = makeGun(modelKit, new Group()).root;
  const enemy = run.enemies[0]!;
  Object.assign(enemy, { splitter: true, x: run.player.x, y: run.player.y, awake: false, lostSplitParts: [1] });
  const pose = makeSnowman(modelKit, scene, enemy);
  const section = scene.getObjectByName('splitter-section-0')!;
  const arms = section.getObjectByName('splitter-arms')!;
  const gun = arms.getObjectByName('splitter-shotgun')!;
  const upper = arms.getObjectByName('splitter-upper-arm')!;
  const mouth = section.getObjectByName('snowman-open-mouth')!;
  const brow = section.getObjectByName('snowman-brow')!;
  pose(enemy, run.player, true);
  expect(arms.visible).toBe(false);
  expect(mouth.visible).toBe(false);
  expect(scene.getObjectByName('splitter-section-1')?.visible).toBe(false);

  const point = { x: enemy.x, y: enemy.y, z: enemy.z };
  const growing = { ...enemy, splitPart: 0 as const, splitMotion: { from: point, to: point, at: .34, falling: false }, awake: true };
  pose(growing, run.player, true);
  expect(arms.visible).toBe(true);
  expect(gun.visible).toBe(false);
  expect(mouth.visible).toBe(true);
  const growingLength = upper.scale.y, alertBrow = brow.rotation.z;
  const grown = { ...growing, splitMotion: undefined };
  for (const action of [{ windup: .25, strike: 0 }, { windup: 0, strike: .22 }]) {
    pose({ ...grown, ...action }, run.player, true);
    expect(upper.scale.y).toBeGreaterThan(growingLength);
    expect(upper.scale.x).toBeLessThan(upper.scale.y / 8);
    expect(gun.visible).toBe(true);
    expect(brow.rotation.z * alertBrow).toBeLessThan(0);
    expect(mouth.children[1]?.visible).toBe(true);
    const hands = arms.getObjectsByProperty('name', 'splitter-hand');
    const grips = gun.getObjectsByProperty('name', 'shotgun-grip');
    expect(hands).toHaveLength(2);
    grips.forEach((grip, i) => {
      expect(hands[i]!.getWorldPosition(new Vector3()).distanceTo(grip.getWorldPosition(new Vector3()))).toBeCloseTo(0);
    });
  }
  pose({ ...grown, stagger: .28 }, run.player, true);
  expect(mouth.children[1]?.visible).toBe(false);
  expect(mouth.scale.y).toBeLessThan(.5);
  const barrel = modelKit.shotgunParts().bore;
  expect(gun.getObjectByName('omega-shotgun')?.children[0]?.children[0]).toMatchObject({ geometry: barrel });
  expect(playerGun.children[0]?.children[0]).toMatchObject({ geometry: barrel });
});

it('вооружает адского кокодемона моделью дробовика игрока', () => {
  const visitor = newRun(5, 1, [], true, true, true).enemies.find(({ visitorShop }) => visitorShop === 'drinkit')!;
  const scene = new Scene();
  const modelKit = kit(resources);
  makeToyVisitor(modelKit, scene, { ...visitor, color: 'infernal' }, true);
  expect(scene.getObjectsByProperty('name', 'omega-shotgun')).toHaveLength(1);
  expect(scene.getObjectsByProperty('name', 'shotgun-grip')).toHaveLength(2);
  makeToyVisitor(modelKit, scene, visitor, true);
  expect(scene.getObjectsByProperty('name', 'omega-shotgun')).toHaveLength(1);
});

it('рисует бегущего камикадзе без головы и с гранатой в каждой руке', () => {
  const run = newRun(16, 5, [], true, true, true, true, true, { rinkPreview: true, kamikazeEnemies: true,
    pitSpikes: true, iceArenaDetails: true, mixedCombat: true });
  const scene = new Scene();
  const modelKit = kit(resources);
  modelKit.snow = (parent, _form, _matter, color, _variation, x, y, z, rx, ry, rz) =>
    modelKit.orb(parent, color, x, y, z, rx, ry, rz);
  const enemy = run.enemies.find(({ kind }) => kind === 'kamikaze')!;
  const pose = makeSnowman(modelKit, scene, enemy);
  pose({ ...enemy, charging: true, gait: 1 }, run.player, true);
  expect(scene.getObjectByName('headless-snowman')?.visible).toBe(true);
  expect(scene.getObjectByName('snowman-hat')).toBeUndefined();
  expect(scene.getObjectsByProperty('name', 'snowman-pupil')).toHaveLength(0);
  expect(scene.getObjectsByProperty('name', 'kamikaze-grenade')).toHaveLength(2);
  const shells = scene.getObjectsByProperty('name', 'kamikaze-grenade-shell');
  expect(shells).toHaveLength(2);
  for (const { scale } of shells) expect(scale.toArray()).toEqual([.257, .257, .257]);
});
