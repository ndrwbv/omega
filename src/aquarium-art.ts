import * as T from 'three';
import { texture } from './art';
import { rng, TANK_DEPTH, type Aquarium, type AquariumLook, type Breakable } from './level';
import type { Kit, Resources } from './models';
import type { BreakableState } from './simulation';

function fish(k: Kit, parent: T.Object3D, color: number, size: number, striped: boolean, skeleton: boolean) {
  const root = k.group(parent);
  root.scale.setScalar(size);
  if (skeleton) {
    const bone = 0xe7e6be, shadow = 0x3c4538;
    k.orb(root, bone, .17, .013, 0, .139, .144, .078);
    k.block(root, bone, -.07, .006, 0, .43, .036, .038);
    for (let i = 0; i < 4; i++) {
      const height = .14 - i * .021;
      for (const side of [-1, 1]) k.block(root, bone, .058 - i * .078, side * height / 2, 0,
        .026, height, .033).rotation.z = side * .47;
    }
    for (const side of [-1, 1]) k.orb(root, shadow, .205, .043, side * .069, .037, .043, .020);
    const tail = k.group(root, -.27);
    for (const side of [-1, 1]) k.block(tail, bone, -.08, side * .048, 0, .026, .18, .027).rotation.z = side * .88;
    return { root, tail };
  }
  k.orb(root, color, 0, 0, 0, .28, striped ? .20 : .15, .108);
  const tail = k.group(root, -.23);
  k.orb(tail, color, -.10, 0, 0, .14, .106, .030).rotation.z = .39;
  k.orb(tail, color, -.10, 0, 0, .14, .106, .030).rotation.z = -.39;
  k.orb(root, striped ? 0x263e59 : 0xf8dfb0, -.02, .006, 0, .091, .141, .11).rotation.z = -.24;
  k.orb(root, color, -.05, .13, 0, .117, .11, .018).rotation.z = .32;
  for (const side of [-1, 1]) k.orb(root, 0x14293a, .153, .037, side * .089, .033, .031, .025);
  return { root, tail };
}

export function tankArt(res: Resources, k: Kit, scene: T.Object3D, look?: AquariumLook) {
  const face = res.own(new T.PlaneGeometry(1, 1));
  const murky = look?.murky;
  const glass = res.own(new T.MeshBasicMaterial({ color: murky ? 0x9dae66 : 0x82e0ed, opacity: .20, transparent: true, depthWrite: false, side: T.DoubleSide }));
  const ripple = res.own(new T.MeshBasicMaterial({ color: murky ? 0x789534 : 0x52bbd9, opacity: .46, transparent: true, depthWrite: false, side: T.DoubleSide }));
  const waterBody = res.own(new T.MeshBasicMaterial({ color: murky ? 0x567c2d : 0x37b9cf, opacity: murky ? .32 : .15, transparent: true, depthWrite: false }));
  const spill = res.own(new T.MeshBasicMaterial({ color: murky ? 0xb5ca65 : 0x8befea, opacity: .70, transparent: true, depthWrite: false, side: T.DoubleSide }));
  const lamp = res.own(new T.MeshBasicMaterial({ color: murky ? 0xc3eb81 : 0xaaf8ee }));
  return (item: Breakable) => {
    const root = k.group(scene, item.x, item.base, item.y);
    const full = k.group(root);
    const random = rng(Math.floor(item.x * 32 + item.y * 127));
    const w = item.width, h = item.height, d = TANK_DEPTH;
    k.block(root, 0x3c5960, 0, .024, 0, w, .048, d);
    k.block(full, 0x223b49, 0, .145, 0, w, .28, d);
    k.block(full, 0x427885, 0, h - .11, 0, w, .22, d);
    k.block(full, 0x7d896f, 0, .30, 0, w - .07, .095, d - .065);
    const waterline = k.mesh(root, face, ripple, 0, h - .31, 0, w - .06, d - .045, 1);
    waterline.rotation.x = -Math.PI / 2;
    const reservoir = k.mesh(root, k.box, waterBody, 0, h / 2, 0, w - .09, h - .61, d - .08);
    k.mesh(full, k.box, lamp, 0, h - .222, 0, w - .11, .036, .13);
    for (const side of [-1, 1]) {
      k.mesh(full, face, glass, 0, (h + .04) / 2, side * d / 2, w, h - .50, 1);
      k.mesh(full, face, glass, side * w / 2, (h + .04) / 2, 0, d, h - .50, 1).rotation.y = Math.PI / 2;
      k.mesh(full, k.box, lamp, 0, h - .313, side * (d / 2 + .001), w, .016, .017);
      for (const end of [-1, 1]) k.block(full, 0x447483, end * (w / 2 - .028), h / 2, side * (d / 2 - .028), .06, h, .06);
    }
    for (let i = 0; i < Math.floor(w * 1.4); i++) {
      const x = (random() - .5) * (w - .45), z = (random() - .5) * .53;
      k.orb(full, i % 2 ? 0xa2ac8f : 0x313d4d, x, .36, z, .135, .083, .115);
      const stem = .32 + random() * .52;
      k.block(full, 0x317e6d, x, .35 + stem / 2, z, .035, stem, .038);
      k.orb(full, i % 2 ? 0x43ac88 : 0x7bc37d, x + .055, .38 + stem * .72, z, .096, .21, .033).rotation.z = -.31;
    }
    const swimmers = Array.from({ length: Math.round(w * .85) }, (_, i) => ({
      ...fish(k, root, [0xf8ad44, 0xf67448, 0x73c2f6, 0xf0f0b3, 0xf88eb0][i % 5]!, .52 + random() * .35, i % 3 === 0, Boolean(look?.skeletons)),
      phase: random() * Math.PI * 2, depth: .72 + random() * 1.31, speed: .47 + random() * .58,
    }));
    const outlet = k.group(root);
    const ribbons = Array.from({ length: 5 }, (_, i) => ({
      mesh: k.mesh(outlet, k.box, i % 2 ? lamp : spill, 0, 0, 0), lane: (i - 2) * .135,
    }));
    return (state: BreakableState, time: number, reducedMotion: boolean) => {
      const hole = state.rupture;
      const age = hole ? Math.max(0, time - hole.at) : 0;
      const swimTime = reducedMotion ? 0 : hole?.at ?? time;
      full.visible = !hole;
      const remaining = hole ? reducedMotion ? 0 : 1 - Math.min(1, age / .55) : 1;
      waterline.visible = reservoir.visible = remaining > 0;
      const surfaceHeight = .30 + (h - .61) * remaining;
      waterline.position.y = surfaceHeight;
      reservoir.scale.y = surfaceHeight - .30;
      reservoir.position.y = .3 + reservoir.scale.y / 2;
      outlet.visible = Boolean(hole && age < 1.25 && !reducedMotion);
      if (hole && outlet.visible) {
        outlet.position.set(hole.x - item.x, .09, hole.y - item.y);
        outlet.rotation.y = Math.atan2(hole.outward.x, hole.outward.y);
        for (const { mesh, lane } of ribbons) {
          const reach = 1 - age / 1.25;
          const length = (.35 + reach * .29) * (1 - Math.abs(lane));
          mesh.position.set(lane * reach, .54 * reach, length * .82);
          mesh.scale.set(.12 * reach, 1.12 * reach, length);
          mesh.rotation.x = .55 + age * .43;
        }
      }
      for (const { root: swimmer, tail, phase, speed, depth } of swimmers) {
        const cycle = phase + swimTime * speed;
        const x = Math.sin(cycle) * (w / 2 - .36), z = Math.cos(cycle) * .26;
        const y = depth + Math.sin(cycle * 1.4) * .16;
        swimmer.position.set(x, y, z);
        swimmer.rotation.set(0, -Math.atan2(-Math.sin(cycle) * .26, Math.cos(cycle) * (w / 2 - .36)), 0);
        tail.rotation.y = Math.sin(swimTime * 9 + phase) * .54;
        if (!hole) continue;
        const release = .19 + phase * .09;
        const exitX = hole.x - item.x, exitZ = hole.y - item.y;
        const pull = reducedMotion ? 1 : Math.min(1, age / release);
        const fall = reducedMotion ? .46 : Math.max(0, Math.min(.46, age - release));
        const spread = Math.sin(phase) * fall;
        const travel = fall * (1.19 + phase * .15);
        swimmer.position.set(T.MathUtils.lerp(x, exitX, pull) + hole.outward.x * travel + hole.outward.y * spread,
          Math.max(.115, T.MathUtils.lerp(y, 1.18, pull) - 5.2 * fall * fall),
          T.MathUtils.lerp(z, exitZ, pull) + hole.outward.y * travel - hole.outward.x * spread);
        swimmer.rotation.set(fall * 3.2, -Math.atan2(hole.outward.y, hole.outward.x), fall * -1.6);
      }
    };
  };
}

export function aquariumDecor(res: Resources, k: Kit, scene: T.Scene, aquarium?: Aquarium) {
  if (!aquarium) return;
  const face = res.own(new T.PlaneGeometry(1, 1));
  const waterByColor = [false, true].map((green) => {
    const pigments = green ? ['#d3ed97', '#9aca5c', '#71a047', '#416c31'] : ['#9df4ef', '#46c9df', '#26a5ca', '#1d7598'];
    const flow = res.own(texture(48, 64, (ctx) => {
      const random = rng(0x670045);
      ctx.fillStyle = green ? '#588638' : '#168bad';
      ctx.fillRect(0, 0, 48, 64);
      for (let i = 0; i < 95; i++) {
        const x = Math.floor(random() * 48), y = Math.floor(random() * 64), h = 3 + Math.floor(random() * 28);
        ctx.fillStyle = pigments[i % 4]!;
        ctx.fillRect(x, y, 1 + i % 3, h);
        if (y + h > 64) ctx.fillRect(x, y - 64, 1 + i % 3, h);
      }
    }));
    return res.own(new T.MeshBasicMaterial({ map: flow, side: T.DoubleSide, color: aquarium.look?.dim ? 0x758682 : 0xeeffff }));
  });
  for (const fall of aquarium.waterfalls) {
    const water = waterByColor[Number(fall.green)]!;
    const root = k.group(scene, fall.x, fall.z, fall.y);
    const w = fall.width, h = fall.height;
    k.block(root, 0x2d515c, 0, .20, 0, w, .4, 1.20);
    k.mesh(root, k.box, water, 0, .415, 0, w - .19, .035, .96);
    if (fall.style === 'curtain') {
      k.block(root, 0x3b6874, 0, h / 2, -.44, w, h, .24);
      k.block(root, 0x73999c, 0, h, -.23, w, .16, .58);
      k.mesh(root, face, water, 0, (h + .38) / 2, -.19, w - .20, h - .38, 1);
    } else if (fall.style === 'steps') {
      for (let i = 0; i < 4; i++) {
        const bottom = .40 + i * .53, depth = .35 - i * .235;
        k.block(root, 0x466166, 0, bottom / 2 + .28, depth - .16, w - i * .16, bottom + .56, .36);
        k.mesh(root, face, water, 0, bottom + .27, depth + .039, w - .24 - i * .16, .54, 1);
      }
    } else {
      for (let i = -1; i <= 1; i++) {
        const height = h - .37 * Math.abs(i);
        k.block(root, 0x567e87, i * .69, height / 2, -.26, .24, height + .14, .31);
        k.mesh(root, k.cylinder, water, i * .69, (height + .37) / 2, -.026, .085, height - .35, .085);
      }
    }
  }
  const { x, y, z } = aquarium.flowerBed;
  const bed = k.group(scene, x, z, y);
  k.block(bed, 0x997e5a, 0, .24, 0, 3.04, .48, 1.28);
  k.block(bed, 0x444734, 0, .485, 0, 2.92, .048, 1.14);
  for (let i = 0; i < 13; i++) {
    const x = (i % 7 - 3) * .41, z = (i % 2 ? .29 : -.31) + Math.sin(i * 43) * .07;
    const height = .30 + i % 4 * .12;
    k.block(bed, 0x4d873f, x, .5 + height * .45, z, .047, height, .046);
    k.orb(bed, 0x72a857, x + .09, .53 + height * .38, z, .12, .035, .071).rotation.z = .38;
    for (let j = 0; j < 5; j++) {
      const angle = j * Math.PI * .4;
      k.orb(bed, [0xf3da71, 0xe180b7, 0xae87de, 0xff974d][i % 4]!, x + Math.cos(angle) * .101,
        .51 + height, z + Math.sin(angle) * .101, .083, .041, .083);
    }
    k.orb(bed, 0xffe6a3, x, .546 + height, z, .069, .042, .069);
  }
  const bulb = aquarium.look?.dim ? res.own(new T.MeshBasicMaterial({ color: 0x746166 })) : undefined;
  if (bulb) {
    const anchor = aquarium.waterfalls[0]!, ceiling = anchor.z + aquarium.walls[0]!.height;
    k.block(scene, 0x283739, anchor.x, ceiling - .14, anchor.y + 1.15, .55, .28, .39);
    k.mesh(scene, k.rounded, bulb, anchor.x, ceiling - .30, anchor.y + 1.15, .11, .13, .11);
  }
  const weak = new T.Color(0x514f47), flare = new T.Color(0xb4a679);
  return (time: number, reducedMotion: boolean) => {
    for (const water of waterByColor) water.map!.offset.y = reducedMotion ? 0 : time * .92 % 1;
    if (bulb) bulb.color.copy(weak).lerp(flare, reducedMotion ? .28 : .18 + .21 * Math.sin(time * 4.1) ** 2);
  };
}
