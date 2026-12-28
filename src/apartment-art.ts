import { tankArt } from './aquarium-art';
import { makeRink } from './rink-art';
import { animateFallingTelevision } from './coatroom-tv';
import { apartmentTelevisions } from './television-layout';
import { fallenHanging } from './wall-hangings';
import * as T from 'three';
import { serverRackTexture, texture } from './art';
import { APARTMENT_PALETTES, dynastyTableWidth, rotatingRoomRadius, type ApartmentTheme, type BreachApartment } from './breach-apartments';
import { rng, type Point } from './level';
import { makeToyVisitor, type Kit, type Resources } from './models';
import { VISITOR_HURT_TIME, type Run } from './simulation';

export function apartmentSurfaces(res: Resources, theme: ApartmentTheme) {
  const { wall, floor, ceiling, trim } = APARTMENT_PALETTES[theme];
  const wallpaper = res.own(texture(96, 96, (ctx) => {
    ctx.fillStyle = '#e9e1d5';
    ctx.fillRect(0, 0, 96, 96);
    ctx.fillStyle = '#c1b2ac';
    for (let x = 0; x < 96; x += 16) ctx.fillRect(x, 0, 2, 96);
    ctx.strokeStyle = '#a8949c';
    for (let x = 8; x < 96; x += 16) for (let y = -8; y < 112; y += 24) {
      ctx.beginPath(); ctx.ellipse(x, y + (x % 32 ? 7 : 0), 4, 8, .38, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y + 3, 1.1, 0, Math.PI * 2); ctx.stroke();
    }
  }));
  const parquet = res.own(texture(64, 64, (ctx) => {
    const random = rng(floor);
    for (let y = 0; y < 64; y += 8) for (let x = -16; x < 64; x += 16) {
      const shade = Math.floor(166 + random() * 47), edge = x + (y % 16 ? 8 : 0);
      ctx.fillStyle = `rgb(${shade} ${shade - 13} ${shade - 22})`;
      ctx.fillRect(edge, y, 15, 7);
    }
  }));
  const surface = (color: number, map?: T.Texture) => res.own(new T.MeshBasicMaterial({ color, map, side: T.DoubleSide }));
  return { wall: surface(wall, wallpaper), floor: surface(floor, parquet), ceiling: surface(ceiling), trim: surface(trim) };
}

function mapArt(res: Resources, seed: number, family: boolean) {
  return res.own(texture(112, 82, (ctx) => {
    const random = rng(seed);
    ctx.fillStyle = family ? '#b29387' : '#e7cc95'; ctx.fillRect(0, 0, 112, 82);
    if (family) {
      for (let i = 0; i < 3; i++) {
        const x = 27 + i * 27, y = 40 - i % 2 * 8;
        ctx.fillStyle = ['#553834', '#43625d', '#693d55'][i]!;
        ctx.beginPath(); ctx.ellipse(x, y + 16, 12, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9b6b4c'; ctx.beginPath(); ctx.arc(x, y - 4, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e9dcc2'; ctx.fillRect(x - 5, y - 8, 3, 4); ctx.fillRect(x + 2, y - 8, 3, 4);
      }
    } else {
      ctx.strokeStyle = '#9c884d';
      for (let i = 0; i < 15; i++) ctx.strokeRect(i * 8, 0, 8, 82);
      for (let i = 0; i < 11; i++) ctx.strokeRect(0, i * 8, 112, 8);
      ctx.strokeStyle = '#497691'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(5, 65); ctx.bezierCurveTo(35, 29, 68, 80, 107, 12); ctx.stroke();
      ctx.strokeStyle = '#7b3b40'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, 60);
      for (let i = 1; i < 8; i++) ctx.lineTo(12 + i * 12, 19 + random() * 45);
      ctx.stroke();
      ctx.fillStyle = '#4d3025'; ctx.fillRect(73, 8, 30, 12);
      ctx.fillStyle = '#ead9bc'; ctx.font = '7px monospace'; ctx.fillText('ПЛАН', 78, 16);
    }
    ctx.strokeStyle = '#5c4337'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, 108, 78);
  }));
}

function furnishTelevisionRoom(res: Resources, k: Kit, scene: T.Scene, root: T.Group, level: Run['level'],
  room: BreachApartment, screen: T.MeshBasicMaterial) {
  const panel = res.own(new T.PlaneGeometry(1, 1));
  const chassis = [0x303743, 0x383641, 0x292f39, 0x41444a];
  const lens = [0xc5e2a2, 0xdc8762, 0x97e2df];
  const animations = apartmentTelevisions(room).map((tv, index) => {
    const cabinet = k.group(root, tv.across, tv.up, tv.along);
    cabinet.rotation.set(tv.pitch, tv.facing, 0, 'YXZ');
    k.block(cabinet, chassis[index % chassis.length]!, 0, 0, 0, tv.width, tv.height, .12);
    k.block(cabinet, 0x10161b, 0, 0, .058, tv.screenWidth + .036, tv.screenHeight + .036, .015);
    const display = k.mesh(cabinet, panel, screen, 0, 0, .069, tv.screenWidth, tv.screenHeight);
    const lamp = k.block(cabinet, lens[index % lens.length]!, tv.width / 2 - .082,
      -tv.height / 2 + .042, .064, .033, .018, .014);
    return animateFallingTelevision(k, scene, level, cabinet, display, room.televisions?.[index], lamp);
  });
  return (_time: number, elapsed: number) => animations.forEach((animate) => animate?.(elapsed));
}

function furnishDynastyRoom(res: Resources, k: Kit, scene: T.Scene, root: T.Group, level: Run['level'], room: BreachApartment, screen: T.MeshBasicMaterial) {
  const gold = res.own(new T.MeshStandardMaterial({ color: 0xf6b53e, roughness: .27, metalness: .66,
    emissive: 0x7d4306, emissiveIntensity: .23 }));
  const back = room.depth / 2 - .095;
  const placement = apartmentTelevisions(room)[0]!;
  const tvWidth = placement.screenWidth, tvHeight = placement.screenHeight;
  const wall = k.group(root, 0, 0, back);
  const tv = k.group(root, placement.across, placement.up, placement.along);
  tv.rotation.y = placement.facing;
  k.mesh(tv, k.box, gold, 0, 0, 0, tvWidth + .16, tvHeight + .16, .075);
  k.block(tv, 0x17171a, 0, 0, .039, tvWidth + .075, tvHeight + .075, .065);
  const display = k.mesh(tv, res.own(new T.PlaneGeometry(tvWidth, tvHeight)), screen, 0, 0, .076);
  const fall = animateFallingTelevision(k, scene, level, tv, display, room.televisions?.[0]);

  const link = res.own(new T.TorusGeometry(.102, .023, 7, 18));
  for (const side of [-1, 1]) {
    const reach = (room.width - tvWidth) * .27;
    for (let strand = 0; strand < 2; strand++) {
      const anchor = side * (tvWidth / 2 + reach + strand * .18);
      const top = room.height - .18 - strand * .09;
      for (let i = 0; i < (strand ? 10 : 14); i++) {
        const shift = Math.sin(i / 12 * Math.PI) * .12 * side;
        const ring = k.mesh(wall, link, gold, anchor + shift, top - i * .203, -.22 - strand * .18, 1, 1.47, 1);
        ring.rotation.set(0, i % 2 ? Math.PI * .41 : -.12, shift * -.66);
      }
    }
  }

  const table = k.group(root, room.tableAcross, 0, room.tableAlong);
  const tableWidth = dynastyTableWidth(room);
  for (const [i, oak] of [0x673c23, 0x895431, 0x74452a, 0x5d351e, 0x7e4f2e].entries()) {
    k.block(table, oak, 0, .777, (i - 2) * .225, tableWidth, .126, .221);
    k.block(table, 0xb47c47, (i % 3 - 1) * tableWidth / 5, .842, (i - 2) * .225 + .042, tableWidth * .55, .003, .017);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.block(table, 0x4f2d1f, x * (tableWidth / 2 - .154), .35, z * .42, .16, .73, .16);
  }
  k.block(table, 0x5b3523, 0, .60, 0, tableWidth - .18, .16, .94);
  const suitcase = k.group(table, 0, .849, -.26);
  k.block(suitcase, 0x252327, 0, .045, 0, 1.02, .090, .53);
  k.block(suitcase, 0x171719, 0, .096, -.249, 1.035, .105, .055);
  k.block(suitcase, 0x171719, 0, .096, .249, 1.035, .105, .055);
  for (const side of [-1, 1]) {
    k.block(suitcase, 0x171719, side * .498, .096, 0, .055, .105, .51);
    k.mesh(suitcase, k.box, gold, side * .36, .088, -.284, .093, .05, .025);
    k.block(suitcase, 0x232226, side * .09, .038, -.309, .044, .044, .068);
  }
  k.block(suitcase, 0x222027, 0, .038, -.347, .22, .038, .034);
  const lid = k.group(suitcase, 0, .105, .245);
  lid.rotation.x = .58;
  k.block(lid, 0x27252a, 0, .237, 0, 1.03, .485, .073);
  k.block(lid, 0x3e3542, 0, .238, -.038, .913, .381, .022);
  for (const x of [-.305, 0, .305]) for (const z of [-.137, .085]) {
    for (let layer = 0; layer < 4; layer++) {
      k.block(suitcase, layer % 2 ? 0xb7bd9a : 0x969e7a, x, .075 + layer * .025, z, .252, .021, .16);
    }
    k.block(suitcase, 0xe7d59b, x, .162, z, .047, .017, .166);
    k.block(suitcase, 0x62734c, x - .078, .159, z, .048, .004, .068);
  }
  const guest = room.residents[0];
  const pose = guest && { x: guest.x, y: guest.y, z: guest.z + .16, hp: guest.hp, phase: 1.3,
    facing: guest.facing ?? 0, gait: 0, flash: 0, visitorShop: 'grocery' as const };
  const host = pose && makeToyVisitor(k, scene, pose, true, true);
  k.block(root, 0x271f1a, 0, .50, room.tableAlong + .96, .72, .13, .71);
  k.block(root, 0x211c1c, 0, .81, room.tableAlong + 1.29, .75, .76, .13);

  k.mesh(root, k.box, gold, 0, room.height - .118, .28, 1.22, .09, .27);
  k.block(root, 0xffbb65, 0, room.height - .163, .28, .99, .017, .13);
  return (time: number, elapsed: number, player: Point, reduced: boolean) => {
    table.visible = !room.table.destroyed;
    fall?.(elapsed);
    if (!host || !guest || !pose) return;
    pose.hp = guest.hp;
    pose.gait = reduced ? 1.4 : time * .62;
    pose.flash = Math.max(0, VISITOR_HURT_TIME - (elapsed - (guest.hitAt ?? -10)));
    host(pose, player);
  };
}

export function furnishApartmentScene(res: Resources, k: Kit, scene: T.Scene, run: Run, room: BreachApartment,
  apartmentScreen?: T.MeshBasicMaterial) {
  const { level } = run;
  const { trim, fabric, ceiling } = APARTMENT_PALETTES[room.theme];
  const wood = room.theme === 'black' ? 0x574354 : 0x805241;
  const root = k.group(scene, room.center.x, room.center.z, room.center.y);
  root.rotation.y = Math.atan2(room.forward.x, room.forward.y);
  if (room.layout === 'supply') {
    const back = room.depth / 2 - .18;
    if (room.depth > 1) k.block(root, wood, 0, .27, back, room.width - .34, .54, .31);
    k.block(root, 0xffd99d, 0, room.height - .12, .25, .66, .065, .31);
    return () => {};
  }
  if (room.layout === 'dynasty') {
    return furnishDynastyRoom(res, k, scene, root, level, room, apartmentScreen ?? res.own(new T.MeshBasicMaterial({ color: 0x202c38 })));
  }
  if (room.layout === 'televisions') {
    const screen = apartmentScreen ?? res.own(new T.MeshBasicMaterial({ color: 0x202c38 }));
    return furnishTelevisionRoom(res, k, scene, root, level, room, screen);
  }
  if (room.layout === 'rotating') {
    // All eight surfaces share the longitudinal axis of the room.
    const roller = k.group(root, 0, room.height / 2, .08);
    const radius = rotatingRoomRadius(room);
    const width = 2 * radius * Math.tan(Math.PI / 8) + .038;
    const length = room.depth - .37;
    const light = res.own(new T.MeshBasicMaterial({ color: ceiling }));
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const panel = k.group(roller, -Math.sin(angle) * radius, Math.cos(angle) * radius, 0);
      panel.rotation.z = angle;
      k.block(panel, i % 2 ? trim : wood, 0, .015, 0, width, .095, length);
      const inner = i % 2 ? fabric : ceiling;
      for (const side of [-1, 1]) k.block(panel, inner, side * width * .41, -.045, 0, .043, .035, length);
      for (const z of [-length * .31, 0, length * .31]) {
        k.block(panel, i % 2 ? trim : fabric, 0, -.041, z, width * .81, .052, .48);
        if (i % 2 === 0) k.mesh(panel, k.box, light, 0, -.076, z, width * .60, .027, .067);
      }
    }
    return (_time: number, elapsed: number, _player: Point, reduced: boolean) => {
      roller.rotation.z = elapsed * (reduced ? .12 : .74);
    };
  }
  if (room.layout === 'server') {
    const rackFace = res.own(new T.MeshBasicMaterial({ map: res.own(serverRackTexture(false, 0)) }));
    const face = res.own(new T.PlaneGeometry(1, 1));
    const lamps = [k.mat(0x63c7eb), k.mat(0x9fe461)];
    const banks = room.racks.map(({ across, along, fixture }, index) => {
      const rack = k.group(root, across, 0, along);
      rack.rotation.y = Math.sign(-across) * Math.PI / 2;
      k.block(rack, 0x242b3a, 0, 1.215, 0, .88, 2.43, .68);
      k.mesh(rack, face, rackFace, 0, 1.215, .343, .78, 2.26, 1);
      const signal = k.mesh(rack, k.box, lamps[index % 2]!, .25, 2.26, .355, .10, .032, .025);
      return { rack, signal, fixture };
    });
    return (time: number, _elapsed: number, _player: Point, reduced: boolean) => {
      for (const [i, { rack, signal, fixture }] of banks.entries()) {
        rack.visible = !fixture.destroyed;
        signal.visible = reduced || Math.sin(time * 2.6 + i * 1.8) > -.5;
      }
    };
  }
  if (room.rink) {
    const rink = room.rink;
    const ceilingMaterial = res.own(new T.MeshBasicMaterial({ color: ceiling, side: T.DoubleSide }));
    const plane = res.own(new T.PlaneGeometry(1, 1));
    k.mesh(scene, plane, ceilingMaterial, rink.tree.x, room.center.z + room.height, rink.tree.y,
      rink.right - rink.left, rink.bottom - rink.top, 1).rotation.x = Math.PI / 2;
    const animate = makeRink(res, k, scene, rink, room.seed, false);
    return () => animate(run);
  }
  if (['wheel', 'sofa', 'shower', 'holiday'].includes(room.layout)) {
    const back = room.depth / 2 - 1.06;
    let animate = (_time: number, _reduced: boolean, _elapsed: number) => {};
    if (room.layout === 'wheel') {
      const axle = k.group(root, 0, 1.83, back - .1);
      const spinning = k.group(axle);
      const hoop = res.own(new T.TorusGeometry(1.59, .095, 8, 48));
      for (const z of [-.50, .50]) {
        k.mesh(spinning, hoop, k.mat(0x875a40), 0, 0, z);
        for (let i = 0; i < 8; i++) k.block(spinning, 0x7d5842, 0, 0, z, .052, 3.12, .06).rotation.z = i * Math.PI / 8;
      }
      for (let i = 0; i < 26; i++) {
        const rung = k.group(spinning);
        rung.rotation.z = i * 2 * Math.PI / 26;
        k.block(rung, i % 2 ? 0xb4805a : 0x956346, 0, -1.57, 0, .34, .075, 1.12);
      }
      for (const z of [-.72, .72]) {
        k.block(axle, 0x775339, 0, -.77, z, .16, 1.68, .18);
        k.block(axle, 0x4a3b39, 0, -1.67, z, 1.15, .16, .40);
      }
      animate = (time, reduced) => { spinning.rotation.z = time * (reduced ? .55 : 3.0); };
    } else if (room.layout === 'sofa') {
      const chandelier = k.group(root, 0, room.height - .17, .11);
      k.block(chandelier, 0x574839, 0, -.13, 0, .045, .36, .045);
      const bulbs = res.own(new T.MeshBasicMaterial({ color: 0xffc674 }));
      for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
        const arm = k.group(chandelier, 0, -.27, 0);
        arm.rotation.y = angle;
        k.block(arm, 0x735637, 0, 0, 0, .72, .033, .045);
        for (const side of [-1, 1]) {
          k.mesh(arm, k.cylinder, k.mat(0x9d713b), side * .34, -.027, 0, .085, .12, .085);
          k.orb(arm, 0xffcc75, side * .34, -.081, 0, .033, .039, .033).material = bulbs;
        }
      }
      const sofa = (room.sofaAlong ?? -.13) - .23;
      const sofaWidth = room.sofaAlong === undefined ? 2.44 : 2.72;
      k.block(root, trim, 0, .39, sofa, sofaWidth, .49, .85);
      k.block(root, fabric, 0, .83, sofa - .40, sofaWidth, .82, .21);
      for (const side of [-1, 1]) {
        k.block(root, fabric, side * (sofaWidth / 2 - .08), .66, sofa, .26, .48, .87);
        k.block(root, 0xd8af8a, side * sofaWidth * .238, .63, sofa + .04, sofaWidth * .37, .21, .68);
      }
      k.block(root, wood, 0, .33, back, 1.96, .65, .49);
      const placement = apartmentTelevisions(room)[0]!;
      const cabinet = k.group(root, placement.across, placement.up, placement.along);
      cabinet.rotation.y = placement.facing;
      k.block(cabinet, 0x403640, 0, 0, 0, placement.width, placement.height, .48);
      const idleScreen = apartmentScreen ? undefined : res.own(new T.MeshBasicMaterial({ color: 0x95c6b7 }));
      const panel = res.own(new T.PlaneGeometry(placement.screenWidth, placement.screenHeight));
      const display = k.mesh(cabinet, panel, apartmentScreen ?? idleScreen!, 0, .01, .252);
      const bars = idleScreen ? Array.from({ length: 5 }, (_, i) =>
        k.mesh(cabinet, k.box, k.mat([0x428e88, 0x9775a8, 0xe89977][i % 3]!), 0, -.35 + i * .17, .271, 1.35, .085, .01)) : [];
      const television = room.televisions?.[0];
      const fall = animateFallingTelevision(k, scene, level, cabinet, display, television);
      animate = (time, reduced, elapsed) => {
        fall?.(elapsed);
        if (!idleScreen) return;
        const intact = television?.fallAt === undefined;
        idleScreen.color.setHex(Math.floor(time / 2.4) % 2 ? 0xc3b38b : 0x92c9c4);
        bars.forEach((bar, i) => {
          bar.visible = intact;
          bar.scale.x = reduced ? .7 : .79 + .50 * Math.sin(time * 9 + i * 1.8);
        });
      };
    } else if (room.layout === 'shower') {
      const tile = k.mat(0xc5ddd6);
      k.mesh(root, k.box, tile, .18, 1.23, back + .45, 1.62, 2.43, .15);
      for (let i = 0; i < 6; i++) k.block(root, 0x7baba8, .18, .16 + i * .4, back + .36, 1.62, .022, .021);
      const glass = res.own(new T.MeshBasicMaterial({ color: 0x9bd8e5, transparent: true, opacity: .20, depthWrite: false }));
      k.mesh(root, k.box, glass, -.66, 1.21, back - .17, .044, 2.12, 1.16);
      k.block(root, 0xc7d7d4, .18, .056, back, 1.56, .11, 1.35);
      k.mesh(root, k.cylinder, k.mat(0x5d747b), .17, 1.38, back + .27, .036, 1.74, .036);
      k.block(root, 0x6a8c96, .17, 2.27, back, .062, .067, .53);
      k.mesh(root, k.cylinder, k.mat(0x809bab), .17, 2.22, back - .24, .20, .06, .20);
      const drops = Array.from({ length: 23 }, (_, i) => k.orb(root, 0xb0ebfa, 0, 0, 0, .018, .075, .017 + i % 3 * .004));
      animate = (time, reduced) => drops.forEach((drop, i) => {
        const fall = ((reduced ? 0 : time * 1.9) + i * .31) % 1;
        drop.position.set(.17 + Math.cos(i * 2.4) * fall * .40, 2.20 - fall * 2.04, back - .23 + Math.sin(i * 2.4) * fall * .35);
      });
    } else {
      const tree = k.group(root, 0, 0, back + .51);
      k.mesh(tree, k.cylinder, k.mat(0x605049), 0, .42, 0, .18, .80, .18);
      for (let i = 0; i < 4; i++) {
        const size = .82 - i * .163, height = .68 + i * .49;
        k.mesh(tree, k.cone, k.mat(i % 2 ? 0x397863 : 0x275947), 0, height, 0, size, .94, size);
        for (let j = 0; j < 8; j++) {
          const angle = j * Math.PI / 4 + i * .83;
          k.orb(tree, [0xffaf47, 0xe74065, 0x75d5bb][(i + j) % 3]!, Math.cos(angle) * size * .82, height - .25, Math.sin(angle) * size * .82, .068, .068, .068);
        }
      }
      k.orb(tree, 0xfed675, 0, 2.68, 0, .13, .15, .08);
      const gift = (x: number, y: number, z: number, color: number) => {
        const box = k.group(root, x, y, z);
        k.block(box, color, 0, 0, 0, .39, .29, .33);
        k.block(box, 0xffd88f, 0, .006, 0, .057, .306, .349);
        k.block(box, 0xffd88f, 0, .161, 0, .40, .026, .057);
        return box;
      };
      for (const [i, x] of [-.73, -.34, .52, .87].entries()) gift(x, .157, back + .67 - i % 2 * .33, [0xc64c5d, 0x6860a0, 0x609c83, 0xc4884a][i]!);
      const passed = gift(0, .85, back - .81, 0xaf4649);
      animate = (time, reduced) => {
        const handoff = reduced ? 0 : Math.cos(time * 1.28);
        passed.position.x = handoff * .47;
        passed.position.y = .79 + (1 - handoff * handoff) * .17;
        passed.rotation.y = handoff * .31;
      };
    }
    const actors = room.residents.map((state, index) => {
      const pose = { x: state.x, y: state.y, z: state.z, hp: state.hp, phase: index * 2.4,
        facing: state.facing ?? 0, gait: 0, flash: 0 };
      return { state, pose, draw: makeToyVisitor(k, scene, pose, true, room.layout === 'sofa' || room.layout === 'holiday') };
    });
    return (time: number, elapsed: number, player: Point, reduced: boolean) => {
      animate(time, reduced, elapsed);
      for (const { state, pose, draw } of actors) {
        pose.hp = state.hp;
        const pace = room.layout === 'wheel' ? 13 : 1.1;
        pose.gait = reduced ? pose.phase : time * pace + pose.phase;
        pose.z = room.layout === 'wheel' && !reduced ? state.z + Math.abs(Math.sin(time * 11)) * .16 : state.z;
        pose.flash = Math.max(0, VISITOR_HURT_TIME - (elapsed - (state.hitAt ?? -10)));
        draw(pose, room.layout === 'sofa' ? { x: state.x + room.forward.x * 2, y: state.y + room.forward.y * 2 } : player);
      }
    };
  }
  const tank = room.layout === 'aquarium' ? k.group(root, 0, room.height - .08, room.depth / 2 - .64) : undefined;
  if (tank) {
    tank.rotation.z = Math.PI;
    tank.scale.y = .58;
  }
  const tankState = { kind: 'tank', x: 0, y: 0, base: 0, width: 2.20, height: 2.16, normal: 1, broken: false } as const;
  const animateTank = tank && tankArt(res, k, tank, {
    murky: room.seed % 3 === 0, skeletons: room.seed % 5 === 0, dim: false,
  })(tankState);
  if (room.layout === 'greenhouse') for (const x of [-.84, 0, .84]) {
    const plant = k.group(root, x, 0, room.depth / 2 - .38);
    k.mesh(plant, k.cylinder, k.mat(0x9d6948), 0, .32, 0, .38, .64, .38);
    k.block(plant, 0x315e3d, 0, .93, 0, .05, .69, .05);
    for (let i = 0; i < 5; i++) k.orb(plant, i % 2 ? 0x61985a : 0x83a957, (i % 2 ? -.16 : .18), .68 + i * .13, 0, .24, .085, .14)
      .rotation.z = i % 2 ? -.35 : .42;
  }
  const face = res.own(new T.PlaneGeometry(1, 1));
  const rug = res.own(texture(96, 128, (ctx) => {
    ctx.fillStyle = '#7d2729'; ctx.fillRect(0, 0, 96, 128);
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = i % 2 ? '#c1a073' : '#4a3e49'; ctx.lineWidth = 2;
      ctx.strokeRect(3 + 4 * i, 3 + 4 * i, 90 - i * 8, 122 - i * 8);
    }
    for (const y of [41, 64, 87]) {
      ctx.fillStyle = '#dfaa75'; ctx.beginPath();
      ctx.moveTo(48, y - 14); ctx.lineTo(63, y); ctx.lineTo(48, y + 14); ctx.lineTo(33, y); ctx.fill();
    }
  }));
  k.mesh(root, face, res.own(new T.MeshBasicMaterial({ map: rug })), 0, .013, -.16,
    Math.min(room.width - .58, 2.45), Math.min(room.depth - .66, 3.64), 1).rotation.x = -Math.PI / 2;
  const lamp = res.own(new T.MeshBasicMaterial({ color: ceiling }));
  k.block(root, trim, 0, room.height - .23, .1, .045, .44, .045);
  k.mesh(root, k.cone, lamp, 0, room.height - .48, .1, .41, .32, .41);
  const pictures = room.pictures.map(({ family, hanging }, index) => {
    const material = res.own(new T.MeshBasicMaterial({ map: mapArt(res, room.seed + index * 101, family), side: T.DoubleSide }));
    const { x, y, z, width, height, facing } = hanging;
    const frame = k.group(scene, x, z, y);
    frame.rotation.y = facing;
    k.block(frame, trim, 0, 0, 0, width, height, .054);
    k.mesh(frame, face, material, 0, 0, .034, width - .06, height - .07, 1);
    return { hanging, frame };
  });
  const table = k.group(root, room.tableAcross, 0, room.tableAlong);
  const tableWidth = Math.min(1.75, room.width - 1.28);
  k.block(table, wood, 0, .81, 0, tableWidth, .10, .92);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.block(table, trim, x * (tableWidth / 2 - .105), .38, z * .33, .09, .76, .09);
  k.block(table, fabric, 0, .866, 0, .37, .014, .94);
  k.mesh(table, k.cylinder, k.mat(0xbb9058), 0, 1.045, -.10, .31, .34, .31);
  k.mesh(table, k.cylinder, k.mat(0x655449), 0, 1.254, -.10, .15, .12, .15);
  k.block(table, 0xbb9058, .19, 1.04, -.11, .13, .047, .047);
  for (const x of [-.50, .48]) {
    k.mesh(table, k.cylinder, k.mat(0xe4cfae), x, .88, .18, .16, .025, .16);
    k.mesh(table, k.cylinder, k.mat(0x7d603c), x, .94, .18, .105, .11, .105);
  }
  const cabinetSide = room.shape === 1 ? room.asymmetry : -1;
  const cabinet = k.group(root, cabinetSide * (room.width / 2 - .33), 0, -.18);
  cabinet.rotation.y = cabinetSide > 0 ? Math.PI : 0;
  k.block(cabinet, wood, 0, .97, 0, .56, 1.94, 1.24);
  for (const z of [-.34, .34]) {
    k.block(cabinet, trim, .293, .94, z, .045, 1.64, .54);
    k.block(cabinet, 0xbc9575, .325, .89, z * .48, .035, .12, .042);
  }
  if (room.layout === 'study') {
    k.block(cabinet, 0x403542, .297, 1.23, 0, .051, 1.20, 1.10);
    for (const height of [.86, 1.24, 1.62]) {
      k.block(cabinet, wood, .38, height, 0, .27, .036, 1.02);
      for (let i = 0; i < 7; i++) k.block(cabinet, [0x9b6b53, 0x6f769a, 0x85995c][i % 3]!, .39,
        height + .14, -.44 + i * .14, .21, .22 + (i % 3) * .04, .10);
    }
    for (const x of [-.34, .27]) {
      k.block(table, 0x544d77, x, .882, .17, .30, .059, .24);
      k.block(table, 0xd4c19d, x, .916, .17, .27, .011, .22);
    }
  } else if (room.layout === 'lounge' || room.layout === 'dining') {
    const radio = k.group(cabinet, 0, 1.94, -.24);
    k.block(radio, 0x726050, 0, .20, 0, .39, .38, .57);
    k.block(radio, 0x33262c, .202, .20, -.10, .020, .29, .27);
    for (let i = 0; i < 6; i++) k.block(radio, 0xc2a685, .217, .10 + i * .039, -.10, .016, .011, .22);
    k.orb(radio, 0xc4a487, .215, .22, .155, .023, .063, .063);
    if (room.theme === 'pink') {
      k.mesh(cabinet, k.cylinder, k.mat(0xcd6f84), .03, 2.08, .27, .16, .28, .16);
      for (const [x, z] of [[.06, .24], [-.08, .29], [.15, .29]] as const) {
        k.block(cabinet, 0x566d41, x, 2.32, z, .022, .31, .022);
        k.orb(cabinet, 0xe9a5bb, x, 2.5, z, .075, .062, .069);
      }
    }
  }
  let updateTelevision: ReturnType<typeof animateFallingTelevision>;
  if (room.layout === 'lounge' && room.width >= 5) {
    const placement = apartmentTelevisions(room)[0]!;
    k.block(root, wood, placement.across, .37, placement.along, .56, .74, .91);
    const cabinetTV = k.group(root, placement.across, placement.up, placement.along);
    cabinetTV.rotation.y = placement.facing;
    k.block(cabinetTV, 0x4f3d37, 0, 0, 0, placement.width, placement.height, .52);
    const screen = apartmentScreen ?? res.own(new T.MeshBasicMaterial({ color: room.theme === 'black' ? 0x6aada3 : 0x6f8894 }));
    const display = k.mesh(cabinetTV, res.own(new T.PlaneGeometry(placement.screenWidth, placement.screenHeight)), screen, 0, .015, .271);
    const antenna = k.block(cabinetTV, 0xbba38c, 0, .47, 0, .024, .42, .024);
    antenna.rotation.z = -.37;
    updateTelevision = animateFallingTelevision(k, scene, level, cabinetTV, display, room.televisions?.[0]);
  }
  const residents = room.residents.map((state, index) => {
    const { side, across, along } = state;
    const chair = k.group(root, across, 0, along);
    chair.rotation.y = -side * Math.PI / 2;
    k.block(chair, trim, 0, .47, 0, .48, .13, .48);
    k.block(chair, wood, 0, .77, -.25, .48, .53, .07);
    for (const x of [-.18, .18]) for (const z of [-.17, .17]) k.block(chair, trim, x, .22, z, .052, .44, .052);
    const pose = { x: state.x, y: state.y, z: state.z, hp: state.hp, phase: room.seed % 13 + index * 2,
      facing: Math.atan2(side * room.forward.x, -side * room.forward.y), gait: 0, flash: 0,
      visitorShop: (room.layout === 'study' ? 'books' : room.layout === 'greenhouse' ? 'grocery' : index ? 'drinkit' : 'bakery') as
        'books' | 'grocery' | 'drinkit' | 'bakery' };
    return { state, pose, draw: makeToyVisitor(k, scene, pose, true, true) };
  });
  return (time: number, elapsed: number, player: Point, reduced: boolean) => {
    table.visible = !room.table.destroyed;
    if (tank && animateTank) {
      tank.visible = !room.tank.destroyed;
      if (tank.visible) animateTank(tankState, time, reduced);
    }
    cabinet.visible = !room.cabinet.destroyed;
    updateTelevision?.(elapsed);
    for (const { hanging, frame } of pictures) {
      const pose = fallenHanging(level, hanging, elapsed);
      if (!pose) continue;
      frame.position.set(pose.x, pose.z, pose.y);
      frame.rotation.set(pose.tilt, hanging.facing, pose.roll, 'YXZ');
    }
    for (const { state, pose, draw } of residents) {
      pose.hp = state.hp;
      pose.gait = reduced ? pose.phase : time * 1.65 + pose.phase;
      pose.flash = Math.max(0, VISITOR_HURT_TIME - (elapsed - (state.hitAt ?? -10)));
      draw(pose, player);
    }
  };
}
