import * as T from 'three';
import { flashTexture, gunTexture, powderTexture, rocketSmokeTexture, snowSurface } from './art';
import { SYSADMIN_SEAT } from './level';
import { SCARVES, SNOW_LOOK, SNOW_SECTIONS, SPLITTER_SECTIONS, snowHeadForm } from './snow-style';
import { BUSY_VISITOR_SCALE, TOY_VISITOR_BODY } from './shop-fixtures';
import { CHEESE, FIRE_TIME, FLASH_TIME, heavySnowPose, INSPECT_TIME, LOAD_TIME, RELOAD_CLOSE, RELOAD_FEED, ROCKET_COOLDOWN, splitBallHeight, visitorAtWork, visitorHurt, visitorSquash, VISITOR_HURT_TIME, type Enemy, type Run, type SnowForm, type SnowHat, type SnowMatter } from './simulation';

export class Resources {
  private all = new Set<{ dispose: () => void }>();
  own<T extends { dispose: () => void }>(item: T): T { this.all.add(item); return item; }
  dispose() { this.all.forEach((item) => item.dispose()); this.all.clear(); }
}

export function kit(res: Resources) {
  const box = res.own(new T.BoxGeometry(1, 1, 1));
  const ball = res.own(new T.IcosahedronGeometry(1, 0));
  const rounded = res.own(new T.SphereGeometry(1, 10, 7));
  const cylinder = res.own(new T.CylinderGeometry(1, 1, 1, 10, 1));
  const cone = res.own(new T.ConeGeometry(1, 1, 7));
  const colors = new Map<number, T.MeshLambertMaterial>();
  const tintedGeometry = new WeakMap<T.BufferGeometry, T.BufferGeometry>();
  const mat = (color: number) => {
    if (!colors.has(color)) colors.set(color, res.own(new T.MeshLambertMaterial({ color, flatShading: true })));
    return colors.get(color)!;
  };
  const mesh = (parent: T.Object3D, geo: T.BufferGeometry, material: T.Material, x: number, y: number, z: number, a = 1, b = 1, c = 1) => {
    const position = geo.getAttribute('position');
    let geometry = geo;
    if (material.vertexColors && position && !geo.hasAttribute('color')) {
      const cached = tintedGeometry.get(geo);
      if (cached) {
        geometry = cached;
      } else {
        geometry = res.own(geo.clone());
        geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3));
        tintedGeometry.set(geo, geometry);
      }
    }
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z); m.scale.set(a, b, c); parent.add(m); return m;
  };
  const block = (p: T.Object3D, color: number, x: number, y: number, z: number, w: number, h: number, d: number) => mesh(p, box, mat(color), x, y, z, w, h, d);
  const orb = (p: T.Object3D, color: number, x: number, y: number, z: number, rx: number, ry: number, rz: number) => mesh(p, rounded, mat(color), x, y, z, rx, ry, rz);
  const group = (parent: T.Object3D, x = 0, y = 0, z = 0) => {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g;
  };
  const shapes = new Map<string, T.BufferGeometry>();
  const coatings = new Map<SnowMatter, T.Texture>();
  const pigments = new Map<string, T.MeshLambertMaterial>();
  const snow = (parent: T.Object3D, form: SnowForm, matter: SnowMatter, color: number,
    variation: number, x: number, y: number, z: number, width: number, height: number, depth: number) => {
    const style = `${form}:${variation % 5}`;
    let geo = shapes.get(style);
    if (!geo) {
      geo = res.own(form === 'square' ? new T.BoxGeometry(1.68, 1.68, 1.68, 2, 2, 2) : new T.IcosahedronGeometry(1, 1));
      const positions = geo.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        const px = positions.getX(i), py = positions.getY(i), pz = positions.getZ(i);
        const lump = Math.sin(px * 5.39 + py * 3.1 - pz * 3.4 + variation * 5) * .051
          + Math.sin(pz * 5.88 - px * 2.45 + py * 2.7 + variation) * .066;
        const edge = form === 'square' ? .99 - .11 * Math.abs(px * py * pz) : 1 + lump;
        positions.setXYZ(i, px * edge + py * .065 + lump * .15, py * edge,
          pz * edge + (form === 'crooked' ? py * .21 : lump * .39));
      }
      positions.needsUpdate = true;
      geo.computeVertexNormals();
      shapes.set(style, geo);
    }
    let map = coatings.get(matter);
    if (!map) {
      map = res.own(snowSurface(matter));
      coatings.set(matter, map);
    }
    const key = `${matter}:${color}`;
    let material = pigments.get(key);
    if (!material) {
      material = res.own(new T.MeshLambertMaterial({ color, map, flatShading: true }));
      pigments.set(key, material);
    }
    return mesh(parent, geo, material, x, y, z, width, height, depth);
  };
  let gunParts: ReturnType<typeof makeGunParts> | undefined;
  const shotgunParts = () => gunParts ??= makeGunParts(res);
  return { box, ball, rounded, cylinder, cone, mat, mesh, block, orb, group, snow, shotgunParts };
}
export type Kit = ReturnType<typeof kit>;

export function makeDrinkitCup(res: Resources, k: Kit, sleeve: T.Texture) {
  const paper = res.own(new T.MeshLambertMaterial({ map: sleeve }));
  const body = res.own(new T.CylinderGeometry(.27, .193, .59, 24));
  const lid = res.own(new T.LatheGeometry([
    new T.Vector2(0, 0), new T.Vector2(.282, 0), new T.Vector2(.293, .013),
    new T.Vector2(.292, .041), new T.Vector2(.251, .059), new T.Vector2(.248, .105),
    new T.Vector2(.232, .121), new T.Vector2(0, .121),
  ], 24));
  return (parent: T.Object3D) => {
    const cup = k.group(parent);
    k.mesh(cup, body, paper, 0, .295, 0);
    k.mesh(cup, lid, k.mat(0xfcf5e7), 0, .574, 0);
    k.block(cup, 0x464452, 0, .697, -.198, .10, .009, .049);
    return cup;
  };
}

export function cheese(k: Kit, root: T.Object3D, index: number, x: number, y: number, z: number, size: number) {
  const ball = k.group(root, x, y, z);
  k.mesh(ball, k.ball, k.mat(CHEESE[index % CHEESE.length]!), 0, 0, 0, size, size * .93, size);
  const detail = [0xde762a, 0xb94769, 0x42a847, 0x735dce, 0x3497c0, 0xd88f2f][index % CHEESE.length]!;
  for (let i = 0; i < 4; i++) {
    const a = i * 1.8 + index * 1.3;
    k.mesh(ball, k.ball, k.mat(detail), Math.cos(a) * size * .65, (i % 2 ? -.40 : .46) * size, Math.sin(a) * size * .65,
      size * .23, size * .20, size * .26);
  }
  return ball;
}

function makeGunParts(res: Resources) {
  const m = (map: T.Texture) => res.own(new T.MeshLambertMaterial({ map: res.own(map), flatShading: true }));
  const wood = m(gunTexture(true)), steel = m(gunTexture(false));
  const bore = res.own(new T.CylinderGeometry(1, 1, 1, 12, 1, true));
  const ring = res.own(new T.RingGeometry(.70, 1, 12));
  const tunnel = res.own(new T.MeshBasicMaterial({ color: 0x10141a, side: T.DoubleSide }));
  const rim = res.own(new T.MeshBasicMaterial({ color: 0xc6c8b9, side: T.DoubleSide }));
  return { wood, steel, bore, ring, tunnel, rim };
}

export function makeGun(k: Kit, parent: T.Object3D) {
  const { wood, steel, bore, ring, tunnel, rim } = k.shotgunParts();
  const root = k.group(parent), action = k.group(root, 0, 0, -.015);
  root.name = 'omega-shotgun';
  function block(group: T.Group, material: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    return k.mesh(group, k.box, material, x, y, z, w, h, d);
  }
  for (const side of [-1, 1]) {
    const x = side * .108;
    k.mesh(action, bore, steel, x, .066, -.48, .103, .94, .103).rotation.x = Math.PI / 2;
    k.mesh(action, k.cylinder, steel, x, .067, -.076, .107, .27, .107).rotation.x = Math.PI / 2;
    k.mesh(action, ring, rim, x, .066, -.952, .104, .104, 1);
    k.mesh(action, bore, tunnel, x, .066, -.913, .074, .077, .074).rotation.x = Math.PI / 2;
    k.mesh(action, k.cylinder, tunnel, x, .066, -.882, .074, .008, .074).rotation.x = Math.PI / 2;
    k.mesh(root, ring, rim, x, .066, .119, .091, .091, 1);
    k.mesh(root, k.cylinder, tunnel, x, .066, .097, .067, .006, .067).rotation.x = Math.PI / 2;
    block(action, steel, x, .155, -.49, .051, .015, .81);
    k.block(action, 0xa9b3af, x + side * .033, .158, -.49, .014, .005, .79);
    k.block(action, 0x7e8c90, x + side * .094, .103, -.46, .012, .016, .79);
    k.block(root, 0x99928a, side * .217, .04, .175, .012, .06, .132);
    k.block(root, 0xd0954e, side * .214, .08, .129, .013, .024, .043);
  }
  k.block(action, 0x3d474d, 0, .128, -.52, .028, .062, .85);
  k.block(action, 0xeab96d, 0, .178, -.869, .025, .023, .031);
  block(action, wood, 0, -.065, -.38, .29, .12, .48);
  k.block(action, 0x4e3126, 0, -.126, -.38, .206, .011, .42);
  for (let i = 0; i < 5; i++) for (const side of [-1, 1]) {
    k.block(action, 0xb27449, side * .147, -.047, -.2 - i * .060, .009, .05, .012).rotation.x = -.23;
  }
  block(root, steel, 0, .015, .173, .42, .206, .265);
  block(root, wood, 0, -.043, .415, .246, .218, .356).rotation.x = -.22;
  block(root, wood, 0, -.145, .663, .223, .24, .415).rotation.x = -.23;
  k.block(root, 0x282c31, 0, -.192, .886, .226, .23, .046).rotation.x = -.23;
  for (const z of [.17, .36]) k.block(root, 0x47464a, 0, -.151, z, .112, .10, .032);
  k.block(root, 0x47464a, 0, -.201, .263, .11, .023, .198);
  k.block(root, 0xa2a8a1, 0, -.153, .25, .034, .072, .031).rotation.x = -.37;
  return { root, action };
}

function makeHeldShotgun(k: Kit, parent: T.Object3D, size: number) {
  const rig = k.group(parent);
  const { root, action } = makeGun(k, rig);
  root.rotation.y = Math.PI;
  root.scale.setScalar(size);
  const grips = [
    k.group(rig, -.13 * size, -.124 * size, .396 * size),
    k.group(rig, .15 * size, -.145 * size, -.27 * size),
  ] as const;
  grips.forEach((grip) => { grip.name = 'shotgun-grip'; });
  const flashes = [-.108, .108].map((x) =>
    k.orb(action, 0xffc46a, x, .065, -1.04, .128, .123, .19));
  return { rig, grips, flashes };
}

function glove(k: Kit, root: T.Group, side: number) {
  k.block(root, 0x342927, 0, -.04, .21, .188, .17, .38).rotation.x = .22;
  k.block(root, 0x865038, 0, .009, .20, .181, .116, .37).rotation.x = .22;
  k.block(root, 0xb8774e, -.043, .056, .153, .067, .034, .23).rotation.x = .22;
  k.block(root, 0x514037, 0, .032, .055, .178, .109, .092);
  k.block(root, 0x6c5944, 0, .035, -.027, .148, .094, .134);
  for (let i = 0; i < 4; i++) {
    k.block(root, i % 2 ? 0x8d7557 : 0xa88a63, -.052 + i * .034, .062, -.080 + i * .008, .029, .067, .079);
  }
  k.block(root, 0xab885d, side * .077, .093, -.014, .043, .061, .077).rotation.z = side * .3;
}

export function makeViewGun(res: Resources, k: Kit, scene: T.Scene) {
  const rig = k.group(scene);
  const { action } = makeGun(k, rig);
  const right = k.group(rig, .218, -.139, .20);
  const left = k.group(action, -.206, -.122, -.39);
  right.rotation.y = -.70;
  left.rotation.y = .54;
  glove(k, right, -1); glove(k, left, 1);
  const reloadHand = k.group(rig, -.42, -.29, .14);
  glove(k, reloadHand, 1);
  for (const side of [-1, 1]) cheese(k, reloadHand, side < 0 ? 0 : 2, side * .05, .12, -.10, .056);
  const flash = res.own(new T.SpriteMaterial({ map: res.own(flashTexture()), depthWrite: false, alphaTest: .12, toneMapped: false }));
  const smokeMap = res.own(powderTexture());
  const barrels = [-1, 1].map((side) => {
    const flare = new T.Sprite(flash);
    const smoke = new T.Sprite(res.own(new T.SpriteMaterial({ map: smokeMap, color: 0xccbca6, transparent: true, depthWrite: false })));
    flare.position.set(side * .11, .07, -.98);
    action.add(flare, smoke);
    return { side, flare, smoke };
  });
  const progress = (value: number, start: number, end: number) => {
    const n = Math.max(0, Math.min(1, (value - start) / (end - start)));
    return n * n * (3 - 2 * n);
  };
  return (run: Run, aspect: number, reducedMotion: boolean) => {
    rig.visible = run.armed && !run.rocketSelected && !run.grenadeSelected && !run.machineGun?.selected && !run.cardInspection;
    if (!rig.visible) return;
    const p = run.player, narrow = aspect < .84;
    const bob = reducedMotion ? 0 : p.moving;
    const age = run.firing ? FIRE_TIME - run.firing : Infinity;
    const ticks = Math.floor(age * 35);
    const recoil = Math.max(0, 1 - ticks / 6) ** 1.4;
    const load = run.reload ? LOAD_TIME - run.reload : 0;
    const open = run.reload ? progress(load, 0, .17) * (1 - progress(load, RELOAD_CLOSE - .04, .55)) : 0;
    const hand = progress(load, .12, RELOAD_FEED) * (1 - progress(load, RELOAD_FEED + .08, RELOAD_CLOSE));
    const i = run.inspect ? 1 - run.inspect / INSPECT_TIME : 1;
    const raise = 1 - progress(i, 0, .17);
    const sideOn = progress(i, .07, .32) * (1 - progress(i, .53, .75));
    const muzzleView = progress(i, .48, .70) * (1 - progress(i, .79, 1));
    const raised = sideOn + muzzleView * .75;
    rig.position.set(Math.sin(p.bob * .54) * .036 * bob - sideOn * .03 + muzzleView * .13 + open * .12,
      (narrow ? -.60 : -.54) + Math.abs(Math.sin(p.bob)) * .024 * bob + recoil * .12 + raised * .34 - raise * .28 - open * .09,
      -.91 + recoil * .30 - raised * (narrow ? .53 : .34));
    rig.rotation.set(-.022 + Math.sin(p.bob) * .013 * bob - recoil * .24 - (reducedMotion ? 0 : p.lean * .044) - raised * .12 - muzzleView * .12 + open * .10,
      sideOn * 1.24 - muzzleView * 1.29 + open * .26, -.03 - sideOn * .38 + muzzleView * .31 + p.strafe * .082 - open * .23);
    action.rotation.x = -open * .93;
    left.visible = open < .37;
    reloadHand.visible = hand > .08;
    reloadHand.position.set(-.43 + hand * .34, -.37 + hand * .32, .16 - hand * .075);
    reloadHand.rotation.z = -.34 + hand * .29;
    barrels.forEach(({ side, flare, smoke }) => {
      flare.visible = age < FLASH_TIME;
      flare.scale.setScalar(ticks < 2 ? .66 : .43);
      flare.material.rotation = ticks < 2 ? .2 : .68;
      smoke.visible = !reducedMotion && age > .025 && age < .28;
      if (smoke.visible) {
        smoke.position.set(side * (.11 + age * .22), .065 + age * .49, -.99 - age * .28);
        smoke.scale.setScalar(.15 + age * 1.28);
        smoke.material.opacity = .52 * (1 - age / .28);
      }
    });
  };
}

export function makeLauncher(res: Resources, k: Kit, scene: T.Object3D) {
  const rig = k.group(scene);
  const steel = 0x535258, graphite = 0x22262b, iron = 0x383c42, oxide = 0x8e372b;
  const tube = (color: number, z: number, radius: number, length: number) => {
    k.mesh(rig, k.cylinder, k.mat(color), 0, .1, z, radius, length, radius).rotation.x = Math.PI / 2;
  };
  tube(iron, -.31, .23, .95);
  tube(graphite, -.68, .253, .13);
  tube(oxide, -.56, .278, .21);
  tube(steel, -.77, .285, .14);
  tube(iron, .175, .27, .16);
  tube(oxide, .263, .242, .053);

  const rim = res.own(new T.RingGeometry(.192, .279, 10, 1));
  const muzzle = res.own(new T.CylinderGeometry(.193, .193, .17, 10, 1, true));
  const cowl = res.own(new T.CylinderGeometry(.28, .28, .16, 10, 1, true));
  const inside = res.own(new T.MeshLambertMaterial({ color: 0x181619, side: T.BackSide }));
  const edge = res.own(new T.MeshLambertMaterial({ color: 0x8a8683, side: T.DoubleSide }));
  k.mesh(rig, rim, edge, 0, .1, -.925);
  k.mesh(rig, cowl, k.mat(steel), 0, .1, -.847).rotation.x = Math.PI / 2;
  k.mesh(rig, muzzle, inside, 0, .1, -.84).rotation.x = Math.PI / 2;
  tube(0x1d1b1b, -.743, .192, .014);

  k.block(rig, graphite, 0, -.11, -.07, .42, .24, .69);
  k.block(rig, iron, 0, .31, -.25, .26, .099, .65);
  k.block(rig, graphite, 0, .372, -.57, .091, .065, .095);
  k.block(rig, 0xe9a64a, 0, .412, -.589, .042, .022, .028);
  k.block(rig, graphite, .02, -.23, .18, .20, .30, .20).rotation.x = -.3;
  for (const side of [-1, 1]) {
    const x = side * .222;
    k.block(rig, oxide, x, .125, -.16, .12, .26, .68);
    k.block(rig, graphite, side * .282, .126, -.21, .021, .126, .45);
    k.block(rig, steel, x, -.023, -.31, .063, .053, .59);
    for (const z of [-.369, -.259, -.149, -.039]) {
      k.block(rig, iron, side * .30, .13, z, .026, .111, .049).rotation.x = -.32;
    }
    for (const z of [-.52, .128]) {
      k.mesh(rig, k.cylinder, k.mat(0x9b9790), side * .285, .15, z, .034, .024, .034).rotation.z = Math.PI / 2;
    }
  }
  const indicator = res.own(new T.MeshBasicMaterial({ color: 0xffc15e }));
  k.mesh(rig, k.box, indicator, .152, .32, .085, .075, .021, .11);
  return { rig, indicator };
}

export function makeBombLauncher(k: Kit, parent: T.Object3D) {
  const rig = k.group(parent);
  const dark = k.mat(0x273446), steel = k.mat(0x536773), amber = k.mat(0xc87d36);
  k.mesh(rig, k.cylinder, dark, 0, .11, -.43, .19, .74, .19).rotation.x = Math.PI / 2;
  for (const z of [-.78, -.57]) k.mesh(rig, k.cylinder, amber, 0, .11, z, .218, .09, .218).rotation.x = Math.PI / 2;
  k.mesh(rig, k.cylinder, k.mat(0x151f2c), 0, .11, -.831, .155, .012, .155).rotation.x = Math.PI / 2;
  k.mesh(rig, k.cylinder, steel, 0, .13, .045, .30, .30, .30).rotation.x = Math.PI / 2;
  k.block(rig, 0x526067, 0, .12, .32, .27, .23, .41);
  k.block(rig, 0x36434b, 0, -.19, .25, .145, .29, .145).rotation.x = -.35;
  k.block(rig, 0xb36f3b, 0, -.08, -.34, .27, .10, .38);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    k.orb(rig, 0xc98b57, Math.cos(angle) * .23, .13 + Math.sin(angle) * .23, .205, .056, .056, .038);
  }
  k.block(rig, 0xd8b260, 0, .43, .048, .11, .047, .13);
  return rig;
}

export function makeMachineGun(k: Kit, parent: T.Object3D, firstPerson = false) {
  const rig = k.group(parent);
  const magazine = k.group(rig, .04, -.11, -.05);
  const iron = 0x25333b, steel = 0x697f88, rubber = 0x202428, copper = 0x9d703c;
  k.block(rig, iron, 0, .13, .02, .29, .24, .69);
  k.block(rig, steel, 0, .25, -.04, .20, .036, .58);
  k.block(rig, copper, 0, .095, .49, .24, .18, .31);
  k.block(rig, rubber, 0, .095, .66, .26, .21, .061);
  k.block(rig, rubber, 0, -.09, .25, .127, .23, .15).rotation.x = -.3;
  k.mesh(rig, k.cylinder, k.mat(iron), 0, .14, -.55, .108, .48, .108).rotation.x = Math.PI / 2;
  k.mesh(rig, k.cylinder, k.mat(steel), 0, .14, -.87, .059, .32, .059).rotation.x = Math.PI / 2;
  k.mesh(rig, k.cylinder, k.mat(iron), 0, .14, -1.02, .092, .15, .092).rotation.x = Math.PI / 2;
  k.mesh(rig, k.cylinder, k.mat(0x0f1416), 0, .14, -1.097, .058, .009, .058).rotation.x = Math.PI / 2;
  for (const z of [-.65, -.54, -.43]) {
    for (const side of [-1, 1]) k.block(rig, steel, side * .105, .144, z, .028, .05, .035);
  }
  k.block(rig, rubber, 0, .27, -.72, .035, .063, .041);
  k.block(magazine, iron, 0, -.13, 0, .27, .33, .29);
  k.block(magazine, copper, 0, -.30, 0, .295, .06, .31);
  for (const [i, color] of [0xff6497, 0x64eaff, 0xffdc59].entries()) {
    k.orb(magazine, color, .138, -.011 - i * .061, .115, .021, .024, .024);
  }
  if (firstPerson) {
    glove(k, k.group(rig, .125, -.18, .27), -1);
    glove(k, k.group(rig, -.11, -.115, -.43), 1);
  }
  return { rig, magazine };
}

export function makeViewLauncher(res: Resources, k: Kit, scene: T.Scene) {
  const { rig, indicator } = makeLauncher(res, k, scene);
  glove(k, k.group(rig, .12, -.18, .08), -1);
  glove(k, k.group(rig, -.15, -.17, -.41), 1);
  const flash = new T.Sprite(res.own(new T.SpriteMaterial({
    map: res.own(flashTexture()), depthWrite: false, alphaTest: .12, toneMapped: false,
  })));
  flash.position.set(0, .1, -.99);
  rig.add(flash);
  const smokeMap = res.own(rocketSmokeTexture());
  const smoke = Array.from({ length: 5 }, (_, i) => {
    const sprite = new T.Sprite(res.own(new T.SpriteMaterial({
      map: smokeMap, color: i < 2 ? 0xb9a296 : 0x8d898e, transparent: true, depthWrite: false,
    })));
    sprite.visible = false;
    scene.add(sprite);
    return sprite;
  });

  return (run: Run, aspect: number, reducedMotion: boolean) => {
    rig.visible = run.rocketSelected && !run.cardInspection;
    const age = ROCKET_COOLDOWN - run.rocketCooldown;
    if (rig.visible) {
      const p = run.player, bob = reducedMotion ? 0 : p.moving;
      const recoil = Math.max(0, 1 - age / .34) ** 2;
      const returnSpring = Math.sin(age * 27) * Math.max(0, 1 - age / .48) * .035;
      rig.position.set(.23 + Math.sin(p.bob * .54) * .035 * bob + recoil * .09,
        (aspect < .84 ? -.62 : -.57) + Math.abs(Math.sin(p.bob)) * .026 * bob + recoil * .17,
        -1.03 + recoil * .47 - returnSpring);
      rig.rotation.set(-.015 + recoil * (reducedMotion ? .18 : .35) - returnSpring, .074 + recoil * .075, -.085 + p.strafe * .06);
      flash.visible = age < FLASH_TIME;
      flash.scale.setScalar(age < .035 ? .92 : .66);
      flash.material.rotation = age * 10;
      indicator.color.setHex(run.rocketCooldown ? 0x8b4329 : 0xffc15e);
      rig.updateMatrixWorld(true);
    }
    smoke.forEach((sprite, i) => {
      const t = age - i * .023;
      sprite.visible = rig.visible && t > .025 && t < .63;
      if (!sprite.visible) return;
      const drift = t / .63;
      rig.localToWorld(sprite.position.set((i - 2) * drift * .15, .12 + drift * (.45 + i * .05), -.96 - drift * .54));
      sprite.scale.setScalar(.22 + drift * .73);
      sprite.material.rotation = i * .96 - drift;
      sprite.material.opacity = Math.sin(Math.PI * drift) * (.54 - i * .045);
    });
  };
}

export function makeMarketVisitor(k: Kit, scene: T.Scene, source: Enemy) {
  const root = k.group(scene);
  const diner = source.visitor !== 'shopper';
  const coffee = source.visitor === 'coffee';
  const skin = diner ? 0xb8784d : 0x645493;
  k.orb(root, diner ? 0x4c7450 : 0x7f4f8a, 0, .63, 0, .58, .57, .45);
  k.orb(root, skin, 0, 1.21, 0, .47, .38, .41);
  k.orb(root, 0x412d37, 0, 1.04, .38, .24, .072, .068);
  const shoes: T.Object3D[] = [];
  for (const side of [-1, 1]) {
    k.orb(root, skin, side * .29, 1.50, -.06, .12, diner ? .14 : .24, .125);
    k.orb(root, 0xf1edbe, side * .15, 1.25, .34, .107, .13, .072);
    k.orb(root, 0x282134, side * .145, 1.24, .397, .046, .068, .025);
    k.orb(root, skin, side * .40, .69, .09, .19, .14, .12);
    shoes.push(k.orb(root, 0x3d3549, side * .24, .18, .06, .149, .16, .25));
  }
  const purchase = k.group(root, .34, .76, .27);
  if (coffee) {
    k.mesh(purchase, k.cylinder, k.mat(0x418ec4), 0, .09, 0, .107, .20, .105);
    k.mesh(purchase, k.cylinder, k.mat(0xf6f1dc), 0, .201, 0, .118, .031, .118);
  } else if (diner) {
    k.block(purchase, 0xd18b45, 0, .08, 0, .22, .09, .18);
    k.block(purchase, 0x8cac57, 0, .14, 0, .235, .037, .18);
    k.block(purchase, 0xefc082, 0, .184, 0, .22, .061, .18);
  } else {
    k.block(purchase, 0xe4af71, 0, -.04, 0, .27, .35, .18);
    k.block(purchase, 0x6f4b32, 0, .15, 0, .15, .025, .024);
  }
  return (enemy: Enemy, player: { x: number; y: number }) => {
    root.visible = enemy.hp > 0 && Math.hypot(enemy.x - player.x, enemy.y - player.y) < 29;
    if (!root.visible) return;
    root.position.set(enemy.x, enemy.z, enemy.y);
    root.rotation.y = Math.PI / 2 - enemy.facing;
    purchase.rotation.x = diner ? -Math.max(0, Math.sin(enemy.gait * .8)) * .66 : Math.sin(enemy.gait) * .11;
    purchase.position.y = .76 + (diner ? Math.max(0, Math.sin(enemy.gait * .8)) * (coffee ? .39 : .25) : 0);
    if (!diner) shoes.forEach((shoe, i) => {
      const stride = Math.sin(enemy.gait * 6 + i * Math.PI);
      shoe.position.z = .06 + stride * .15;
      shoe.position.y = .18 + Math.max(0, stride) * .10;
    });
  };
}

const TOY_VISITOR_PALETTE = {
  drinkit: [0x30aeb1, 0xffc752], bakery: [0xe4a454, 0xb44756], confectionery: [0xd968a9, 0x7d43ae],
  books: [0x7966c9, 0xf3b754], eurospar: [0x66ac81, 0xf9aa53], grocery: [0x8db059, 0x268e8e],
  dumplings: [0xe38d75, 0x468f96], tobacco: [0x7086a0, 0xda8058],
} as const;

const TOY_CREAM = 0xffefcb;
const TOY_INK = 0x302442;

export function makeToyBody(k: Kit, toy: T.Group, shell: number, accent: number, busy = false) {
  const { radius, halfHeight } = TOY_VISITOR_BODY;
  const cream = TOY_CREAM, ink = TOY_INK;
  k.orb(toy, shell, 0, 0, 0, radius, halfHeight, radius);
  k.orb(toy, accent, 0, -.26, -.05, .43, .23, .42);
  k.orb(toy, ink, 0, .118, .424, .246, .22, .09);
  const white = k.orb(toy, cream, 0, .126, .479, .208, .172, .075);
  const eye = k.group(toy, 0, .13, .52);
  k.orb(eye, accent, 0, 0, 0, .117, .123, .052);
  k.orb(eye, ink, 0, 0, .034, .077, .081, .033);
  k.orb(eye, 0xffffff, -.03, .04, .061, .031, .03, .018);
  const mouth = k.group(toy, 0, -.175, .448);
  k.orb(mouth, ink, 0, 0, 0, .242, .10, .088);
  k.orb(mouth, 0xc36a82, 0, -.044, .054, .12, .042, .036);
  const jaw = busy ? k.orb(toy, accent, 0, -.252, .501, .203, .055, .061) : undefined;
  if (jaw) {
    for (const side of [-1, 1]) k.block(jaw, cream, side * .53, .70, .31, .23, .79, .37);
  }
  for (const side of [-1, 1]) {
    const horn = k.group(toy, side * .34, .335, -.075);
    horn.rotation.z = side * -.39;
    k.mesh(horn, k.cylinder, k.mat(accent), 0, 0, 0, .111, .078, .11);
    k.mesh(horn, k.cone, k.mat(cream), 0, .124, 0, .106, .20, .101);
    k.block(toy, cream, side * .104, -.129, .519, .069, .084, .047).rotation.z = side * .16;
    k.orb(toy, accent, side * .403, -.087, .246, .071, .055, .061);
    if (!busy) k.orb(toy, shell, side * .49, -.21, .044, .111, .088, .121).rotation.z = side * .29;
  }
  for (let i = 0; i < 3; i++) k.block(toy, cream, (i - 1) * .064, -.396, .218, .034, .037, .017);
  return { eye, white, mouth, jaw };
}

export function makeSysadmin(k: Kit, booth: T.Group, actors: T.Group, withCap?: true) {
  const { x: offset, y: depth } = SYSADMIN_SEAT;
  const root = k.group(actors, offset, 1.61, depth);
  root.name = 'sysadmin';
  const toy = k.group(root);
  toy.scale.setScalar(1.25);
  const [shell, accent] = withCap ? TOY_VISITOR_PALETTE.books : [0x5c82b6, 0xd9b66e];
  const { eye, white, mouth, jaw } = makeToyBody(k, toy, shell, accent, withCap);
  eye.name = 'sysadmin-eye';
  mouth.name = 'sysadmin-mouth';
  eye.position.z += .030;
  white.position.z += .025;
  if (withCap) {
    const cap = k.group(toy, 0, .44, -.045);
    cap.rotation.z = -.1;
    k.orb(cap, 0x354875, 0, .12, 0, .365, .224, .335);
    k.mesh(cap, k.cylinder, k.mat(0x47638f), 0, .055, 0, .365, .112, .335);
    k.orb(cap, 0xe9a8b6, 0, .355, 0, .080, .072, .077);
  }
  const glasses = k.group(toy, 0, .13, .64);
  for (const side of [-1, 1]) {
    k.block(glasses, 0x252638, 0, side * .188, 0, .65, .041, .041);
    k.block(glasses, 0x252638, side * .306, 0, 0, .043, .38, .041);
    k.block(glasses, 0x252638, side * .306, .036, -.11, .045, .040, .22);
    k.block(glasses, 0xcdf1ff, side * .238, .105, .027, .054, .021, .016).rotation.z = .68;
  }
  const laptopX = offset + .44;
  const hands = [-1, 1].map((side) => k.orb(actors, shell, laptopX + side * .24, 1.13, -.09, .125, .091, .12));
  k.block(booth, 0x394251, offset, .78, depth + .03, .81, .10, .66);
  k.block(booth, 0x4c5869, offset, 1.07, depth + .32, .78, .57, .09);
  k.block(booth, 0x343b4f, laptopX, 1.074, -.12, .91, .055, .49);
  for (const row of [-1, 0, 1]) {
    k.block(booth, 0x90adce, laptopX, 1.107, -.08 + row * .08, .66, .014, .032);
  }
  const lid = k.group(booth, laptopX, 1.09, -.34);
  lid.rotation.x = -.20;
  k.block(lid, 0x30374c, 0, .17, 0, .91, .34, .058);
  k.block(lid, 0x87a9c5, 0, .17, .032, .80, .24, .016);
  k.block(lid, 0xb4e3ec, 0, .17, -.034, .13, .073, .014);

  return (time: number, player: { x: number; y: number }, actor?: Enemy, reducedMotion = false) => {
    root.visible = actor === undefined || actor.hp > 0;
    hands.forEach((hand) => { hand.visible = root.visible; });
    if (!root.visible) return;
    const dx = player.x - booth.position.x - offset, dy = player.y - booth.position.z - depth;
    const attention = 1 - T.MathUtils.smoothstep(Math.hypot(dx, dy), 2.4, 9.0);
    const motion = reducedMotion ? .28 : 1;
    const bob = Math.sin(time * 2.6);
    const hurt = actor ? visitorHurt(actor) : 0;
    if (dx || dy) root.rotation.y = Math.atan2(dx, dy);
    root.position.y = (actor ? actor.z - booth.position.y + TOY_VISITOR_BODY.height : 1.61) + bob * .095 * motion;
    toy.scale.setScalar(actor ? BUSY_VISITOR_SCALE * visitorSquash(actor) : 1.25);
    toy.rotation.set(.15 * (1 - attention) + bob * .056 * motion, 0, motion * (.075 * Math.sin(time * 1.7) + hurt * .14 * Math.sin(time * 33)));
    const blinkPhase = Math.abs((time + 1.2) % 3.8 - 1.9);
    const blink = .14 + .86 * T.MathUtils.smoothstep(blinkPhase, .015, .105);
    eye.scale.y = blink;
    white.scale.y = .172 * blink;
    eye.position.x = Math.sin(time * 1.7) * .039;
    mouth.scale.y = .75 + .20 * attention + .17 * Math.sin(time * 3.3) * motion;
    if (jaw) jaw.position.y = -.179 - mouth.scale.y * .082;
    hands.forEach((hand, i) => {
      const typing = Math.sin(time * 9 + i * Math.PI);
      hand.position.y = 1.12 + (.10 + .045 * attention) * Math.max(0, typing) * motion;
      hand.position.z = -.09 + .08 * typing * motion;
    });
  };
}

type ToyVisitorPose = Pick<Enemy, 'x' | 'y' | 'z' | 'hp' | 'facing' | 'gait' | 'phase' | 'flash' | 'visitorWork' | 'visitorShop' | 'gardener'>
  & Partial<Pick<Enemy, 'color' | 'windup' | 'strike'>>;

export function makeToyVisitor(k: Kit, scene: T.Object3D, source: ToyVisitorPose, busy?: true, seated = false) {
  const root = k.group(scene);
  const toy = k.group(root, 0, TOY_VISITOR_BODY.height, 0);
  const shop = source.visitorShop ?? 'grocery';
  const infernal = source.color === 'infernal';
  const [shell, accent] = infernal ? [0x451323, 0xe23220] : source.gardener ? [0xd98b52, 0x984d38] : TOY_VISITOR_PALETTE[shop];
  const cream = TOY_CREAM, ink = TOY_INK;
  const articulated = busy || infernal;
  const { eye, white, mouth, jaw } = makeToyBody(k, toy, shell, accent, articulated);
  const shotgun = infernal ? makeHeldShotgun(k, toy, .57) : null;
  if (infernal) for (const side of [-1, 1]) {
    k.block(toy, 0x381521, side * .11, .248, .505, .25, .075, .12).rotation.z = side * .37;
  }

  const tears = busy && !infernal ? [-1, 1].flatMap((side) => [0, 1].map((drop) => {
    const mesh = k.orb(toy, 0x7de2ff, 0, 0, 0, .046, .075, .032);
    mesh.visible = false;
    return { mesh, side, drop };
  })) : [];
  const prop = k.group(toy, .23, -.41, .40);
  if (!busy) {
    k.orb(prop, shell, -.20, -.04, 0, .079, .091, .09);
    k.orb(prop, shell, .19, -.04, .006, .079, .091, .09);
  }
  let page: T.Group | undefined;
  let produce: T.Group | undefined;
  const shower: T.Mesh[] = [];
  if (infernal) prop.visible = false;
  else if (source.gardener) {
    k.mesh(toy, k.cylinder, k.mat(0xbb9c59), 0, .54, 0, .53, .063, .48).rotation.z = -.12;
    k.orb(toy, 0xd7b678, 0, .62, -.02, .38, .20, .33);
    k.mesh(toy, k.cylinder, k.mat(0x567844), 0, .61, -.015, .362, .056, .325);
    k.orb(prop, 0x378f89, 0, -.02, .012, .15, .12, .16);
    k.block(prop, 0xa2c582, 0, .082, -.027, .11, .047, .084);
    k.block(prop, 0x378f89, 0, .053, .177, .072, .065, .26).rotation.x = -.52;
    k.mesh(prop, k.cylinder, k.mat(0x85ced8), 0, .112, .299, .071, .055, .071).rotation.x = Math.PI / 2;
    for (let i = 0; i < 7; i++) shower.push(k.orb(toy, 0x81dffa, 0, 0, 0, .016, .038, .016));
  } else switch (shop) {
    case 'drinkit':
      k.mesh(prop, k.cylinder, k.mat(0x207483), 0, 0, 0, .112, .246, .112);
      k.mesh(prop, k.cylinder, k.mat(cream), 0, .118, 0, .119, .04, .119);
      k.block(prop, 0xffc752, -.063, .183, .022, .025, .142, .023).rotation.z = -.26;
      break;
    case 'books':
      k.block(prop, 0x38477b, 0, 0, .009, .39, .061, .247);
      k.block(prop, cream, 0, .041, 0, .36, .04, .223);
      page = k.group(prop, 0, .064, 0);
      k.block(page, 0xfff9db, -.087, .006, 0, .17, .013, .216);
      for (let i = -1; i <= 1; i++) k.block(page, 0x8f87aa, -.091, .014, i * .046, .105, .004, .011);
      break;
    case 'bakery':
      k.orb(prop, 0xbf733b, 0, .013, 0, .221, .103, .091).rotation.z = -.25;
      for (let i = -1; i <= 1; i++) k.block(prop, 0xf9c885, i * .095, .097 - i * .024, 0, .067, .015, .096).rotation.y = .36;
      break;
    case 'confectionery':
      k.mesh(prop, k.cylinder, k.mat(0xba6558), 0, -.018, 0, .133, .116, .135);
      k.orb(prop, 0xffb7d5, 0, .06, 0, .128, .082, .128);
      k.orb(prop, 0xec5267, .019, .137, .019, .036, .037, .036);
      break;
    case 'dumplings':
      k.orb(prop, 0x567996, 0, -.032, 0, .178, .078, .143);
      for (const side of [-1, 1]) k.orb(prop, cream, side * .074, .008, -.019, .066, .059, .082);
      k.block(prop, 0x9d694c, .131, .106, .008, .041, .203, .041).rotation.z = -.53;
      break;
    case 'eurospar':
    case 'grocery':
      k.block(prop, 0x629a55, 0, -.045, 0, .38, .167, .244);
      k.block(prop, ink, 0, .049, -.11, .33, .035, .031);
      k.orb(prop, 0xf07556, -.104, .056, .025, .081, .083, .079);
      k.orb(prop, 0xf2b449, .083, .061, -.023, .079, .08, .078);
      if (busy) {
        produce = k.group(toy);
        k.orb(produce, 0xf07556, 0, 0, 0, .097, .087, .09);
        k.block(produce, 0x574939, .008, .091, 0, .019, .042, .018);
        k.orb(produce, 0x84a752, .049, .106, 0, .047, .013, .023).rotation.z = .35;
      }
      break;
    case 'tobacco':
      k.block(prop, 0xbf865f, 0, -.007, 0, .27, .21, .174);
      k.block(prop, cream, 0, .016, .091, .095, .063, .009);
      break;
  }
  const tasting = shop === 'drinkit' || shop === 'bakery' || shop === 'confectionery' || shop === 'dumplings';
  const stacking = Boolean(produce) || shop === 'bakery' || shop === 'confectionery';
  const arms = articulated ? [-1, 1].map((side) => {
    const shoulder = new T.Vector3(side * .43, -.15, .12);
    const elbow = new T.Vector3();
    const palm = k.group(toy);
    k.orb(palm, shell, 0, 0, 0, .061, .041, .066);
    for (let j = -1; j <= 1; j++) k.orb(palm, accent, j * .035, .012, .057, .013, .022, .044);
    const upper = k.mesh(toy, k.cylinder, k.mat(shell), 0, 0, 0, .027, 1, .027);
    const lower = k.mesh(toy, k.cylinder, k.mat(accent), 0, 0, 0, .021, 1, .021);
    return { side, shoulder, elbow, palm, upper, lower };
  }) : [];
  const up = new T.Vector3(0, 1, 0), direction = new T.Vector3(), surface = new T.Vector3();
  const carried = new T.Vector3(), reaching = new T.Vector3();
  const poseLimb = (limb: T.Mesh, a: T.Vector3, b: T.Vector3) => {
    direction.subVectors(b, a);
    limb.position.copy(a).lerp(b, .5);
    limb.scale.y = direction.length();
    limb.quaternion.setFromUnitVectors(up, direction.normalize());
  };
  const greetingOffset = source.phase * 1.7;
  const greetingPeriod = 5.7 + source.phase * .29;
  const greetingIndex = Math.floor(source.phase * 17);
  return (enemy: ToyVisitorPose, player: { x: number; y: number }) => {
    const dx = player.x - enemy.x, dy = player.y - enemy.y;
    const distance = Math.hypot(dx, dy);
    root.visible = enemy.hp > 0 && distance < 29;
    if (!root.visible) return;
    root.position.set(enemy.x, enemy.z + (seated ? .11 : 0), enemy.y);
    const { gait, phase, visitorWork } = enemy;
    const hurt = visitorHurt(enemy);
    const crying = !infernal && hurt > 0;
    const near = 1 - T.MathUtils.smoothstep(distance, 2.4, 6.4);
    const time = gait + greetingOffset;
    const beat = time % greetingPeriod;
    const greeting = infernal || crying ? 0 : near * T.MathUtils.smoothstep(beat, .05, .45) * (1 - T.MathUtils.smoothstep(beat, 1.45, 2.1));
    const gesture = (Math.floor(time / greetingPeriod) + greetingIndex) % 3;
    const waveHand = gesture === 0 ? greeting : 0;
    const nod = gesture === 1 ? greeting : 0;
    const tilt = gesture === 2 ? greeting : 0;
    const turn = Math.atan2(dy, dx) - enemy.facing;
    const look = source.gardener ? near * .22 : near * .72 + .28 * greeting;
    root.rotation.y = Math.PI / 2 - enemy.facing - Math.atan2(Math.sin(turn), Math.cos(turn)) * look;

    if (!articulated) {
      toy.rotation.z = .085 * Math.sin(gait * .96) + .22 * tilt;
      toy.rotation.x = -.20 * nod * Math.sin(beat * 7);
      eye.position.x = Math.sin(gait) * .047;
      eye.scale.y = Math.cos(gait * 1.23) > .992 ? .18 : 1;
      const lift = Math.max(0, Math.sin(gait * .86)) ** 2;
      prop.position.set(.23 - (tasting ? .11 * lift : 0), -.41 + (tasting ? .23 : .058) * lift, .40 + (tasting ? .05 * lift : 0));
      prop.rotation.set(tasting ? -.37 * lift : .14 * Math.sin(enemy.gait), 0, tasting ? .24 * lift : -.1);
      if (page) page.rotation.z = -lift * Math.PI * .92;
      return;
    }

    const working = !infernal && !crying && !seated && visitorAtWork(gait);
    toy.scale.setScalar((busy ? BUSY_VISITOR_SCALE : 1) * visitorSquash(enemy));
    for (const { mesh, side, drop } of tears) {
      mesh.visible = crying;
      if (!crying) continue;
      const fall = ((VISITOR_HURT_TIME - enemy.flash) * 2.8 + drop * .5 + (side + 1) * .08) % 1;
      mesh.position.set(side * (.14 + fall * .15), .10 - fall * .72, .575 + fall * .06);
      mesh.scale.x = .035 + fall * .036;
    }
    const wave = gait * (3.4 + phase * .36) + phase + .34 * Math.sin(gait * 1.7 + phase);
    const pulse = (1 - Math.cos(wave)) * .5;
    const workingPose = working && visitorWork;
    const lean = working ? .05 : .19;
    toy.rotation.set(-lean * Math.sin(wave * .86) - hurt * .14 - .23 * nod * Math.sin(beat * 7), 0,
      lean * Math.sin(wave * .69) + Math.sin(enemy.flash * 74) * .10 * hurt + .26 * tilt);

    const blink = Math.max(.11, Math.min(1, (1 - Math.cos(gait * 2.45 + phase)) * 14));
    eye.position.x = Math.sin(wave * .55) * .075;
    eye.position.y = .13 + Math.cos(wave * .68) * .045 - (working ? .025 : 0);
    eye.scale.y = blink * (1 - .75 * hurt);
    white.scale.y = .172 * eye.scale.y;
    const opening = working && tasting ? .51 + .91 * pulse : .53 + .77 * (1 + Math.sin(wave * 1.7)) * .5;
    mouth.scale.x = 1 - .37 * hurt;
    mouth.scale.y = infernal ? enemy.windup ? 1.85 : .83 : crying ? 1.03 + .33 * Math.sin(enemy.flash * 41) : opening;
    jaw!.position.y = -.179 - mouth.scale.y * .082;

    if (shotgun) {
      const recoil = (enemy.strike ?? 0) / .22;
      shotgun.rig.position.set(.13, -.28, .63 - recoil * .088);
      shotgun.rig.rotation.set(enemy.windup ? -.18 : -.06 - recoil * .24, -.09, -.12);
      shotgun.rig.updateMatrix();
      shotgun.flashes.forEach((flash) => { flash.visible = recoil > .6; });
      for (const [i, { shoulder, elbow, palm, upper, lower, side }] of arms.entries()) {
        palm.position.copy(shotgun.grips[i]!.position).applyMatrix4(shotgun.rig.matrix);
        palm.quaternion.copy(shotgun.rig.quaternion);
        elbow.copy(shoulder).lerp(palm.position, .45);
        elbow.x += side * .14;
        elbow.y -= .14;
        poseLimb(upper, shoulder, elbow);
        poseLimb(lower, elbow, palm.position);
      }
      return;
    }

    carried.set(.02, -.36, .51);
    if (workingPose) {
      const { x, y, z } = workingPose.target;
      toy.worldToLocal(surface.set(x, z, y)).lerp(carried, look);
    } else {
      surface.copy(carried);
    }
    const reach = workingPose ? Math.min(1, pulse * 1.24) * (1 - .8 * greeting) : 0;
    if (tasting && !stacking) {
      prop.position.copy(surface).lerp(carried.set(.025, -.23, .56), reach);
      prop.position.y += .10 * Math.sin(Math.PI * reach);
      prop.rotation.set(-reach * .54, 0, reach * .14);
    } else if (produce) {
      prop.position.set(-.31, -.38 + (working ? 0 : .055 * Math.sin(wave)), .42);
      prop.rotation.set(.08, 0, -.14);
      produce.position.copy(reaching.set(.16, -.29, .45).lerp(surface, reach));
      if (workingPose) produce.position.y += .14 * Math.sin(Math.PI * reach);
      produce.rotation.y = wave * .19;
    } else if (source.gardener) {
      prop.position.copy(carried).lerp(surface, reach * .74);
      prop.rotation.set(.60 * reach, 0, 0);
      prop.updateMatrix();
      for (let i = 0; i < shower.length; i++) {
        const drop = shower[i]!, t = (gait * 2.4 + i / shower.length) % 1;
        drop.visible = working && reach > .38;
        drop.position.set((i % 3 - 1) * .045, .12, .30).applyMatrix4(prop.matrix);
        drop.position.y -= t * t * .46;
        drop.position.z += t * .29;
      }
    } else {
      prop.position.copy(carried).lerp(surface, reach * (page ? .76 : 1));
      prop.position.y += .13 * Math.sin(Math.PI * reach);
      prop.rotation.set(page ? .37 - .23 * reach : .10 * Math.sin(wave), 0, page ? 0 : .15 * (1 - reach));
    }
    if (page) page.rotation.z = -(pulse ** 2) * Math.PI * .92;

    for (const { side, shoulder, elbow, palm, upper, lower } of arms) {
      const held = side === 1 && produce ? produce : prop;
      palm.position.copy(held.position);
      palm.position.x += side === 1 && produce ? .085 : side * (page ? .16 : .085);
      palm.position.y -= .044;
      if (!working && side < 0 && !produce) {
        palm.position.set(-.53, -.22 + .18 * Math.sin(wave), .15 + .12 * Math.cos(wave));
      }
      if (side < 0 && waveHand > 0) {
        palm.position.lerp(reaching.set(-.57 + .09 * Math.sin(beat * 18), .13, .35), waveHand);
      }
      if (crying) palm.position.lerp(reaching.set(side * .31, -.12, .48), hurt);
      palm.rotation.set(.14 + .26 * Math.sin(wave), side * .17, side * .25);
      elbow.copy(shoulder).lerp(palm.position, .47);
      elbow.x += side * .12;
      elbow.y -= .11 + .045 * Math.cos(wave + side);
      poseLimb(upper, shoulder, elbow);
      poseLimb(lower, elbow, palm.position);
    }
  };
}

export function makeSnowHat(k: Kit, root: T.Group, style: SnowHat, scarf: number, frost: number) {
  if (style === 'top') {
    k.orb(root, 0x333e4b, 0, .013, 0, .267, .034, .252);
    k.orb(root, 0x424e60, .008, .076, -.006, .174, .111, .162);
    k.mesh(root, k.cylinder, k.mat(scarf), .008, .056, -.006, .176, .034, .163);
  } else {
    k.orb(root, scarf, -.018, .031, 0, .228, .120, .222);
    k.orb(root, frost, -.096, .138, -.02, .057, .059, .060);
  }
}

function makeKamikaze(k: Kit, scene: T.Scene, source: Enemy) {
  const root = k.group(scene);
  root.name = 'headless-snowman';
  root.scale.setScalar(source.size);
  const body = k.group(root);
  const snow = SNOW_LOOK[source.color];
  const scarf = source.color === 'infernal' ? 0xc4221e : SCARVES.kamikaze;
  const formSeed = Math.floor(source.phase * 17);
  k.snow(body, source.form, source.material, snow.body, formSeed, 0, .38, 0, .43, .37, .39);
  k.snow(body, source.form, source.material, snow.body, formSeed + 1, 0, .87, .015, .35, .29, .32);
  k.mesh(body, k.cylinder, k.mat(scarf), 0, 1.075, .016, .265, .13, .258);
  k.mesh(body, k.cylinder, k.mat(0x456071), 0, 1.146, .016, .199, .015, .184);
  k.block(body, scarf, .16, .922, .26, .12, .29, .064).rotation.z = -.26;
  for (const y of [.40, .78]) k.orb(body, snow.face, -.022, y, .347, .045, .045, .035);

  if (source.color === 'infernal') for (const side of [-1, 1]) {
    k.mesh(body, k.cone, k.mat(0xc72020), side * .30, 1.19, 0, .14, .34, .135).rotation.z = -side * .48;
  }
  const sparks = k.mat(0xff714b);
  const arms = [-1, 1].map((side) => {
    const arm = k.group(body, side * .29, .89, .04);
    k.block(arm, 0x72594d, side * .145, .007, .005, .33, .09, .09).rotation.z = side * -.18;
    k.block(arm, 0x614738, side * .28, .016, .156, .083, .081, .31);
    const hand = k.group(arm, side * .28, .031, .305);
    k.orb(hand, 0x567084, 0, 0, 0, .126, .11, .13);
    const grenade = k.group(hand, 0, .097, .058);
    grenade.name = 'kamikaze-grenade';
    const shell = k.orb(grenade, 0x3f4c57, 0, .06, .021, .257, .257, .257);
    shell.name = 'kamikaze-grenade-shell';
    k.mesh(grenade, k.cylinder, k.mat(0xe4aa51), 0, .06, .021, .261, .049, .261);
    k.block(grenade, 0x293d49, 0, .311, .021, .13, .080, .13);
    const light = k.mesh(grenade, k.ball, sparks, 0, .363, .021, .055, .055, .055);
    return { arm, light };
  });
  const feet = [-1, 1].map((side) => k.block(body, 0x45535d, side * .19, .073, .16, .21, .134, .31));
  return (enemy: Enemy, player: Run['player'], show: boolean) => {
    root.visible = show && enemy.hp > 0 && Math.hypot(enemy.x - player.x, enemy.y - player.y) < 38;
    if (!root.visible) return;
    const charge = enemy.charging ? 1 : 0;
    const warning = enemy.windup > 0;
    const swing = Math.sin(enemy.gait);
    root.position.set(enemy.x, enemy.z + Math.abs(swing) * .072 * charge, enemy.y);
    root.rotation.y = Math.PI / 2 - enemy.facing;
    root.rotation.z = enemy.pitTilt ?? swing * .11 * charge;
    body.rotation.x = charge * (.27 + Math.abs(swing) * .07);
    arms.forEach(({ arm, light }, i) => {
      arm.rotation.x = warning ? -.74 + enemy.windup * .62 : charge * (-.60 + swing * (i ? -.33 : .33));
      light.scale.setScalar(warning ? .055 + .016 * Math.sin(enemy.windup * 21 - i)
        : charge ? .054 + .011 * Math.abs(swing) : .042);
    });
    feet.forEach((foot, i) => { foot.position.z = .16 + charge * swing * (i ? .21 : -.21); });
  };
}

function makeSnowmanFace(k: Kit, head: T.Object3D, face: number, infernal: boolean, muted: (paint: number) => number) {
  const expressions = [-1, 1].map((side) => {
    const eye = k.group(head, side * .093, 1.417, .299);
    k.block(eye, muted(infernal ? 0xd63023 : 0xf6fffb), 0, 0, -.006, .128, .096, .052);
    const pupil = k.group(eye, -side * .006, -.003, .026);
    pupil.name = 'snowman-pupil';
    k.block(pupil, face, 0, 0, 0, .062, .069, .030);
    const brow = k.block(head, muted(0x303544), side * .101, 1.483, .307, .145, .032, .043);
    brow.name = 'snowman-brow';
    return { side, eye, pupil, brow };
  });
  k.mesh(head, k.cone, k.mat(muted(0xf27a29)), 0, 1.344, .375, .067, .24, .067).rotation.x = Math.PI / 2;
  const smile = Array.from({ length: 5 }, (_, i) =>
    k.block(head, face, (i - 2) * .043, 1.261, .308 - Math.abs(i - 2) * .008, .034, .028, .028));
  const mouth = k.group(head, 0, 1.257, .302);
  mouth.name = 'snowman-open-mouth';
  k.orb(mouth, face, 0, -.005, 0, .121, .061, .034);
  const teeth = k.block(mouth, muted(0xe7ede7), 0, .018, .029, .153, .022, .017);
  return (e: Enemy, alerted = e.awake) => {
    const hurt = Math.min(e.stagger / .28, 1);
    const attacking = hurt === 0 && (e.windup > 0 || e.strike > 0);
    const alert = alerted && !attacking && hurt === 0;
    for (const { side, eye, pupil, brow } of expressions) {
      eye.scale.y = hurt > 0 ? 1 - .75 * hurt : attacking ? .64 : alert ? 1.23 : .95;
      pupil.scale.set(attacking ? .70 : 1, alert ? .82 : 1, 1);
      brow.position.y = hurt > 0 ? 1.469 : attacking ? 1.478 : alert ? 1.511 : 1.489;
      brow.rotation.z = side * (hurt > 0 ? -.67 : attacking ? .61 : alert ? -.17 : .16);
    }
    mouth.visible = attacking || alert || hurt > 0;
    mouth.scale.set(attacking ? 1.13 : alert ? .55 : .74, attacking ? 1.05 + e.strike : alert ? .83 : .29, 1);
    teeth.visible = attacking;
    smile.forEach((stone, i) => {
      stone.visible = !mouth.visible;
      stone.position.y = 1.257 + Math.abs(i - 2) * .013;
    });
  };
}

function makeSplitterArms(k: Kit, section: T.Group, radius: number) {
  const arms = k.group(section);
  arms.name = 'splitter-arms';
  arms.scale.setScalar(radius);
  const { rig: gun, grips, flashes } = makeHeldShotgun(k, arms, .92);
  gun.name = 'splitter-shotgun';
  const limbs = [-1, 1].map((side, i) => {
    const shoulder = new T.Vector3(side * .81, -.17, .24);
    const elbow = new T.Vector3(side * 1.12, -.46, side > 0 ? .50 : .74);
    const grip = grips[i]!;
    const upper = k.mesh(arms, k.cylinder, k.mat(0x724935), 0, 0, 0, .048, 0, .048);
    const forearm = k.mesh(arms, k.cylinder, k.mat(0x966347), 0, 0, 0, .038, 0, .038);
    upper.name = 'splitter-upper-arm';
    const hand = k.group(arms);
    hand.name = 'splitter-hand';
    k.orb(hand, 0x81543d, side * .049, -.028, 0, .102, .092, .073);
    for (const z of [-.049, .040]) {
      k.block(hand, 0x9e6d50, 0, .014, z, .148, .049, .045).rotation.z = side * -.40;
    }
    return { shoulder, elbow, grip, upper, forearm, hand };
  });
  const up = new T.Vector3(0, 1, 0);
  const direction = new T.Vector3(), elbowTip = new T.Vector3(), wrist = new T.Vector3();
  const poseLimb = (limb: T.Object3D, from: T.Vector3, to: T.Vector3) => {
    const length = direction.subVectors(to, from).length();
    limb.visible = length > .001;
    if (!limb.visible) return;
    limb.scale.y = length;
    limb.position.copy(from).lerp(to, .5);
    limb.quaternion.setFromUnitVectors(up, direction.divideScalar(length));
  };
  return (e: Enemy, progress: number) => {
    arms.visible = e.splitPart !== undefined && progress > 0;
    if (!arms.visible) return;
    const recoil = e.strike / .22;
    gun.rotation.x = e.windup ? -.22 : -.04 - recoil * .25;
    gun.position.set(.08, -.32, 1.07 - recoil * .16);
    gun.updateMatrix();
    gun.visible = progress === 1;
    flashes.forEach((flash) => { flash.visible = e.flash > .094; });
    const extension = progress * progress * (3 - 2 * progress);
    for (const { shoulder, elbow, grip, upper, forearm, hand } of limbs) {
      elbowTip.copy(shoulder).lerp(elbow, Math.min(1, extension / .48));
      const reach = Math.max(0, (extension - .48) / .52);
      wrist.copy(elbowTip).lerp(direction.copy(grip.position).applyMatrix4(gun.matrix), reach);
      poseLimb(upper, shoulder, elbowTip);
      poseLimb(forearm, elbowTip, wrist);
      hand.visible = extension > .48;
      hand.position.copy(wrist);
      hand.quaternion.copy(gun.quaternion);
    }
  };
}

function makeSplittingSnowman(k: Kit, scene: T.Scene, source: Enemy) {
  const root = k.group(scene);
  root.name = 'three-section-snowman';
  const skin = SNOW_LOOK[source.color];
  const head = SNOW_SECTIONS.head;
  const balls = SPLITTER_SECTIONS.map(({ radius, center, part }) => {
    const ball = k.group(root);
    ball.name = `splitter-section-${part}`;
    const shell = k.group(ball);
    k.snow(shell, 'lumpy', source.material, skin.body, part + Math.floor(source.phase * 9), 0, 0, 0, radius, radius * .96, radius * .90);
    const face = k.group(shell);
    face.scale.set(radius / head.rx, radius * .96 / head.ry, radius * .90 / head.rz);
    face.position.set(0, -head.center * face.scale.y, -.042 * face.scale.z);
    const poseFace = makeSnowmanFace(k, face, skin.face, source.color === 'infernal', (paint) => paint);
    return { part, ball, shell, poseFace, poseArms: makeSplitterArms(k, ball, radius), radius, center };
  });
  return (e: Enemy, player: Run['player'], show: boolean) => {
    root.visible = show && e.hp > 0 && Math.hypot(e.x - player.x, e.y - player.y) < 38;
    if (!root.visible) return;
    root.position.set(e.x, e.z, e.y);
    root.rotation.y = Math.PI / 2 - e.facing;
    const split = e.splitPart !== undefined;
    const progress = e.splitMotion?.at ?? 1;
    for (const { part, ball, shell, poseFace, poseArms, radius, center } of balls) {
      ball.visible = split ? e.splitPart === part : !e.lostSplitParts?.includes(part);
      if (!ball.visible) continue;
      ball.position.y = split ? splitBallHeight(e, radius) : center;
      if (split) {
        const tumble = e.splitMotion?.falling ? -Math.sin(Math.PI * progress) * .72 : Math.min(1, progress / .70) * -2 * Math.PI;
        shell.rotation.x = tumble + Math.sin(e.gait) * .075;
      } else {
        shell.rotation.x = e.splitAt !== undefined ? Math.sin(e.gait * 18 + part) * .095 : 0;
      }
      poseFace(e, e.awake || e.splitAt !== undefined);
      poseArms(e, progress);
    }
  };
}

export function makeSnowman(k: Kit, scene: T.Scene, source: Enemy) {
  if (source.splitter) return makeSplittingSnowman(k, scene, source);
  if (source.kind === 'kamikaze') return makeKamikaze(k, scene, source);
  const root = k.group(scene), body = k.group(root);
  const base = k.group(body), torso = k.group(body), head = k.group(body);
  const { kind, size, color, outfit } = source;
  const infernal = color === 'infernal';
  const scarf = infernal ? 0xb81d17 : SCARVES[kind];
  const look = SNOW_LOOK[color];
  const muted = (paint: number) => source.ambush && !infernal ? new T.Color(paint).multiplyScalar(.28).getHex() : paint;
  const snow = muted(look.body), shadow = muted(look.shadow), face = muted(look.face);
  root.scale.setScalar(size);
  const formSeed = Math.floor(source.phase * 19);
  const skew = Math.sin(source.phase * 3.28);
  const offset = source.form === 'crooked' ? .055 : .027;
  const lower = SNOW_SECTIONS.base, middle = SNOW_SECTIONS.torso, upper = SNOW_SECTIONS.head;
  const basePaint = new T.Color(snow).lerp(new T.Color(shadow), .28).getHex();
  k.snow(base, source.form, source.material, basePaint, formSeed, 0, lower.center, 0,
    lower.rx, lower.ry, lower.rz).rotation.y = source.phase * .89;
  // The joints sit well inside the silhouette of the three separate balls.
  k.orb(base, shadow, 0, .63, 0, .207, .066, .183);
  k.snow(torso, source.form, source.material, snow, formSeed + 2, skew * offset, middle.center, -.011,
    middle.rx, middle.ry, middle.rz).rotation.y = source.phase * .5;
  k.snow(head, snowHeadForm(source.form), source.material, snow, formSeed + 3, 0, upper.center, .042,
    upper.rx, upper.ry, upper.rz).rotation.y = source.phase * .6;

  if (infernal) for (const side of [-1, 1]) {
    const horn = k.group(head, side * .222, 1.584, .035);
    horn.name = 'infernal-horn';
    horn.rotation.z = -side * .42;
    k.mesh(horn, k.cone, k.mat(0x651013), 0, .12, 0, .143, .34, .131);
    k.mesh(horn, k.cone, k.mat(0xeb3824), side * .038, .273, -.006, .072, .165, .076).rotation.z = -side * .28;
  }
  k.orb(base, face, .014, .345, .398, .043, .043, .028);
  const poseFace = makeSnowmanFace(k, head, face, infernal, muted);
  for (const y of [.788, .932]) k.orb(torso, face, .014, y, .322, .041, .043, .027);
  k.mesh(torso, k.cylinder, k.mat(scarf), 0, 1.115, .011, .236, .115, .228);
  k.block(torso, scarf, .154, 1.006, .208, .118, .211, .052).rotation.z = -.27;

  const coat = muted(infernal ? 0x6a1418 : outfit === 'parka' ? (color === 'black' ? 0x674956 : 0x315365) : 0x865051);
  if (outfit !== 'scarf') {
    k.orb(torso, coat, 0, .862, .007, .343, .233, .331);
    k.block(torso, 0xbfa788, .015, .83, .351, .024, .31, .023);
    for (const side of [-1, 1]) {
      k.block(torso, scarf, side * .169, .92, .286, .224, .069, .061).rotation.z = side * -.28;
      k.block(torso, 0x221e29, side * .146, .76, .301, .115, .11, .051).rotation.z = side * -.21;
    }
  }
  if (kind === 'rush') {
    k.block(head, 0xe3aa35, 0, 1.495, .268, .46, .07, .065);
    k.block(head, 0xc25a23, .24, 1.45, -.042, .077, .092, .21).rotation.z = -.28;
    k.block(head, 0xe3aa35, .287, 1.41, -.19, .054, .053, .31).rotation.y = -.45;
  } else if (kind === 'heavy') {
    for (const side of [-1, 1]) {
      k.snow(torso, 'crooked', 'ice', shadow, formSeed + side + 5, side * .32, .94, -.044, .22, .20, .26);
      k.mesh(torso, k.cone, k.mat(0xa4c8de), side * .38, 1.115, -.055, .091, .24, .08).rotation.z = side * -.45;
      k.block(base, face, side * .277, .30, .325, .099, .081, .045).rotation.z = side * .42;
    }
  } else if (kind === 'gunner') {
    for (const side of [-1, 1]) {
      k.block(torso, muted(0xa08358), side * .215, .89, .327, .083, .35, .034).rotation.z = -side * .19;
      k.block(torso, muted(0xb8a26c), side * .213, .725, .35, .123, .09, .045);
    }
    k.block(torso, muted(0xe8c35d), -.239, .972, .34, .107, .048, .027);
  } else if (kind === 'rocketeer') {
    k.block(head, 0xd59649, 0, 1.505, .24, .45, .061, .12);
    for (const side of [-1, 1]) k.block(torso, 0xe89939, side * .17, .87, .33, .072, .29, .080).rotation.z = side * -.31;
  } else if (kind === 'crawler') {
    for (const side of [-1, 1]) k.snow(base, 'square', 'ice', shadow, formSeed + 1,
      side * .22, .43, -.246, .24, .19, .21).rotation.z = side * .29;
  }
  const hat = k.group(head, 0, 1.56, .025);
  hat.name = 'snowman-hat';
  hat.rotation.z = skew * .16;
  if (source.hat) makeSnowHat(k, hat, source.hat, scarf, shadow);

  const clamber = k.group(head);
  const fingers = [-1, 1].map((side) => {
    const grip = k.group(clamber, side * .19, 1.24, .012);
    k.block(grip, 0x645041, side * .155, -.018, .051, .36, .075, .074).rotation.z = side * -.30;
    for (const j of [-1, 1]) {
      k.block(grip, 0x8e674c, side * (.29 + j * .025), -.031 + j * .041, .098, .13, .039, .039).rotation.z = side * j * .37;
    }
    return grip;
  });

  const shotgun = kind === 'gunner' ? makeHeldShotgun(k, torso, .70) : null;
  const gun = shotgun?.rig ?? (kind === 'rocketeer' ? k.group(torso) : null);
  const limbs = gun ? [] : [-1, 1].map((side) => {
    const arm = k.group(torso, side * .26, .91, 0);
    k.block(arm, 0x563729, side * .225, .045, .03, .51, .056, .064).rotation.z = side * .21;
    k.block(arm, 0x865646, side * .43, .157, .05, .045, .17, .044).rotation.z = -side * .31;
    k.block(arm, 0x775044, side * .47, -.017, .037, .053, .114, .045).rotation.z = side * .46;
    if (outfit === 'parka') k.orb(arm, coat, side * .11, .037, .035, .185, .116, .117);
    if (kind === 'flyer') {
      k.block(arm, 0x8fc8e1, side * .49, .14, -.26, .83, .10, .41).rotation.z = side * .31;
      for (let i = 0; i < 4; i++) {
        const plume = k.mesh(arm, k.cone, k.mat(i % 2 ? 0xb4e0ef : 0x6ba4d1),
          side * (.30 + i * .14), -.035 + i * .085, -.30 - i * .077, .154, .51 - i * .04, .16);
        plume.rotation.set(-1.18 + i * .09, 0, side * (.69 - i * .14));
      }
    }
    if (kind === 'crawler') {
      for (let i = 0; i < 2; i++) {
        const leg = k.group(arm, side * (.12 + i * .13), -.18 - i * .22, -.18 - i * .10);
        k.block(leg, 0x83523d, side * .20, .02, 0, .47, .069, .064).rotation.z = side * (.50 + i * .13);
        k.block(leg, 0x9d755c, side * .39, -.048, .015, .10, .28, .06).rotation.z = side * -.38;
        k.block(leg, 0xc0d2d9, side * .48, -.175, .012, .13, .055, .051).rotation.z = side * .35;
      }
    }
    return arm;
  });

  const flash = gun && kind === 'rocketeer' ? (() => {
    const tube = (color: number, along: number, radius: number, length: number) => {
      k.mesh(gun, k.cylinder, k.mat(color), .06, .115, along, radius, length, radius).rotation.x = Math.PI / 2;
    };
    tube(0x47483d, .17, .116, .91);
    tube(0x9a7436, .31, .128, .22);
    tube(0x263244, .66, .16, .19);
    tube(0x171d24, .758, .111, .018);
    return [k.mesh(gun, k.ball, k.mat(0xff9b32), .06, .115, .82, .17, .18, .24)];
  })() : shotgun?.flashes ?? [];
  if (gun) {
    gun.position.set(.066, .95, .29);
    if (!shotgun) {
      k.block(gun, 0x80533c, 0, -.024, -.13, .155, .135, .34);
      k.block(gun, 0x576d7c, 0, -.004, .07, .236, .15, .23);
      k.block(gun, 0x765645, 0, -.054, .29, .165, .089, .26);
    }
    // A rear hand encloses the grip while the other supports the fore-end.
    const segment = (from: T.Vector3, toward: T.Vector3, pigment: number, radius: number) => {
      const center = from.clone().lerp(toward, .5);
      const sleeve = k.mesh(gun, k.cylinder, k.mat(pigment), center.x, center.y, center.z,
        radius, from.distanceTo(toward), radius);
      sleeve.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), toward.clone().sub(from).normalize());
    };
    const rightElbow = new T.Vector3(.31, -.16, -.17), rearGrip = shotgun?.grips[1].position ?? new T.Vector3(.062, -.092, .023);
    const leftElbow = new T.Vector3(-.31, -.18, -.08), foreGrip = shotgun?.grips[0].position ?? new T.Vector3(-.049, -.10, .31);
    segment(new T.Vector3(.255, .015, -.31), rightElbow, coat, .10);
    segment(rightElbow, rearGrip, coat, .086);
    segment(new T.Vector3(-.34, .013, -.29), leftElbow, coat, .10);
    segment(leftElbow, foreGrip, coat, .086);
    k.orb(gun, 0x223341, rearGrip.x, rearGrip.y, rearGrip.z, .08, .079, .092);
    k.orb(gun, 0x223341, foreGrip.x, foreGrip.y, foreGrip.z, .112, .064, .10);
  }

  const hand = limbs[1];
  const snowball = hand ? k.orb(hand, 0xf1fbff, .47, .18, .08, .15, .14, .15) : null;
  return (e: Enemy, player: Run['player'], show: boolean) => {
    root.visible = show && Boolean(e.hp) && Math.hypot(e.x - player.x, e.y - player.y) < 38;
    if (!root.visible) return;
    poseFace(e);
    const giant = kind === 'heavy';
    const crawlerHead = giant && e.hp === 1;
    base.visible = !giant || e.hp === 3;
    torso.visible = !giant || e.hp >= 2;
    torso.position.y = giant && e.hp === 2 ? -middle.drop : 0;
    head.position.y = crawlerHead ? -upper.drop : torso.position.y;
    clamber.visible = crawlerHead;
    hat.visible = e.hat !== null && e.hatOff === null;
    fingers.forEach((grip, i) => {
      grip.rotation.z = Math.sin(e.gait + i * Math.PI) * .59;
      grip.rotation.x = Math.cos(e.gait + i * Math.PI) * .49;
    });
    root.position.set(e.x, e.z + Math.abs(Math.sin(e.gait)) * .046 * e.size, e.y);
    root.rotation.y = Math.PI / 2 - e.facing;
    root.rotation.z = e.pitTilt ?? 0;
    const flop = e.blastStunUntil !== undefined ? .22 + Math.sin(e.stagger * 18) * .14 : e.stagger * 1.2;
    const attack = e.strike / .22;
    if (gun) {
      gun.rotation.x = e.windup ? -.085 : .105 + attack * .22;
      gun.position.z = .29 - attack * .12;
      flash.forEach((pellet) => { pellet.visible = e.flash > .054; });
    }
    if (giant) {
      const { yaw, pitch, roll, lift, drop } = heavySnowPose(e);
      root.rotation.y = yaw;
      root.position.y = e.z + lift;
      head.position.y = -drop;
      body.rotation.set(pitch, 0, roll);
    } else if (kind === 'crawler') {
      root.rotation.y = e.side === 1 ? Math.PI : 0;
      body.rotation.set(.58 + Math.cos(e.gait) * .12, 0, Math.sin(e.gait) * .15 + flop);
    } else {
      body.rotation.set(Math.cos(e.gait) * .1 - flop + (kind === 'rush' ? .20 : 0) + (gun ? -.13 : .28) * attack,
        0, Math.sin(e.gait) * .082 + flop);
    }
    limbs.forEach((arm, i) => {
      const side = i ? 1 : -1;
      arm.rotation.x = Math.sin(e.gait + i * Math.PI) * (kind === 'crawler' ? .95 : .57);
      arm.rotation.z = side * (kind === 'flyer' ? -.03 + Math.sin(e.wing) * .6 : Math.sin(e.gait) * .15);
    });
    if (e.windup && hand) hand.rotation.set(-1.0 - e.windup, -.43, .75);
    if (snowball) snowball.visible = e.windup > 0;
  };
}
