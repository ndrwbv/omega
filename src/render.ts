import { addCoatroomTelevision, makeTelevisionFeed } from './coatroom-tv';
import { makeInfernalArt, scorchMaterial } from './infernal-art';
import type { DeathCameraPose } from './death-camera';
import { fallenHanging, type WallHanging } from './wall-hangings';
import * as T from 'three';
import { hangFeastPaintings } from './feast-paintings';
import type { Progress } from './progress';
import { giftImage } from './gift-art';
import { giftItems } from './gift-items';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { brokenGlass, drinkitMarquee, drinkitSleeve, snowFloorTexture, frostTexture, glassFrost, pickupHalo, powderTexture, serverRackTexture, signTexture, skyTexture, splatTexture, texture } from './art';
import { at, BRIDGE_RAIL_HEIGHT, BRIDGE_RAIL_OFFSET, bridgeRise, cellAt, distance, floorAt, isChangingRoom, isDestructibleWall, nearbySolids, rng, SIZE, wallOpening, type Cell, type DestructibleWall, type Finish, type FixtureState, type Level, type Point, type WallBreach, type WallImpact } from './level';
import { terrainBeforeBreaches, windowWallTile } from './destructible-walls';
import { clipWallGeometry, holesAtWallFace, wallHoleRim, wallScarGeometry } from './wall-hole-art';
import type { WallHole } from './wall-hole';
import { PASSAGE_COLORS, RETURN_PORTAL_HEIGHT, RETURN_PORTAL_WIDTH, returnPortalTone, type PassageGate, type PassageReturn, type PassageTone } from './wall-passages';
import { apartmentSurfaces, furnishApartmentScene } from './apartment-art';
import { APARTMENT_PALETTES, type ApartmentLayout, type ApartmentTheme } from './breach-apartments';
import { liquidPortalMaterial, portalOpeningGeometry } from './liquid-portal';
import { cheese, kit, makeDrinkitCup, makeGun, makeLauncher, makeBombLauncher, makeMachineGun, makeMarketVisitor, makeSnowman, makeSysadmin, makeToyVisitor, makeViewGun, makeViewLauncher, Resources, type Kit } from './models';
import { cardAvailable, encounterReady, FIRE_TIME, gateClosed, hasClearView, GRENADE_COOLDOWN, GRENADE_RADIUS, MACHINE_GUN_INTERVAL, MACHINE_GUN_RELOAD, MAX_PARTICLES, meltFraction, ROCKET_COOLDOWN, ROCKET_RADIUS, THROUGH_WALL_STRENGTH, type Run } from './simulation';
import { deathTextures, makeCollapse, makeHatFall } from './snow-fall';
import { amberFountain, goldSculpture, officeBlocks, omegaArchitecture, parkedCar, passageMarket, plazaPalm, rhinoStatue } from './omega-decor';
import { omegaMaterialMaps } from './omega-materials';
import { makeWetSurfaces } from './wet-surfaces';
import { aquariumDecor, tankArt } from './aquarium-art';
import { addGarage } from './garage-art';
import { makeRouteArrowGeometry } from './route-arrows';
import { makeRocketEffects } from './rocket-effects';
import { makeRink, makeRinkSkater } from './rink-art';
import { floorSurface, floorUv, hasFloorJoint, isStairTread, type FloorSurface } from './floor-surfaces';

const compass = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
type XYZ = [number, number, number];
type Batch = { position: number[]; uv: number[]; index: number[]; tint: number[]; wallFaces: { tile: number; offset: number }[] };

type WallPaint = readonly [upper: number, lower: number];

// Each passage uses the same paint on both sides, from one doorway to the next.
const passagePaint: Partial<Record<Finish, readonly WallPaint[]>> = {
  concrete: [[0xd2cbc0, 0x878d88], [0xccd0ca, 0x76848c], [0xe1d6c5, 0x9c8873]],
  teal: [[0xb7d2ca, 0x588579], [0xaec9ce, 0x577a8b], [0xc1d2b7, 0x657e63]],
  files: [[0xd9cfaf, 0x97946d], [0xdfc3a7, 0x987d68], [0xcdd1b7, 0x838c74]],
  glass: [[0xbecdd4, 0x647984], [0xc7d2c8, 0x5d7772], [0xd4cdd5, 0x786f81]],
  navy: [[0xa3b3c3, 0x52667d], [0xb7c5d0, 0x647a90], [0xa0b9bf, 0x4e7380]],
  sage: [[0xb1c8a6, 0x71886d], [0xc5cbae, 0x858d64], [0xb6ccc1, 0x647f76]],
  pink: [[0xd2aeb9, 0x906779], [0xd8bcab, 0x9a726b], [0xcbb8cc, 0x806e8b]],
  violet: [[0xbeb1c8, 0x766781], [0xc6bccd, 0x83768b], [0xb3b4ca, 0x676f8a]],
  rust: [[0xd3b59f, 0x9c7663], [0xd9c4a4, 0xa1845d], [0xc6ab9a, 0x8e6e60]],
  brick: [[0xbb9680, 0x89695b], [0xc6ae98, 0x937964], [0xb89789, 0x84645c]],
};

const roomTones: Partial<Record<Finish, { walls: number; ceiling: number; lamp: number }>> = {
  concrete: { walls: 0xd2cbc0, ceiling: 0xe1ddd3, lamp: 0xf2eedf },
  teal: { walls: 0xb7d2ca, ceiling: 0xd3e1dc, lamp: 0xedf6ef },
  files: { walls: 0xd9cfaf, ceiling: 0xe4ddc9, lamp: 0xffecc8 },
  glass: { walls: 0xbecdd4, ceiling: 0xd6dfe2, lamp: 0xe7f4fb },
  brick: { walls: 0xbb9680, ceiling: 0xd8c6b7, lamp: 0xffe6ce },
  server: { walls: 0x3c4966, ceiling: 0x293750, lamp: 0x70acff },
  navy: { walls: 0xa3b3c3, ceiling: 0x98add0, lamp: 0xd5e4ef },
  sage: { walls: 0xb1c8a6, ceiling: 0xc1d2b5, lamp: 0xdafbc0 },
  pink: { walls: 0xc49caa, ceiling: 0xd7bac6, lamp: 0xffbbdd },
  violet: { walls: 0xb2aabd, ceiling: 0xc0b3d4, lamp: 0xd5e4ef },
  rust: { walls: 0xbaad9f, ceiling: 0xd9c1a0, lamp: 0xd5e4ef },
  coatroom: { walls: 0x7d8198, ceiling: 0x535464, lamp: 0xffc882 },
  locker: { walls: 0xd9e9dc, ceiling: 0xd9e4df, lamp: 0xf3fff2 },
  shower: { walls: 0x8dc6bd, ceiling: 0xd4ece6, lamp: 0xe2fff5 },
  metal: { walls: 0x9c9eb4, ceiling: 0xb6b7ca, lamp: 0xd3e2ff },
  orange: { walls: 0xe0aa7d, ceiling: 0xe4c29c, lamp: 0xffcf97 },
  hedge: { walls: 0xc0e3a6, ceiling: 0xa9d393, lamp: 0xe6ffc1 },
  aquarium: { walls: 0x75b1b8, ceiling: 0xa9ced1, lamp: 0xa2f8f4 },
  garage: { walls: 0xb9b3c0, ceiling: 0x8f8a96, lamp: 0xf3e8ce },
  plush: { walls: 0xe7b4cb, ceiling: 0xf2c9db, lamp: 0xffe1e6 },
  grocery: { walls: 0xcddbc9, ceiling: 0xc3d2bd, lamp: 0xf4fff1 },
  tobacco: { walls: 0x40353d, ceiling: 0x39323b, lamp: 0xc9966f },
  sludge: { walls: 0x585e57, ceiling: 0x606359, lamp: 0xe0efa5 },
  rink: { walls: 0x92b0c9, ceiling: 0x8094ac, lamp: 0xe6f4ff },
};

function cutWallMeshes(res: Resources, root: T.Object3D) {
  const meshes: { mesh: T.Mesh; original: T.BufferGeometry }[] = [];
  root.updateWorldMatrix(true, true);
  root.traverse((node) => {
    if (node instanceof T.Mesh) meshes.push({ mesh: node, original: node.geometry });
  });
  res.own({ dispose: () => meshes.forEach(({ mesh, original }) => {
    if (mesh.geometry !== original) mesh.geometry.dispose();
  }) });
  return (holes: readonly WallHole[]) => {
    for (const { mesh, original } of meshes) {
      if (mesh.geometry !== original) mesh.geometry.dispose();
      mesh.geometry = clipWallGeometry(original, mesh.matrixWorld, holes);
    }
  };
}

function wallCutRim(res: Resources, scene: T.Scene, color: number) {
  const material = res.own(new T.MeshBasicMaterial({ color, vertexColors: true, side: T.DoubleSide }));
  const mesh = new T.Mesh(new T.BufferGeometry(), material);
  mesh.visible = false;
  scene.add(mesh);
  res.own({ dispose: () => mesh.geometry.dispose() });
  return (bounds: Parameters<typeof wallHoleRim>[0], holes: readonly WallHole[]) => {
    mesh.geometry.dispose();
    mesh.geometry = wallHoleRim(bounds, holes);
    mesh.visible = mesh.geometry.attributes.position!.count > 0;
  };
}

function wallCutVisual(res: Resources, scene: T.Scene, root: T.Object3D, wall: DestructibleWall) {
  const cut = cutWallMeshes(res, root);
  const rim = wallCutRim(res, scene, wall.wallMaterial === 'panel' ? 0xb18256 : 0xbd8268);
  let count = 0;
  return () => {
    const holes = wall.holes;
    if (!holes || holes.length === count) return;
    count = holes.length;
    cut(holes);
    rim(wall, holes);
  };
}

const APARTMENT_LIGHTS: Partial<Record<ApartmentLayout, readonly [number, number, number, number, number]>> = {
  televisions: [0x9ca9f0, 3.2, 10, 1.8, .30],
  dynasty: [0xffbb60, 8.5, 8.5, 1.8, .33],
  supply: [0xffcd86, 2.4, 5, 1.65, .32],
  sofa: [0xffc36c, 1.8, 5.2, 1.7, .53],
  rink: [0xffdf8f, 18, 10, 1.25, 0],
};

function buildZone(res: Resources, k: Kit, scene: T.Scene, level: Level, apartmentScreen?: T.MeshBasicMaterial, dynastyScreen?: T.MeshBasicMaterial) {
  const architecture = omegaMaterialMaps(res);
  const surface = (map: T.Texture, color = 0xffffff) => {
    const material = res.own(new T.MeshBasicMaterial({ map, color, vertexColors: true, side: T.DoubleSide }));
    if (level.infernal) scorchMaterial(material);
    return material;
  };
  const passageLooks = new Map<PassageTone, {
    floor: T.MeshBasicMaterial; wall: T.MeshBasicMaterial; ceiling: T.MeshBasicMaterial; lamp: T.MeshBasicMaterial;
  }>();
  const passageLook = (tone: PassageTone) => {
    let look = passageLooks.get(tone);
    if (!look) {
      const color = PASSAGE_COLORS[tone];
      const shade = (scale: number) => new T.Color(color).multiplyScalar(scale).getHex();
      look = {
        floor: surface(architecture.granite, shade(.52)),
        wall: surface(architecture.champagne, shade(.77)),
        ceiling: surface(architecture.limestone, shade(.36)),
        lamp: res.own(new T.MeshBasicMaterial({ color })),
      };
      passageLooks.set(tone, look);
    }
    return look;
  };
  const limestone = surface(architecture.limestone, 0xf7fbf8);
  const granite = surface(architecture.granite, 0xc8cfda);
  const champ = surface(architecture.champagne, 0xe7edf0);
  const walnut = surface(architecture.walnut, 0xc7d0d6);
  const opaqueGlass = surface(architecture.glass);
  const exterior = surface(architecture.granite, 0x9babb9);
  const ceilingPanel = surface(architecture.limestone, 0xbac5cc);
  const fibrous = (leaves: boolean) => res.own(texture(64, 64, (g) => {
    const random = rng(leaves ? 4041 : 19171);
    g.fillStyle = leaves ? '#284e2b' : '#d98daa';
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 950; i++) {
      const x = Math.floor(random() * 64), y = Math.floor(random() * 64);
      const n = Math.floor(random() * 5);
      g.fillStyle = leaves ? ['#31572e', '#4b743b', '#5c8845', '#72a352', '#98b965'][n]!
        : ['#c573a8', '#e19bb2', '#efa7c7', '#e9a3b7', '#efb4cc'][n]!;
      g.fillRect(x, y, leaves ? 2 + n % 3 : 1, 1 + n % 4);
    }
  }));
  const leafMap = fibrous(true), plushMap = fibrous(false);
  const ceramic = res.own(texture(64, 64, (g) => {
    g.fillStyle = '#979b99';
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) {
      g.fillStyle = (x + y * 2) % 48 ? '#f1f2ed' : '#e4e8e4';
      g.fillRect(x + 1, y + 1, 15, 15);
      g.fillStyle = '#f9fbf6';
      g.fillRect(x + 1, y + 1, 15, 1);
    }
  }));
  const roomMaterials = new Map(Object.entries(roomTones).map(([name, tones]) => {
    const paints = passagePaint[name as Finish];
    const paint = paints?.[(level.number - 1) % paints.length];
    const wallMap = name === 'hedge' ? leafMap : name === 'plush' ? plushMap : isChangingRoom(name) ? ceramic
      : name === 'coatroom' || name === 'tobacco' || name === 'orange' ? architecture.walnut
      : name === 'garage' || name === 'metal' || name === 'server' ? architecture.champagne : architecture.limestone;
    return [name, {
      wall: surface(wallMap, paint?.[0] ?? tones.walls),
      lowerWall: paint && surface(architecture.champagne, paint[1]),
      ceiling: name === 'navy' || name === 'violet' || name === 'rust' ? ceilingPanel
        : surface(architecture.limestone, tones.ceiling),
      lamp: res.own(new T.MeshBasicMaterial({ color: tones.lamp })),
    }];
  }));
  const water = res.own(texture(128, 64, (g) => {
    const r = rng(1327), tones = g.createLinearGradient(0, 0, 0, 64);
    tones.addColorStop(0, '#0a5342'); tones.addColorStop(.38, '#239c65');
    tones.addColorStop(.61, '#237553'); tones.addColorStop(1, '#0a5342');
    g.fillStyle = tones; g.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 62; i++) {
      const x = Math.floor(r() * 128), y = Math.floor(r() * 64);
      g.fillStyle = i % 5 === 0 ? '#c9ffd5df' : i % 2 ? '#63ffd691' : '#115635a0';
      const length = 8 + Math.floor(r() * 43), width = 1 + (i % 4 === 0 ? 1 : 0);
      g.fillRect(x, y, length, width);
      if (x + length > 128) g.fillRect(x - 128, y, length, width);
    }
  }));
  const outdoorRiver = surface(water, 0xe1ffc4);
  const insideRiver = surface(water, 0xc3ffa3);
  const sludge = surface(water, 0xc7ff51);
  const stoneTint = 0xdbe0df;
  const floors: Record<FloorSurface, T.MeshBasicMaterial> = {
    stone: surface(architecture.limestone, stoneTint),
    wood: surface(architecture.walnut, 0xd6c6b7),
    tile: surface(ceramic, 0xc3cbc9),
    industrial: surface(architecture.granite, 0xa2adb0),
    road: surface(architecture.granite, 0x75879d),
    bridge: surface(architecture.walnut, 0xa7835f),
    water: insideRiver,
    sludge,
  };
  const floorRepeats = new Map<T.Material, number>([
    [floors.stone, .5], [floors.wood, .68], [floors.tile, .5],
    [floors.industrial, .42], [floors.road, .36], [floors.bridge, .68],
  ]);
  const bridgeEdge = surface(architecture.champagne, 0x617f98);
  const riserMaterials = new Map<FloorSurface, T.Material>();
  const riserRepeats = new Map<T.Material, number>();
  for (const kind of ['stone', 'industrial', 'tile', 'wood', 'road'] as const) {
    const tread = floors[kind];
    const riser = surface(tread.map!, tread.color.clone().multiplyScalar(.77).getHex());
    riserMaterials.set(kind, riser);
    riserRepeats.set(riser, floorRepeats.get(tread)!);
  }
  const floorJoint = surface(architecture.champagne, 0x979fa1);
  const trimGranite = res.own(new T.MeshBasicMaterial({ map: architecture.granite, color: 0x9babb9 }));
  const serverFaces = Array.from({ length: 3 }, (_, i) => res.own(new T.MeshBasicMaterial({
    map: res.own(serverRackTexture(false, i)), color: 0xd2dde3,
  })));
  const serverBack = res.own(new T.MeshBasicMaterial({ map: res.own(serverRackTexture(true, 0)), color: 0xa2b1b8 }));
  const batches = new Map<string, { material: T.Material; data: Batch }>();
  const props = k.group(scene), face = res.own(new T.PlaneGeometry(1, 1));
  const wallDetails = new Map<number, T.Group>();
  const wallFaces = new Map<number, { source: T.BufferGeometry; material: T.Material; offset: number }[]>();
  const cutTiles = new Map<number, (holes: readonly WallHole[]) => void>();
  const detailRoot = (tile: number | undefined) => {
    if (tile === undefined) return props;
    let root = wallDetails.get(tile);
    if (!root) {
      root = k.group(scene);
      wallDetails.set(tile, root);
    }
    return root;
  };
  const random = rng(level.seed ^ 0xa111c);
  const storefrontHall = level.arenas.find((arena) => arena.theme === 'plush')!;
  const sign = (text: string, sub: string, color: boolean, p: XYZ, angle: number, width: number, height: number, parent = props) => {
    const mat = res.own(new T.MeshBasicMaterial({ map: res.own(signTexture(text, sub, color)) }));
    const panel = k.mesh(parent, face, mat, ...p, width, height, 1);
    panel.rotation.y = angle;
    return panel;
  };
  function quad(m: T.Material, p: XYZ, u: XYZ, v: XYZ, shade: number | number[], top = 1, bottom = 0, repeat = 1, wallTile?: number) {
    const key = `${m.uuid}:${Math.floor(p[0] / 16)}:${Math.floor(p[2] / 16)}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { material: m, data: { position: [], uv: [], index: [], tint: [], wallFaces: [] } };
      batches.set(key, batch);
    }
    const { position, uv, index, tint } = batch.data, n = position.length / 3;
    ([-1, 1, 1, -1] as const).forEach((dx, i) => {
      const dy = i < 2 ? -1 : 1;
      const x = p[0] + dx * u[0] / 2 + dy * v[0] / 2;
      const y = p[1] + dx * u[1] / 2 + dy * v[1] / 2;
      const z = p[2] + dx * u[2] / 2 + dy * v[2] / 2;
      position.push(x, y, z);
      const floorRepeat = floorRepeats.get(m);
      const riserRepeat = riserRepeats.get(m);
      if (floorRepeat !== undefined) uv.push(...floorUv(x, z, floorRepeat));
      else if (riserRepeat !== undefined) uv.push((u[0] ? x : z) * riserRepeat, y * riserRepeat);
      else if (m === outdoorRiver) uv.push(x / 4.5, z / 2.6);
      else if (m === insideRiver || m === sludge) uv.push(z / 4.5, x / 2.6);
      else uv.push(dx < 0 ? 0 : repeat, dy < 0 ? bottom : top);
      const light = typeof shade === 'number' ? shade : shade[i]!;
      tint.push(light, light, light);
    });
    if (wallTile !== undefined) batch.data.wallFaces.push({ tile: wallTile, offset: index.length });
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  function lights(x: number, z: number, entrance: boolean) {
    if (entrance) return .95 + .22 * (.5 + .5 * Math.cos(z * 1.5));
    return .86 + .23 * (.5 + .5 * Math.cos(x * .89 + z * .91)) + .06 * Math.cos(z * .27);
  }
  const atEntrance = (x: number, y: number) => Math.abs(x + .5 - level.start.x) <= 2 && y >= Math.floor(level.introPack.y) - 2;
  const surfaceLight = (cell: Cell, x: number, y: number, entrance: boolean) =>
    cell.sector === 'street' ? .92 : cell.sector === 'dodo' ? 1.04
      : cell.finish === 'coatroom' ? .64 + .14 * Math.max(0, Math.cos((y - level.start.y) * 1.1))
      : cell.dim ? (cell.finish === 'aquarium' ? .39 : .59) + .08 * Math.cos(x * 2 + y) : lights(x, y, entrance);
  // All tiles touching a floor vertex use the same light sample for that surface.
  const floorLight = (kind: FloorSurface, x: number, y: number) => {
    let light = 0, count = 0;
    for (const dx of [-1, 0]) for (const dy of [-1, 0]) {
      const cell = cellAt(level, x + dx, y + dy);
      if (!cell || floorSurface(cell) !== kind) continue;
      light += surfaceLight(cell, x, y, atEntrance(x + dx, y + dy)) * (cell.sector === 'street' ? .95 : .91);
      count++;
    }
    return count ? light / count : 1;
  };
  const ceilingLight = res.own(new T.MeshBasicMaterial({ color: 0xf4eac1 }));
  const coldLight = res.own(new T.MeshBasicMaterial({ color: 0xa3d3d4 }));
  const floorIce = res.own(new T.MeshBasicMaterial({
    map: res.own(frostTexture()), color: 0xcde8ed, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1,
  }));
  const icicle = k.mat(0x87bed8), iceLight = k.mat(0xc6eafa);
  const decoration = rng(level.seed ^ 0x2e9acc);
  const rink = level.iceRink?.embedded ? level.iceRink : undefined;
  const coldDrape = (x: number, y: number, h: number, ceiling: number, dx: number, dy: number, wallTile: number | undefined) => {
    const n = decoration();
    const px = x + .5 + dx * .36, pz = y + .5 + dy * .36;
    if (n < .64) {
      const spot = k.mesh(props, face, floorIce, px, h + .014, pz,
        .68 + decoration() * 1.3, .39 + decoration() * .43, 1);
      spot.rotation.set(-Math.PI / 2, 0, dx ? Math.PI / 2 : 0);
      if (n < .26) {
        k.mesh(props, k.ball, iceLight, px, h + .064, pz, dx ? .22 : .47, .095 + decoration() * .11, dx ? .47 : .22);
        k.mesh(props, k.ball, icicle, px - dx * .06, h + .078, pz - dy * .06, .21, .13, .23);
      }
    }
    if (n < .34) {
      const edgeX = x + .5 + dx * .44, edgeZ = y + .5 + dy * .44;
      for (let i = 0; i < 2 + Math.floor(n * 8); i++) {
        const length = .16 + decoration() * .67, spread = (i - 1) * .18;
        const drop = k.mesh(detailRoot(wallTile), k.cone, i % 2 ? icicle : iceLight,
          edgeX + dy * spread, ceiling - length * .5, edgeZ - dx * spread, .07, length, .075);
        drop.rotation.z = Math.PI + (decoration() - .5) * .16;
      }
    }
  };
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
    const c = terrainBeforeBreaches(level, x, y);
    if (!c) continue;
    const { sector, finish, floor: h, ceiling } = c;
    if (finish === 'rink' && rink?.room) continue;
    const overRink = rink && finish === 'rink' && x >= rink.left && x < rink.right && y >= rink.top && y < rink.bottom;
    const outdoor = sector === 'street';
    const passage = c.passageTone && passageLook(c.passageTone);
    const room = roomMaterials.get(finish);
    const server = finish === 'server';
    const coatroom = finish === 'coatroom';
    const changingRoom = isChangingRoom(finish);
    const entry = atEntrance(x, y);
    const atrium = Math.abs(x + .5 - storefrontHall.x) < storefrontHall.width / 2
      && Math.abs(y + .5 - storefrontHall.y) < storefrontHall.depth / 2;
    const edges = compass.filter(([dx, dy]) => !terrainBeforeBreaches(level, x + dx, y + dy)).length;
    const threshold = isStairTread(c);
    const light = (dx: number, dy: number) => surfaceLight(c, x + dx, y + dy, entry);
    const kind = floorSurface(c);
    const groundShades = [floorLight(kind, x, y + 1), floorLight(kind, x + 1, y + 1),
      floorLight(kind, x + 1, y), floorLight(kind, x, y)];
    const tile = passage ? passage.floor : c.river === 'water' && outdoor ? outdoorRiver : floors[kind];
    for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
      if (!hasFloorJoint(c, terrainBeforeBreaches(level, x + dx, y + dy))) continue;
      quad(floorJoint, [x + .5 + dx * .5, h + .012, y + .5 + dy * .5],
        [dx ? .08 : 1, 0, 0], [0, 0, dy ? -.08 : -1], light(.5, .5) * .78);
    }
    const bridgeRow = c.bridgeRow;
    if (bridgeRow === undefined && !overRink) {
      quad(tile, [x + .5, h + (c.river === 'water' ? .35 : 0), y + .5], [1, 0, 0], [0, 0, -1], groundShades);
    }
    if (c.river === 'bridge') {
      for (let strip = 0; strip < 4; strip++) {
        const z = y + strip * .25;
        if (bridgeRow !== undefined) {
          const from = bridgeRise(z - bridgeRow), to = bridgeRise(z + .25 - bridgeRow);
          quad(floors.bridge, [x + .5, (from + to) * .5, z + .125], [1, 0, 0], [0, from - to, -.25], .91);
          for (const dx of [-1, 1]) {
            if (cellAt(level, x + dx, y)?.river !== 'water') continue;
            const edgeX = x + (dx > 0 ? 1 : 0);
            quad(floors.bridge, [edgeX, (from + to) * .5 - .12, z + .125], [0, dx * (from - to), -.25 * dx], [0, .24, 0], .70);
            const railX = x + .5 + dx * BRIDGE_RAIL_OFFSET;
            const railSlope = Math.atan2(from - to, .25);
            const span = Math.hypot(.25, to - from) + .012;
            const railY = (from + to) / 2;
            for (const [height, color, thickness] of [[BRIDGE_RAIL_HEIGHT, 0x839faf, .08], [.82, 0x536f80, .045]] as const) {
              const bar = k.block(props, color, railX, railY + height, z + .125, thickness, thickness, span);
              bar.rotation.x = railSlope;
            }
            if (strip === 0) {
              k.block(props, 0x304c64, railX, from + BRIDGE_RAIL_HEIGHT / 2, z, .085, BRIDGE_RAIL_HEIGHT, .085);
            }
            if (strip === 3 && cellAt(level, x, y + 1)?.bridgeRow === undefined) {
              k.block(props, 0x304c64, railX, to + BRIDGE_RAIL_HEIGHT / 2, z + .25, .085, BRIDGE_RAIL_HEIGHT, .085);
            }
          }
        }
        const plank = bridgeRow === undefined ? h : bridgeRise(z + .05 - bridgeRow);
        quad(bridgeEdge, [x + .5, plank + .011, z + .05], [1, 0, 0], [0, 0, -.026], .66);
      }
      if (bridgeRow === undefined && !level.wading) {
        for (const [dx, dy] of compass) if (cellAt(level, x + dx, y + dy)?.river === 'water') {
          const rail = k.group(props, x + .5 + dx * BRIDGE_RAIL_OFFSET, h, y + .5 + dy * BRIDGE_RAIL_OFFSET);
          rail.rotation.y = dy ? Math.PI / 2 : 0;
          k.block(rail, 0x304c64, 0, .51, -.31, .074, 1.02, .075);
          k.block(rail, 0x839faf, 0, 1.01, 0, .091, .072, 1.02);
          k.block(rail, 0x536f80, 0, .43, 0, .049, .041, 1.02);
        }
      }
    }
    if (outdoor && !c.river && !threshold && (x % 4 === 0 || y % 6 === 0) && edges === 0) {
      const stripeWidth = x % 4 === 0 ? .055 : .75;
      quad(limestone, [x + .5, h + .009, y + .5], [stripeWidth, 0, 0], [0, 0, x % 4 === 0 ? .77 : -.055], .64);
    }
    if (!outdoor) {
      if (finish !== 'garage') quad(passage ? passage.ceiling : room?.ceiling ?? ceilingPanel, [x + .5, ceiling, y + .5], [1, 0, 0], [0, 0, 1],
        [light(0, 0), light(1, 0), light(1, 1), light(0, 1)]);
      const centered = sector === 'stairs' ? !!cellAt(level, x - 1, y) && !!cellAt(level, x + 1, y)
        : entry ? x === Math.floor(level.start.x) : (x + y * 3) % 5 === 0;
      if (centered && !server && !c.dim && !c.partition && finish !== 'garage' && (entry ? y % 4 === 1 : sector === 'stairs' ? y % 4 === 0 : y % 2 === 0)) {
        const sizeX = entry ? 1.02 : .57, sizeZ = entry ? .38 : .82;
        k.block(props, 0x272b2a, x + .5, ceiling - .025, y + .5, sizeX + .1, .12, sizeZ + .12);
        k.mesh(props, k.box, passage ? passage.lamp : sector === 'stairs' ? coldLight : room?.lamp ?? ceilingLight,
          x + .5, ceiling - .09, y + .5, sizeX, .035, sizeZ);
        if (entry) {
          k.block(props, 0x4f4d40, x + .5, ceiling - .113, y + .5, sizeX, .01, .025);
          k.block(props, 0x615f51, x + .5, ceiling - .113, y + .42, sizeX, .01, .015);
        }
      }
    }
    const partitionTile = level.wallBreaches && c.partition ? at(x, y) : undefined;
    if (c.partition) quad(room?.wall ?? champ, [x + .5, h + c.cover!, y + .5], [1, 0, 0], [0, 0, -1], .83, 1, 0, 1, partitionTile);
    for (const [dx, dy] of compass) {
      const other = terrainBeforeBreaches(level, x + dx, y + dy);
      const boundaryTile = level.wallBreaches && !other ? at(x + dx, y + dy) : undefined;
      let wallTile: number | undefined;
      const slope = other && other.floor !== h;
      const seam = .017;
      const shadow = dx ? .87 : .98;
      const side = (bottom: number, top: number, material: T.Material, bv = 0, tv = 1, recess = 0) => {
        if (top <= bottom) return;
        quad(material, [x + .5 + dx * (.5 - recess), (bottom + top) / 2, y + .5 + dy * (.5 - recess)],
          [-dy * (1 + seam), 0, dx * (1 + seam)], [0, top - bottom, 0],
          [.80, .84, 1, .96].map((t) => t * light(.5, .5) * shadow), tv, bv, 1, wallTile);
      };
      const cladding = (bottom: number, top: number) => {
        if (passage) {
          side(bottom, top, passage.wall);
          side(bottom + .16, Math.min(top, bottom + .21), passage.lamp);
          return;
        }
        if (top - bottom < .45 || sector === 'stairs') {
          side(bottom, top, champ);
          return;
        }
        if (coatroom) {
          side(bottom, Math.min(top, bottom + .13), walnut);
          side(bottom + .13, top, room!.wall, 0, 1);
          return;
        }
        if (server || changingRoom) {
          side(bottom, top, room!.wall, 0, changingRoom ? top - bottom : 1);
          if (server) side(bottom + .11, bottom + .19, room!.lamp);
          return;
        }
        const glass = sector !== 'dodo' && (atrium || finish === 'glass' || (entry && (dx === level.windowAim || dy !== 0)));
        const wall = room?.wall ?? champ;
        const skirting = Math.min(top, bottom + .25);
        const transom = Math.min(top, bottom + 2.61);
        const lowerWall = room?.lowerWall;
        const glassFrame = finish === 'glass' ? lowerWall : undefined;
        side(bottom - seam, skirting, glassFrame ?? walnut);
        if (lowerWall && !glass) {
          const dado = Math.min(transom, bottom + 1.04);
          side(skirting, dado, lowerWall);
          side(dado, transom, wall);
        } else {
          side(skirting, transom, glass ? opaqueGlass : wall);
        }
        side(transom, top + seam, glass ? glassFrame ?? walnut : wall, 0, Math.max(.1, (top - transom) * .56));
        if (glass && transom - bottom > 1.2) {
          const wx = x + .5 + dx * .48, wz = y + .5 + dy * .48;
          const root = detailRoot(wallTile);
          k.block(root, glassFrame?.color.getHex() ?? 0x31414a, wx - dy * .485, (bottom + transom) / 2, wz + dx * .485,
            dx ? .032 : .062, transom - bottom, dy ? .032 : .062);
          k.block(root, 0x586b71, wx, transom, wz, dx ? .038 : .998, .051, dy ? .038 : .998);
        }
      };
      if (c.partition && !other?.partition) {
        wallTile = partitionTile;
        const top = h + c.cover!;
        side(h, top, room?.wall ?? champ);
        if (finish !== 'hedge') {
          side(h + .47, h + .60, granite);
          side(top - .13, top, walnut);
        }
        wallTile = undefined;
      }
      if (!outdoor && h > 0 && (!other || other.sector === 'street')) {
        side(Math.max(0, other?.floor ?? 0) - .10, h + .012, exterior);
      }
      if (!other && sector === 'stairs') {
        const rail = k.group(detailRoot(boundaryTile), x + .5 + dx * .46, h, y + .5 + dy * .46);
        rail.rotation.y = dy ? Math.PI / 2 : 0;
        k.block(rail, 0x435164, 0, .41, -.39, .052, .83, .052);
        k.block(rail, 0x667a89, 0, .84, 0, .065, .056, 1.02);
      }
      if (!other) {
        wallTile = boundaryTile;
        const opening = wallOpening(level, x, y, dx, dy);
        if (opening) {
          side(h - seam, Math.min(ceiling, opening.bottom) + seam, champ);
          side(Math.max(h, opening.top) - seam, ceiling + seam, champ);
          continue;
        }
        if (!outdoor && !changingRoom && sector !== 'dodo' && y >= 22 && !entry && ((x * 43 + y * 19 + dx * 3 + dy * 7) % 13) === 0) {
          coldDrape(x, y, h, ceiling, dx, dy, wallTile);
        }
        if (outdoor) {
          // Opaque full-thickness plinths, with the cap extending past the edge.
          const cap = h + (threshold ? .84 : 1.13);
          if (!c.river && !threshold && (x * 17 + y * 3 + dx * 5 + dy * 11) % 4 !== 0) {
            const px = x + .5 + dx * .38, pz = y + .5 + dy * .38;
            const drift = k.mesh(props, face, floorIce, px, h + .016, pz, .96, .43, 1);
            drift.rotation.set(-Math.PI / 2, 0, dx ? Math.PI / 2 : 0);
            if ((x + y) % 3 === 0) {
              k.mesh(props, k.ball, iceLight, px, h + .045, pz, dx ? .13 : .35, .077, dy ? .13 : .35);
            }
          }
          side(Math.min(-.21, h - seam), cap, exterior);
          k.mesh(detailRoot(wallTile), k.box, trimGranite, x + .5 + dx * .455, cap - .07, y + .5 + dy * .455,
            dx ? .18 : 1.06, .17, dy ? .18 : 1.06);
        } else {
          cladding(h, ceiling);
        }
      } else {
        if (slope && other.floor > h) {
          const top = Math.min(other.floor, ceiling) + seam;
          const riser = (threshold || isStairTread(other)) && riserMaterials.get(floorSurface(other));
          if (atrium && top - h > 1.3) {
            side(h - seam, h + .36, walnut);
            side(h + .35, top - .16, opaqueGlass, 0, Math.max(1, (top - h) / 2.35));
            side(top - .17, top, champ);
          } else if (riser) side(h, top - seam, riser);
          else side(h - seam, top, outdoor ? exterior : granite);
        }
        if (!outdoor && other.ceiling < ceiling) side(Math.max(h, other.ceiling) - seam, ceiling + seam, champ);
      }
    }
  }
  for (const [index, opening] of level.slits) {
    if (opening.axis !== 'y') continue;
    const x = index % SIZE + .5, y = Math.floor(index / SIZE) + .5;
    const height = opening.top - opening.bottom;
    const tile = level.wallBreaches ? index : undefined;
    quad(champ, [x, opening.bottom, y], [1, 0, 0], [0, 0, -1], .68, 1, 0, 1, tile);
    quad(champ, [x, opening.top, y], [1, 0, 0], [0, 0, 1], .84, 1, 0, 1, tile);
    for (const side of [-1, 1]) {
      quad(champ, [x + side * .5, opening.bottom + height / 2, y], [0, 0, side], [0, height, 0], .74, 1, 0, 1, tile);
    }
  }
  for (const { catwalk } of level.arenas) {
    if (!catwalk) continue;
    quad(floors.industrial, [catwalk.x, catwalk.top, catwalk.y], [catwalk.w * 2, 0, 0], [0, 0, -catwalk.d * 2], .88);
  }
  for (const { material, data } of batches.values()) {
    const g = res.own(new T.BufferGeometry());
    g.setAttribute('position', new T.Float32BufferAttribute(data.position, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(data.uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(data.tint, 3));
    g.setIndex(data.index);
    for (const { tile, offset } of data.wallFaces) {
      const range = { source: g, material, offset };
      const ranges = wallFaces.get(tile);
      if (ranges) ranges.push(range);
      else wallFaces.set(tile, [range]);
    }
    scene.add(new T.Mesh(g, material));
  }

  const arrowMaterial = res.own(new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  const arrows = new T.Mesh(res.own(makeRouteArrowGeometry(level)), arrowMaterial);
  arrows.name = 'floor-route-arrows';
  scene.add(arrows);
  for (const arena of level.arenas) {
    const h = floorAt(level, arena.x, arena.y), halfX = arena.width / 2, halfZ = arena.depth / 2;
    const root = k.group(props, arena.x, h, arena.y);
    for (let i = 0; i < arena.rail.length; i++) {
      const post = arena.rail[i]!;
      k.block(props, 0x4c5360, post.x, post.z + .43, post.y, .06, .86, .065);
      const next = arena.rail[i + 1];
      if (next) {
        const metal = arena.theme === 'plush' ? 0xb79186 : arena.theme === 'factory' ? 0xa39b65 : 0x768394;
        const direction = new T.Vector3(next.x - post.x, next.z - post.z, next.y - post.y);
        const rail = k.block(props, metal, (next.x + post.x) / 2, (next.z + post.z) / 2 + .84,
          (next.y + post.y) / 2, direction.length() + .08, .087, .071);
        rail.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), direction.normalize());
      }
    }
    if (arena.catwalk) {
      const deck = arena.catwalk;
      const length = deck.w * 2;
      k.block(props, 0x454958, deck.x, deck.top - .059, deck.y, length, .102, deck.d * 2);
      for (const side of [-1, 1]) {
        const y = deck.y + side * (deck.d - .07);
        k.block(props, 0xb09354, deck.x, deck.top + .86, y, length, .07, .06);
        for (let x = deck.x - deck.w + .08; x < deck.x + deck.w; x += .9) {
          k.block(props, 0x495761, x, deck.top + .43, y, .062, .86, .058);
        }
        for (const x of [deck.x - deck.w + .85, deck.x + deck.w - .85]) {
          const from = deck.top + .96;
          const to = h + arena.roof;
          k.block(props, 0x424a52, x, (from + to) / 2, y, .092, to - from, .096);
        }
      }
    }
    if (arena.theme === 'plush') {
      const lamp = res.own(new T.MeshBasicMaterial({ color: 0xffd6e8 }));
      for (const side of [-1, 1]) {
        for (let x = -halfX + 1.9; x < halfX - 1; x += 3.35) {
          k.orb(root, 0xd19dbc, x, .27, side * (halfZ - .95), 1.27, .55, .88);
          k.orb(root, 0xe8bdd5, x - .33, .58, side * (halfZ - .64), .81, .62, .53);
        }
        k.block(root, 0x543c58, side * halfX * .54, arena.roof - 1.0, 0, .064, 1.70, .064);
        k.mesh(root, k.rounded, lamp, side * halfX * .54, arena.roof - 1.9, 0, .73, .22, .73);
      }
    } else if (arena.theme === 'factory') {
      for (const x of [-halfX * .58, halfX * .58]) {
        k.block(root, 0x363743, x, arena.roof - 1.17, 0, .29, .36, arena.depth - .15);
        k.block(root, 0x72593a, x, arena.roof - 1.37, 0, .47, .07, arena.depth - .16);
        for (const side of [-1, 1]) {
          k.block(root, 0x3f353a, x, arena.roof - .45, side * halfZ * .79, .18, 1.2, .18);
        }
      }
      for (const side of [-1, 1]) {
        k.mesh(root, k.cylinder, k.mat(0x886045), 0, 4.89, side * (halfZ - .48), .17, arena.width - 1.4, .17).rotation.z = Math.PI / 2;
        k.mesh(root, k.cylinder, k.mat(0x565b62), 0, 5.35, side * (halfZ - .61), .15, arena.width - 1.4, .15).rotation.z = Math.PI / 2;
      }
    } else if (arena.theme === 'gray') {
      for (const row of [-3, 1, 5]) {
        k.block(root, 0x2a3e50, 0, arena.roof - .33, row + .66, arena.width - 3.3, .20, .36);
        k.block(root, 0x60727a, 0, arena.roof - .46, row + .66, arena.width - 3.3, .04, .27);
      }
      for (const x of [-halfX + 4, 0, halfX - 4]) {
        for (const y of [-1, 3]) {
          k.block(root, 0x3a4952, x, 3.55, y, 2.45, .12, .32);
          k.mesh(root, k.box, coldLight, x, 3.48, y, 2.32, .045, .23);
        }
      }
    } else if (arena.theme === 'cubicles') {
      for (const x of [-halfX * .65, 0, halfX * .65]) {
        k.block(root, 0x444c50, x, arena.roof - .38, 0, .14, .74, .14);
        k.block(root, 0x34383e, x, arena.roof - .79, 0, 2.85, .12, .62);
        k.mesh(root, k.box, ceilingLight, x, arena.roof - .874, 0, 2.69, .055, .49);
      }
    }
  }

  let poseSysadmin: ReturnType<typeof makeSysadmin> | undefined;
  const migrationScreens: T.Mesh[] = [];
  if (level.linearOpening) {
    const cocoa = level.heals[0]!;
    const side = Math.sign(cocoa.cup.x - cocoa.x);
    k.block(props, 0x254d59, cocoa.x + side * 1.11, cocoa.cup.z - .53, cocoa.y, .76, 1.06, 1.10);
    const logo = res.own(new T.MeshBasicMaterial({ map: res.own(drinkitMarquee()) }));
    k.mesh(props, face, logo, cocoa.x + side * 1.47, cocoa.cup.z + .85, cocoa.y, 1.63, .36, 1).rotation.y = -side * Math.PI / 2;
  } else {
    const booth = level.migrationBooth;
    const boothRoot = k.group(props, booth.x, booth.z, booth.y);
    k.block(boothRoot, 0x495966, 0, .49, -.13, 3.85, .98, .66);
    k.block(boothRoot, 0x8c9eae, 0, 1.0, -.16, 3.98, .105, .78);
    k.block(boothRoot, 0x435167, 0, 2.72, .65, 3.97, .16, 2.12);
    for (const x of [-1.92, 1.92]) k.block(boothRoot, 0x495966, x, 1.32, -.43, .14, 2.64, .17);
    const deskActors = k.group(scene, booth.x, booth.z, booth.y);
    deskActors.visible = !level.infernal;
    poseSysadmin = makeSysadmin(k, boothRoot, deskActors, level.mazeEncounters);
    k.block(boothRoot, 0x35404d, -.55, 1.58, .55, 1.56, .83, .15);
    sign('ПОСТ СИСАДМИНА', 'ОБЛАЧНАЯ МИГРАЦИЯ', false, [booth.x, booth.z + 2.52, booth.y - .44], Math.PI, 3.72, .48);
    for (const [title, sub] of [
      ['ПЕРЕЕЗД В AZURE', 'КОПИРУЕМ СЕРВЕРЫ'],
      ['В ЯНДЕКС CLOUD', 'ПЕРЕКЛЮЧАЕМ ТРАФИК'],
      ['В НОВОЕ ОБЛАКО', 'СНОВА ПЕРЕЕЗЖАЕМ'],
    ] as const) {
      const screen = sign(title, sub, false, [booth.x - .55, booth.z + 1.58, booth.y + .463], Math.PI, 1.44, .71);
      migrationScreens.push(screen);
      scene.add(screen);
    }
  }

  for (const s of level.signs) {
    const width = s.width ?? .92;
    const backing = [-width / 2 + .03, 0, width / 2 - .03].every((offset) => {
      const x = s.x + s.dy * offset, y = s.y - s.dx * offset;
      return !!cellAt(level, x, y) && !cellAt(level, x - s.dx, y - s.dy)
        && !wallOpening(level, Math.floor(x), Math.floor(y), -s.dx, -s.dy);
    });
    if (!backing) continue;
    const h = floorAt(level, s.x, s.y);
    const hanging = level.wallHangings?.get(s);
    const panel = sign(s.text, s.sub, cellAt(level, s.x, s.y)?.sector === 'dodo',
      [s.x - s.dx * .488, h + 2.23, s.y - s.dy * .488], Math.atan2(s.dx, s.dy), width, s.width ? .67 : .33);
    if (hanging) panel.userData.hanging = hanging;
  }
  for (const p of level.props) {
    const h = floorAt(level, p.x, p.y), root = k.group(props, p.x, h, p.y);
    root.rotation.y = p.facing;
    if (p.kind === 'crate' && p.breakable !== undefined) continue;
    if (level.wallBreaches) root.userData.fixture = p;
    const cell = cellAt(level, p.x, p.y);
    const cold = cell?.sector !== 'dodo' && cell?.finish !== 'coatroom' && !isChangingRoom(cell?.finish);
    const dust = (x: number, y: number, z: number, w: number, d: number) => {
      if (!cold) return;
      k.orb(root, 0xc8dbe1, x, y + .024, z, w, .092, d);
      k.orb(root, 0xe0edf1, x - w * .31, y + .06, z + d * .11, w * .52, .075, d * .73);
    };
    if (p.kind === 'fountain') amberFountain(k, root, res);
    else if (p.kind === 'rhino') rhinoStatue(k, root);
    else if (p.kind === 'sculpture') goldSculpture(k, root);
    else if (p.kind === 'car') parkedCar(k, root, [0x7e293e, 0x304c61, 0xb0996b, 0x587552, 0x908b99][Math.floor(p.x + p.y) % 5]!);
    else if (p.kind === 'desk' || p.kind === 'bigDesk' || p.kind === 'bench') {
      const computer = p.kind !== 'bench', big = p.kind === 'bigDesk';
      const height = computer ? .75 : .49, width = big ? 2.46 : computer ? .94 : 1.86, depth = big ? 1.13 : .55;
      k.block(root, computer || cell?.finish === 'locker' || cell?.finish === 'coatroom' ? 0x856347 : 0x596565, 0, height, 0, width, .095, depth);
      k.block(root, 0x604d45, 0, height - .085, -depth * .41, width * .92, .11, .088);
      for (const side of [-1, 1]) {
        if (big) {
          k.block(root, 0x4b4242, side * width * .355, .34, .0, .47, .68, depth * .78);
          for (const y of [.26, .48]) k.block(root, 0xae9479, side * width * .355, y, depth * .40, .24, .041, .026);
        } else {
          k.block(root, 0x41373a, side * width * .40, height * .48, 0, .084, height, .4);
        }
      }
      if (computer) {
        k.block(root, 0xc4ba9b, .03, .81, big ? .32 : .18, big ? .50 : .293, .032, big ? .22 : .12);
        k.block(root, 0x65504a, -width * .30, .82, -.041, .12, .098, .12);
        k.block(root, 0x394655, width * .32, .34, -.15, .21, .62, .30);
        for (let i = 0; i < 3; i++) k.mesh(root, k.box, coldLight, width * .32, .34 + i * .03, .008, .045, .008, .011);
        if (big) {
          k.block(root, 0xa69381, -width * .32, .85, .31, .41, .10, .27);
          k.block(root, 0x9a5a4a, -width * .31, .925, .29, .36, .049, .25);
          k.block(root, 0x394756, 0, .30, .83, .48, .075, .45);
          k.block(root, 0x485661, 0, .52, 1.01, .45, .41, .071).rotation.x = -.13;
          k.block(root, 0x373f4a, 0, .164, .82, .059, .29, .062);
        }
      }
      dust(-width * .30, height + .065, -.09, width * .205, depth * .35);
      dust(width * .405, height + .05, depth * .16, width * .12, depth * .22);
    } else if (p.kind === 'counter') {
      k.block(root, 0x64504b, 0, .47, 0, 2.76, .94, .83);
      k.block(root, 0x3a484c, 0, .35, .43, 2.56, .58, .073);
      k.block(root, 0xa77562, 0, .97, 0, 2.84, .096, .91);
      k.block(root, 0xc9b498, .71, 1.022, .08, .47, .022, .30);
      k.block(root, 0x394951, -.96, 1.11, -.19, .28, .22, .22);
      dust(.84, 1.016, -.12, .44, .29);
      dust(-1.13, 1.02, .20, .29, .23);
    } else if (p.kind === 'copier') {
      k.block(root, 0x42494f, 0, .40, 0, .76, .79, .59);
      k.block(root, 0x888c8a, 0, .84, 0, .80, .24, .64);
      k.block(root, 0xc2c2a8, 0, 1.00, -.045, .69, .11, .55);
      k.block(root, 0x2f4048, 0, .69, .305, .54, .085, .034);
      k.mesh(root, k.box, coldLight, .26, .96, .247, .11, .03, .063);
      dust(-.16, 1.05, -.12, .24, .16);
    } else if (p.kind === 'locker') {
      k.block(root, 0x415a55, 0, .98, 0, .99, 1.94, .61);
      for (const x of [-.245, .245]) {
        k.block(root, Math.floor(p.x) % 3 === 0 ? 0x94b3a1 : 0x678e80, x, 1.01, .317, .46, 1.80, .039);
        for (let line = 0; line < 3; line++) k.block(root, 0x3a5259, x, 1.70 + line * .042, .341, .26, .018, .013);
        k.block(root, 0x34464d, x + .13, .97, .35, .041, .20, .037);
        k.block(root, 0xc1cbbd, x, 1.60, .341, .11, .046, .012);
      }
      dust(-.16, 1.95, .09, .29, .19);
    } else if (p.kind === 'shower') {
      k.block(root, 0x526e76, 0, .08, 0, 1.79, .16, 1.80);
      k.block(root, 0x9fb2b4, 0, .174, 0, 1.61, .037, 1.67);
      for (const x of [-.84, .84]) {
        k.block(root, 0x78959b, x, .38, 0, .09, .68, 1.82);
        k.block(root, 0x58717a, x, 1.30, -.45, .045, 1.16, .78);
      }
      k.block(root, 0x6f8f94, 0, 1.13, -.855, 1.8, 2.23, .105);
      k.block(root, 0xa1b6b6, 0, 1.49, -.766, .063, 1.22, .051);
      k.block(root, 0x8fa9b0, 0, 2.11, -.57, .061, .063, .38);
      k.mesh(root, k.cylinder, k.mat(0xb3cbd2), 0, 2.073, -.369, .176, .069, .176);
      k.block(root, 0x485c65, 0, .199, .05, .26, .014, .26);
      for (let i = -2; i <= 2; i++) k.block(root, 0xa7b6bc, i * .041, .211, .05, .018, .012, .22);
      dust(.29, .195, -.22, .39, .33);
      const drop = k.mesh(root, k.cone, icicle, .09, 1.90, -.4, .045, .28, .047);
      drop.rotation.z = Math.PI;
    } else if (p.kind === 'partition') {
      k.block(root, 0x73564a, 0, .59, 0, 1.9, 1.18, .15);
      k.block(root, 0xb4936d, 0, .61, .084, 1.76, .92, .035);
      for (const x of [-.90, .90]) k.block(root, 0x5c4a45, x, .58, .008, .076, 1.23, .29);
      k.block(root, 0x935e3d, 0, 1.19, 0, 1.91, .062, .23);
    } else if (p.kind === 'column') {
      const here = cellAt(level, p.x, p.y)!;
      const height = here.ceiling - h;
      const warm = here.finish === 'pink';
      k.block(root, warm ? 0x866478 : 0x4b606b, 0, height / 2, 0, .91, height, .91);
      for (const z of [-.464, .464]) k.block(root, warm ? 0xbc9298 : 0x728b97, 0, height / 2, z, .13, height - .24, .032);
      for (const y of [.14, height - .15]) k.block(root, warm ? 0x684b65 : 0x363f49, 0, y, 0, 1, .29, 1);
      k.block(root, warm ? 0xb58b80 : 0xa69561, 0, 1.17, 0, .98, .09, .98);
      dust(.09, .295, .437, .29, .083);
    } else if (p.kind === 'rack') {
      const height = cellAt(level, p.x, p.y)!.ceiling - h;
      k.block(root, 0x283b49, 0, height / 2, 0, .991, height, .965);
      const front = serverFaces[(Math.floor(p.x) + Math.floor(p.y)) % serverFaces.length]!;
      k.mesh(root, face, front, 0, height * .50, .488, .915, height - .34, 1);
      k.mesh(root, face, serverBack, 0, height * .50, -.488, .915, height - .34, 1).rotation.y = Math.PI;
      k.block(root, 0x51646c, 0, .12, .494, .92, .13, .038);
      k.block(root, 0x384955, 0, height - .22, 0, 1, .42, 1);
      dust(.05, height - .43, .486, .35, .045);
    } else if (p.kind === 'cabinet') {
      k.block(root, 0x686966, 0, .93, 0, .82, 1.86, .63);
      for (const y of [.27, .64, 1.01, 1.38, 1.69]) {
        k.block(root, 0x797871, 0, y, .327, .69, .25, .052);
        k.block(root, 0x303a42, 0, y, .36, .23, .043, .038);
      }
      dust(.04, 1.86, .17, .33, .22);
    } else if (p.kind === 'plant') {
      plazaPalm(k, root);
    } else if (p.kind === 'tree') {
      k.mesh(root, k.cylinder, k.mat(0x524645), 0, .39, 0, .19, .78, .19);
      k.block(root, 0x594c39, 0, 1.29, 0, .17, 1.54, .17);
      for (let i = 0; i < 3; i++) {
        const radius = .98 - i * .218, y = 1.93 + i * .53;
        k.mesh(root, k.cone, k.mat(i % 2 ? 0x436454 : 0x355851), 0, y, 0, radius, 1.176, radius).rotation.y = i;
        k.mesh(root, k.cone, k.mat(0xbad1de), 0, y + .17, 0, radius * .83, 1.008, radius * .83).rotation.y = i;
      }
    } else if (p.kind === 'crate') {
      for (let i = 0; i < 3; i++) {
        k.block(root, i % 2 ? 0x7c6957 : 0x8e7963, 0, .17 + i * .32, 0, .72, .31, .53);
        k.block(root, 0xb9aa7c, 0, .205 + i * .32, .268, .25, .079, .012);
      }
    } else {
      k.mesh(root, k.cylinder, k.mat(0x464655), 0, 1.37, 0, .068, 2.74, .068);
      k.block(root, 0x584b44, 0, 2.78, 0, .48, .11, .42);
      k.mesh(root, k.box, ceilingLight, 0, 2.71, 0, .42, .062, .36);
    }
  }

  omegaArchitecture(res, k, props, level, architecture);
  {
    const flowers = [0xfcae62, 0xe96fb3, 0xfad45e, 0xe7f2c5, 0x9895ff];
    const plants = rng(level.seed ^ 0x1fb51a);
    for (const [index, cell] of level.grid.entries()) {
      if (cell?.finish !== 'hedge') continue;
      const x = index % SIZE, y = Math.floor(index / SIZE);
      const inGarden = (column: number, row: number) => {
        const neighbor = level.grid[at(column, row)];
        return neighbor?.finish === 'hedge' && neighbor.secret === cell.secret;
      };
      const edge = !inGarden(x - 1, y) || !inGarden(x + 1, y) || !inGarden(x, y - 1) || !inGarden(x, y + 1);
      if (!cell.secret && !edge) continue;
      if (!edge && plants() < .78) continue;
      for (let i = 0; i < (edge ? 3 : 1); i++) {
        const px = x + .17 + plants() * .67, py = y + .17 + plants() * .67;
        const tall = .18 + plants() * (edge ? .71 : .16);
        k.mesh(props, k.cylinder, k.mat(0x4e8839), px, cell.floor + tall * .5, py, .035, tall, .035);
        k.orb(props, flowers[Math.floor(plants() * flowers.length)]!, px, cell.floor + tall, py, .13, .087, .13);
        k.orb(props, 0xf9e568, px, cell.floor + tall + .045, py, .050, .040, .050);
      }
    }
  }
  for (const market of level.markets) passageMarket(res, k, props, market, floorAt(level, market.x, market.y));
  officeBlocks(res, k, props, level, architecture);

  // The courtyard exposes the exterior of the tower you just descended.
  const goal = level.goal.x;
  const snow = res.own(snowFloorTexture());
  snow.repeat.set(125, 121);
  const snowMargin = 39, snowSpan = SIZE + 2 * snowMargin;
  // Recessed liquids sit below the snow plane and need clear openings in it.
  const snowCoverage = res.own(texture(snowSpan, snowSpan, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, snowSpan, snowSpan);
    g.fillStyle = '#000';
    level.grid.forEach((cell, index) => {
      if ((cell?.sector === 'street' && cell.river === 'water') || cell?.finish === 'sludge' || cell?.river === 'slime') {
        g.fillRect(snowMargin + index % SIZE, snowMargin + Math.floor(index / SIZE), 1, 1);
      }
    });
  }));
  snowCoverage.minFilter = T.NearestFilter;
  snowCoverage.generateMipmaps = false;
  const ground = res.own(new T.MeshBasicMaterial({ map: snow, alphaMap: snowCoverage, alphaTest: .5, color: 0x8997a6 }));
  k.mesh(props, face, ground, SIZE / 2, -.10, SIZE / 2, snowSpan, snowSpan, 1).rotation.x = -Math.PI / 2;
  const coldGlass = res.own(new T.MeshBasicMaterial({ color: 0x435b65 }));
  const warmGlass = res.own(new T.MeshBasicMaterial({ color: 0xb99065 }));
  const windows = (left: number, right: number, y: number, rows: number, step: number, start: number) => {
    for (let r = 0; r < rows; r++) for (let x = left + .82; x + .5 < right; x += step) {
      const z = start + r * 2.58;
      k.block(props, 0x1e303b, x, z, y, step * .74, 1.27, .08);
      k.mesh(props, k.box, random() < .23 ? warmGlass : coldGlass, x, z, y + .048, step * .66, 1.09, .04);
      k.block(props, 0x303b40, x, z, y + .077, .053, 1.14, .025);
    }
  };
  const offset = level.officeDoor.y - 10.5;
  const frontZ = 10.95 + offset;
  const lobby = k.group(props, goal, 0, 4.8 + offset);
  // Details in the orange office sit at the edges of the floor, clear of the finish.
  k.block(lobby, 0x493a35, 0, .014, .04, 4.22, .022, 5.4);
  k.block(lobby, 0x3e7771, 0, .032, .04, 4.05, .017, 5.19);
  k.block(lobby, 0x4a8b7f, 0, .043, .04, 3.67, .009, 4.83);
  for (const side of [-1, 1]) {
    k.block(lobby, 0xe1b66c, side * 1.85, .052, .04, .042, .011, 4.82);
    k.block(lobby, 0x563a2e, side * 1.61, 3.35, -.62, .032, .66, .032);
    k.mesh(lobby, k.cone, k.mat(0xb3512e), side * 1.61, 2.99, -.62, .46, .26, .46);
    k.mesh(lobby, k.rounded, ceilingLight, side * 1.61, 2.9, -.62, .28, .079, .28);
    // Exterior cladding and roof hide the backfaces of the playable interior.
    k.block(props, 0xaf582f, goal + side * 5.60, 2.77, 6.45 + offset, .26, 5.54, 9.10);
    k.block(props, 0xe18348, goal + side * 5.75, 2.55, 6.45 + offset, .066, .20, 9.14);
  }
  k.block(props, 0xad592f, goal, 2.79, 1.87 + offset, 11.3, 5.58, .19);
  k.block(props, 0xce7d4d, goal, 5.45, 6.48 + offset, 11.45, .32, 9.13);
  k.block(props, 0xb4c7d2, goal, 5.68, 6.46 + offset, 11.50, .14, 9.17);
  k.block(lobby, 0x9a4d2e, 0, 1.77, -2.67, 4.38, 2.58, .16);
  k.block(lobby, 0xffc982, 0, 1.88, -2.57, 4.18, 2.29, .08);
  sign('ДОДО', 'ТЕПЛО ВНУТРИ', true, [goal, 2.19, 2.282 + offset], 0, 3.66, 1.1);
  k.block(lobby, 0x9a543a, 0, .47, -2.12, 2.86, .95, .61);
  k.block(lobby, 0x8a653e, 0, .98, -2.12, 2.98, .12, .69);
  for (let j = 0; j < 13; j++) {
    const x = (j - 6) * .67, y = 3.32 - Math.sin(j / 12 * Math.PI) * .21;
    const bulb = res.own(new T.MeshBasicMaterial({ color: [0xffa75b, 0xffe6ad, 0x90cbbc, 0xf89996][j % 4] }));
    k.mesh(lobby, k.box, bulb, x, y, -2.55, .10, .13, .10);
  }

  for (const side of [-1, 1]) {
    k.block(props, 0xad532e, goal + side * 3.5, 1.67, frontZ - .17, 4, 3.35, .38);
    k.block(props, 0xf58540, goal + side * 1.62, 1.41, frontZ + .08, .27, 2.82, .32);
  }
  k.block(props, 0xc36332, goal, 4.48, frontZ - .17, 11, 2.34, .38);
  k.block(props, 0xf18a42, goal, 3.16, frontZ + .37, 7.2, .37, 1.2);
  k.block(props, 0xc3d4dc, goal, 3.39, frontZ + .38, 7.28, .11, 1.23);
  k.block(props, 0xd6e4e8, goal, 5.68, frontZ - .19, 11.2, .14, .63);
  windows(goal - 5.25, goal - 1.65, frontZ + .045, 1, 1.65, 1.75);
  windows(goal + 1.62, goal + 5.44, frontZ + .045, 1, 1.65, 1.75);
  sign('ДОДО', 'СТАРЫЙ ОФИС  /  ВХОД', true, [goal, 4.49, frontZ + .079], 0, 5.32, 1.25);

  for (let i = 0; i < 12; i++) {
    const x = goal + level.windowAim * (24 + random() * 28);
    const z = frontZ - 28 + i * 5.4;
    const w = 4 + random() * 3, h = 5 + random() * 13;
    k.block(props, i % 2 ? 0x404b5b : 0x3c414f, x, h / 2, z, w, h, 5.5);
    k.block(props, 0x9faebc, x, h, z, w + .14, .14, 5.65);
    windows(x - w / 2, x + w / 2, z + 2.76, Math.floor(h / 2.58), 1.65, 1.6);
  }

  const merges = new Map<string, { material: T.Material; geometry: T.BufferGeometry[] }>();
  const fixtures: { prop: FixtureState; root: T.Object3D }[] = [];
  const wallHangings: { hanging: WallHanging; root: T.Object3D }[] = [];
  if (level.wallBreaches) {
    scene.traverse((root) => {
      if (root.userData.hanging) wallHangings.push({ root, hanging: root.userData.hanging as WallHanging });
    });
    for (const { root } of wallHangings) scene.attach(root);
    const roomWalls: T.Object3D[] = [];
    props.traverse((node) => {
      if (node.userData.roomWall) roomWalls.push(node);
      if (node.userData.fixture) fixtures.push({ prop: node.userData.fixture as FixtureState, root: node });
    });
    for (const wall of roomWalls) scene.attach(wall);
    for (const { root } of fixtures) scene.attach(root);
  }
  props.updateMatrixWorld(true);
  props.traverse((node) => {
    if (!(node instanceof T.Mesh) || Array.isArray(node.material)) return;
    const geometry = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
    geometry.applyMatrix4(node.matrixWorld);
    const key = `${node.material.uuid}:${Math.floor(node.matrixWorld.elements[12]! / 16)}:${Math.floor(node.matrixWorld.elements[14]! / 16)}`;
    let m = merges.get(key);
    if (!m) {
      m = { material: node.material, geometry: [] };
      merges.set(key, m);
    }
    m.geometry.push(geometry);
  });
  props.removeFromParent();
  for (const item of merges.values()) {
    const combined = mergeGeometries(item.geometry);
    item.geometry.forEach((g) => g.dispose());
    if (combined) scene.add(new T.Mesh(res.own(combined), item.material));
  }
  const panels = level.destructibleWalls?.map((wall) => {
    const root = k.group(scene, wall.x, wall.bottom, wall.y);
    root.rotation.y = wall.axis === 'x' ? Math.PI / 2 : 0;
    const width = (wall.axis === 'x' ? wall.d : wall.w) * 2;
    const depth = (wall.axis === 'x' ? wall.w : wall.d) * 2;
    const height = wall.top - wall.bottom;
    const panel = surface(architecture.walnut, 0xe7be96);
    k.mesh(root, k.box, panel, 0, height / 2, 0, width, height, depth);
    for (const side of [-1, 1]) {
      for (const rail of [.20, height - .21]) {
        k.block(root, 0x815b42, 0, rail, side * depth / 2, width, .13, .045);
      }
      k.block(root, 0xb0825a, 0, height * .50, side * depth / 2, .14, height * 1.08, .045).rotation.z = .50;
    }
    return wallCutVisual(res, scene, root, wall);
  });
  const worldMatrix = new T.Matrix4();
  const prepareCutTile = (tile: number, breach: WallBreach) => {
    const faces = (wallFaces.get(tile) ?? []).map(({ source, material, offset }) => {
      const index = source.getIndex()!;
      const indices = Array.from({ length: 6 }, (_, i) => index.getX(offset + i));
      for (let i = 1; i < 6; i++) index.setX(offset + i, indices[0]!);
      index.needsUpdate = true;
      const mesh = new T.Mesh(new T.BufferGeometry(), material);
      scene.add(mesh);
      res.own({ dispose: () => mesh.geometry.dispose() });
      return { mesh, source, indices };
    });
    const details = wallDetails.get(tile);
    const cutDetails = details && cutWallMeshes(res, details);
    const x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
    const { cell, cover } = breach;
    const top = cover !== undefined ? cell.floor + cover : cell.sector === 'street' ? cell.floor + 1.13 : cell.ceiling;
    const tone = level.wallPassages?.accents.get(tile);
    const rim = wallCutRim(res, scene, tone ? PASSAGE_COLORS[tone] : 0xbd8268);
    let count = 0;
    return (holes: readonly WallHole[]) => {
      if (holes.length === count) return;
      count = holes.length;
      for (const { mesh, source, indices } of faces) {
        mesh.geometry.dispose();
        const matchingFace = cover === undefined ? holesAtWallFace(source, indices, holes, { x, y }) : holes;
        mesh.geometry = clipWallGeometry(source, worldMatrix, matchingFace, indices);
      }
      cutDetails?.(holes);
      rim({ x, y, w: .5, d: .5, bottom: cell.floor, top }, holes);
    };
  };
  const passageFloors = new Map<number, { tone: PassageTone; mesh: T.Mesh }>();
  const passageShells = new Set<number>();
  const passageBackingFaces: {
    tile: number; mesh: T.Mesh; original: T.BufferGeometry; trim?: T.Mesh; cuts: number;
  }[] = [];
  const dynastyWall = res.own(new T.MeshBasicMaterial({ color: 0x19181a, side: T.DoubleSide }));
  const passageGates = new Map<number, { root: T.Group; update: () => void }>();
  const returnPanels = new Map<PassageReturn, T.Mesh>();
  const returnPlane = res.own(new T.PlaneGeometry(RETURN_PORTAL_WIDTH, RETURN_PORTAL_HEIGHT));
  const portalLiquids = new Map<PassageTone, T.ShaderMaterial>();
  const wallScars = new Map<number | DestructibleWall, { impact: WallImpact; mesh: T.Mesh }>();
  const scarMaterial = level.wallImpacts ? res.own(new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1,
  })) : undefined;
  res.own({ dispose: () => { for (const { mesh } of wallScars.values()) mesh.geometry.dispose(); } });
  const furnishedApartments = new Map<number, ReturnType<typeof furnishApartmentScene>>();
  // Keep the number of point lights fixed so opening rooms cannot invalidate the scene shaders.
  const roomLights = level.wallBreaches ? [new T.PointLight(0xffffff, 0), new T.PointLight(0xffffff, 0)] : [];
  scene.add(...roomLights);
  const passagePlanes = new Map<T.Material, T.Matrix4[]>();
  const planeTransform = new T.Object3D();
  const passagePlane = res.own(face.clone());
  passagePlane.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  const queuePassagePlane = (material: T.Material, x: number, y: number, z: number, width: number, height: number,
    pitch = 0, yaw = 0) => {
    planeTransform.position.set(x, y, z);
    planeTransform.rotation.set(pitch, yaw, 0);
    planeTransform.scale.set(width, height, 1);
    planeTransform.updateMatrix();
    let matrices = passagePlanes.get(material);
    if (!matrices) passagePlanes.set(material, matrices = []);
    matrices.push(planeTransform.matrix.clone());
  };
  const apartmentLooks = new Map<ApartmentTheme, ReturnType<typeof apartmentSurfaces>>();
  const portalMaterial = (tone: PassageTone) => {
    let panel = portalLiquids.get(tone);
    if (!panel) {
      panel = res.own(liquidPortalMaterial(PASSAGE_COLORS[tone], tone === 'red'));
      portalLiquids.set(tone, panel);
    }
    return panel;
  };
  const drawPassageGate = (gate: PassageGate) => {
    const { aperture } = gate;
    const root = k.group(scene);
    const mesh = new T.Mesh(portalOpeningGeometry(level, aperture), portalMaterial(gate.tone));
    root.add(mesh);
    res.own({ dispose: () => mesh.geometry.dispose() });
    let revision = aperture.revision, tone = gate.tone;
    return { root, update: () => {
      if (tone !== gate.tone) {
        tone = gate.tone;
        mesh.material = portalMaterial(tone);
      }
      if (revision === aperture.revision) return;
      revision = aperture.revision;
      mesh.geometry.dispose();
      mesh.geometry = portalOpeningGeometry(level, aperture);
    } };
  };
  const drawPassageShell = (tile: number, cell: Cell) => {
    const x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
    const apartment = cell.apartment === undefined ? undefined : level.wallPassages?.apartments.get(cell.apartment);
    const theme = apartment?.theme;
    let art = theme && apartmentLooks.get(theme);
    if (theme && !art) {
      art = apartmentSurfaces(res, theme);
      apartmentLooks.set(theme, art);
    }
    const tone = cell.passageTone ?? level.wallPassages?.accents.get(tile) ?? 'violet';
    const look = passageLook(tone);
    const ceiling = Number.isFinite(cell.ceiling) ? cell.ceiling : cell.floor + 3.12;
    const originalRoom = apartment?.layout === 'greenhouse' ? 'hedge' : apartment?.layout;
    const cutCell = level.wallBreaches?.has(tile);
    const dynasty = apartment?.layout === 'dynasty';
    const wall = dynasty ? dynastyWall : (originalRoom && roomMaterials.get(originalRoom)?.wall) || art?.wall
      || (cutCell ? roomMaterials.get(cell.finish)?.wall ?? champ : look.wall);
    const rink = apartment?.rink;
    const overGlass = rink && x >= rink.left && x < rink.right && y >= rink.top && y < rink.bottom;
    const floor = apartment?.layout === 'rink' ? floorIce : apartment?.layout === 'server' ? floors.industrial : art?.floor ?? (cutCell ? floors[floorSurface(cell)] : look.floor);
    if (!overGlass) {
      queuePassagePlane(floor, x, cell.floor + .006, y, 1.008, 1.008, -Math.PI / 2);
    }
    if (!overGlass) {
      const roof = dynasty ? dynastyWall : art?.ceiling ?? (cutCell ? ceilingPanel : look.ceiling);
      queuePassagePlane(roof, x, ceiling, y, 1.008, 1.008, Math.PI / 2);
    }
    for (const [dx, dy] of compass) {
      const other = cellAt(level, x + dx, y + dy);
      if (other) {
        if (other.floor < cell.floor) {
          const height = cell.floor - other.floor;
          queuePassagePlane(wall, x + dx * .5, cell.floor - height / 2, y + dy * .5, 1.008, height, 0, dx ? Math.PI / 2 : 0);
        }
        if (Number.isFinite(other.ceiling) && other.ceiling < ceiling) {
          const height = ceiling - other.ceiling;
          queuePassagePlane(wall, x + dx * .5, ceiling - height / 2, y + dy * .5, 1.008, height, 0, dx ? Math.PI / 2 : 0);
        }
        continue;
      }
      const h = ceiling - cell.floor;
      const source = res.own(new T.PlaneGeometry(1.008, h + .006));
      source.rotateY(dx ? Math.PI / 2 : 0).translate(x + dx * .5, cell.floor + h / 2, y + dy * .5);
      const mesh = k.mesh(scene, source, wall, 0, 0, 0);
      const trim = art && k.mesh(scene, k.box, art.trim, x + dx * .481, cell.floor + .085, y + dy * .481,
        dx ? .034 : 1, .17, dy ? .034 : 1);
      const col = Math.floor(x + dx), row = Math.floor(y + dy);
      if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) continue;
      const original = mesh.geometry;
      passageBackingFaces.push({ tile: at(col, row), mesh, original, trim, cuts: 0 });
      res.own({ dispose: () => { if (mesh.geometry !== original) mesh.geometry.dispose(); } });
    }
  };
  const updateWalls = (time: number, elapsed: number, player: Point, reducedMotion: boolean, state: Run) => {
    const breaches = level.wallBreaches;
    if (!breaches) return;
    for (const { hanging, root } of wallHangings) {
      const pose = fallenHanging(level, hanging, elapsed);
      if (!pose) continue;
      root.position.set(pose.x, pose.z, pose.y);
      root.rotation.set(pose.tilt, hanging.facing, pose.roll, 'YXZ');
    }
    for (const { prop, root } of fixtures) root.visible = !prop.destroyed;
    panels?.forEach((update) => update());
    const passages = level.wallPassages;
    if (passages) {
      for (const [tile, floor] of passageFloors) {
        if (passages.accents.has(tile)) continue;
        floor.mesh.removeFromParent();
        passageFloors.delete(tile);
      }
      for (const [tile, tone] of passages.accents) {
        const look = passageLook(tone);
        const floor = passageFloors.get(tile);
        if (floor) {
          if (floor.tone !== tone) { floor.tone = tone; floor.mesh.material = look.floor; }
        } else {
          const cell = level.grid[tile]!;
          const x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
          const mesh = k.mesh(scene, face, look.floor, x, cell.floor + .019, y);
          mesh.rotation.x = -Math.PI / 2;
          passageFloors.set(tile, { tone, mesh });
        }
      }
      for (const [tile, cell] of passages.tiles) if (!passageShells.has(tile)) {
        drawPassageShell(tile, cell);
        passageShells.add(tile);
      }
      for (const [tile, breach] of breaches) if (breach.cover === undefined && !passageShells.has(tile)) {
        drawPassageShell(tile, breach.cell);
        passageShells.add(tile);
      }
      for (const [material, matrices] of passagePlanes) {
        const batch = res.own(new T.InstancedMesh(passagePlane, material, matrices.length));
        matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
        batch.instanceMatrix.needsUpdate = true;
        scene.add(batch);
      }
      passagePlanes.clear();
      for (let i = passageBackingFaces.length - 1; i >= 0; i--) {
        const backing = passageBackingFaces[i]!;
        const { tile, mesh, original, trim } = backing;
        const breach = breaches.get(tile);
        if (breach) {
          if (backing.cuts === breach.holes.length) continue;
          backing.cuts = breach.holes.length;
          if (mesh.geometry !== original) mesh.geometry.dispose();
          // A tunnel can cut through a backing face sideways as well as head-on.
          mesh.geometry = clipWallGeometry(original, worldMatrix, breach.holes);
          trim?.removeFromParent();
        } else if (passages.tiles.has(tile)) {
          mesh.removeFromParent();
          trim?.removeFromParent();
          passageBackingFaces.splice(i, 1);
        }
      }
      const lights = [...passages.apartments.values()]
        .map((room) => ({ room, setup: APARTMENT_LIGHTS[room.layout], distance: distance(player, room.rink?.tree ?? room.center) }))
        .filter(({ setup, distance }) => setup && distance < setup[2] + 5)
        .sort((a, b) => a.distance - b.distance);
      roomLights.forEach((light, i) => {
        const candidate = lights[i];
        if (!candidate?.setup) {
          light.intensity = 0;
          return;
        }
        const { room, setup: [color, intensity, radius, decay, fromCeiling] } = candidate;
        const p = room.rink?.tree ?? room.center;
        light.position.set(p.x, room.center.z + (room.rink ? 5.9 : room.height - fromCeiling), p.y);
        light.color.setHex(color);
        light.intensity = intensity;
        light.distance = radius;
        light.decay = decay;
      });
      for (const [tile, room] of passages.apartments) {
        let furnish = furnishedApartments.get(tile);
        if (!furnish) {
          furnish = furnishApartmentScene(res, k, scene, state, room, room.layout === 'dynasty' ? dynastyScreen : apartmentScreen);
          furnishedApartments.set(tile, furnish);
        }
        furnish(time, elapsed, player, reducedMotion);
      }
      for (const [tile, { root }] of passageGates) if (!passages.gates.has(tile)) {
        root.removeFromParent();
        passageGates.delete(tile);
      }
      for (const [tile, gate] of passages.gates) if (!passageGates.has(tile)) {
        passageGates.set(tile, drawPassageGate(gate));
      }
      for (const { update } of passageGates.values()) update();
      for (const [exit, panel] of returnPanels) {
        if (passages.returns.includes(exit)) continue;
        panel.removeFromParent();
        returnPanels.delete(exit);
      }
      for (const exit of passages.returns) {
        let panel = returnPanels.get(exit);
        const material = portalMaterial(returnPortalTone(passages, exit.source));
        if (!panel) {
          panel = k.mesh(scene, returnPlane, material, exit.position.x, exit.position.z + RETURN_PORTAL_HEIGHT / 2, exit.position.y);
          panel.rotation.y = Math.atan2(exit.forward.x, exit.forward.y);
          returnPanels.set(exit, panel);
        }
        panel.material = material;
      }
      for (const material of portalLiquids.values()) material.uniforms.clock!.value = reducedMotion ? time * .24 : time;
    }
    for (const [key, { impact, mesh }] of wallScars) {
      if (level.wallImpacts?.get(key) === impact) continue;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      wallScars.delete(key);
    }
    if (scarMaterial) for (const [key, impact] of level.wallImpacts?.entries() ?? []) {
      if (impact.strength >= THROUGH_WALL_STRENGTH || wallScars.has(key)) continue;
      const mesh = new T.Mesh(wallScarGeometry(impact), scarMaterial);
      scene.add(mesh);
      wallScars.set(key, { impact, mesh });
    }
    for (const [tile, breach] of breaches) {
      let cut = cutTiles.get(tile);
      if (!cut) {
        cut = prepareCutTile(tile, breach);
        cutTiles.set(tile, cut);
      }
      cut(breach.holes);
    }
  };
  return { water, migrationScreens, poseSysadmin, updateWalls };
}

function buildBreakables(res: Resources, k: Kit, scene: T.Scene, run: Run) {
  const edges = res.own(new T.MeshBasicMaterial({ map: res.own(brokenGlass()), alphaTest: .5, side: T.DoubleSide }));
  const pane = res.own(new T.MeshBasicMaterial({
    map: res.own(glassFrost()), transparent: true, opacity: .23, depthWrite: false, color: 0xa8d8f4, side: T.DoubleSide,
  }));
  const interiorPane = res.own(pane.clone());
  interiorPane.opacity = .51;
  interiorPane.color.setHex(0xb5dfe9);
  const frame = res.own(new T.PlaneGeometry(1, 1));
  const tank = run.level.aquarium ? tankArt(res, k, scene, run.level.aquarium.look) : undefined;
  return run.breakables.map((item) => {
    if (item.kind === 'tank' && tank) return { update: tank(item) };
    const base = k.group(scene, item.x, item.base, item.y);
    const solid = k.group(base);
    let remains: T.Mesh | undefined;
    const w = item.width, h = item.height;
    if (item.kind === 'window') {
      base.rotation.y = item.axis === 'x' ? item.normal * Math.PI / 2 : item.normal < 0 ? Math.PI : 0;
      for (const side of [-1, 1]) {
        k.block(base, 0x526778, side * w * .5, h * .5, .053, .026, h + .025, .055);
        k.block(base, 0x445367, 0, h * .5 + side * h * .5, .059, w + .035, .059, .105);
      }
      k.block(base, 0xc8dce2, 0, -.03, .11, w + .08, .065, .19);
      const glass = item.storefront || item.axis === 'x' ? pane : interiorPane;
      const depth = item.storefront ? 0 : .069;
      k.mesh(solid, frame, glass, 0, h * .5, depth, w, h, 1);
      remains = k.mesh(base, frame, edges, 0, h * .5, depth + .02, w, h, 1);
      remains.visible = false;
    } else if (item.kind === 'barrel') {
      k.mesh(solid, k.cylinder, k.mat(0x8e3831), 0, h * .5, 0, w * .5, h, w * .5);
      for (const y of [.10, .45, .90]) {
        k.mesh(solid, k.cylinder, k.mat(y === .45 ? 0xd99a48 : 0x38333e), 0, y * h, 0, w * .52, .083, w * .52);
      }
      k.mesh(solid, k.cylinder, k.mat(0x544f52), w * .21, h + .018, -.075, .082, .043, .082);
      for (const side of [-1, 1]) {
        const warning = k.block(solid, 0xf1c565, 0, h * .63, side * w * .498, .18, .18, .014);
        warning.rotation.z = Math.PI / 4;
      }
    } else if (item.kind === 'crate') {
      for (let i = 0; i < 3; i++) {
        const y = .154 + i * .31;
        k.block(solid, i % 2 ? 0x80634d : 0xa37750, 0, y, 0, .73, .30, .56);
        k.block(solid, 0xc6a874, 0, y + .038, .286, .27, .08, .022);
        for (const side of [-1, 1]) k.block(solid, 0x483b39, side * .28, y, .286, .044, .28, .027);
      }
    } else if (item.kind === 'monitor') {
      if (item.width > .6) solid.scale.setScalar(1.64);
      base.rotation.y = item.normal > 0 ? 0 : Math.PI;
      k.block(solid, 0x514c4e, 0, .023, -.03, .3, .045, .25);
      k.block(solid, 0x9e9a82, 0, .184, -.085, .42, .30, .23);
      k.block(solid, 0x27474e, 0, .19, .037, .336, .237, .036);
      k.block(solid, 0x83c7b5, -.067, .221, .056, .123, .020, .01);
      k.block(solid, 0x5da89c, -.071, .184, .055, .105, .012, .01);
    } else if (item.kind === 'ice-block') {
      k.block(solid, 0x7daecc, 0, h * .5, 0, w, h, w);
      k.block(solid, 0xa2d5e7, 0, h * .92, 0, w * .98, h * .155, w * .98);
      for (const side of [-1, 1]) {
        k.block(solid, 0xa8cde0, side * w * .501, h * .54, -.13, .008, h * .09, w * .69).rotation.x = .18 * side;
        k.block(solid, 0xc2ebf1, .10, h * .35, side * w * .501, w * .75, .037, .008).rotation.z = -.24 * side;
      }
    } else if (item.kind === 'spikes') {
      k.mesh(solid, k.cylinder, k.mat(0x5e829e), 0, .057, 0, w * .48, .114, w * .46);
      k.mesh(solid, k.cylinder, k.mat(0xa6d1de), 0, .119, 0, w * .41, .05, w * .39);
      const points = [[0, 0], [.35, .02], [-.40, -.05], [.05, -.31], [-.17, .29]] as const;
      for (const [i, [x, z]] of points.entries()) {
        const height = i === 0 ? h : h * (.55 + (i % 3) * .10);
        const point = k.mesh(solid, k.cone, k.mat(i % 2 ? 0x7fbbd8 : 0xb9f0f3),
          x, height * .48, z, i ? .209 : .295, height, i ? .175 : .24);
        point.rotation.set(z * .77, i * .71, -x * .64);
      }
    } else {
      for (let i = -1; i <= 1; i++) {
        const height = i === 0 ? 1.23 : .63;
        k.mesh(solid, k.cone, k.mat(i === 0 ? 0x8ac4de : 0xb4dfed),
          i * .26, height * .47, i * .09, .24, height, .24).rotation.z = i * -.23;
      }
    }
    return { update(state: Run['breakables'][number]) {
      if (item.kind === 'window' && !item.storefront && run.level.wallBreaches?.has(windowWallTile(item))) {
        base.visible = false;
        return;
      }
      base.position.y = state.base;
      base.rotation.z = Math.min(.58, (state.fallSpeed ?? 0) * .055);
      solid.visible = !state.broken;
      if (remains) remains.visible = state.broken;
    } };
  });
}

function localZ(level: Level, p: Point) { return floorAt(level, p.x, p.y); }

function addHonorsBoard(res: Resources, k: Kit, scene: T.Scene, level: Level,
  readProgress: () => Progress['current']) {
  const board = level.honorsBoard;
  if (!board) return;
  const { x, y, z } = board;
  const hanging = level.wallHangings?.get(board);
  const root = k.group(scene, x, z, y);
  k.block(root, 0x5c8295, 0, 0, 0, 1.87, 1.56, .09);
  root.rotation.y = board.facing ?? 0;
  const map = res.own(texture(512, 416, () => {}));
  const mat = res.own(new T.MeshBasicMaterial({ map }));
  k.mesh(root, res.own(new T.PlaneGeometry(1, 1)), mat, 0, 0, .051, 1.80, 1.49);
  const ctx = (map.image as HTMLCanvasElement).getContext('2d')!;
  let last = -Infinity;
  return (time: number, player: Point, elapsed: number) => {
    const fallen = hanging && fallenHanging(level, hanging, elapsed);
    if (fallen && hanging) {
      root.position.set(fallen.x, fallen.z, fallen.y);
      root.rotation.set(fallen.tilt, hanging.facing, fallen.roll, 'YXZ');
    }
    if (time - last < .5 || distance(player, board) > 15) return;
    last = time;
    const { level: currentLevel, cards } = readProgress();
    ctx.fillStyle = '#0e2738';
    ctx.fillRect(0, 0, 512, 416);
    ctx.fillStyle = '#356379';
    ctx.fillRect(0, 0, 512, 83);
    ctx.fillStyle = '#f6e5ad';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('ДОСКА ПОЧЕТА', 26, 51);
    const rows = [
      ['Текущий уровень', currentLevel],
      ['Пройдено уровней', currentLevel - 1],
      ['Найдено секретов', cards.length],
    ] as const;
    rows.forEach(([label, value], i) => {
      const top = 96 + i * 102;
      ctx.fillStyle = i % 2 ? '#183547' : '#224254';
      ctx.fillRect(14, top, 484, 91);
      ctx.fillStyle = '#eefbff';
      ctx.font = 'bold 27px sans-serif';
      ctx.fillText(label, 30, top + 55, 330);
      ctx.fillStyle = '#f6cc67';
      ctx.font = 'bold 32px monospace';
      ctx.fillText(String(value), 378, top + 55, 100);
    });
    map.needsUpdate = true;
  };
}

export function makeRenderer(canvas: HTMLCanvasElement, readProgress: () => Progress['current']) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  const sunsetFeed = makeTelevisionFeed('sunset');
  const nightFeed = makeTelevisionFeed('night');
  const base = new Resources(), view = new Resources();
  const skyScene = new T.Scene();
  const skyMaterial = base.own(new T.MeshBasicMaterial({
    map: base.own(skyTexture()), side: T.BackSide, depthWrite: false, fog: false,
  }));
  skyScene.add(new T.Mesh(base.own(new T.SphereGeometry(55, 24, 12)), skyMaterial));
  const skyCamera = new T.PerspectiveCamera(60, 1, .05, 65);
  const camera = new T.PerspectiveCamera(60, 1, .045, 110);
  camera.rotation.order = 'YXZ';
  const viewScene = new T.Scene(), viewCamera = new T.PerspectiveCamera(58, 1, .035, 6);
  viewScene.add(new T.HemisphereLight(0xeef6ec, 0x786458, 1.52));
  const task = new T.DirectionalLight(0xffebcc, 1.18); task.position.set(-3, 4, 1); viewScene.add(task);
  const muzzle = new T.PointLight(0xffbb58, 0, 2.8); muzzle.position.set(0, .03, -1.1); viewScene.add(muzzle);
  const viewKit = kit(view);
  const drawGun = makeViewGun(view, viewKit, viewScene);
  const drawLauncher = makeViewLauncher(view, viewKit, viewScene);
  const bombView = makeBombLauncher(viewKit, viewScene);
  const machineGunView = makeMachineGun(viewKit, viewScene, true);
  let current: Run | undefined;
  const worlds = new Map<Level, ReturnType<typeof makeWorld>>();
  let w = 0, h = 0;
  const darkFog = new T.Color(0x29465b), serverFog = new T.Color(0x101526), coldFog = new T.Color(0x848698), warmFog = new T.Color(0x8d5437);
  const passageFog = new T.Color();
  const powder = base.own(powderTexture());
  powder.wrapS = powder.wrapT = T.ClampToEdgeWrapping;
  const quad = base.own(new T.PlaneGeometry(1, 1));
  const dummy = new T.Object3D(), v = new T.Vector3(), front = new T.Vector3(0, 0, 1), tint = new T.Color();

  function makeWorld(run: Run) {
    const level = run.level, res = new Resources(), scene = new T.Scene(), k = kit(res);
    const fog = new T.Fog(0x1e2b33, 1.8, 24);
    scene.fog = fog;
    scene.add(new T.HemisphereLight(level.infernal ? 0xff9a62 : 0xe7f7ff, level.infernal ? 0x713421 : 0x6e7784, 1.52));
    const sun = new T.DirectionalLight(level.infernal ? 0xff5d2f : 0xffe8c1, 1.03); sun.position.set(-4, 9, 9); scene.add(sun);
    const zone = !level.iceRink || level.iceRink.embedded ? buildZone(res, k, scene, level, nightFeed.screen, sunsetFeed.screen) : undefined;
    const infernalArt = level.infernal ? makeInfernalArt(res, k, scene, level) : undefined;
    let updateFeastPaintings: ((elapsed: number) => void) | undefined;
    if (level.feastPaintings?.length) {
      const gallerySeed = crypto.getRandomValues(new Uint32Array(1))[0]!;
      updateFeastPaintings = hangFeastPaintings(res, k, scene, level, gallerySeed);
    }
    const sideRink = level.iceRink && [...(level.wallPassages?.apartments.values() ?? [])].some(({ rink }) => rink === level.iceRink);
    const updateRink = level.iceRink && !sideRink ? makeRink(res, k, scene, level.iceRink, level.seed) : undefined;
    const updateGarage = level.garage ? addGarage(res, k, scene, level.garage) : undefined;
    const roomWalls: (() => void)[] = [];
    const roomWallMeshes: { mesh: T.Object3D; wall: DestructibleWall }[] = [];
    if (level.wallBreaches) scene.traverse((mesh) => {
      if (!mesh.userData.roomWall) return;
      const { x, y: z, z: y } = mesh.getWorldPosition(new T.Vector3());
      const wall = nearbySolids(level, x, y, .03).find((solid): solid is DestructibleWall =>
        isDestructibleWall(solid) && !!solid.roomWallAxis && Math.abs(solid.x - x) < .03 && Math.abs(solid.y - y) < .03
          && Math.abs((solid.bottom + solid.top) / 2 - z) < .03);
      if (wall) roomWallMeshes.push({ mesh, wall });
    });
    for (const { mesh, wall } of roomWallMeshes) roomWalls.push(wallCutVisual(res, scene, mesh, wall));
    const garageGuests: Run['enemies'] = [];
    for (const guest of run.enemies) {
      if (guest.garageGuest !== undefined) garageGuests[guest.garageGuest] = guest;
    }
    const television = level.coatroomScreen && addCoatroomTelevision(res, k, scene, level, nightFeed.screen);
    const updateHonors = addHonorsBoard(res, k, scene, level, readProgress);
    const updateAquarium = aquariumDecor(res, k, scene, level.aquarium);
    const sysadminIndex = run.enemies.findIndex(({ deskAdmin }) => deskAdmin);
    const platforms = run.platforms.map((platform) => {
      const root = k.group(scene, platform.x, platform.top, platform.y);
      const thickness = platform.top - platform.bottom, tread = .055;
      k.block(root, 0x45565e, 0, -(thickness + tread) * .5, 0, platform.w * 2, thickness - tread, platform.d * 2);
      k.block(root, 0x869aa4, 0, -tread * .5, 0, platform.w * 1.98, tread, platform.d * 1.98);
      const vertical = level.platformRoom?.entry.x === level.platformRoom?.exit.x;
      const across = vertical ? platform.w : platform.d;
      const along = vertical ? platform.d : platform.w;
      const stripes = Math.ceil(along * 2 / .25), span = along * 2 / stripes;
      for (const edge of [-1, 1]) for (let i = 0; i < stripes; i++) {
        const a = -along + (i + .5) * span, b = edge * (across - .14);
        k.block(root, i % 2 ? 0x252c31 : 0xffc856, vertical ? b : a, .009, vertical ? a : b,
          vertical ? .21 : span * .98, .012, vertical ? span * .98 : .21);
      }
      return root;
    });
    const gates = level.gates.map((gate) => {
      const root = k.group(scene, gate.x, gate.bottom, gate.y);
      const height = gate.top - gate.bottom;
      k.block(root, 0x34424d, 0, height / 2, 0, gate.w * 2, height, .24);
      for (let y = .19; y < height; y += .23) k.block(root, 0x637984, 0, y, 0, gate.w * 2, .048, .266);
      const placard = res.own(new T.MeshBasicMaterial({ map: res.own(signTexture('РАСТОПИ ОХРАНУ', 'ОТКРОЕТСЯ ПРОХОД', true)) }));
      k.mesh(root, res.own(new T.PlaneGeometry(1, 1)), placard, 0, 2.28, .145, 2.14, .54, 1);
      return root;
    });
    const props = buildBreakables(res, k, scene, run);
    const gun = makeGun(k, scene).root;
    const pickup = run.spareWeapon?.kind === 'rocket' ? makeLauncher(res, k, scene).rig : gun;
    gun.visible = pickup === gun;
    const glowTexture = res.own(pickupHalo());
    const glowMaterial = res.own(new T.SpriteMaterial({
      map: glowTexture, color: 0xffc461, opacity: .44, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending,
    }));
    const shine = new T.Sprite(glowMaterial); scene.add(shine);
    const pickupLight = new T.PointLight(0xffac60, 4.2, 6.4, 1.6); scene.add(pickupLight);
    const pickupH = localZ(level, level.gun);
    const bombPickup = makeBombLauncher(k, scene);
    bombPickup.visible = false;
    bombPickup.scale.setScalar(.78);
    const machineGunPickup = makeMachineGun(k, scene).rig;
    machineGunPickup.visible = false;
    machineGunPickup.scale.setScalar(.82);
    const bombs = Array.from({ length: 8 }, () => {
      const root = k.group(scene);
      root.visible = false;
      k.orb(root, 0x485969, 0, 0, 0, GRENADE_RADIUS - .013, GRENADE_RADIUS - .013, GRENADE_RADIUS - .013);
      k.mesh(root, k.cylinder, k.mat(0xa27649), 0, 0, 0, GRENADE_RADIUS, .05, GRENADE_RADIUS);
      k.orb(root, 0xffc257, 0, .12, 0, .045, .035, .043);
      return root;
    });
    const makePack = (pack: Run['packs'][number]) => {
      const root = k.group(scene, pack.x, localZ(level, pack), pack.y);
      const rockets = pack.weapon === 'rocket', grenades = pack.weapon === 'grenade';
      const balls = Array.from({ length: rockets || grenades ? 0 : 6 }, (_, i) => {
        const angle = Math.PI * 2 * i / 6;
        return cheese(k, root, i, Math.cos(angle) * .39, .88, Math.sin(angle) * .32, .143);
      });
      const badge = rockets || grenades ? k.group(root) : gun.clone(true);
      badge.visible = true;
      if (grenades) {
        for (const x of [-.19, .19]) {
          k.orb(badge, 0x526477, x, 0, 0, .16, .16, .16);
          k.mesh(badge, k.cylinder, k.mat(0xba884d), x, 0, 0, .168, .061, .168);
        }
      } else if (rockets) {
        for (const x of [-.16, .16]) {
          k.mesh(badge, k.cylinder, k.mat(0x753935), x, 0, 0, .115, .37, .115);
          k.mesh(badge, k.cone, k.mat(0xf9b55f), x, .265, 0, .117, .165, .117);
          k.block(badge, 0x7d8d98, x, -.23, 0, .24, .12, .09);
        }
      } else {
        root.add(badge);
        badge.scale.setScalar(.45);
      }
      badge.position.y = rockets || grenades ? 1.02 : 1.22;
      const light = new T.Sprite(glowMaterial);
      root.add(light);
      light.position.set(0, 1.01, -.23);
      light.scale.set(1.40, 1.04, 1);
      return { root, balls, badge };
    };
    const packs = run.packs.map(makePack);
    const cupModel = makeDrinkitCup(res, k, res.own(drinkitSleeve()));
    const cocoaSteam = res.own(new T.SpriteMaterial({ map: powder, transparent: true, color: 0xffedcd, opacity: .69, depthWrite: false }));
    const cocoaGlow = res.own(new T.SpriteMaterial({ map: glowTexture, color: 0xf79a46,
      opacity: .34, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
    const makeHeal = (item: Run['heals'][number]) => {
      const { x, y, z } = item.cup;
      const root = k.group(scene, x, z, y);
      const cup = cupModel(root);
      cup.scale.setScalar(.83);
      const facing = Math.atan2(level.start.x - x, level.start.y - y) + Math.PI;
      const glow = new T.Sprite(cocoaGlow);
      glow.position.set(0, .32, 0); glow.scale.set(.94, 1.05, 1); root.add(glow);
      const steam = Array.from({ length: 3 }, () => {
        const puff = new T.Sprite(cocoaSteam);
        root.add(puff);
        return puff;
      });
      return { root, cup, steam, facing };
    };
    const heals = run.heals.map(makeHeal);
    const makeCard = (item: Run['cards'][number]) => {
      const root = k.group(scene, item.x, item.z, item.y);
      const gift = giftItems[item.id - 1]!;
      k.block(root, 0xc7f87c, 0, 0, 0, .51, .70, .04);
      const illustration = giftImage(gift.image);
      const face = res.own(texture(128, 176, (ctx) => {
        const sheen = ctx.createLinearGradient(0, 0, 128, 176);
        sheen.addColorStop(0, '#dffdaa'); sheen.addColorStop(.45, '#bda6ff'); sheen.addColorStop(1, '#6ee9e7');
        ctx.fillStyle = sheen; ctx.fillRect(0, 0, 128, 176);
        ctx.fillStyle = '#23223a'; ctx.fillRect(10, 22, 108, 129);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.font = '700 11px sans-serif'; ctx.fillText('DE LEGENDS CITY', 64, 17);
        if (!illustration) { ctx.font = '62px sans-serif'; ctx.fillText(gift.icon, 64, 112); }
        ctx.font = '700 10px monospace'; ctx.fillText(String(item.id).padStart(3, '0'), 64, 167);
      }));
      const material = res.own(new T.MeshBasicMaterial({ map: face, side: T.DoubleSide }));
      k.mesh(root, quad, material, 0, 0, .022, .47, .66, 1);
      if (illustration) {
        const map = res.own(new T.TextureLoader().load(illustration));
        map.colorSpace = T.SRGBColorSpace;
        const art = res.own(new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
        k.mesh(root, quad, art, 0, .003, .024, .31, .31, 1);
      }
      return root;
    };
    const cards = run.cards.map(makeCard);
    const deathFrames = new Map<string, T.SpriteMaterial[]>();
    for (const enemy of run.enemies) {
      if (enemy.visitor || enemy.skater || enemy.kind === 'heavy' || enemy.kind === 'gunner' || enemy.kind === 'kamikaze') continue;
      const key = `${enemy.kind}:${enemy.color}:${enemy.form}`;
      if (!deathFrames.has(key)) {
        deathFrames.set(key, deathTextures(enemy.kind, enemy.color, enemy.form).map((map) =>
          res.own(new T.SpriteMaterial({ map: res.own(map), alphaTest: .52 }))));
      }
    }
    const makeEnemy = (e: Run['enemies'][number]) => ({
      alive: e.skater ? makeRinkSkater(k, scene, e,
        e.skatePair && run.enemies.find((other) => other !== e && other.skatePair?.center === e.skatePair?.center))
        : e.deskAdmin || e.garageGuest !== undefined ? undefined
        : e.visitor ? (level.toyVisitors || e.color === 'infernal' ? makeToyVisitor(k, scene, e, level.busyVisitors) : makeMarketVisitor(k, scene, e))
        : makeSnowman(k, scene, e),
      collapse: e.visitor || e.skater || e.splitter || e.kind === 'kamikaze' ? undefined : makeCollapse(k, scene, e, level, deathFrames.get(`${e.kind}:${e.color}:${e.form}`) ?? []),
      hat: e.visitor ? undefined : makeHatFall(k, scene, level, e),
      breath: e.smoke ? Array.from({ length: 4 }, () => {
        const sprite = new T.Sprite(res.own(new T.SpriteMaterial({ map: powder, color: 0x17141b, transparent: true, depthWrite: false })));
        scene.add(sprite);
        return sprite;
      }) : [],
    });
    const enemies = run.enemies.map(makeEnemy);
    const rocketBalls = res.own(new T.InstancedMesh(k.rounded, res.own(new T.MeshStandardMaterial({
      color: 0xffbe5b, emissive: 0xff681f, emissiveIntensity: 1.65, flatShading: true,
    })), 3));
    rocketBalls.count = 0;
    rocketBalls.frustumCulled = false;
    scene.add(rocketBalls);
    const debris = res.own(new T.InstancedMesh(k.ball, res.own(new T.MeshLambertMaterial({ flatShading: true })), 510));
    debris.count = 0; debris.frustumCulled = false; scene.add(debris);
    const updateRocketEffects = run.rocketImpact ? makeRocketEffects(res, k, scene) : undefined;
    const chunkMaterial = res.own(new T.MeshLambertMaterial({ flatShading: true, vertexColors: true }));
    const chunks = [0, 1, 2].map((shape) => {
      const geometry = res.own(new T.IcosahedronGeometry(1, shape === 1 ? 0 : 1));
      const positions = geometry.getAttribute('position'), colors = [];
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
        const crack = Math.sin(x * 13 + z * 7 - y * 8) * .18;
        const ridge = x + z * .62 > .45 ? .67 : 1.11 + crack;
        const shade = y < -.19 ? .61 + crack : .91 + crack * .42;
        positions.setXYZ(i, x * ridge + y * .32, y * ridge * (shape === 1 ? .43 : 1), z * ridge + x * .23);
        colors.push(shade, shade + .022, shade + .055);
      }
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      const mesh = res.own(new T.InstancedMesh(geometry, chunkMaterial, MAX_PARTICLES));
      mesh.count = 0; mesh.frustumCulled = false; scene.add(mesh);
      return mesh;
    });
    const decals = Array.from({ length: 3 }, (_, i) => {
      const mat = res.own(new T.MeshBasicMaterial({ map: res.own(splatTexture(i * 219 + 27)), alphaTest: .48, polygonOffset: true, polygonOffsetFactor: -2 }));
      const mesh = res.own(new T.InstancedMesh(quad, mat, 390));
      mesh.count = 0; mesh.frustumCulled = false; scene.add(mesh);
      return mesh;
    });
    const updateWet = makeWetSurfaces(res, scene, quad);
    const mist = Array.from({ length: 40 }, () => {
      const s = new T.Sprite(res.own(new T.SpriteMaterial({ map: powder, transparent: true, depthWrite: false, color: 0xd7e7f3 })));
      s.visible = false; scene.add(s); return s;
    });
    const flakes = new Float32Array(200 * 3), random = rng(level.seed + 271), origins = flakes.map(() => random());
    const positions = new T.BufferAttribute(flakes, 3).setUsage(T.DynamicDrawUsage);
    const flakeGeo = res.own(new T.BufferGeometry()); flakeGeo.setAttribute('position', positions);
    const snow = new T.Points(flakeGeo, res.own(new T.PointsMaterial({ color: 0xeff7ff, size: .043, opacity: .79, transparent: true, depthWrite: false })));
    snow.frustumCulled = false; scene.add(snow);
    const threshold = { x: level.officeDoor.x, y: level.officeDoor.y + .7 };
    const doorLight = new T.PointLight(0xffb267, 5.4, 10, 1.4);
    doorLight.position.set(threshold.x, 2.35, threshold.y); scene.add(doorLight);
    const lightMap = res.own(frostTexture());
    const amber = res.own(new T.MeshBasicMaterial({
      map: lightMap, color: 0xeda96c, transparent: true, opacity: .22, depthWrite: false, blending: T.AdditiveBlending,
    }));
    const spill = k.mesh(scene, quad, amber, threshold.x, .015, threshold.y + 1.8, 3.9, 4.7, 1);
    spill.rotation.x = -Math.PI / 2;
    const glowTarget = new T.Vector3();
    const flash = new T.PointLight(0xffa64a, 0, 7, 1.35); scene.add(flash);
    const enemyFlashes = Array.from({ length: 3 }, () => {
      const light = new T.PointLight(0x8edbff, 0, 5.8, 1.45);
      scene.add(light);
      return light;
    });

    return { res, scene, television, update(state: Run, time: number, reducedMotion: boolean) {
      if (zone) zone.water.offset.x = reducedMotion ? 0 : -(time * .55 % 1);
      zone?.updateWalls(time, state.elapsed, state.player, reducedMotion, state);
      television?.update?.(state.elapsed);
      updateFeastPaintings?.(state.elapsed);
      roomWalls.forEach((update) => update());
      updateRink?.(state, reducedMotion);
      for (let i = cards.length; i < state.cards.length; i++) cards.push(makeCard(state.cards[i]!));
      cards.forEach((mesh, i) => {
        const card = state.cards[i]!;
        mesh.visible = cardAvailable(state, card);
        if (!mesh.visible) return;
        const t = reducedMotion ? 0 : state.elapsed;
        mesh.position.y = card.z + Math.sin(t * 3.5 + card.id) * .11;
        mesh.rotation.set(.13, t * 1.36 + card.id, .12);
      });
      platforms.forEach((mesh, i) => {
        const platform = state.platforms[i]!;
        mesh.position.set(platform.x, platform.top, platform.y);
      });
      const p = state.player;
      infernalArt?.(time, p.x, p.y, p.z, reducedMotion);
      updateHonors?.(time, p, state.elapsed);
      updateGarage?.(time, p, reducedMotion, level.garage?.guests
        ? { elapsed: state.elapsed, garageEnteredAt: state.garageEnteredAt, guests: garageGuests }
        : undefined);
      const cell = cellAt(level, p.x, p.y);
      const sector = cell?.sector;
      const inArena = cell && cell.ceiling - cell.floor > 6;
      const indoorIce = Boolean(level.iceRink?.room && !level.iceRink.embedded) || cell?.finish === 'rink';
      const outdoor = sector === 'street' && !indoorIce;
      const approach = distance(p, level.exit) < 4;
      const viewpoint = distance(p, level.overlook) < 7;
      const warmth = sector === 'dodo' ? 1 : outdoor ? Math.max(0, 1 - distance(p, threshold) / 6) * .63 : 0;
      const server = cell?.finish === 'server';
      fog.color.copy(indoorIce ? darkFog : outdoor || approach || viewpoint ? coldFog : server ? serverFog : darkFog)
        .lerp(warmFog, warmth);
      const passageTone = level.wallPassages?.accents.get(at(Math.floor(p.x), Math.floor(p.y))) ?? cell?.passageTone;
      if (passageTone) fog.color.lerp(passageFog.setHex(PASSAGE_COLORS[passageTone]).multiplyScalar(.23), .42);
      const apartment = cell?.apartment === undefined ? undefined : level.wallPassages?.apartments.get(cell.apartment);
      if (apartment) fog.color.lerp(passageFog.setHex(APARTMENT_PALETTES[apartment.theme].wall).multiplyScalar(.37), .44);
      if (level.infernal) fog.color.setHex(0x58231a).lerp(new T.Color(0x421916), server ? .55 : 0);
      fog.near = level.infernal ? 3.4 : indoorIce ? 14 : outdoor || approach ? 7 : 2.5;
      fog.far = indoorIce || outdoor || approach || viewpoint ? 58 : server ? 28 : inArena ? 48 : sector === 'dodo' ? 32 : 34;
      updateAquarium?.(state.elapsed, reducedMotion);
      props.forEach(({ update }, i) => update(state.breakables[i]!, state.elapsed, reducedMotion));
      zone?.migrationScreens.forEach((screen, i) => { screen.visible = Math.floor(time / 3) % zone.migrationScreens.length === i; });
      if (!level.infernal) zone?.poseSysadmin?.(state.elapsed, p, state.enemies[sysadminIndex], reducedMotion);
      gates.forEach((mesh, i) => { mesh.visible = gateClosed(state, level.gates[i]!); });
      const weaponOnFloor = state.spareWeapon ? !state.spareWeapon.taken : !state.armed;
      pickup.visible = weaponOnFloor;
      shine.visible = weaponOnFloor;
      const pulse = .5 + .5 * Math.sin(time * 3.5);
      const floating = pickupH + 1.01 + pulse * .09;
      shine.position.set(level.gun.x, floating + .065, level.gun.y - .62);
      shine.scale.set(2.02 + pulse * .22, 1.22 + pulse * .23, 1);
      glowMaterial.opacity = .36 + pulse * .21;
      pickupLight.position.set(level.gun.x, floating, level.gun.y);
      pickupLight.intensity = weaponOnFloor ? 2.9 + pulse * 1.9 : 0;
      pickup.position.set(level.gun.x, floating, level.gun.y);
      pickup.rotation.set(-.145, time * 1.6, .018); pickup.scale.setScalar(.83);
      const launcher = state.secretLauncher;
      bombPickup.visible = Boolean(launcher && !launcher.taken);
      if (launcher && bombPickup.visible) {
        bombPickup.position.set(launcher.x, launcher.z + Math.sin(time * 2.4) * .085, launcher.y);
        bombPickup.rotation.y = reducedMotion ? .65 : time * 1.35;
      }
      const machineGun = state.machineGunPickup;
      machineGunPickup.visible = Boolean(machineGun && !machineGun.taken);
      if (machineGun && machineGunPickup.visible) {
        machineGunPickup.position.set(machineGun.x, machineGun.z + Math.sin(time * 2.4) * .085, machineGun.y);
        machineGunPickup.rotation.y = reducedMotion ? .65 : time * 1.35;
      }
      bombs.forEach((model, i) => {
        const bomb = state.grenades[i];
        model.visible = Boolean(bomb);
        if (!bomb) return;
        model.position.set(bomb.x, bomb.z, bomb.y);
        model.rotation.set(bomb.life * 11, bomb.life * 8, bomb.life * 6);
      });
      for (let i = packs.length; i < state.packs.length; i++) packs.push(makePack(state.packs[i]!));
      packs.forEach(({ root, balls, badge }, i) => {
        root.visible = !state.packs[i]!.taken;
        if (!root.visible) return;
        badge.rotation.set(-.125, time * 1.9 + i * .6, .024);
        balls.forEach((b, j) => {
          const angle = time * 1.20 + Math.PI * 2 * j / balls.length;
          b.position.set(Math.cos(angle) * .39, .90 + Math.sin(time * 3.2 + j * .91) * .075, Math.sin(angle) * .32);
          b.rotation.set(time * 1.3, time * 1.1 + j, .2 * j);
        });
      });
      for (let i = heals.length; i < state.heals.length; i++) heals.push(makeHeal(state.heals[i]!));
      heals.forEach((m, i) => {
        m.root.visible = !state.heals[i]!.taken;
        if (!m.root.visible) return;
        m.cup.rotation.y = m.facing + (reducedMotion ? 0 : Math.sin(state.elapsed * .9 + i) * .27);
        m.root.position.y = state.heals[i]!.cup.z + (reducedMotion ? 0 : Math.sin(state.elapsed * 2.6 + i) * .12);
        m.steam.forEach((puff, j) => {
          const phase = reducedMotion ? .3 + j * .2 : (state.elapsed * .55 + j / 3) % 1;
          const size = (.085 + phase * .165) * Math.sin(Math.PI * phase);
          puff.position.set(Math.sin(state.elapsed * (reducedMotion ? 0 : 1.5) + j * 2.1) * phase * .16, .53 + phase * .43, phase * .08);
          puff.scale.set(size, size * 1.51, 1);
        });
      });
      const flaring = state.enemies.filter((e) => e.flash > .02).sort((a, b) => distance(a, p) - distance(b, p));
      enemyFlashes.forEach((light, i) => {
        const e = flaring[i];
        light.intensity = e ? Math.min(1, e.flash / .12) * (reducedMotion ? 4.4 : 14) : 0;
        if (e) light.position.set(e.x + Math.cos(e.facing) * .77, e.z + e.size * 1.16, e.y + Math.sin(e.facing) * .77);
      });
      const fighting = encounterReady(state);
      for (let i = enemies.length; i < state.enemies.length; i++) enemies.push(makeEnemy(state.enemies[i]!));
      enemies.forEach(({ alive, collapse, hat, breath }, i) => {
        const enemy = state.enemies[i]!;
        const impact = enemy.pitImpact;
        const age = impact ? state.elapsed - impact.at : Infinity;
        if (impact?.seat && age < 2.45) {
          const seat = impact.seat;
          const sink = 1 - (1 - Math.min(1, age / .20)) ** 2.4;
          const wobble = reducedMotion ? 0 : Math.sin(age * 21) * Math.max(0, .35 - age * .43);
          alive?.({ ...enemy, hp: impact.hp, gait: 0, stagger: Math.max(0, .27 - age * .45),
            x: enemy.x + (seat.x - enemy.x) * sink, y: enemy.y + (seat.y - enemy.y) * sink,
            z: enemy.z + (seat.z - enemy.z) * sink, pitTilt: -.33 * sink + wobble }, p, true);
        } else if (impact && age < .72) {
          alive?.({ ...enemy, hp: impact.hp, stagger: .22 }, p, true);
        } else {
          alive?.(enemy, p, enemy.first === true || enemy.iceShooter === true || enemy.kind === 'kamikaze' || fighting);
        }
        collapse?.(enemy, state);
        hat?.(enemy, state);
        breath.forEach((puff, j) => {
          puff.visible = fighting && enemy.hp > 0 && distance(enemy, p) < 26;
          if (!puff.visible) return;
          const drift = reducedMotion ? .15 + j * .21 : (state.elapsed * .81 + j / 4 + enemy.phase) % 1;
          const offset = enemy.size * (.34 + drift * .74);
          puff.position.set(enemy.x + Math.cos(enemy.facing) * offset, enemy.z + enemy.size * (1.26 + drift * .51),
            enemy.y + Math.sin(enemy.facing) * offset);
          puff.scale.setScalar(enemy.size * (.23 + drift * .47));
          puff.material.opacity = .88 * Math.sin(drift * Math.PI);
        });
      });
      let n = 0, m = 0;
      const chunkCounts = [0, 0, 0];
      let rockets = 0;
      for (const shot of state.shots) {
        dummy.position.set(shot.x, shot.z, shot.y);
        if (shot.rocket) {
          dummy.scale.setScalar(ROCKET_RADIUS);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          rocketBalls.setMatrixAt(rockets++, dummy.matrix);
          continue;
        }
        if (n >= 510) continue;
        const radius = shot.machineGun ? .089 : shot.damage ? .071 : shot.hostile ? .15 : .082;
        if (shot.machineGun || (shot.hostile && !shot.damage)) {
          dummy.scale.setScalar(radius);
          dummy.rotation.set(time * 8, time * 12, 0);
        } else {
          dummy.scale.set(radius, radius * .86, radius * 4.4);
          dummy.quaternion.setFromUnitVectors(front, v.set(shot.vx, shot.vz, shot.vy).normalize());
        }
        dummy.updateMatrix();
        debris.setMatrixAt(n, dummy.matrix); debris.setColorAt(n++, tint.setHex(shot.color));
      }
      rocketBalls.count = rockets;
      rocketBalls.instanceMatrix.needsUpdate = rockets > 0;
      for (const part of state.particles) {
        if (part.kind === 'rocket-smoke' || part.kind === 'rocket-spark') continue;
        if (part.kind === 'powder' || part.kind === 'steam' || part.kind === 'snow-smoke') {
          const sprite = mist[m++];
          if (!sprite) continue;
          const age = 1 - part.life / part.max;
          const steam = part.kind === 'steam';
          const smoke = part.kind === 'snow-smoke';
          const near = Math.hypot(part.x - p.x, part.y - p.y, part.z - p.z - 1.57);
          if (near < (steam ? .63 : .39)) {
            sprite.visible = false;
            continue;
          }
          sprite.visible = true;
          sprite.position.set(part.x, part.z, part.y);
          sprite.scale.setScalar(smoke ? .36 + age * .78 : steam ? part.size + age * .22 : .22 + age * .55);
          sprite.material.rotation = part.spin + age;
          sprite.material.opacity = Math.sin(Math.PI * age) * (smoke ? .52 : steam ? .64 : .50);
          sprite.material.color.setHex(smoke || steam ? part.color : 0xd7e7f3);
        } else if (part.kind === 'chunk' || part.kind === 'goo-chunk' || part.kind === 'rocket-fragment' || part.kind === 'ice-slab') {
          const shape = Math.floor(part.spin * 117) % chunks.length;
          const melt = part.landedAt === undefined ? 0 : meltFraction(state.elapsed - part.landedAt, 1.36);
          const scale = part.size * Math.min(1, part.life) * (1 + melt * .38) * (1 - melt ** 7);
          const spin = part.rest ? part.spin : (part.max - part.life) * part.spin;
          dummy.position.set(part.x, part.z - part.size * .30 * melt, part.y);
          dummy.rotation.set(spin, spin * .79, part.rest ? .09 : spin * .46);
          if (part.kind === 'ice-slab') dummy.scale.set(scale * 1.35, scale * .31, scale * 1.12);
          else dummy.scale.set(scale * (shape === 1 ? 1.47 : 1), scale * (part.rest ? .68 * (1 - melt) ** 1.7 : .93), scale * (shape === 2 ? 1.44 : .86));
          dummy.updateMatrix();
          const i = chunkCounts[shape]++;
          chunks[shape]!.setMatrixAt(i, dummy.matrix);
          chunks[shape]!.setColorAt(i, tint.setHex(part.color));
        } else if (n < 510) {
          const age = part.max - part.life;
          const scale = part.size * .94;
          const spin = part.rest ? part.spin : age * part.spin;
          dummy.position.set(part.x, part.z, part.y);
          dummy.rotation.set(spin, spin * .55, spin * .72);
          dummy.scale.set(scale, scale * (part.kind === 'water' || part.kind === 'goo' ? 1.42 : part.kind === 'shard' ? .31 : part.rest ? .59 : .81),
            scale * (part.kind === 'shard' ? 2.7 : 1));
          dummy.updateMatrix();
          debris.setMatrixAt(n, dummy.matrix); debris.setColorAt(n++, tint.setHex(part.color));
        }
      }
      debris.count = n; debris.instanceMatrix.needsUpdate = true;
      if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
      chunks.forEach((mesh, i) => {
        mesh.count = chunkCounts[i]!;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      });
      for (let i = m; i < mist.length; i++) mist[i]!.visible = false;
      updateRocketEffects?.(state, camera, reducedMotion);
      updateWet(state);
      const counts = [0, 0, 0];
      for (const d of state.decals) {
        const i = counts[d.variant]!;
        counts[d.variant] = i + 1;
        const age = state.elapsed - d.born;
        const melt = d.thaw ? meltFraction(age - .44, 1.91) : 0;
        const scale = d.size * Math.min(1, .79 + age * 4) * (1 - melt ** 1.40);
        dummy.position.set(d.x + d.normal.x * (i % 8) * .0005, d.z + d.normal.z * (i % 8) * .0005, d.y + d.normal.y * (i % 8) * .0005);
        dummy.quaternion.setFromUnitVectors(front, v.set(d.normal.x, d.normal.z, d.normal.y));
        dummy.rotateZ(d.angle); dummy.scale.set(scale, scale * .86, 1); dummy.updateMatrix();
        const layer = decals[d.variant]!;
        layer.setMatrixAt(i, dummy.matrix);
        layer.setColorAt(i, tint.setHex(d.color));
      }
      decals.forEach((mesh, i) => {
        mesh.count = counts[i]!;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      });
      const frostedRoom = sector === 'tower' || sector === 'stairs';
      snow.visible = !level.infernal && !reducedMotion && !indoorIce && (outdoor || approach || frostedRoom);
      if (snow.visible) {
        const around = (v: number, p: number) => (((v - p) % 24 + 24) % 24) + p - 12;
        for (let i = 0; i < flakes.length; i += 3) {
          const x = around(origins[i]! * 24 + time * .8, p.x), y = around(origins[i + 2]! * 24 + time * .27, p.y);
          flakes[i] = x; flakes[i + 2] = y;
          const cell = cellAt(level, x, y);
          const openSky = cell?.sector === 'street';
          const draft = cell?.sector === 'tower' && (origins[i + 1]! < .42 || cell.ceiling - cell.floor > 4);
          const span = openSky ? 7 : 2.5;
          const height = ((origins[i + 1]! * span - time * (.45 + origins[i]!)) % span + span) % span;
          flakes[i + 1] = openSky || draft ? (cell?.floor ?? 0) + height : -3;
        }
        positions.needsUpdate = true;
      }
      flash.position.copy(camera.position).addScaledVector(camera.getWorldDirection(glowTarget), .9);
      flash.intensity = state.player.kick ** 5 * 2.0;
    } };
  }

  function render(run: Run, time: number, reducedMotion: boolean, death?: DeathCameraPose, playTelevision = false) {
    if (current !== run) {
      for (const world of worlds.values()) world.res.dispose();
      worlds.clear();
      current = run;
    }
    let world = worlds.get(run.level);
    if (!world) {
      world = makeWorld(run);
      worlds.set(run.level, world);
    }
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (width < 2 || height < 2) return;
    if (width !== w || height !== h) {
      w = width; h = height;
      renderer.setDrawingBufferSize(w, h, Math.min(.82, Math.sqrt(133000 / (w * h))));
      skyCamera.aspect = camera.aspect = viewCamera.aspect = w / h;
      skyCamera.fov = camera.fov = w / h < .84 ? 76 : 58;
      viewCamera.fov = w / h < .84 ? 69 : 57;
      skyCamera.updateProjectionMatrix(); camera.updateProjectionMatrix(); viewCamera.updateProjectionMatrix();
    }
    const p = run.player;
    const moving = reducedMotion ? 0 : p.moving;
    camera.position.set(p.x, p.eyeZ + 1.57 + Math.sin(p.bob * 2) * moving * (p.grounded && !run.level.fitted ? .024 : 0), p.y);
    const lean = reducedMotion ? 0 : p.lean;
    const rocketAge = ROCKET_COOLDOWN - run.rocketCooldown;
    const recoil = run.rocketImpact && !reducedMotion ? Math.max(0, 1 - rocketAge / .29) ** 2 : 0;
    let shake = run.garageRevenge && !reducedMotion ? Math.sin(run.elapsed * 41) * p.hurt ** 2 * .18 : 0;
    if (!reducedMotion) for (const burst of run.rocketBursts) {
      const age = run.elapsed - burst.born;
      const proximity = Math.max(0, 1 - Math.hypot(burst.x - p.x, burst.y - p.y, burst.z - p.z) / 12);
      shake += Math.sin(age * 56) * Math.max(0, 1 - age / .26) * proximity ** 2 * .055;
    }
    camera.rotation.set(p.pitch + recoil * .10 + shake + (run.level.fitted ? 0 : p.kick ** 2 * .019 - lean * .051),
      -(p.a + Math.PI / 2), reducedMotion ? 0 : p.strafe * .089 + shake * .75, 'YXZ');
    if (death) {
      camera.position.set(death.x, death.z, death.y);
      camera.rotation.set(death.pitch, death.yaw, death.roll, 'YXZ');
    }
    skyCamera.quaternion.copy(camera.quaternion);
    skyMaterial.color.setHex(run.level.infernal ? 0x992d1e : 0xffffff);
    world.update(run, time, reducedMotion);
    drawGun(run, w / h, reducedMotion);
    drawLauncher(run, w / h, reducedMotion);
    bombView.visible = run.grenadeSelected && !run.cardInspection;
    const bombKick = (run.grenadeCooldown / GRENADE_COOLDOWN) ** 3;
    if (bombView.visible) {
      const bob = reducedMotion ? 0 : Math.sin(p.bob) * p.moving * .038;
      bombView.position.set(.32 + bob, (w / h < .84 ? -.62 : -.53) + bombKick * .085, -1.02 + bombKick * .23);
      bombView.rotation.set(bombKick * .21, .095, -.09 + bob);
    }
    const machineGun = run.machineGun;
    const machineKick = machineGun?.selected ? (machineGun.cooldown / MACHINE_GUN_INTERVAL) ** 2 : 0;
    const { rig: machineRig, magazine } = machineGunView;
    machineRig.visible = Boolean(machineGun?.selected && !run.cardInspection);
    if (machineGun?.selected) {
      const sway = Math.sin(p.bob) * moving * .025;
      const progress = machineGun.reload ? 1 - machineGun.reload / MACHINE_GUN_RELOAD : 0;
      const removal = Math.sin(Math.PI * progress) ** .65;
      const tilt = reducedMotion ? .3 : 1;
      machineRig.position.set(.30 + sway + removal * .17, (w / h < .84 ? -.62 : -.51) + machineKick * .075 - removal * .1,
        -.89 + machineKick * .16);
      machineRig.rotation.set((machineKick * .25 + removal * .25) * tilt, .09 + removal * .25, -.07 - removal * .30 + sway);
      magazine.position.set(.04 + removal * .065, -.11 - removal * .57, -.05 + removal * .11);
      magazine.rotation.z = removal * -.22;
    }
    const firing = machineGun?.selected ? machineKick * .1 : run.grenadeSelected ? bombKick * .09 : run.rocketSelected ? Math.max(0, run.rocketCooldown - ROCKET_COOLDOWN + FIRE_TIME) : run.firing;
    muzzle.intensity = (firing / FIRE_TIME) ** 2 * (run.rocketSelected ? 8.5 : 4.2);
    renderer.clear();
    renderer.render(skyScene, skyCamera); renderer.clearDepth();
    renderer.render(world.scene, camera); renderer.clearDepth();
    const playScreens = playTelevision && !reducedMotion && p.hp > 0 && !run.cardInspection;
    let dynastyNearby = false, apartmentNearby = false;
    if (playScreens) for (const room of run.level.wallPassages?.apartments.values() ?? []) {
      if (distance(p, room.center) >= 11 || Math.abs(p.z - room.center.z) >= 2.8
        || room.televisions?.every((tv) => tv.fallAt !== undefined)) continue;
      if (room.layout === 'dynasty') dynastyNearby = true;
      if (room.layout === 'sofa' || room.layout === 'televisions' || (room.layout === 'lounge' && room.width >= 5)) apartmentNearby = true;
    }
    const television = world.television;
    const coatroomVisible = playScreens && television && run.level.coatroomScreen?.fallAt === undefined
      && cellAt(run.level, p.x, p.y)?.finish === 'coatroom' && distance(p, television) < 9
      && (p.x - television.x) * Math.sin(television.facing) > .3
      && hasClearView(run, { x: p.x, y: p.y, z: camera.position.y }, television);
    nightFeed.update(apartmentNearby || Boolean(coatroomVisible), time);
    sunsetFeed.update(dynastyNearby, time);
    if (!death && !run.garageRevenge && (run.armed || run.rocketSelected)) renderer.render(viewScene, viewCamera);
  }
  return { render, dispose() { for (const world of worlds.values()) world.res.dispose(); nightFeed.dispose(); sunsetFeed.dispose(); base.dispose(); view.dispose(); renderer.dispose(); } };
}

export function drawMap(canvas: HTMLCanvasElement, run: Run) {
  const c = canvas.getContext('2d')!, w = canvas.width, s = w / SIZE;
  const { level, player: p } = run;
  c.fillStyle = level.infernal ? '#261510' : '#182427'; c.fillRect(0, 0, w, w);
  const colors = level.infernal ? { tower: '#834a3b', stairs: '#896044', street: '#ac6749', dodo: '#d4874e' }
    : { tower: '#67817b', stairs: '#82754d', street: '#8eacbb', dodo: '#db8248' };
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
    const tile = at(x, y);
    const cell = level.grid[tile];
    if (!cell || (cell.secret && !run.gardenFound)) continue;
    const ice = cell.iceTile === undefined ? undefined : run.iceTiles[cell.iceTile];
    const tone = level.wallPassages?.accents.get(tile) ?? cell.passageTone;
    c.fillStyle = tone ? `#${PASSAGE_COLORS[tone].toString(16).padStart(6, '0')}`
      : level.fireTiles?.has(tile) ? '#ffd363'
      : level.lavaRiverTiles?.has(tile) ? '#fd6124'
      : level.lavaTiles?.has(tile) ? '#ba4623'
      : ice ? (ice.integrity === 0 ? '#212a40' : ice.integrity === 1 ? '#7394ad' : '#9ccfe3')
      : cell.finish === 'sludge' ? '#86af42' : cell.river === 'water' ? '#4da780' : cell.river === 'bridge' ? '#bac9bc' : colors[cell.sector];
    c.fillRect(x * s, y * s, s + .2, s + .2);
  }
  c.fillStyle = '#f6df8f';
  for (const platform of run.platforms) c.fillRect((platform.x - platform.w) * s, (platform.y - platform.d) * s, platform.w * s * 2, platform.d * s * 2);
  c.strokeStyle = '#91b0c7';
  for (const arena of level.arenas) {
    c.strokeRect((arena.x - arena.width / 2) * s, (arena.y - arena.depth / 2) * s, arena.width * s, arena.depth * s);
  }
  for (const item of run.packs) if (!item.taken) {
    c.fillStyle = item.weapon === 'rocket' ? '#ff9a79' : '#ffd076';
    c.fillRect(item.x * s - 1.2, item.y * s - 1.2, 2.4, 2.4);
  }
  if (run.spareWeapon && !run.spareWeapon.taken) {
    c.strokeStyle = '#ffae57';
    c.strokeRect(level.gun.x * s - 2, level.gun.y * s - 2, 4, 4);
  }
  if (level.iceRink) {
    c.fillStyle = '#e1d5ff';
    for (const block of run.breakables) if (block.kind === 'spikes' && !block.broken && block.fallSpeed === undefined) {
      const x = block.x * s, y = block.y * s;
      c.beginPath(); c.moveTo(x, y - 2); c.lineTo(x + 2, y + 1.5); c.lineTo(x - 2, y + 1.5); c.fill();
    }
  }
  c.fillStyle = '#e4f7d7';
  for (const item of run.heals) if (!item.taken && (run.gardenFound || !cellAt(level, item.x, item.y)?.secret)) {
    c.fillRect(item.x * s - 1.2, item.y * s - 1.2, 2.4, 2.4);
  }
  for (const { position, tone } of level.wallPassages?.gates.values() ?? []) {
    c.save();
    c.translate(position.x * s, position.y * s);
    c.rotate(Math.PI / 4);
    c.fillStyle = `#${PASSAGE_COLORS[tone].toString(16).padStart(6, '0')}`;
    c.fillRect(-1.6, -1.6, 3.2, 3.2);
    c.restore();
  }
  c.fillStyle = '#ffe4aa'; c.fillRect(level.goal.x * s - 2, level.goal.y * s - 2, 4, 4);
  c.save(); c.translate(p.x * s, p.y * s); c.rotate(p.a);
  c.fillStyle = '#fffbe5'; c.beginPath(); c.moveTo(5, 0); c.lineTo(-3, -3); c.lineTo(-2, 0); c.lineTo(-3, 3); c.fill(); c.restore();
}
