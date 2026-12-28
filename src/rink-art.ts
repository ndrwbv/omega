import * as T from 'three';
import { signTexture, texture } from './art';
import { PIT_STAKES, RINK_TILE_SIZE, rng, type IceRink, type IceRoom, type Point } from './level';
import type { Kit, Resources } from './models';
import type { Enemy, Run } from './simulation';

const boardColors = [0x36756d, 0x7d414d, 0x405e84] as const;

export function makeRink(res: Resources, k: Kit, scene: T.Scene, rink: IceRink, seed: number, lightTree = true) {
  const { left, right, top, bottom, tree } = rink;
  const root = k.group(scene, 0, rink.embedded?.floor ?? 0, 0);
  if (rink.embedded && !rink.room) {
    root.name = 'omega-rink-arena';
    const trim = 0x7dbbd3;
    for (const z of [top - .12, bottom + .12]) k.block(root, trim, tree.x, .013, z, right - left + .34, .026, .18);
    for (const x of [left - .12, right + .12]) k.block(root, trim, x, .013, tree.y, .18, .026, bottom - top);
    addRinkTree(res, k, root, tree, seed, .72, lightTree);
    return makeIceFloor(res, k, root, rink);
  }
  if (rink.room) makeIceRoom(res, k, root, rink.room, rink.pitFloor - (rink.embedded?.floor ?? 0),
    rink.layout === 'rink', Boolean(rink.embedded));
  if (rink.layout === 'bridge') return makeBridge(res, k, root, rink);

  const wood = 0x3f3e52, snow = 0xb9cdd7;
  const width = right - left, depth = bottom - top;
  for (const x of [left - 2.5, right + 2.5]) k.block(root, snow, x, -.10, tree.y, 5, .2, depth + 12);
  for (const y of [top - 3, bottom + 3]) k.block(root, 0xcedeeb, tree.x, -.10, y, width, .2, 6);

  // The gates are narrow openings in the boards. The rest of the arena is one flat surface.
  const board = (x: number, y: number, span: number, across: boolean) => {
    const base = k.group(root, x, 0, y);
    base.rotation.y = across ? 0 : Math.PI / 2;
    k.block(base, 0xd2dbe3, 0, .35, 0, span, .72, .29);
    k.block(base, 0x7d414d, 0, .08, 0, span, .16, .32);
    k.block(base, wood, 0, .76, 0, span, .12, .36);
    for (let s = -span / 2 + 1; s < span / 2; s += 3) {
      const color = boardColors[Math.abs(Math.round(s)) % boardColors.length]!;
      k.block(base, color, s, .45, .154, 1.65, .25, .022);
      k.block(base, color, s, .45, -.154, 1.65, .25, .022);
    }
  };
  for (const x of [left - 4.74, right + 4.74]) board(x, tree.y, depth + 10, false);
  for (const y of [top - 4.24, bottom + 4.24]) {
    board(tree.x - 12.5, y, 21, true);
    board(tree.x + 12.5, y, 21, true);
  }
  const lampShade = res.own(new T.MeshBasicMaterial({ color: 0xffe6a8 }));
  for (const x of [left - 2.8, right + 2.8]) for (const y of [top + 2, tree.y, bottom - 2]) {
    k.block(root, 0x344256, x, 2.3, y, .14, 4.6, .14);
    k.mesh(root, k.box, lampShade, x, 4.62, y, .62, .28, .42);
    k.block(root, 0x293d50, x, 4.82, y, .75, .13, .52);
  }

  const plane = res.own(new T.PlaneGeometry(1, 1));
  for (const [label, hint, y, angle] of [
    ['КАТОК', 'ВЫСТРЕЛОМ МОЖНО ПРОБИТЬ ЛЕД', bottom + 4.18, 0],
    ['ВЫХОД', rink.embedded ? 'ДАЛЬШЕ ПО УРОВНЮ' : 'РАСТОПИ ОХРАНУ', top - 4.22, 0],
  ] as const) {
    for (const signX of [tree.x - 2.62, tree.x + 2.62]) k.block(root, wood, signX, 2.05, y, .19, 4.10, .22);
    k.block(root, 0x293650, tree.x, 3.75, y, 5.52, .99, .27);
    const paint = res.own(new T.MeshBasicMaterial({ map: res.own(signTexture(label, hint, true)), side: T.DoubleSide }));
    k.mesh(root, plane, paint, tree.x, 3.75, y + .145, 5.32, .82).rotation.y = angle;
  }

  addRinkTree(res, k, root, tree, seed, 1, lightTree);
  return makeIceFloor(res, k, root, rink);
}

function addRinkTree(res: Resources, k: Kit, root: T.Group, tree: Point, seed: number, scale: number, lightTree: boolean) {
  const pine = k.group(root, tree.x, 0, tree.y);
  pine.scale.setScalar(scale);
  k.mesh(pine, k.cylinder, k.mat(0x594434), 0, 1.02, 0, .38, 2.04, .38);
  k.mesh(pine, k.cylinder, k.mat(0x615e79), 0, .14, 0, 1.26, .28, 1.26);
  const random = rng(seed ^ 0x34a7);
  const bulbs = [0xffc674, 0xf67769, 0xbce9c0, 0x7bd1ff, 0xe9a7e7].map((color) => res.own(new T.MeshBasicMaterial({ color })));
  const needles = [0x245d3c, 0x347351, 0x296543, 0x428052, 0x4f9764];
  for (let i = 0; i < needles.length; i++) {
    const base = 1 + i * 1.19, radius = 3.03 - i * .55, high = i === 4 ? 2.26 : 2.63;
    k.mesh(pine, k.cone, k.mat(needles[i]!), 0, base + high / 2, 0, radius, high, radius).rotation.y = i * .19;
    for (let j = 0; j < 17 - i * 2; j++) {
      const a = j * (2 * Math.PI / (17 - i * 2)) + i * .71, lift = .19 + random() * .94;
      const r = (radius + .04) * (1 - lift / high) * .94;
      k.mesh(pine, k.ball, bulbs[(i + j) % bulbs.length]!, Math.cos(a) * r, base + lift, Math.sin(a) * r, .12, .12, .12);
    }
  }
  const star = k.group(pine, 0, 8.22, 0);
  for (const spin of [0, Math.PI / 2]) {
    const shape = k.group(star);
    shape.rotation.y = spin;
    k.block(shape, 0xffca72, 0, 0, 0, .19, .79, .13);
    for (const angle of [-.95, .95]) k.block(shape, 0xffe698, 0, 0, 0, .13, .69, .10).rotation.z = angle;
  }
  if (lightTree) star.add(new T.PointLight(0xffdf8f, 18, 10, 1.25));
}

function makeIceRoom(res: Resources, k: Kit, root: T.Group, room: IceRoom, pitFloor: number, withBanner: boolean, openEnds: boolean) {
  const { left, right, top, bottom, ceiling } = room;
  const x = (left + right) / 2, y = (top + bottom) / 2;
  const width = right - left, depth = bottom - top;
  const support = 0x454c59, base = 0x2a3646, accent = 0xad7542;
  const roomMesh = k.group(root);
  roomMesh.name = 'omega-ice-room';

  const concrete = res.own(new T.MeshLambertMaterial({ color: 0xb7b9b7, map: res.own(texture(64, 64, (ctx) => {
    ctx.fillStyle = '#dbdcda';
    ctx.fillRect(0, 0, 64, 64);
    const grain = rng(748);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 ? '#6d7f8920' : '#f6f1db55';
      ctx.fillRect(grain() * 64, grain() * 64, 1 + grain() * 3, 1 + grain() * 2);
    }
    ctx.fillStyle = '#54637285';
    ctx.fillRect(0, 0, 64, 1);
    ctx.fillRect(0, 0, 1, 64);
  })) }));
  const lamp = res.own(new T.MeshBasicMaterial({ color: 0xffdba8 }));
  const wall = (px: number, py: number, span: number, angle: number) => {
    const face = k.group(roomMesh, px, 0, py);
    face.rotation.y = angle;
    k.block(face, base, 0, (ceiling + pitFloor) / 2, -.21, span + .45, ceiling - pitFloor, .42);
    const bays = Math.ceil(span / 5.2), bayWidth = span / bays;
    for (let i = 0; i < bays; i++) {
      const along = (i + .5) * bayWidth - span / 2;
      k.mesh(face, k.box, concrete, along, ceiling / 2 + .75, .052, bayWidth - .05, ceiling - 1.5, .10);
      k.block(face, support, along - bayWidth / 2, ceiling / 2, .14, .25, ceiling, .28);
      k.block(face, base, along, 3.82, .15, 1.82, .43, .30);
      k.mesh(face, k.box, lamp, along, 3.82, .31, 1.58, .12, .035);
    }
    k.block(face, accent, 0, 1.38, .029, span, .19, .058);
    k.block(face, support, 0, ceiling - .62, .17, span, .46, .34);
  };
  wall(left, y, depth, Math.PI / 2);
  wall(right, y, depth, -Math.PI / 2);
  for (const [edge, angle] of [[top, 0], [bottom, Math.PI]] as const) {
    if (openEnds) {
      const span = (width - 4) / 2;
      for (const side of [-1, 1]) wall(x + side * (2 + span / 2), edge, span, angle);
      k.block(roomMesh, base, x, (ceiling + 3.35) / 2, edge, 4.04, ceiling - 3.35, .42);
      k.block(roomMesh, base, x, pitFloor / 2, edge, 4.04, -pitFloor, .42);
    } else wall(x, edge, width, angle);
  }

  k.block(roomMesh, 0x5d6570, x, ceiling + .23, y, width + .5, .46, depth + .5);
  for (let cross = top + 3.8; cross < bottom; cross += 8) {
    k.block(roomMesh, support, x, ceiling - .21, cross, width, .42, .38);
    for (const fraction of [-.26, .26]) {
      const mount = x + width * fraction;
      k.block(roomMesh, base, mount, ceiling - .57, cross, 3.65, .32, .76);
      k.mesh(roomMesh, k.box, lamp, mount, ceiling - .737, cross, 3.35, .038, .45);
    }
  }

  if (!withBanner) return;
  const plane = res.own(new T.PlaneGeometry(1, 1));
  const banner = res.own(new T.MeshBasicMaterial({ map: res.own(signTexture('ОМЕГА', 'ЛЕДОВЫЙ СЕКТОР', true)) }));
  const span = Math.min(7.4, width * .73);
  for (const [edge, direction] of [[top, 1], [bottom, -1]] as const) {
    k.block(roomMesh, base, x, 5.65, edge + direction * .09, span + .22, 1.28, .18);
    k.mesh(roomMesh, plane, banner, x, 5.65, edge + direction * .195, span, 1.15).rotation.y = direction === 1 ? 0 : Math.PI;
  }
}

function makeBridge(res: Resources, k: Kit, root: T.Group, rink: IceRink) {
  const { left, right, top, bottom, tree } = rink;
  const floor = rink.embedded?.floor ?? 0;
  const pit = rink.pitFloor - floor;
  const width = right - left, depth = bottom - top;
  const beam = 0x3e5971, landing = 0x596f86;
  const rim = rink.embedded ? 4 : 7;
  for (const y of [top - rim / 2, bottom + rim / 2]) {
    k.block(root, landing, tree.x, -.25, y, width, .50, rim);
    for (const x of [left + .14, right - .14]) {
      k.block(root, beam, x, .85, y, .18, .16, rim);
      for (const z of [y - rim / 2 + .38, y, y + rim / 2 - .38]) k.block(root, beam, x, .42, z, .17, .84, .17);
    }
  }
  for (const ledge of rink.bridgeLedges ?? []) {
    const { x, y, w, d, top, bottom, cover } = ledge;
    k.block(root, 0x4e5e74, x, (top + bottom) / 2 - floor, y, w * 2, top - bottom, d * 2);
    for (const dx of [-w + .5, w - .5]) for (const dy of [-d + .6, d - .6]) {
      k.block(root, beam, x + dx, (pit + bottom - floor) / 2, y + dy, .32, bottom - floor - pit, .32);
    }
    if (cover) {
      k.block(root, 0x3b414a, cover.x, (cover.top + cover.bottom) / 2 - floor, cover.y,
        cover.w * 2, cover.top - cover.bottom, cover.d * 2);
      for (const x of [cover.x - cover.w - .02, cover.x + cover.w + .02]) {
        k.block(root, 0xa57941, x, cover.top - floor - .24, cover.y, .04, .13, cover.d * 1.93);
        for (const dy of [-1.22, 0, 1.22]) k.block(root, 0x5c6872, x, 1.81, cover.y + dy, .09, 1.71, .105);
      }
    }
  }
  const lamp = res.own(new T.MeshBasicMaterial({ color: 0xffc270 }));
  for (const y of [top + 1.5, tree.y, bottom - 1.5]) {
    for (const x of [left - 3, right + 3]) {
      k.block(root, beam, x, -5.6, y, .25, 12.5, .22);
      k.mesh(root, k.box, lamp, x, .65, y, .36, .12, .32);
    }
  }
  k.block(root, 0x344962, left - 3.12, -6.80, tree.y, .24, 10.4, depth);
  k.block(root, 0x344962, right + 3.12, -6.80, tree.y, .24, 10.4, depth);

  const updateIce = makeIceFloor(res, k, root, rink);
  const alert = res.own(new T.MeshBasicMaterial({ color: 0xff8a38, transparent: true, depthWrite: false }));
  const markers = (rink.bridgeLedges ?? []).map(() => {
    const marker = k.group(root);
    marker.visible = false;
    for (const side of [-1, 1]) {
      k.mesh(marker, k.box, alert, 0, .023, side * 1.37, 2.83, .029, .104);
      k.mesh(marker, k.box, alert, side * 1.37, .023, 0, .104, .029, 2.83);
      k.mesh(marker, k.box, alert, 0, .021, 0, .12, .024, 1.12).rotation.y = side * Math.PI / 4;
    }
    return marker;
  });
  return (run: Run, reducedMotion?: boolean) => {
    updateIce(run);
    const targets = new Set<number>();
    for (const enemy of run.enemies) if (enemy.hp && enemy.bridgeAim?.fireAt !== undefined) targets.add(enemy.bridgeAim.tile);
    for (const shot of run.shots) if (shot.bridgeTile !== undefined) targets.add(shot.bridgeTile);
    const highlighted = [...targets].filter((target) => run.iceTiles[target]?.integrity);
    markers.forEach((marker, index) => {
      const target = highlighted[index];
      const tile = target === undefined ? undefined : rink.tiles[target];
      marker.visible = Boolean(tile);
      if (tile) marker.position.set(tile.x, 0, tile.y);
    });
    alert.opacity = reducedMotion ? .94 : .8 + Math.sin(run.elapsed * 16) * .17;
  };
}

function makePitSpikes(res: Resources, k: Kit, root: T.Group, rink: IceRink, centers: Point[]) {
  const material = res.own(new T.MeshStandardMaterial({
    color: 0xffffff, emissive: 0x4888b7, emissiveIntensity: .87, flatShading: true,
  }));
  const spikes = res.own(new T.InstancedMesh(k.cone, material, centers.length * PIT_STAKES.length));
  spikes.name = 'ice-pit-spikes';
  const stake = new T.Object3D();
  const color = new T.Color();
  const height = rink.spikeTip! - rink.pitFloor;
  let index = 0;
  for (const center of centers) for (const [i, offset] of PIT_STAKES.entries()) {
    const tall = height - offset.tipOffset, wide = .48 + (i % 4) * .049;
    stake.position.set(center.x + offset.x, rink.pitFloor - (rink.embedded?.floor ?? 0) + tall / 2, center.y + offset.y);
    stake.scale.set(wide, tall, wide);
    stake.rotation.y = i * .73;
    stake.updateMatrix();
    spikes.setMatrixAt(index, stake.matrix);
    spikes.setColorAt(index++, color.setHex(i % 2 ? 0x7ca9c8 : 0xcdf3ff));
  }
  root.add(spikes);
}

function makePitStreams(res: Resources, k: Kit, root: T.Group, base: number) {
  const material = res.own(new T.MeshBasicMaterial({ color: 0xffffff }));
  const streams = res.own(new T.InstancedMesh(k.cylinder, material, 48));
  streams.name = 'ice-pit-streams';
  streams.frustumCulled = false;
  streams.count = 0;
  root.add(streams);
  const piece = new T.Object3D(), tint = new T.Color();
  return (run: Run) => {
    let count = 0;
    for (const leak of run.rinkLeaks) {
      if (leak.ground === undefined || count + 3 > 48) continue;
      const length = Math.max(.15, leak.z - leak.ground);
      const taper = Math.min(1, (leak.ends - run.elapsed) * 2.7);
      for (let i = 0; i < 3; i++) {
        const angle = i * 2.094, radius = .19 + i * .055;
        const width = (.027 + .018 * Math.sin(run.elapsed * 16 + i * 2)) * taper;
        piece.position.set(leak.x + Math.cos(angle) * radius, leak.ground - base + length * .5, leak.y + Math.sin(angle) * radius);
        piece.scale.set(width, length, width);
        piece.updateMatrix();
        streams.setMatrixAt(count, piece.matrix);
        streams.setColorAt(count++, tint.setHex(leak.goo ? (i === 0 ? 0xccff56 : 0x84d924) : (i === 0 ? 0xe6fcff : 0x63c7ec)));
      }
    }
    streams.count = count;
    streams.instanceMatrix.needsUpdate = true;
    if (streams.instanceColor) streams.instanceColor.needsUpdate = true;
  };
}

function makeIceFloor(res: Resources, k: Kit, root: T.Group, rink: IceRink) {
  const { left, right, top, bottom, tree } = rink;
  const sides = rink.layout === 'bridge' ? RINK_TILE_SIZE : 0;
  const plane = res.own(new T.PlaneGeometry(1, 1));
  const hasSpikes = rink.spikeTip !== undefined;
  const deep = res.own(new T.MeshBasicMaterial({ color: 0x202e44 }));
  const localPit = rink.pitFloor - (rink.embedded?.floor ?? 0);
  const pitY = hasSpikes || rink.embedded ? localPit - .095 : -10.6;
  const pitRight = sides ? rink.room?.right ?? right + sides : right;
  const pitLeft = sides ? rink.room?.left ?? left - sides : left;
  k.mesh(root, k.box, deep, (pitRight + pitLeft) / 2, pitY, tree.y, pitRight - pitLeft, .18, bottom - top);
  if (hasSpikes) {
    const centers: Point[] = [...rink.tiles];
    if (sides) {
      for (let y = top + sides / 2; y < bottom; y += sides) {
        centers.push({ x: left - sides / 2, y }, { x: right + sides / 2, y });
      }
    }
    makePitSpikes(res, k, root, rink, centers);
  }
  const updateStreams = rink.detailedImpact && hasSpikes ? makePitStreams(res, k, root, rink.embedded?.floor ?? 0) : undefined;

  const ripples = res.own(texture(96, 96, (ctx) => {
    const grain = rng(494);
    const wash = ctx.createLinearGradient(0, 0, 96, 96);
    wash.addColorStop(0, '#dceef7'); wash.addColorStop(.31, '#aac6db'); wash.addColorStop(.49, '#e3eef4'); wash.addColorStop(1, '#a3c6d6');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 80; i++) {
      const x = grain() * 96, y = grain() * 96;
      ctx.strokeStyle = i % 4 ? '#f5ffff48' : '#658aa54b';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 4, y - 15, x + 17 + grain() * 44, y - 9);
      ctx.stroke();
    }
  }));
  const ice = res.own(new T.MeshStandardMaterial({
    color: rink.layout === 'rink' ? 0xa0bdd0 : 0x94b9d1, map: ripples, roughness: .31,
    transparent: hasSpikes, opacity: hasSpikes ? .66 : 1, depthWrite: !hasSpikes,
  }));
  if (rink.layout === 'rink') {
    const treePad = res.own(ice.clone());
    treePad.transparent = false;
    treePad.opacity = 1;
    treePad.depthWrite = true;
    k.mesh(root, k.box, treePad, tree.x, -.09, tree.y, 6, .18, 6);
  }
  const crackMaterial = Array.from({ length: 4 }, (_, variant) => res.own(new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    map: res.own(texture(96, 96, (ctx) => {
      const crack = rng(311 + variant * 47);
      ctx.lineWidth = 2.55;
      const cx = 33 + crack() * 25, cy = 35 + crack() * 20;
      for (let n = 0; n < 8; n++) {
        const a = n * Math.PI / 4 + crack() * .42;
        let x = cx, y = cy;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let step = 0; step < 4; step++) {
          const direction = a + (crack() - .5) * 1.23;
          x += Math.cos(direction) * (10 + crack() * 8);
          y += Math.sin(direction) * (10 + crack() * 8);
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#283955e8';
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#b7ebf3cf';
        ctx.stroke();
        ctx.lineWidth = 2.55;
      }
    })),
  })));
  if (rink.layout === 'rink' && (rink.room || rink.embedded)) {
    const wall = k.mat(0x385069);
    const height = -.17 - localPit;
    const mid = localPit + height / 2;
    const edges = [
      { x: left, y: tree.y, span: bottom - top, facing: Math.PI / 2 },
      { x: right, y: tree.y, span: bottom - top, facing: -Math.PI / 2 },
      { x: tree.x, y: top, span: right - left, facing: 0 },
      { x: tree.x, y: bottom, span: right - left, facing: Math.PI },
    ];
    for (const { x, y, span, facing } of edges) {
      const face = k.mesh(root, plane, wall, x, mid, y, span, height);
      face.rotation.y = facing;
      face.name = 'ice-pit-wall';
    }
  }
  const tiles = rink.tiles.map((tile) => {
    const floor = k.mesh(root, k.box, ice, tile.x, -.09, tile.y, RINK_TILE_SIZE - .012, .18, RINK_TILE_SIZE - .012);
    const cracks = k.mesh(root, plane, crackMaterial[tile.variant % crackMaterial.length]!, tile.x, .009, tile.y, RINK_TILE_SIZE, RINK_TILE_SIZE);
    cracks.rotation.x = -Math.PI / 2;
    cracks.visible = false;
    floor.name = 'ice-tile';
    cracks.renderOrder = 1;
    return { floor, cracks };
  });
  return (run: Run) => {
    updateStreams?.(run);
    tiles.forEach(({ floor, cracks }, i) => {
      const integrity = run.iceTiles[i]?.integrity ?? 0;
      floor.visible = integrity > 0;
      cracks.visible = integrity === 1;
    });
  };
}

export function makeRinkSkater(k: Kit, scene: T.Scene, source: Enemy, partner?: Enemy) {
  const root = k.group(scene);
  const coat = [0x6156a0, 0x2d8279, 0x98556c][Math.floor(source.phase) % 3]!;
  const face = k.group(root, 0, .96, .06);
  k.orb(face, coat, 0, 0, 0, .64, .62, .56);
  k.orb(face, 0xcacff0, 0, -.26, .33, .36, .29, .20);
  k.block(face, 0x302a4b, 0, .13, .43, .81, .275, .15);
  const eyes = [-1, 1].map((s) => {
    const eye = k.group(face, s * .194, .13, .542);
    k.orb(eye, 0xffeebb, 0, 0, 0, .127, .099, .07);
    k.orb(eye, 0x2c2641, 0, 0, .062, .054, .061, .031);
    k.mesh(face, k.cone, k.mat(0xdac6bd), s * .32, .58, 0, .137, .35, .137).rotation.z = -s * .38;
    return eye;
  });
  const smile = source.skatePair ? k.group(face, 0, -.26, .518) : undefined;
  if (smile) {
    smile.name = 'rink-skater-mouth';
    k.orb(smile, 0x3e2348, 0, 0, 0, .215, .105, .062);
    k.block(smile, 0xffead9, 0, .035, .052, .30, .055, .025);
  }
  const frame = source.skatePair ? undefined : k.group(root, 0, 0, .56);
  const skates = [-1, 1].map((s) => {
    if (frame) {
      k.block(frame, 0xec8b45, s * .43, .48, .17, .082, .91, .095).rotation.x = .15;
      k.block(frame, 0xec8b45, s * .43, .89, -.025, .10, .092, .59);
      k.block(frame, 0x758594, s * .43, .078, .14, .14, .095, .61);
      k.orb(frame, coat, s * .43, .925, -.16, .18, .133, .18);
    }
    const skate = k.group(root, s * .35, .10, -.10);
    k.block(skate, 0x232e4a, 0, .095, 0, .243, .19, .46);
    k.block(skate, 0xcde3f1, 0, -.032, 0, .053, .041, .54);
    return skate;
  });
  if (frame) k.block(frame, 0xe3b56c, 0, .74, .40, .9, .074, .085);
  const arms = source.skatePair ? [-1, 1].map((side) => ({
    side, shoulder: new T.Vector3(side * .48, .89, .04),
    sleeve: k.mesh(root, k.cylinder, k.mat(coat), 0, 0, 0, .18, .3, .18),
    mitten: k.orb(root, 0xe6b99b, 0, 0, 0, .146, .134, .143),
  })) : [];
  for (const { side, mitten } of arms) mitten.name = side < 0 ? 'rink-mitten-left' : 'rink-mitten-right';
  const endpoint = new T.Vector3(), direction = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  return (enemy: Enemy) => {
    root.visible = enemy.hp > 0;
    if (!root.visible) return;
    root.position.set(enemy.x, enemy.z, enemy.y);
    root.rotation.y = Math.PI / 2 - enemy.facing;
    const falling = enemy.iceFallSpeed !== undefined;
    root.rotation.z = enemy.pitTilt ?? (Math.sin(enemy.gait * .70) * .09 + (enemy.iceFallSpeed ? Math.min(.95, enemy.iceFallSpeed * .09) : 0));
    if (smile) {
      const scared = falling || (partner && (!partner.hp || partner.iceFallSpeed !== undefined));
      const blink = (enemy.gait + enemy.phase) % 8.2 < .33;
      eyes.forEach((eye) => eye.scale.set(scared ? 1.18 : 1, scared ? 1.51 : blink ? .15 : 1.04 + Math.sin(enemy.gait * .8) * .13, 1));
      smile.scale.set(scared ? .52 : 1, scared ? 1.55 : .8 + Math.sin(enemy.gait * 1.2) * .22, 1);
      root.updateMatrixWorld(true);
      const holding = partner && partner.hp > 0 && partner.iceFallSpeed === undefined && !falling
        && Math.hypot(partner.x - enemy.x, partner.y - enemy.y) < 1.8;
      for (const { side, shoulder, sleeve, mitten } of arms) {
        if (holding && side === -source.skatePair!.side) {
          endpoint.set(enemy.x + (partner.x - enemy.x) * .44, (enemy.z + partner.z) * .5 + .91,
            enemy.y + (partner.y - enemy.y) * .44);
          root.worldToLocal(endpoint);
        } else {
          endpoint.set(side * (scared ? .89 : .76), scared ? 1.22 : .79, .29 * Math.sin(enemy.gait + side * .7));
        }
        direction.subVectors(endpoint, shoulder);
        sleeve.position.copy(shoulder).lerp(endpoint, .5);
        sleeve.scale.y = direction.length();
        sleeve.quaternion.setFromUnitVectors(up, direction.normalize());
        mitten.position.copy(endpoint);
      }
    }
    skates.forEach((skate, i) => {
      skate.position.z = -.13 + Math.sin(enemy.gait + i * Math.PI) * .29;
      skate.rotation.y = .12 * (i ? 1 : -1);
    });
  };
}
