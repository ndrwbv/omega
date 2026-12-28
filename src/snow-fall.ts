import * as T from 'three';
import { texture } from './art';
import { floorAt, free, rng, type Breed, type Level } from './level';
import { makeSnowHat, type Kit } from './models';
import { SCARVES, SNOW_LOOK, SNOW_SECTIONS, snowHeadForm } from './snow-style';
import { FALL_FRAMES, FALL_FRAME_TIME, meltFraction, sectionPose, type Enemy, type Run, type SnowColor, type SnowForm, type SnowPart } from './simulation';

type Lump = [x: number, y: number, rx: number, ry: number];
const poses: [Lump, Lump, Lump][] = [
  [[33, 54, 13, 10], [35, 38, 10, 8], [38, 24, 8, 8]],
  [[33, 54, 14, 10], [39, 44, 12, 9], [46, 33, 9, 8]],
  [[32, 55, 15, 9], [42, 48, 11, 8], [53, 43, 9, 8]],
  [[31, 56, 16, 8], [42, 51, 11, 8], [55, 53, 8, 7]],
  [[30, 57, 17, 7], [40, 55, 11, 6], [55, 58, 7, 5]],
  [[31, 58, 18, 6], [44, 57, 11, 5], [55, 61, 7, 3]],
  [[32, 59, 19, 5], [43, 58, 11, 5], [54, 61, 8, 3]],
];

function snowball(c: CanvasRenderingContext2D, [x, y, rx, ry]: Lump, seed: number, colors: string[], form: SnowForm) {
  const r = rng(seed);
  for (let dy = -ry; dy < ry; dy++) for (let dx = -rx; dx < rx; dx++) {
    const power = form === 'square' ? 5 : 2;
    const d = Math.abs((dx - (form === 'crooked' ? dy * .22 : 0)) / rx) ** power + Math.abs(dy / ry) ** power;
    const noise = r() * .22;
    if (d + noise > 1.03) continue;
    const bright = 2.75 - dy / ry * 1.3 - dx / rx * .56 + noise * 4 - d * .9;
    const color = Math.max(0, Math.min(4, Math.floor(bright)));
    c.fillStyle = colors[color]!;
    c.fillRect(x + dx, y + dy, 1, 1);
  }
}

export function deathTextures(kind: Breed, color: SnowColor, form: SnowForm) {
  const { ramp } = SNOW_LOOK[color];
  const scarf = `#${SCARVES[kind].toString(16)}`;
  return Array.from({ length: FALL_FRAMES }, (_, i) => texture(72, 64, (c) => {
    const [base, torso, head] = poses[i]!;
    const [, by] = base, [tx, ty] = torso, [hx, hy] = head;
    c.fillStyle = '#344859';
    c.fillRect(19 - i, 61, 33 + i * 4, 2); c.fillRect(26 - i, 63, 22 + i * 3, 1);
    if (i < 5) {
      c.fillStyle = '#62412c'; c.fillRect(tx - 19, ty - 2 + i, 12, 2); c.fillRect(tx - 20, ty - 5 + i, 2, 4);
      c.fillRect(tx + 7, ty + 3, 13, 2); c.fillRect(tx + 17, ty + 1, 3, 3);
    }
    snowball(c, base, 817 + i, ramp, form);
    snowball(c, torso, 671 - i, ramp, form);
    if (i < 5) snowball(c, head, 178 + i, ramp, snowHeadForm(form));
    c.fillStyle = scarf;
    c.fillRect(tx - 5 - i, ty + 4 + Math.floor(i / 2), 14 + i, 3);
    c.fillRect(tx + 3, ty + 6, i < 3 ? 3 : 8, i < 3 ? 5 : 2);
    if (i < 4) {
      c.fillStyle = '#1c252d'; c.fillRect(hx - 3, hy - 2, 2, 3); c.fillRect(hx + 3, hy - 2, 2, 3);
      c.fillRect(tx - 1, ty + 3, 2, 2);
      c.fillStyle = '#e97931'; c.fillRect(hx + 1, hy + 2, 6, 2); c.fillRect(hx + 6, hy + 2, 2, 1);
    }
    for (let j = 0; j < 5; j++) {
      const x = 13 + j * 11 + i * (j % 2 ? 1 : -1);
      const y = Math.min(61, by - 13 - j % 3 * 5 + i * (j % 2 ? 2 : -1));
      const size = i < 4 ? 3 : 2;
      c.fillStyle = j % 2 ? '#bdd6e6' : '#e1eff0'; c.fillRect(x, y, size, size - 1);
    }
  }));
}

function makeSections(k: Kit, scene: T.Scene, source: Enemy, level: Level) {
  const groups = Array.from({ length: 3 }, () => k.group(scene));
  const [base, torso, head] = groups as [T.Group, T.Group, T.Group];
  const scarf = SCARVES[source.kind];
  const { body: snow, shadow: frost, face: coal } = SNOW_LOOK[source.color];
  const kinds = ['base', 'torso', 'head'] as const satisfies readonly SnowPart[];
  groups.forEach((group, i) => {
    const part = kinds[i]!;
    const { rx, ry, rz } = SNOW_SECTIONS[part];
    const variant = Math.floor(source.phase * 19) + i * 2;
    const pigment = part === 'base' ? new T.Color(snow).lerp(new T.Color(frost), .28).getHex() : snow;
    k.snow(group, part === 'head' ? snowHeadForm(source.form) : source.form, source.material, pigment, variant, 0, 0, .015, rx, ry, rz);
    group.visible = false;
  });
  k.block(base, coal, .02, .045, .408, .085, .09, .044);
  k.block(torso, coal, .05, -.01, .34, .065, .071, .035);
  if (source.outfit !== 'scarf') {
    const cloth = source.outfit === 'parka' ? 0x2e4b58 : 0x80504e;
    k.orb(torso, cloth, 0, -.011, .01, .343, .233, .331);
    k.block(torso, 0xd1b47e, .035, -.12, .343, .032, .23, .029);
  }
  k.mesh(torso, k.cylinder, k.mat(scarf), 0, .20, .03, .29, .091, .29);
  k.block(torso, scarf, .16, .012, .28, .124, .27, .037).rotation.z = -.38;
  for (const x of [-.09, .09]) k.block(head, coal, x, .069, .257, .068, .068, .035);
  k.mesh(head, k.cone, k.mat(0xe77b35), 0, -.032, .33, .064, .208, .064).rotation.x = Math.PI / 2;
  return (enemy: Enemy, run: Run) => {
    groups.forEach((group, i) => {
      const release = enemy.shed.find(({ part }) => part === kinds[i]);
      group.visible = release !== undefined;
      if (!release) return;
      const pose = sectionPose(level, enemy, release, run.elapsed);
      const melt = pose.melt, spread = (1 + .45 * melt) * (1 - melt ** 8);
      group.visible = melt < 1;
      group.position.set(pose.x, pose.z, pose.y);
      group.rotation.set(pose.spin * (1 - melt), Math.PI / 2 - release.facing + pose.spin * .64, pose.spin * .79 * (1 - melt));
      group.scale.set(source.size * spread, source.size * (1 - melt) ** 1.65, source.size * spread);
    });
  };
}

export function makeCollapse(k: Kit, scene: T.Scene, source: Enemy, level: Level, frames: T.SpriteMaterial[]) {
  if (source.kind === 'heavy' || source.kind === 'gunner') return makeSections(k, scene, source, level);
  const sprite = new T.Sprite(frames[0]);
  sprite.center.set(.5, .02);
  scene.add(sprite);
  const pile = k.group(scene);
  const r = rng(Math.round(source.phase * 1931));
  const palette = SNOW_LOOK[source.color];
  for (let i = 0; i < 15; i++) {
    const angle = r() * Math.PI * 2;
    const d = r() * .57;
    const size = .17 + (1 - d) * r() * .35;
    const x = Math.cos(angle) * d * 1.62, z = Math.sin(angle) * d;
    k.snow(pile, source.form, source.material, i % 3 === 1 ? palette.shadow : palette.body, i + 3,
      x, .05 + (1 - d) * .16, z, size, size * (.51 + r() * .23), size * .82).rotation.y = angle;
  }
  k.block(pile, SCARVES[source.kind], -.28, .155, .28, .47, .046, .18).rotation.y = -.28;
  k.block(pile, 0xe97931, .47, .12, .34, .18, .065, .071).rotation.z = .22;
  for (const x of [.11, -.21]) k.mesh(pile, k.ball, k.mat(0x323845), x, .21, .335, .064, .061, .058);
  pile.scale.setScalar(source.size);
  sprite.scale.set(source.size * 2.02, source.size * 1.80, 1);
  sprite.visible = pile.visible = false;

  return (enemy: Enemy, state: Run) => {
    if (enemy.shattered) {
      sprite.visible = pile.visible = false;
      return;
    }
    const age = enemy.downAt === null ? -1 : state.elapsed - enemy.downAt;
    const floor = floorAt(level, enemy.x, enemy.y);
    const z = Math.max(floor, enemy.z - 8.5 * age * age);
    const frame = Math.floor(age / FALL_FRAME_TIME);
    const landed = frame >= FALL_FRAMES && z <= floor;
    sprite.visible = age >= 0 && !landed && !enemy.headBurst;
    const landedAt = Math.max(enemy.headBurst ? 0 : FALL_FRAMES * FALL_FRAME_TIME, Math.sqrt(Math.max(0, enemy.z - floor) / 8.5));
    const melt = meltFraction(age - landedAt, 1.55);
    pile.visible = age >= 0 && (landed || !!enemy.headBurst) && melt < 1;
    if (sprite.visible) {
      sprite.material = frames[Math.min(frame, FALL_FRAMES - 1)]!;
      sprite.position.set(enemy.x, z + .011, enemy.y);
    }
    if (pile.visible) {
      pile.position.set(enemy.x, (enemy.headBurst ? z : floor) + .012, enemy.y);
      pile.rotation.y = enemy.facing + Math.PI / 3;
      const spread = source.size * (1 + .36 * melt) * (1 - melt ** 8);
      pile.scale.set(spread, source.size * (1 - melt) ** 1.8, spread);
    }
  };
}

export function makeHatFall(k: Kit, scene: T.Scene, level: Level, source: Enemy) {
  if (!source.hat) return () => {};
  const root = k.group(scene);
  makeSnowHat(k, root, source.hat, SCARVES[source.kind], SNOW_LOOK[source.color].shadow);
  root.visible = false;
  root.scale.setScalar(source.size);
  return (enemy: Enemy, run: Run) => {
    root.visible = enemy.hatOff !== null;
    const loose = enemy.hatOff;
    if (!loose) return;
    const t = Math.min(1.35, run.elapsed - loose.born);
    const forward = (1 - Math.exp(-t * 3)) * 1.93;
    const side = (1 - Math.exp(-t * 4)) * .84;
    const x = loose.x + loose.dx * forward - loose.dy * side;
    const y = loose.y + loose.dy * forward + loose.dx * side;
    const clear = free(level, x, y, .12);
    const ground = floorAt(level, clear ? x : loose.x, clear ? y : loose.y);
    root.position.set(clear ? x : loose.x, Math.max(ground + .13, loose.z + 2.35 * t - 7.1 * t * t), clear ? y : loose.y);
    root.rotation.set(t * 4.35, loose.facing + t * 5.5, 1.07 * t);
  };
}
