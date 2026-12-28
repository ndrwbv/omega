import { hangOnWall, hangTelevision, hangingOverHole, hitsTelevision, type WallHanging } from './wall-hangings';
import { COATROOM_TV_HEIGHT, COATROOM_TV_WIDTH, coatroomTelevision } from './television-layout';
import { at, cellAt, distance, EYE, floorAt, fitsTerrainBreach, free, generateLevel, insideShop, isDestructibleWall, nearbySolids, openAt, PIT_STAKES, PLATFORM_STEP_HEIGHT, PLAYER_RADIUS, refreshRinkRoute, rinkKamikazePositions, rinkSkatePose, RINK_TILE_SIZE, rng, SIZE, SYSADMIN_SEAT, TANK_DEPTH, terrainFree, type Breakable, type Breed, type Cocoa, type CombatGate, type DestructibleWall, type Level, type MovingPlatform, type SlimeCrossing, type Point, type Solid, type Spawn, type Vec } from './level';
import { breachTerrainWall, enableWallDestruction, windowWallTile } from './destructible-walls';
import { fitsWallHole, inWallHole, makeWallHole, WALL_HOLE_RADIUS, type WallHole } from './wall-hole';
import { addReturnPortal, addSideTelevisionRoom, arrivalNear, enterPortalDestination, markRoomPassage, passageTile, walkThroughPassage, type PassageGate, type PassageTone } from './wall-passages';
import { apartmentPoint, rotatingRoomRadius, type ApartmentResident } from './breach-apartments';
import { GARAGE_SCALE, garageCycle, garagePose, nearGarage } from './garage-plan';
import { omegaIceLayout } from './combat-rules';
import { giftItems } from './gift-items';
import { buildFloorRouteMarkers } from './route-markers';
import { SNOW_LOOK, SNOW_SECTIONS, SPLITTER_SECTIONS, type SplitPart } from './snow-style';
import { BUSY_VISITOR_SCALE, TOY_VISITOR_BODY } from './shop-fixtures';

const HOT_COCOA_SPACING = 16;

export const FIRE_TIME = .18;
export const LOAD_TIME = .62;
export const INSPECT_TIME = 3.3;
export const CARD_INSPECT_TIME = 2.75;
export const FLASH_TIME = .11;
export const FALL_FRAMES = 7;
export const FALL_FRAME_TIME = 3 / 35;
export const RELOAD_FEED = .24;
export const RELOAD_CLOSE = .46;
export const CHEESE = [0xffae2d, 0xff678a, 0x7ad952, 0xa387ff, 0x63d6fd, 0xffdf57] as const;
const WALK = 14.0;
const RUN = 20.0;
const PACK = 7;
const CAP = 35;
const SHOTGUN_PACK = 4;
const SHOTGUN_CAP = 13;
const ROCKET_START_AMMO = 3;
const ROCKET_PACK = 2;
const ROCKET_CAP = 5;
const SUPPLIED_ROCKET_START = 7;
const SUPPLIED_ROCKET_PACK = 5;
const SUPPLIED_ROCKET_CAP = 20;
const SUPPLIED_SHOTGUN_PACK = 8;
const SUPPLIED_SHOTGUN_CAP = 30;
const BALANCED_AMMO_PACK = { shotgun: 12, rocket: 8, grenade: 10 } as const;
const LEVEL_CARD_LIMIT = 3;
const MACHINE_GUN_WALL_CHIP_INTERVAL = .29;
export const FIRST_ENCOUNTER_DELAY = 2.8;
export const MISSION = 'Надо добраться до старого офиса';
const BODY_HEIGHT = 1.74;
const JUMP_SPEED = 7.65;
const GRAVITY = 20;
const AIR_SPEED_LIMIT = 31;
const AIR_ACCELERATION = 4;
const ROCKET_SPEED = 33;
export const ROCKET_RADIUS = .29;
export const ROCKET_COOLDOWN = .82;
export const KICK_COOLDOWN = .48;
const KICK_RANGE = 2.2;
const ROCKET_SPLASH_RADIUS = 3.2;
const HEAVY_ROCKET_SPLASH_RADIUS = 5.2;
const LETHAL_BLAST_RADIUS = 2.45;
const DEMOLITION_RADIUS = 2.65;
const ROCKET_SELF_DAMAGE = 58;
export const GRENADE_COOLDOWN = .23;
export const MACHINE_GUN_INTERVAL = .098;
export const MACHINE_GUN_RELOAD = 4.2;
export const MACHINE_GUN_MAGAZINE = 42;
export const MACHINE_GUN_COLORS = [0xff6497, 0x64eaff, 0xffdc59, 0x9dfa6c, 0xc98bff] as const;
const GRENADE_FUSE = 1.23;
export const GRENADE_RADIUS = .146;
const BOMB_POWER = .90;
const GRENADE_CAP = 24;
const GRENADE_PACK = 6;
export const ROCKET_BURST_TIME = .48;
export const MAX_PARTICLES = 440;
const ROCKET_COLOR = 0xff9b32;
const stats: Record<Breed, { hp: number; size: number; speed: number; range: number; wait: number }> = {
  scout: { hp: 1, size: .68, speed: 6.3, range: 5.5, wait: .82 },
  roller: { hp: 1, size: 1, speed: 4.7, range: 6.2, wait: 1.12 },
  heavy: { hp: 3, size: 1.37, speed: 3.7, range: 7, wait: 1.36 },
  flyer: { hp: 2, size: .83, speed: 5.6, range: 7, wait: .95 },
  crawler: { hp: 1, size: .72, speed: 6.4, range: 6.5, wait: .89 },
  gunner: { hp: 2, size: 1.18, speed: 5.2, range: 9.5, wait: 1.38 },
  rush: { hp: 1, size: .78, speed: 14.4, range: 3.6, wait: .67 },
  rocketeer: { hp: 2, size: 1.20, speed: 3.9, range: 14.5, wait: 2.1 },
  kamikaze: { hp: 1, size: 1.07, speed: 14.8, range: 18, wait: 0 },
};

export const SNOW_COLORS = ['white', 'blue', 'black', 'pink', 'mint', 'sand'] as const;
export type SnowColor = typeof SNOW_COLORS[number] | 'infernal';
export type SnowForm = 'lumpy' | 'square' | 'crooked';
export type SnowMatter = 'snow' | 'ice' | 'grit';
export type SnowHat = 'top' | 'knit';
type LooseHat = Vec & { born: number; dx: number; dy: number; facing: number };
export type SnowPart = 'base' | 'torso' | 'head';
export type ShedPart = Vec & { part: SnowPart; born: number; dx: number; dy: number; facing: number; wet?: true };

export type Enemy = Spawn & Vec & {
  hp: number; maxHp: number; size: number; facing: number; gait: number; phase: number;
  awake: boolean; cooldown: number; windup: number; stagger: number; wing: number; lastBlast: number; downAt: number | null; flash: number;
  home: Point;
  visitorThrowAt?: number; throwingAt?: Enemy;
  dodgeUntil: number; dodgeSide: number; strike: number;
  color: SnowColor; outfit: 'scarf' | 'vest' | 'parka'; shed: ShedPart[];
  form: SnowForm; material: SnowMatter; hat: SnowHat | null; hatOff: LooseHat | null; climb: number | null;
  splitter?: true;
  splitAt?: number;
  splitPart?: SplitPart;
  lostSplitParts?: SplitPart[];
  splitMotion?: { from: Vec; to: Vec; at: number; falling: boolean };
  headBurst?: true;
  shattered?: true;
  blastStunUntil?: number;
  wallShockAt?: number;
  iceFallSpeed?: number; spikeHurtUntil?: number;
  pitImpact?: { at: number; hp: number; seat?: Vec };
  pitTilt?: number;
  bridgeAim?: { tile: number; fireAt?: number; peekY?: number };
  chargeTarget?: Point;
  chargeSpeed?: number;
  charging?: boolean;
};
export type Shot = Vec & { vx: number; vy: number; vz: number; hostile: boolean; life: number; color: number; blast: number; damage?: number; steaming?: true; rocket?: true; machineGun?: true; bridgeTile?: number; owner?: Enemy; visitorTarget?: Enemy };
export type Particle = Vec & { vx: number; vy: number; vz: number; life: number; max: number; size: number; kind: 'snow' | 'chunk' | 'cheese' | 'powder' | 'steam' | 'snow-smoke' | 'shard' | 'water' | 'goo' | 'goo-chunk' | 'rocket-smoke' | 'rocket-fragment' | 'rocket-spark' | 'ice-slab'; spin: number; rest?: boolean; color: number; dripAt?: number; landedAt?: number };
type RocketBurst = Vec & { born: number };
type RinkLeak = Vec & { goo: boolean; ends: number; nextDrop: number; ground?: number };
export type Puddle = Vec & { born: number; size: number; angle: number };
export type Decal = Vec & { normal: Vec; angle: number; size: number; born: number; variant: number; color: number; thaw?: boolean; wet?: true };
type WetMark = Vec & { normal: Vec; angle: number; size: number };
export type MeltSound = `melt-${Exclude<Breed, 'kamikaze'>}`;
export type SoundEvent = 'gun' | 'fire' | 'machine-gun-fire' | 'machine-gun-reload' | 'grenade-fire' | 'grenade-pop' | 'rocket-fire' | 'rocket-impact' | 'kick' | 'impact' | 'heal' | 'pickup' | 'hurt' | 'open' | 'feed' | 'close' | 'empty' | 'win' | 'lose' | 'enemy-fire' | 'shatter' | 'wall-break' | 'partition-break' | 'passage' | 'visitor-cry' | MeltSound;
const VISITOR_GOO = 0xa9ff3d;
export const VISITOR_HURT_TIME = 1.15;
export const visitorHurt = (enemy: Pick<Enemy, 'flash'>) => Math.min(1, enemy.flash / .75);
export const visitorSquash = (enemy: Pick<Enemy, 'flash'>) => 1 - .27 * visitorHurt(enemy);
const WET_MARK_LIMIT = 220;
const PUDDLE_LIMIT = 96;
export const meltFraction = (age: number, duration: number) => Math.max(0, Math.min(1, age / duration));
export type Event = SoundEvent;
export type Status = 'playing' | 'won' | 'lost';
export const WEAPON_ACTIONS = ['quick', 1, 2, 3, 4] as const;
export type WeaponAction = typeof WEAPON_ACTIONS[number];
export interface Controls { forward: number; strafe: number; turn: number; fire: boolean; jump: boolean; sprint: boolean; weaponAction?: WeaponAction; switchWeapon?: boolean; melee?: boolean; intro?: 'controls' | 'cocoa' | 'gun' }
type Weapon = 'shotgun' | 'rocket';
type MachineGun = { selected: boolean; ammo: number; reserve: number; cooldown: number; reload: number };
type Grenade = Vec & { vx: number; vy: number; vz: number; life: number };
export type OmegaRules = { expandedShops?: true; interruptInspect?: true; visitorReactions?: true; variedRoutes?: true; headBursts?: true; furnishedRooms?: true; mazeEncounters?: true; wideServerAisles?: true; coatroomDoorway?: true; garageGuests?: true; startingLoadout?: true; enclosedShops?: true; linearOpening?: true; progressiveRoutes?: true; reachableSecrets?: true; rocketJump?: true; weaponLoadout?: 'random' | 'rocket'; rocketImpact?: true; rocketKnockback?: true; weaponSlots?: true; iceBreakOnHit?: true; rinkSpikes?: true; pitSpikes?: true; indoorIce?: true; iceArenaDetails?: true; mixedCombat?: true; kamikazeEnemies?: true; kamikazeAmbushes?: true; variedRocketAim?: true; featuredRooms?: true; garageRetaliation?: true; rinkArena?: true; iceRooms?: true; corridorVariety?: true; platformStep?: true; rinkPreview?: true; classicRinkPreview?: true; bridgePreview?: true; standardPreview?: true; destructibleWalls?: true; infernalPassages?: true; infernalPortalChance?: number; ordinaryPortalChance?: number; localWallPortals?: true; rollPortalsBeforeRooms?: true; separatePortalExits?: true; variedPortalDestinations?: true; randomizedEncounters?: true; reliablePortalLanding?: true; grenadeContact?: true; secretMachineGun?: true; reliableRooms?: true; generousAmmo?: true; breakableTelevisions?: true; televisionRooms?: true; routeBalance?: true; machineGunWallChips?: true; shallowWallDamage?: true; startingPanels?: false; singleRoomReward?: true; harmlessFlames?: true; rinkKamikazes?: true; rebalanced?: true; sparseSupplies?: true; previewSplitter?: true; breachSeed?: number };
export type BreakableState = Breakable & { broken: boolean; fallSpeed?: number; rupture?: Point & { at: number; outward: Point; blast?: number } };

export interface Run extends Pick<OmegaRules, 'interruptInspect' | 'visitorReactions' | 'headBursts' | 'mazeEncounters' | 'reachableSecrets' | 'rocketJump' | 'weaponLoadout' | 'rocketImpact' | 'rocketKnockback' | 'weaponSlots' | 'iceBreakOnHit' | 'rinkSpikes' | 'kamikazeAmbushes' | 'variedRocketAim' | 'garageRetaliation' | 'reliablePortalLanding' | 'grenadeContact' | 'secretMachineGun' | 'generousAmmo' | 'machineGunWallChips' | 'singleRoomReward' | 'harmlessFlames' | 'rinkKamikazes' | 'rebalanced' | 'sparseSupplies'> {
  level: Level;
  realms?: RealmTravel;
  previewSplitter?: true;
  bombLauncherOwned?: true;
  machineGun?: MachineGun;
  machineGunPickup?: Vec & { taken?: true };
  player: Point & { z: number; a: number; pitch: number; hp: number; hurt: number; heal: number; bob: number; moving: number; strafe: number; kick: number; vx: number; vy: number; lean: number; vertical: number; grounded: boolean; jumpHeld: boolean; eyeZ: number };
  enemies: Enemy[]; breakables: BreakableState[]; heals: (Cocoa & { taken: boolean })[]; packs: (Point & { taken: boolean; weapon: Weapon | 'grenade' })[];
  shots: Shot[]; particles: Particle[]; decals: Decal[]; puddles: Puddle[]; wetMarks: WetMark[]; random: () => number;
  elapsed: number; status: Status; ammo: number; firing: number; reload: number; needsReload: boolean; dry: number; encountersAt: number; riverHurtAt: number;
  armed: boolean; inspect: number; inspectFireHeld: boolean; subtitleUntil: number; blast: number;
  iceTiles: { integrity: number; lastBlast: number }[]; routeDirty: boolean;
  spikeHurtUntil: number; rinkLeaks: RinkLeak[];
  rocketSelected: boolean; rocketAmmo: number; rocketCooldown: number; meleeCooldown: number; rocketBursts: RocketBurst[]; knockbackUntil: number;
  spareWeapon?: { kind: Weapon; taken: boolean };
  missionRead: boolean;
  cocoaSeen: boolean;
  gardenFound: boolean; garageEnteredAt?: number;
  garageRevenge?: { startedAt: number; strikeAt: number; attacker: number; heading: number };
  melted: number; score: number; events: Event[];
  platforms: Solid[]; platformReturn?: Point; platformStepUntil?: number;
  slimeReturn?: { bank: Point; channel: SlimeCrossing };
  sludgeEscapeAt?: number;
  passageTravel?: { at: number; tone: PassageTone; arrival: Point };
  fatalBlast?: true;
  secretLauncher?: Vec & { taken?: true };
  breachCards?: number[];
  masonryChips?: Map<number, { hits: number; blast: number; machineGunChipAt?: number }>;
  lastShotgunWall?: number;
  grenades: Grenade[];
  grenadeSelected: boolean;
  grenadeAmmo: number;
  grenadeCooldown: number;
  releasedPreviewGates?: Set<number>;
  cards: (Vec & { id: number; taken: boolean })[];
  collectedCards?: Set<number>;
  cardInspection: { id: number; remaining: number } | null;
}

type RealmState = Pick<Run, 'level' | 'enemies' | 'breakables' | 'heals' | 'packs' | 'iceTiles' | 'platforms'
  | 'platformReturn' | 'slimeReturn' | 'gardenFound' | 'garageEnteredAt' | 'garageRevenge' | 'rinkLeaks'
  | 'wetMarks' | 'puddles' | 'decals' | 'releasedPreviewGates' | 'secretLauncher' | 'machineGunPickup' | 'cards' | 'breachCards' | 'masonryChips'>;
type RealmTravel = { create: () => RealmState; original?: RealmState; infernal?: RealmState; collected: Set<number> };

function captureRealm(run: Run): RealmState {
  return { level: run.level, enemies: run.enemies, breakables: run.breakables, heals: run.heals, packs: run.packs,
    iceTiles: run.iceTiles, platforms: run.platforms, platformReturn: run.platformReturn, slimeReturn: run.slimeReturn,
    gardenFound: run.gardenFound, garageEnteredAt: run.garageEnteredAt, garageRevenge: run.garageRevenge,
    rinkLeaks: run.rinkLeaks, wetMarks: run.wetMarks, puddles: run.puddles, decals: run.decals,
    releasedPreviewGates: run.releasedPreviewGates, secretLauncher: run.secretLauncher, machineGunPickup: run.machineGunPickup,
    cards: run.cards, breachCards: run.breachCards, masonryChips: run.masonryChips };
}

function addHotCocoa(run: Run) {
  const { level, heals, packs } = run;
  for (let start = 6; start < level.chalk.length - 6; start += HOT_COCOA_SPACING) {
    const section = level.chalk.slice(start, start + HOT_COCOA_SPACING);
    const middle = Math.floor(section.length / 2);
    const stops = section.map((point, index) => ({ point, offset: Math.abs(index - middle) }))
      .sort((a, b) => a.offset - b.offset);
    const stop = stops.find(({ point }) => {
      const tile = passageTile(point), room = level.grid[tile];
      return room && !room.cover && !room.river && room.iceTile === undefined && room.finish !== 'sludge'
        && !level.lavaTiles?.has(tile) && !level.fireTiles?.has(tile)
        && free(level, point.x, point.y, PLAYER_RADIUS, run.breakables)
        && !heals.some((heal) => distance(heal, point) < 3)
        && !packs.some((pack) => distance(pack, point) < 1);
    });
    if (stop) heals.push({ ...floorCocoa(level, stop.point), taken: false });
  }
}

function lightInfernalWorld(run: Run) {
  const { level } = run;
  level.infernal = true;
  const lava = level.lavaTiles = new Set<number>();
  const river = level.lavaRiverTiles = new Set<number>();
  const fire = level.fireTiles = new Set<number>();
  for (const [tile, cell] of level.grid.entries()) {
    if (!cell || cell.cover || cell.river === 'bridge' || cell.iceTile !== undefined || cell.secret || cell.sector === 'dodo') continue;
    const x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
    const point = { x, y };
    if (distance(point, level.start) < 3.5 || distance(point, level.goal) < 3.5) continue;
    const channel = (x + .42 * y + 3.5 * Math.sin(y * .109)) % 16;
    const feeder = (y + 3.4 * Math.sin(x * .17)) % 23;
    if (cell.river === 'water' && cell.sector === 'street') river.add(tile);
    if (cell.river === 'water' || cell.river === 'slime' || channel < (cell.sector === 'street' ? 3.6 : 1.65)
      || (cell.sector !== 'stairs' && feeder < 1.05)) lava.add(tile);
  }

  const route = new Set(level.chalk.map(passageTile));
  const random = rng(level.seed ^ 0x31a7);
  for (const [tile, cell] of level.grid.entries()) {
    if (!cell || cell.cover || cell.river || cell.iceTile !== undefined || cell.secret || cell.sector === 'stairs'
      || cell.sector === 'dodo' || random() > .019) continue;
    const x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
    if (distance({ x, y }, level.start) < 7 || distance({ x, y }, level.goal) < 5
      || !free(level, x - 1, y - 1) || !free(level, x + 2, y + 2)) continue;
    const patch = [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }];
    if (!patch.every((point) => {
      const key = passageTile(point), nearby = cellAt(level, point.x, point.y);
      return !route.has(key) && !lava.has(key) && !fire.has(key) && nearby?.floor === cell.floor
        && !nearby.river && nearby.iceTile === undefined && free(level, point.x, point.y);
    })) continue;
    for (const point of patch) fire.add(passageTile(point));
  }

  for (const enemy of run.enemies) {
    enemy.color = 'infernal';
    enemy.material = 'grit';
    enemy.hat = null;
    enemy.first = undefined;
    enemy.cooldown *= .63;
    if (enemy.visitor) {
      enemy.deskAdmin = undefined;
      enemy.garageGuest = undefined;
      enemy.gardener = undefined;
      enemy.visitorWork = undefined;
      enemy.z = floorAt(level, enemy.x, enemy.y) + .27;
    }
  }
}

function hostileDamage(run: Run, amount: number) {
  return run.level.infernal ? Math.ceil(amount * 1.4) : amount;
}

function crossRealm(run: Run, gate: PassageGate) {
  const travel = run.realms;
  if (!travel) return;
  const from = run.level, aperture = gate.aperture;
  const position = { ...gate.position, [aperture.axis]: aperture.plane };
  const landing = { center: position, forward: gate.forward, tile: passageTile(position), indoor: gate.destination.indoor };
  const goingIn = !from.infernal;
  const target = goingIn ? travel.infernal ?? travel.create() : travel.original;
  if (!target) return;
  const separateExit = from.wallPassages?.separatePortalExits;
  const nearOpening = separateExit && goingIn ? undefined : arrivalNear(target.level, landing, run.reliablePortalLanding);
  const arrival = separateExit ? (goingIn ? enterPortalDestination(target.level, gate, true) : nearOpening)
    : nearOpening
    ?? (run.reliablePortalLanding ? arrivalNear(target.level, gate.destination, true) : undefined)
    ?? (run.reliablePortalLanding && !gate.destination.indoor ? {
      ...target.level.start, z: floorAt(target.level, target.level.start.x, target.level.start.y), a: target.level.heading,
    } : undefined);
  if (!arrival) return;

  if (goingIn) {
    const passages = from.wallPassages!;
    if (!separateExit) {
      const sourceTile = [...passages.gates].find(([, source]) => source === gate)?.[0];
      if (sourceTile === undefined) return;
      const mirrored = new Set<number>();
      for (const key of aperture.tiles) {
        const breach = from.wallBreaches?.get(key);
        if (!breach) continue;
        const cell = { ...breach.cell };
        target.level.grid[key] = cell;
        target.level.wallBreaches!.set(key, { ...breach, cell, holes: [...breach.holes] });
        mirrored.add(key);
      }
      if (!mirrored.size) return;
      const reflectedPassages = target.level.wallPassages!;
      const reflected = reflectedPassages.gates.get(sourceTile);
      if (reflected) Object.assign(reflected.aperture, aperture, { tiles: mirrored });
      else reflectedPassages.gates.set(sourceTile, { ...gate, aperture: { ...aperture, tiles: mirrored } });
      if (!nearOpening) {
        const direction = { x: -Math.round(Math.cos(arrival.a)), y: -Math.round(Math.sin(arrival.a)) };
        addReturnPortal(target.level, reflectedPassages, gate, arrival, direction);
      }
    }
    passages.redEnabled = undefined;
    for (const other of passages.gates.values()) {
      if (other === gate || other.tone !== 'red') continue;
      other.tone = 'violet';
      for (const key of other.aperture.tiles) passages.accents.set(key, 'violet');
    }
    target.packs[0]!.taken ||= run.packs[0]!.taken;
    travel.original = captureRealm(run);
  } else {
    travel.infernal = captureRealm(run);
  }
  for (const card of run.cards) if (card.taken) travel.collected.add(card.id);
  for (const card of target.cards) if (travel.collected.has(card.id)) card.taken = true;
  if (run.collectedCards && target.breachCards) {
    target.breachCards = target.breachCards.filter((id) => !travel.collected.has(id));
  }
  Object.assign(run, target, { shots: [], grenades: [], particles: [], rocketBursts: [], cardInspection: null,
    platformStepUntil: undefined, sludgeEscapeAt: undefined, routeDirty: true });
  Object.assign(run.player, arrival, { eyeZ: arrival.z, vx: 0, vy: 0, vertical: 0, grounded: true,
    pitch: run.player.pitch * .4, lean: 0, strafe: 0, bob: 0, moving: 0 });
  run.knockbackUntil = 0;
  run.passageTravel = { at: run.elapsed, tone: 'red', arrival };
  run.events.push('passage');
  return true;
}

function platformAt(platform: MovingPlatform, elapsed: number): Solid {
  const offset = Math.sin(elapsed * platform.speed + platform.phase) * platform.amplitude;
  return platform.axis === 'z' ? { ...platform, bottom: platform.bottom + offset, top: platform.top + offset }
    : { ...platform, [platform.axis]: platform[platform.axis] + offset };
}

function variedPreviewEnemies(level: Level) {
  const ordinary = level.spawns.map((spawn, index) => ({ spawn, index }))
    .filter(({ spawn }) => (spawn.kind === 'scout' || spawn.kind === 'roller' || spawn.kind === 'heavy')
      && !spawn.first && !spawn.guard && !spawn.post && !spawn.visitor && !spawn.ambush && !spawn.prank
      && !spawn.skater && !spawn.iceShooter)
    .sort((a, b) => level.stepsToGoal[passageTile(b.spawn)]! - level.stepsToGoal[passageTile(a.spawn)]!);
  const variants = new Map<number, { kind: Breed; splitter?: true }>();
  const sequence: readonly Breed[] = ['heavy', 'kamikaze', 'rocketeer', 'gunner', 'crawler', 'heavy', 'rush'];
  ordinary.forEach(({ spawn, index }, order) => {
    if (order % 5 >= 3) return;
    const slot = Math.floor(order / 5) * 3 + order % 5;
    const kind = sequence[slot % sequence.length]!;
    if (kind === 'heavy') {
      const roomy = [[-1.08, 0], [1.08, 0], [0, -1.08], [0, 1.08]].filter(([dx, dy]) =>
        free(level, spawn.x + dx!, spawn.y + dy!, .25)).length >= 2;
      if (roomy || ![...variants.values()].some(({ splitter }) => splitter)) {
        variants.set(index, { kind, splitter: true });
        return;
      }
    }
    variants.set(index, { kind });
  });
  return variants;
}

function randomizedWallEnemies(level: Level) {
  const random = rng(level.seed ^ Math.imul(level.number, 0x7d99a1));
  const opening = level.spawns.find((spawn) => spawn.first);
  if (opening && level.number > 1) {
    const nearby = level.chalk.filter((point) => distance(point, opening) < 6
      && distance(point, level.start) > 6 && free(level, point.x, point.y, .48)
      && Math.abs(floorAt(level, point.x, point.y) - floorAt(level, opening.x, opening.y)) < .27
      && !level.spawns.some((spawn) => spawn !== opening && distance(spawn, point) < 1.15));
    const position = nearby[Math.floor(random() * nearby.length)];
    if (position) Object.assign(opening, position);
    opening.first = undefined;
  }
  const breeds: readonly Breed[] = ['scout', 'roller', 'heavy', 'kamikaze', 'rocketeer', 'gunner', 'crawler', 'rush'];
  const variants = new Map<number, { kind: Breed; splitter?: true }>();
  for (const [index, spawn] of level.spawns.entries()) {
    if (spawn.first || spawn.visitor || spawn.skater || spawn.iceShooter || spawn.ambush || spawn.prank || spawn.kamikazeShop !== undefined) continue;
    const roll = random();
    if (roll < .14) {
      const { x, y } = spawn, z = floorAt(level, x, y);
      const exits = [[1.06, 0], [-1.06, 0], [0, 1.06], [0, -1.06]].filter(([dx, dy]) =>
        free(level, x + dx!, y + dy!, .26) && Math.abs(floorAt(level, x + dx!, y + dy!) - z) < .27);
      if (exits.length >= 2) {
        variants.set(index, { kind: 'heavy', splitter: true });
        continue;
      }
    }
    if (roll < .64 && !spawn.guard && !spawn.post) {
      variants.set(index, { kind: breeds[Math.floor(random() * breeds.length)]! });
    }
  }
  return variants;
}

function supplyCorners(level: Level, apartment?: number): Vec[] {
  const corners: Vec[] = [];
  for (const [tile, cell] of level.grid.entries()) {
    if (!cell || cell.river || cell.cover !== undefined || cell.iceTile !== undefined || cell.finish === 'sludge'
      || (apartment === undefined ? level.stepsToGoal[tile]! < 0 : cell.apartment !== apartment)) continue;
    const x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      if (cellAt(level, x + dx, y) || cellAt(level, x, y + dy)) continue;
      const corner = { x: x + dx * .18, y: y + dy * .18, z: cell.floor };
      if (free(level, corner.x, corner.y)) corners.push(corner);
    }
  }
  return corners;
}

function nearestSupplyCorner(corners: readonly Vec[], origin: Vec, occupied: readonly Point[], radius: number) {
  let nearest: Vec | undefined;
  for (const corner of corners) {
    const reach = Math.hypot(distance(origin, corner), 3 * (origin.z - corner.z));
    if (reach >= radius || occupied.some((item) => distance(item, corner) < 1.65)) continue;
    nearest = corner;
    radius = reach;
  }
  return nearest;
}

function stageSplitterPreview(run: Run) {
  const { level, player } = run;
  const spawn = level.start;
  const off = (angle: number, radius: number) => ({ x: spawn.x + Math.cos(angle) * radius, y: spawn.y + Math.sin(angle) * radius });
  const targets = [0, -.34, .34, -.68, .68, Math.PI].flatMap((turn) => [5.4, 4.1].map((radius) => off(level.heading + turn, radius)));
  const target = targets.find((point) => {
    if (!free(level, point.x, point.y, .70) || Math.abs(floorAt(level, point.x, point.y) - player.z) > .27) return false;
    return !trace(run, { ...spawn, z: player.z + EYE }, { ...point, z: player.z + 1.30 });
  }) ?? targets.find(({ x, y }) => free(level, x, y)) ?? off(level.heading, 2.8);
  const model = run.enemies.find(({ splitter }) => splitter) ?? run.enemies.find(({ visitor }) => !visitor);
  if (!model) return;
  const z = floorAt(level, target.x, target.y);
  run.enemies = [{ ...model, ...target, z, home: target, first: undefined, post: undefined, guard: undefined,
    iceShooter: undefined, skater: undefined, skatePair: undefined, kind: 'heavy', splitter: true,
    hp: 3, maxHp: 3, size: stats.heavy.size, facing: Math.atan2(spawn.y - target.y, spawn.x - target.x) }];
  player.a = Math.atan2(target.y - spawn.y, target.x - spawn.x);
  run.packs[0]!.taken = true;
  run.encountersAt = 0;
  run.armed = true;
}

export function newRun(seed: number, number = 1, owned: readonly number[] = [], fitted?: true, toyVisitors?: true, busyVisitors?: true, shopPassages?: true, wading?: true, rules: OmegaRules = {}): Run {
  const iceLayout = omegaIceLayout(seed, number, rules);
  const classicRink = rules.iceRooms && iceLayout === 'rink'
    && (rules.classicRinkPreview || (!rules.rinkPreview && rng(seed ^ Math.imul(number, 0x7d623f))() < .60));
  const level = generateLevel(seed, number, fitted, toyVisitors, busyVisitors, shopPassages, wading,
    rules.expandedShops, rules.variedRoutes, rules.furnishedRooms, rules.mazeEncounters, rules.wideServerAisles, rules.coatroomDoorway, rules.garageGuests,
    rules.startingLoadout, rules.enclosedShops, rules.linearOpening, rules.progressiveRoutes, rules.reachableSecrets,
    iceLayout || rules.iceArenaDetails || rules.kamikazeEnemies || rules.corridorVariety ? { layout: iceLayout, rinkSpikes: rules.rinkSpikes, pitSpikes: rules.pitSpikes, indoorIce: rules.indoorIce, iceArenaDetails: rules.iceArenaDetails, mixedCombat: rules.mixedCombat, kamikazeEnemies: rules.kamikazeEnemies, kamikazeAmbushes: rules.kamikazeAmbushes, featuredRooms: rules.featuredRooms, rinkArena: rules.rinkArena, iceRooms: rules.iceRooms, corridorVariety: rules.corridorVariety, platformStep: rules.platformStep, classicRink } : undefined);
  const random = rng(seed ^ 0xf0a12);
  const startZ = floorAt(level, level.start.x, level.start.y);
  const startsArmed = rules.startingLoadout === true && number > 1;
  const firstWeapon = rules.weaponSlots && number >= 5 ? 'shotgun'
    : rules.weaponLoadout && (rules.weaponLoadout === 'rocket' || rng(seed ^ 0x3650b7)() >= .5 ? 'rocket' : 'shotgun');
  const startsWithShotgun = firstWeapon ? firstWeapon === 'shotgun' : startsArmed;
  const corners = rules.sparseSupplies ? supplyCorners(level) : undefined;
  const occupied: Point[] = [];
  const findSupplyCorner = (point: Point, radius: number) => {
    if (!corners) return;
    const origin = { ...point, z: floorAt(level, point.x, point.y) };
    const corner = nearestSupplyCorner(corners, origin, occupied, radius)
      ?? (radius === Infinity ? nearestSupplyCorner(corners, origin, [], radius) : undefined);
    if (corner) occupied.push(corner);
    return corner;
  };
  const introPack = findSupplyCorner(level.packs[0]!, Infinity);
  const mapHeals = corners ? level.heals.flatMap((heal, i) => {
    const corner = findSupplyCorner(heal, i === 0 ? Infinity : 8);
    return corner ? [floorCocoa(level, corner)] : i === 0 ? [heal] : [];
  }) : level.heals;
  const mapPacks: Point[] = [];
  const extraHeals: Cocoa[] = [];
  for (const [i, pack] of level.packs.entries()) {
    if (rules.rebalanced && i > 0 && i % 3 === 0) {
      if (!corners) extraHeals.push(floorCocoa(level, pack));
      else if (i % 6 === 0) {
        const corner = findSupplyCorner(pack, 8);
        if (corner) extraHeals.push(floorCocoa(level, corner));
      }
      continue;
    }
    const position = corners ? (i === 0 ? introPack : findSupplyCorner(pack, 8)) : pack;
    if (position) mapPacks.push(position);
    else if (i === 0) mapPacks.push(pack);
  }
  // Spread rocket packs along the route, independent of the order level generation adds supplies.
  const rocketPacks = new Set(rules.weaponSlots ? mapPacks.slice(1).map((pack, i) => ({
    index: i + 1, steps: level.stepsToGoal[at(Math.floor(pack.x), Math.floor(pack.y))] ?? -1,
  })).sort((a, b) => b.steps - a.steps).filter((_, i) => rules.destructibleWalls ? i % 2 === 0 : i % 3 === 2).map(({ index }) => index) : []);
  const look = rng(seed ^ 0x754abc);
  const colorOffset = Math.floor(look() * SNOW_COLORS.length);
  const outfits = ['scarf', 'vest', 'parka'] as const;
  const forms = ['lumpy', 'square', 'crooked'] as const;
  const matters = ['snow', 'ice', 'grit'] as const;
  const hidden = rng(seed ^ 0x6150be);
  const ownedSet = new Set(owned);
  const available = giftItems.filter(({ id }) => !ownedSet.has(id));
  const cards = level.caches.flatMap((spot) => {
    const [item] = available.splice(Math.floor(hidden() * available.length), 1);
    return item ? [{ ...spot, id: item.id, z: floorAt(level, spot.x, spot.y) + .84, taken: false }] : [];
  });
  const collectedCards = rules.rebalanced ? new Set<number>() : undefined;
  if (rules.destructibleWalls) {
    enableWallDestruction(level, rules.breachSeed, rules.startingPanels);
    placePreviewGateGuards(level);
    level.wallPassages!.redEnabled = rules.infernalPassages;
    level.wallPassages!.redChance = rules.infernalPortalChance;
    level.wallPassages!.ordinaryChance = rules.ordinaryPortalChance;
    level.wallPassages!.localWallPortals = rules.localWallPortals;
    level.wallPassages!.rollPortalsBeforeRooms = rules.rollPortalsBeforeRooms;
    level.wallPassages!.separatePortalExits = rules.separatePortalExits;
    level.wallPassages!.variedPortalDestinations = rules.variedPortalDestinations;
    level.wallPassages!.reliableRooms = rules.reliableRooms;
    if (rules.shallowWallDamage) level.wallImpacts = new Map();
    if (rules.reliableRooms && level.honorsBoard) {
      const board = level.honorsBoard;
      hangOnWall(level, board, board, board.facing ?? 0, 1.87, 1.56);
    }
    level.wallPassages!.breakableTelevisions = rules.breakableTelevisions;
    level.wallPassages!.televisionRooms = rules.televisionRooms;
    if (rules.televisionRooms && rules.breakableTelevisions) {
      const tv = coatroomTelevision(level);
      if (tv) level.coatroomScreen = hangTelevision(level, tv, tv.facing,
        COATROOM_TV_WIDTH + .14, COATROOM_TV_HEIGHT + .15, { pitch: 0, depth: .14 }, { ...tv, x: tv.wallX });
    }
  }
  level.floorArrows = buildFloorRouteMarkers(level);
  const routePacks: Run['packs'] = [];
  if (rules.generousAmmo && rules.weaponSlots) {
    const shotgunSlot = rules.rebalanced && startsWithShotgun ? 0 : 1;
    const spacing = rules.sparseSupplies ? 23 : rules.rebalanced ? 12 : 8;
    for (let i = 7, count = 0; i < level.chalk.length; i++) {
      const point = level.chalk[i]!;
      const cell = cellAt(level, point.x, point.y);
      if (!cell || cell.river || cell.iceTile !== undefined || cell.cover
        || !free(level, point.x, point.y)) continue;
      const supply = corners
        ? nearestSupplyCorner(corners, { ...point, z: cell.floor }, occupied, 3.5) : point;
      if (!supply || routePacks.some((pack) => distance(pack, supply) < (rules.sparseSupplies ? 7 : 3))
        || (!corners && level.packs.some((pack) => distance(pack, supply) < 1.65))) continue;
      routePacks.push({ ...supply, taken: false, weapon: count++ % 3 === shotgunSlot ? 'shotgun' : 'rocket' });
      i += spacing;
    }
  }
  const enemyVariants = rules.randomizedEncounters ? randomizedWallEnemies(level)
    : rules.destructibleWalls ? variedPreviewEnemies(level) : undefined;
  if (rules.rinkKamikazes && level.iceRink) {
    for (const spot of rinkKamikazePositions(level, level.iceRink)) {
      level.spawns.push({ ...spot, kind: 'kamikaze' });
    }
  }
  const run: Run = {
    previewSplitter: rules.previewSplitter,
    rebalanced: rules.rebalanced,
    sparseSupplies: rules.sparseSupplies,
    collectedCards,
    realms: rules.destructibleWalls && rules.infernalPassages ? { collected: collectedCards ?? new Set(), create: () => {
      const mirror = newRun(seed, number, owned, fitted, toyVisitors, busyVisitors, shopPassages, wading, { ...rules, infernalPassages: undefined });
      mirror.level.floorArrows = level.floorArrows;
      lightInfernalWorld(mirror);
      if (rules.routeBalance) addHotCocoa(mirror);
      return captureRealm(mirror);
    } } : undefined,
    cards, cardInspection: null,
    masonryChips: rules.destructibleWalls ? new Map() : undefined,
    reliablePortalLanding: rules.reliablePortalLanding,
    grenadeContact: rules.grenadeContact,
    secretMachineGun: rules.secretMachineGun,
    generousAmmo: rules.generousAmmo,
    machineGunWallChips: rules.machineGunWallChips,
    singleRoomReward: rules.singleRoomReward,
    harmlessFlames: rules.harmlessFlames,
    rinkKamikazes: rules.rinkKamikazes,
    breachCards: rules.destructibleWalls ? available.map(({ id }) => id) : undefined,
    grenades: [], grenadeSelected: false, grenadeAmmo: 0, grenadeCooldown: 0, interruptInspect: rules.interruptInspect, visitorReactions: rules.visitorReactions,
    headBursts: rules.headBursts, mazeEncounters: rules.mazeEncounters, reachableSecrets: rules.reachableSecrets, rocketJump: rules.rocketJump, weaponLoadout: rules.weaponLoadout, rocketImpact: rules.rocketImpact, rocketKnockback: rules.rocketKnockback, weaponSlots: rules.weaponSlots, iceBreakOnHit: rules.iceBreakOnHit, rinkSpikes: rules.rinkSpikes, kamikazeAmbushes: rules.kamikazeAmbushes, variedRocketAim: rules.variedRocketAim,
    garageRetaliation: rules.garageRetaliation,
    level, random, player: { ...level.start, z: startZ, eyeZ: startZ, a: level.heading, pitch: 0,
      hp: rules.startingLoadout ? 95 : 100, hurt: 0, heal: 0, moving: 0, bob: 0, strafe: 0, kick: 0, vx: 0, vy: 0, lean: 0, vertical: 0, grounded: true, jumpHeld: false },
    enemies: level.spawns.map((s, i) => {
      const variant = enemyVariants?.get(i);
      const kind = variant?.kind ?? s.kind;
      return {
        ...s, kind, splitter: variant?.splitter,
        home: { x: s.x, y: s.y }, z: floorAt(level, s.x, s.y) + (s.garageGuest === undefined
          ? (s.deskAdmin ? SYSADMIN_SEAT.lift : toyVisitors && s.visitor ? .28 : 0)
          : garagePose(s.garageGuest, 0).height - TOY_VISITOR_BODY.height),
        hp: stats[kind].hp, maxHp: stats[kind].hp, size: stats[kind].size,
        phase: random() * 6, facing: s.skatePair ? rinkSkatePose(s.skatePair, 0).facing
          : s.deskAdmin ? -Math.PI / 2 : s.first ? Math.PI / 2 : random() * 6, gait: 0, wing: 0,
        awake: false, cooldown: s.first ? .08 : .25 + random() * .5, windup: 0, stagger: 0, lastBlast: -1, downAt: null, flash: 0,
        dodgeUntil: 0, dodgeSide: i % 2 ? 1 : -1, strike: 0,
        color: s.first ? 'white' : s.ambush ? (i % 2 ? 'black' : 'blue') : SNOW_COLORS[(i + colorOffset) % SNOW_COLORS.length]!,
        outfit: kind === 'gunner' || kind === 'rocketeer' ? 'parka' : s.first ? 'scarf' : outfits[Math.floor(look() * outfits.length)]!,
        shed: [], climb: null, hatOff: null,
        form: forms[(i + colorOffset) % forms.length]!,
        material: matters[Math.floor(look() * matters.length)]!,
        hat: kind === 'kamikaze' ? null : s.first || kind === 'gunner' || kind === 'rocketeer' || i % 4 === 0 ? 'top' : i % 3 === 0 ? 'knit' : null,
      };
    }),
    breakables: level.breakables.map((item) => ({ ...item, broken: false })),
    heals: [...mapHeals, ...extraHeals].map((s) => ({ ...s, taken: false })),
    packs: [...mapPacks.map((s, i) => ({ ...s, taken: startsArmed && i === 0, weapon: rocketPacks.has(i) ? 'rocket' as const : 'shotgun' as const })), ...routePacks],
    iceTiles: level.iceRink?.tiles.map(() => ({ integrity: 2, lastBlast: -1 })) ?? [], routeDirty: false, spikeHurtUntil: 0, rinkLeaks: [],
    rocketSelected: firstWeapon === 'rocket', rocketAmmo: rules.weaponSlots && firstWeapon === 'rocket' ? (rules.generousAmmo ? SUPPLIED_ROCKET_START : ROCKET_START_AMMO) : 0, rocketCooldown: 0, meleeCooldown: 0, rocketBursts: [], knockbackUntil: 0,
    spareWeapon: firstWeapon ? { kind: firstWeapon === 'rocket' ? 'shotgun' : 'rocket', taken: false } : undefined,
    shots: [], particles: [], decals: [], puddles: [], wetMarks: [], events: [], elapsed: 0, status: 'playing',
    platforms: level.platformRoom?.platforms.map((platform) => platformAt(platform, 0)) ?? [], platformReturn: level.platformRoom?.entry,
    ammo: startsWithShotgun ? rules.generousAmmo ? 12 : PACK : 0, firing: 0, reload: 0, needsReload: false, dry: 0,
    encountersAt: startsArmed ? FIRST_ENCOUNTER_DELAY : 0, riverHurtAt: 0, armed: startsArmed || Boolean(firstWeapon), inspect: 0, inspectFireHeld: false, subtitleUntil: 0, missionRead: false, cocoaSeen: false, gardenFound: false, blast: 0, melted: 0, score: 0,
  };
  if (addSideTelevisionRoom(level)) populateBreachLoot(run);
  // Keep the distance before wall portals so a shortcut cannot reverse another portal's direction.
  if (rules.routeBalance && level.wallPassages) level.wallPassages.routeSteps = level.stepsToGoal;
  if (run.previewSplitter) stageSplitterPreview(run);
  return run;
}

export function hasClearView(run: Run, from: Vec, to: Vec) {
  return !trace(run, from, to);
}

const lerp = (a: Vec, b: Vec, t: number): Vec => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

// Take small samples so even a fast pellet sees individual risers and the edges of doors.
function trace(run: Run, a: Vec, b: Vec, mode: 'sight' | 'shot' | 'reach' = 'sight') {
  const { level } = run;
  const barriers = level.gates.filter((gate) => Math.min(a.y, b.y) < gate.y + gate.d && Math.max(a.y, b.y) > gate.y - gate.d && gateClosed(run, gate));
  const deck = level.arenas.find((arena) => arena.catwalk)?.catwalk;
  if (deck && Math.min(a.z, b.z) < deck.top && Math.max(a.z, b.z) > deck.bottom) barriers.push({ ...deck, id: -1 });
  for (const platform of run.platforms) {
    if (Math.min(a.z, b.z) < platform.top && Math.max(a.z, b.z) > platform.bottom) barriers.push({ ...platform, id: -1 });
  }
  const blocking = (q: Vec) => {
    const barrier = barriers.find(({ x, y, w, d, bottom, top }) =>
      Math.abs(q.x - x) < w && Math.abs(q.y - y) < d && q.z > bottom && q.z < top);
    if (barrier || (!level.destructibleWalls && (mode !== 'shot' || !level.fitted))) return barrier;
    const fixture = level.solids.get(at(Math.floor(q.x), Math.floor(q.y)))?.find(
      (solid) => {
        const { x, y, w, d, bottom, top, blocksShots } = solid;
        if (solid.disabled || q.z <= bottom || q.z >= top) return false;
        if (solid.hanging) return mode === 'shot' && solid.hanging.fallAt === undefined
          && (solid.hanging.television ? hitsTelevision(solid.hanging, q) : Math.abs(q.x - x) <= w && Math.abs(q.y - y) <= d);
        if (solid.resident) return mode === 'shot' && solid.resident.hp > 0 && Math.abs(q.x - x) < w && Math.abs(q.y - y) < d;
        if (isDestructibleWall(solid)) return Math.abs(q.x - x) <= w && Math.abs(q.y - y) <= d
          && !solid.holes?.some((hole) => inWallHole(hole, q));
        if (solid.fixture) return !solid.fixture.destroyed && Math.abs(q.x - x) < w && Math.abs(q.y - y) < d;
        return mode === 'shot' && level.fitted && blocksShots && Math.abs(q.x - x) < w && Math.abs(q.y - y) < d;
      },
    );
    return fixture && { id: -2, wall: isDestructibleWall(fixture) ? fixture : undefined,
      hitHangingSolid: fixture.hanging ? fixture : undefined, hitPropSolid: fixture.fixture ? fixture : undefined, hitResidentSolid: fixture.resident ? fixture : undefined };
  };
  const clear = (q: Vec) => openAt(level, q) && !blocking(q)
    && (mode !== 'reach' || free(level, q.x, q.y, PLAYER_RADIUS, run.breakables));
  const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 12));
  for (let i = 1; i <= count; i++) {
    const q = lerp(a, b, i / count);
    if (clear(q)) continue;
    let low = (i - 1) / count, high = i / count;
    for (let k = 0; k < 6; k++) {
      const middle = (low + high) / 2;
      if (clear(lerp(a, b, middle))) low = middle;
      else high = middle;
    }
    const p = lerp(a, b, low), outside = lerp(a, b, high);
    const here = cellAt(level, p.x, p.y);
    const x = Math.floor(p.x), y = Math.floor(p.y);
    const barrier = blocking(outside);
    const wall = barrier && 'wall' in barrier ? barrier.wall : undefined;
    const fixture = barrier && 'hitPropSolid' in barrier ? barrier.hitPropSolid : undefined;
    const resident = barrier && 'hitResidentSolid' in barrier ? barrier.hitResidentSolid : undefined;
    const hanging = barrier && 'hitHangingSolid' in barrier ? barrier.hitHangingSolid : undefined;
    const hitSolid = wall ?? fixture ?? resident ?? hanging;
    const breached = level.wallBreaches?.get(at(Math.floor(outside.x), Math.floor(outside.y)))?.holes[0];
    const pitch = hanging?.hanging?.television?.pitch;
    const normal: Vec = pitch ? { x: 0, y: 0, z: -Math.sign(pitch) } : hitSolid ? wallNormal(hitSolid, outside)
      : barrier ? barrier.id === -1 ? { x: 0, y: 0, z: Math.sign(a.z - b.z) }
      : { x: 0, y: Math.sign(a.y - b.y), z: 0 }
      : here && outside.z <= here.floor ? { x: 0, y: 0, z: 1 }
      : here && outside.z >= here.ceiling ? { x: 0, y: 0, z: -1 }
      : breached?.axis === 'x' && a.x !== b.x ? { x: Math.sign(a.x - b.x), y: 0, z: 0 }
      : breached?.axis === 'y' && a.y !== b.y ? { x: 0, y: Math.sign(a.y - b.y), z: 0 }
      : Math.floor(outside.x) !== x ? { x: Math.sign(a.x - b.x), y: 0, z: 0 }
      : Math.floor(outside.y) !== y ? { x: 0, y: Math.sign(a.y - b.y), z: 0 }
      : { x: 0, y: 0, z: 1 };
    return { p, outside, normal, t: low, wall, fixture, resident, hanging, terrain: !barrier };
  }
  return null;
}

function wallNormal(wall: Solid, p: Vec): Vec {
  const dx = p.x - wall.x, dy = p.y - wall.y;
  return wall.w - Math.abs(dx) < wall.d - Math.abs(dy)
    ? { x: Math.sign(dx), y: 0, z: 0 }
    : { x: 0, y: Math.sign(dy), z: 0 };
}

function paint(run: Run, p: Vec, normal: Vec, size: number, color = 0xffffff, thaw = false) {
  run.decals.push({ x: p.x + normal.x * .012, y: p.y + normal.y * .012, z: p.z + normal.z * .012,
    normal, size, angle: run.random() * 6.28, born: run.elapsed, variant: Math.floor(run.random() * 3), color, thaw });
  if (run.decals.length > 390) run.decals.shift();
}
function wetMark(run: Run, p: Vec, normal: Vec, size: number, angle: number) {
  if (run.wetMarks.some((mark) => mark.normal.x === normal.x && mark.normal.y === normal.y
    && mark.normal.z === normal.z && Math.hypot(mark.x - p.x, mark.y - p.y, mark.z - p.z) < .17)) return;
  run.wetMarks.push({ ...p, normal, size, angle: normal.z ? angle : Math.PI / 2 });
  if (run.wetMarks.length > WET_MARK_LIMIT) run.wetMarks.shift();
}
function scatter(run: Run, p: Vec, kind: Particle['kind'], count: number, force = 1, color = 0xeefaff, dx = 0, dy = 0, scale = 1) {
  const r = run.random;
  const cell = cellAt(run.level, p.x, p.y);
  const loft = cell && cell.ceiling - cell.floor > 6 && Number.isFinite(cell.ceiling) ? 1.48 : 1;
  for (let i = 0; i < count; i++) {
    const angle = r() * Math.PI * 2;
    const speed = (.9 + r() * 8.9) * force;
    const chunk = kind === 'chunk' || kind === 'goo-chunk';
    const life = kind === 'goo-chunk' ? 3.3 + r() * 1.8 : chunk ? 18 + r() * 9 : kind === 'powder' ? .23 + r() * .34
      : kind === 'snow-smoke' ? .95 + r() * .78 : .4 + r() * 1.4;
    const size = (chunk ? (i < 2 ? .145 + r() * .065 : .056 + r() * .079) : .033 + r() * .08) * scale;
    run.particles.push({ ...p, vx: Math.cos(angle) * speed + dx, vy: Math.sin(angle) * speed + dy,
      // Include a strong upward cone so the ceiling receives a distinct spray.
      vz: kind === 'snow-smoke' ? .35 + r() * .55
        : (chunk || kind === 'snow' || kind === 'goo' ? (-1.3 + r() * 10.8) * loft : r() * 3) * force,
      life, max: life, size, kind, color, spin: 1 + r() * 10 });
  }
  if (run.particles.length > MAX_PARTICLES) run.particles.splice(0, run.particles.length - MAX_PARTICLES);
}

export function encounterReady(run: Run) {
  return (run.level.infernal || run.packs[0]!.taken) && run.elapsed >= run.encountersAt && run.inspect <= .26;
}

export function canSwitchWeapon(run: Run): boolean {
  return Boolean(run.bombLauncherOwned || run.machineGun || (run.rocketJump && (!run.spareWeapon || run.spareWeapon.taken)));
}

function selectSlottedWeapon(run: Run, action?: WeaponAction) {
  const machineGun = run.machineGun;
  if (run.bombLauncherOwned || machineGun) {
    const slots = ['shotgun', 'rocket', 'grenade', 'machineGun'] as const;
    const selected = machineGun?.selected ? 'machineGun' : run.grenadeSelected ? 'grenade' : run.rocketSelected ? 'rocket' : 'shotgun';
    const spare = run.spareWeapon;
    const available = (weapon: typeof slots[number]) => {
      if (weapon === 'machineGun') return machineGun && (machineGun.ammo > 0 || machineGun.reserve > 0);
      if (weapon === 'grenade') return run.bombLauncherOwned && run.grenadeAmmo > 0;
      if (spare?.kind === weapon && !spare.taken) return false;
      return weapon === 'rocket' ? run.rocketAmmo > 0 : run.ammo > 0;
    };
    const index = slots.indexOf(selected);
    const firing = { shotgun: run.firing, rocket: run.rocketCooldown > ROCKET_COOLDOWN - FIRE_TIME,
      grenade: run.grenadeCooldown, machineGun: machineGun?.cooldown }[selected];
    const requested = action === 'quick' || (!available(selected) && !firing && action === undefined)
      ? [...slots.slice(index + 1), ...slots.slice(0, index)].find(available)
      : typeof action === 'number' ? slots[action - 1] : undefined;
    if (requested && available(requested)) {
      if (machineGun) machineGun.selected = requested === 'machineGun';
      run.grenadeSelected = requested === 'grenade';
      run.rocketSelected = requested === 'rocket';
    }
    return;
  }
  if (!canSwitchWeapon(run)) return;
  const selected = run.rocketSelected;
  const requested = action === 'quick' ? !selected : action === 1 ? false : action === 2 ? true : selected;
  const requestedAmmo = requested ? run.rocketAmmo : run.ammo;
  if (requested !== selected && requestedAmmo > 0) {
    run.rocketSelected = requested;
    return;
  }
  // Give the last shot time to play its fire animation before holstering the empty weapon.
  const firing = selected ? run.rocketCooldown > ROCKET_COOLDOWN - FIRE_TIME : run.firing > 0;
  if (!firing && requested === selected && requestedAmmo === 0 && (selected ? run.ammo : run.rocketAmmo) > 0) {
    run.rocketSelected = !selected;
  }
}

export function firstSnowmanInSight(run: Run) {
  const target = run.enemies.find((enemy) => enemy.first && enemy.hp > 0);
  const hasAmmo = run.machineGun?.selected ? run.machineGun.ammo > 0 : run.grenadeSelected ? run.grenadeAmmo > 0 : run.rocketSelected ? !run.weaponSlots || run.rocketAmmo > 0 : run.ammo > 0;
  if (!target || !run.armed || !hasAmmo || run.inspect > 0.12) return false;
  const p = run.player;
  const angle = Math.atan2(target.y - p.y, target.x - p.x);
  return distance(p, target) <= 10 && Math.cos(angle - p.a) > .83
    && !trace(run, { x: p.x, y: p.y, z: p.eyeZ + 1.57 }, { x: target.x, y: target.y, z: target.z + target.size * .85 });
}

function shed(run: Run, e: Enemy, part: SnowPart, dx: number, dy: number) {
  e.shed.push({ x: e.x, y: e.y, z: e.z, born: run.elapsed, part, dx, dy, facing: e.facing });
}

const sectionMotion = {
  base: { lift: SNOW_SECTIONS.base.center, radius: SNOW_SECTIONS.base.ry, push: .20, side: -.12, launch: 0, gravity: 5.1, spin: .7, roll: .64, lower: 0 },
  torso: { lift: SNOW_SECTIONS.torso.center, radius: SNOW_SECTIONS.torso.ry, push: 1.13, side: .57, launch: 1.1, gravity: 7.2, spin: 2.8, roll: .80, lower: SNOW_SECTIONS.torso.drop },
  head: { lift: SNOW_SECTIONS.head.center, radius: SNOW_SECTIONS.head.ry, push: 1.52, side: -.76, launch: 2.1, gravity: 8.3, spin: 5.8, roll: .96, lower: SNOW_SECTIONS.head.drop },
};
export function sectionPose(level: Level, enemy: Enemy, part: ShedPart, now: number) {
  const motion = sectionMotion[part.part], floor = floorAt(level, part.x, part.y);
  const age = now - part.born;
  const time = Math.min(age, motion.roll);
  const roll = 1 - Math.exp(-time * 5);
  const x = part.x + (part.dx * motion.push - part.dy * motion.side) * roll;
  const y = part.y + (part.dy * motion.push + part.dx * motion.side) * roll;
  const clear = free(level, x, y, motion.radius * .52) && Math.abs(floorAt(level, x, y) - floor) < .3;
  const radius = motion.radius * enemy.size;
  const lift = (motion.lift - (enemy.kind === 'heavy' ? motion.lower : 0)) * enemy.size;
  const z = part.z + lift + time * motion.launch - time * time * motion.gravity;
  const melt = meltFraction(age - motion.roll, 1.62);
  return { x: clear ? x : part.x, y: clear ? y : part.y, floor, z: Math.max(floor + radius * (1 - melt), z),
    spin: time * motion.spin, melt };
}

function bodyHeight(e: Enemy) {
  if (e.skater) return 1.65;
  if (e.kind === 'kamikaze') return e.size * 1.19;
  if (e.kind !== 'heavy') return e.size * 1.75;
  const drop = e.hp === 3 ? 0 : e.hp === 2 ? SNOW_SECTIONS.torso.drop : SNOW_SECTIONS.head.drop;
  return e.size * (1.80 - drop);
}

export function heavySnowPose(e: Enemy) {
  const crawler = e.hp === 1;
  const drop = crawler ? SNOW_SECTIONS.head.drop : e.hp === 2 ? SNOW_SECTIONS.torso.drop : 0;
  const flop = e.blastStunUntil !== undefined ? .22 + Math.sin(e.stagger * 18) * .14 : e.stagger * 1.2;
  const attack = e.strike / .22;
  const yaw = crawler && e.climb !== null ? -Math.PI / 2 - e.climb : Math.PI / 2 - e.facing;
  const pitch = crawler ? (e.climb === null ? .29 + Math.sin(e.gait) * .12 : .54) + attack * .35
    : Math.cos(e.gait) * .1 - flop + .28 * attack;
  const roll = crawler ? Math.sin(e.gait * .5) * .29 : Math.sin(e.gait) * .082 + flop;
  const lift = Math.abs(Math.sin(e.gait)) * .046 * e.size;
  return { yaw, pitch, roll, lift, drop };
}

export function splitBallHeight(e: Enemy, radius: number) {
  if (e.splitMotion?.falling && e.splitPart !== undefined) {
    const fall = Math.min(1, e.splitMotion.at / .82);
    const bounce = Math.max(0, (e.splitMotion.at - .82) / .18);
    const drop = SPLITTER_SECTIONS[e.splitPart].center - radius;
    return radius + drop * (1 - fall ** 2) + Math.max(0, drop) * .06 * Math.sin(Math.PI * bounce);
  }
  const bounce = e.splitMotion ? Math.sin(Math.PI * e.splitMotion.at) * .24 : 0;
  return radius + bounce + Math.abs(Math.sin(e.gait * 1.14)) * .055;
}

function hitSplitSection(e: Enemy, point: Vec, padding = 0) {
  const reach = distance(e, point), height = point.z - e.z;
  if (e.splitPart !== undefined) {
    const section = SPLITTER_SECTIONS[e.splitPart];
    const extent = section.radius + padding;
    return (reach / extent) ** 2 + ((height - splitBallHeight(e, section.radius)) / extent) ** 2 < 1
      ? section : undefined;
  }
  return SPLITTER_SECTIONS.find(({ part, radius, center }) => !e.lostSplitParts?.includes(part)
    && (reach / (radius + padding)) ** 2 + ((height - center) / (radius * .96 + padding)) ** 2 < 1);
}

export function hitsSnowman(e: Enemy, point: Vec, fitted?: true, toyVisitors?: true, busyVisitors?: true, padding = 0) {
  if (e.splitter) {
    return hitSplitSection(e, point, padding) !== undefined;
  }
  if (e.skater) return Math.hypot(point.x - e.x, point.y - e.y, (point.z - e.z - .93) * 1.12) < .70 + padding;
  if (toyVisitors && e.visitor) {
    const { height, radius, halfHeight } = TOY_VISITOR_BODY;
    const size = e.garageGuest === undefined ? (busyVisitors ? BUSY_VISITOR_SCALE : 1) : GARAGE_SCALE;
    const scale = size * visitorSquash(e);
    return (distance(e, point) / (radius * scale + padding)) ** 2 + ((point.z - e.z - height) / (halfHeight * scale + padding)) ** 2 <= 1;
  }
  if (!fitted || e.kind !== 'heavy') {
    return distance(e, point) < e.size * .59 + padding && point.z >= e.z - .08 - padding && point.z < e.z + bodyHeight(e) + padding;
  }
  return heavySnowSection(e, point, padding) !== undefined;
}

function heavySnowSection(e: Enemy, point: Vec, padding = 0): SnowPart | undefined {
  const dx = (point.x - e.x) / e.size, dz = (point.y - e.y) / e.size;
  const margin = padding / e.size;
  if (dx * dx + dz * dz > 1.4 + margin * (2 * Math.sqrt(1.4) + margin)) return;
  const { yaw, pitch, roll, lift, drop } = heavySnowPose(e);
  const height = (point.z - e.z - lift) / e.size;
  const x = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const z = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const y = height * Math.cos(pitch) + z * Math.sin(pitch);
  const localZ = z * Math.cos(pitch) - height * Math.sin(pitch);
  const localX = x * Math.cos(roll) + y * Math.sin(roll);
  const localY = y * Math.cos(roll) - x * Math.sin(roll);
  const { base, torso, head } = SNOW_SECTIONS;
  const within = (section: typeof SNOW_SECTIONS[SnowPart], center: number, front = 0, depth = section.rz + .035) =>
    (localX / (section.rx + .035 + margin)) ** 2 + ((localY - center) / (section.ry + .045 + margin)) ** 2
    + ((localZ - front) / (depth + margin)) ** 2 <= 1;
  if (within(head, head.center - drop, .10, .36)) return 'head';
  if (e.hp >= 2 && within(torso, torso.center - drop)) return 'torso';
  if (e.hp === 3 && within(base, base.center)) return 'base';
}

function collectMeltwater(run: Run, at: Vec, size: number, angle: number) {
  const wet = run.puddles.find((puddle) => distance(puddle, at) < Math.min(.68, size * .62) && Math.abs(puddle.z - at.z) < .15);
  if (wet) {
    wet.size = Math.min(3.15, Math.max(size, wet.size + size * .23));
  } else {
    run.puddles.push({ ...at, size, born: run.elapsed, angle });
    if (run.puddles.length > PUDDLE_LIMIT) run.puddles.shift();
  }
}
function spill(run: Run, enemy: Enemy, large: boolean, scale: number) {
  const z = floorAt(run.level, enemy.x, enemy.y);
  collectMeltwater(run, { x: enemy.x, y: enemy.y, z }, (large ? 1.78 : .58) * scale, run.random() * Math.PI * 2);
  scatter(run, { x: enemy.x, y: enemy.y, z: enemy.z + .32 * scale }, 'water', Math.round((large ? 11 : 5) * scale),
    .30, 0x8fdef6, 0, 0, scale);
}

function climbHead(run: Run, enemy: Enemy, dt: number) {
  const p = run.player, level = run.level;
  const floor = floorAt(level, enemy.x, enemy.y);
  const aim = Math.atan2(p.y - enemy.y, p.x - enemy.x);
  const walls = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  const attachment = walls.find((angle) => !cellAt(level, enemy.x + Math.cos(angle) * .60, enemy.y + Math.sin(angle) * .60));
  enemy.climb = attachment ?? null;
  enemy.windup = 0;
  const desired = attachment === undefined ? floor : floor + .65 + Math.abs(Math.sin(run.elapsed * 2.9 + enemy.phase)) * .82;
  enemy.z += (desired - enemy.z) * Math.min(1, dt * 9.1);
  const d = distance(enemy, p);
  if (d < 1.85 && Math.abs(p.z - enemy.z) < 1 && enemy.cooldown <= 0
    && !trace(run, { ...enemy, z: enemy.z + .55 }, { ...p, z: p.z + .8 })) {
    p.hp = Math.max(0, p.hp - hostileDamage(run, 7));
    p.hurt = .27;
    enemy.cooldown = .73;
    enemy.strike = .22;
    run.events.push('hurt');
  }
  enemy.cooldown -= dt;
  if (enemy.stagger > 0 || d < 1.45 || d > 24) return;
  const tangent = attachment === undefined ? aim : attachment + (Math.sin(aim - attachment) >= 0 ? 1 : -1) * Math.PI / 2;
  for (const angle of [tangent, tangent + .45, tangent - .45, aim]) {
    const x = enemy.x + Math.cos(angle) * 8.15 * dt, y = enemy.y + Math.sin(angle) * 8.15 * dt;
    if (!enemyCanMove(run, x, y, .20)) continue;
    enemy.x = x;
    enemy.y = y;
    enemy.facing = angle;
    enemy.gait += dt * 21;
    break;
  }
}

function upsetVisitor(run: Run, enemy: Enemy) {
  enemy.flash = VISITOR_HURT_TIME;
  if (distance(enemy, run.player) < 10) run.events.push('visitor-cry');
}

function damage(run: Run, e: Enemy, s: Pick<Shot, 'blast' | 'vx' | 'vy' | 'rocket'> & { hostile?: boolean; spike?: true }, hit: Vec, amount = 1) {
  if (e.lastBlast === s.blast || !e.hp) return;
  e.lastBlast = s.blast;
  if (e.visitor) {
    e.hp = run.rocketImpact && s.rocket ? 0 : e.hp - 1;
    if (run.level.toyVisitors) {
      const center = { x: e.x, y: e.y, z: e.z + TOY_VISITOR_BODY.height };
      if (run.visitorReactions) {
        if (e.hp) {
          if (e.color === 'infernal') e.flash = VISITOR_HURT_TIME;
          else upsetVisitor(run, e);
        }
        scatter(run, e.hp ? hit : center, 'goo', e.hp ? 18 : 76, e.hp ? .86 : 1.85,
          VISITOR_GOO, s.vx * .04, s.vy * .04, e.hp ? 1.04 : 1.65);
        scatter(run, e.hp ? hit : center, 'goo-chunk', e.hp ? 4 : 18, e.hp ? .56 : 1.13,
          0x79e835, s.vx * .048, s.vy * .048, e.hp ? .98 : 1.64);
      } else {
        scatter(run, e.hp ? hit : center, 'goo', e.hp ? 7 : 40, e.hp ? .68 : 1.8,
          VISITOR_GOO, s.vx * .032, s.vy * .032, e.hp ? .78 : 1.45);
      }
    } else {
      scatter(run, hit, 'water', e.hp ? 9 : 28, .73, VISITOR_GOO, s.vx * .06, s.vy * .06);
    }
    if (!e.hp) {
      e.downAt = run.elapsed;
      if (e.color === 'infernal') {
        run.melted++;
        run.score += e.maxHp * 100;
      }
      paint(run, { x: e.x, y: e.y, z: floorAt(run.level, e.x, e.y) + .02 }, { x: 0, y: 0, z: 1 }, run.visitorReactions ? 1.8 : 1.35, VISITOR_GOO);
      if (run.garageRetaliation && !s.hostile && e.garageGuest !== undefined && run.level.garage && nearGarage(run.level.garage, run.player)
        && run.enemies.some((guest) => guest.garageGuest !== undefined && guest.hp > 0)) {
        run.garageRevenge ??= { startedAt: run.elapsed, strikeAt: run.elapsed + .42, attacker: 0, heading: run.player.a };
      }
    }
    run.events.push('impact');
    return;
  }
  const speed = Math.hypot(s.vx, s.vy) || 1;
  const dx = s.vx / speed, dy = s.vy / speed;
  const above = bodyHeight(e);
  const scale = Math.sqrt(e.size * above / 1.75);
  if (e.hat && !e.hatOff) e.hatOff = { x: e.x, y: e.y, z: e.z + above, born: run.elapsed, dx, dy, facing: e.facing };
  const snow = SNOW_LOOK[e.color].body;
  const previousHp = e.hp;
  const headHit = !e.splitter && e.kind !== 'kamikaze' && !s.rocket && run.headBursts && (e.kind === 'heavy' && run.level.fitted
    ? heavySnowSection(e, hit) === 'head'
    : Math.abs((hit.z - e.z) / e.size - SNOW_SECTIONS.head.center) <= SNOW_SECTIONS.head.ry);
  if (headHit) {
    e.headBurst = true;
    if (e.kind === 'heavy' && e.hp >= 2) shed(run, e, 'torso', dx, dy);
    if (e.kind === 'heavy' && e.hp === 3) shed(run, e, 'base', dx, dy);
    e.hp = 0;
    scatter(run, hit, 'snow', Math.round(33 * scale), 1.06, snow, dx * 1.3, dy * 1.3, scale);
    scatter(run, hit, 'chunk', Math.round(11 * scale), .84, snow, dx * 1.6, dy * 1.6, scale * .75);
    scatter(run, hit, 'snow-smoke', 9, .13, 0x9ca8b7, dx * .36, dy * .36, scale);
  } else {
    e.hp = Math.max(0, e.hp - amount);
  }
  if (e.splitter && e.splitPart === undefined) {
    const section = hitSplitSection(e, hit);
    const available = SPLITTER_SECTIONS.filter(({ part }) => !e.lostSplitParts?.includes(part));
    const lost = available.sort((a, b) => Number(b === section) - Number(a === section)
      || Math.abs(a.center - (hit.z - e.z)) - Math.abs(b.center - (hit.z - e.z)));
    e.lostSplitParts = [...(e.lostSplitParts ?? []), ...lost.slice(0, previousHp - e.hp).map(({ part }) => part)];
  }
  if (e.color === 'infernal') {
    scatter(run, hit, 'goo', e.hp ? 18 : 46, e.hp ? .72 : 1.4, VISITOR_GOO, dx, dy);
    scatter(run, hit, 'goo-chunk', e.hp ? 5 : 14, .92, 0x79e835, dx, dy);
    if (!e.hp) paint(run, { x: e.x, y: e.y, z: floorAt(run.level, e.x, e.y) + .02 }, { x: 0, y: 0, z: 1 }, 1.4, VISITOR_GOO);
  } else if (!s.spike || !e.skater) spill(run, e, e.hp === 0, scale);
  if (!e.splitter && e.kind === 'heavy' && !headHit) {
    const sections = ['head', 'torso', 'base'] as const;
    for (let hp = previousHp - 1; hp >= e.hp; hp--) shed(run, e, sections[hp]!, dx, dy);
  }
  if (e.hp) {
    e.stagger = .28;
    e.windup = 0;
    e.cooldown = Math.max(e.cooldown, .43);
    scatter(run, hit, 'snow', Math.round(14 * scale), .53, snow, dx * 1.2, dy * 1.2, scale);
    scatter(run, hit, 'chunk', Math.round(4 * scale), .60, snow, dx, dy, scale);
    run.events.push('impact');
    return;
  }
  if (!e.splitter && e.kind === 'gunner') {
    if (!headHit) shed(run, e, 'head', dx, dy);
    shed(run, e, 'torso', dx, dy);
    shed(run, e, 'base', dx, dy);
  }
  e.downAt = run.elapsed;
  run.melted++;
  run.score += e.maxHp * 100;
  const center = { x: e.x, y: e.y, z: e.z + (e.kind === 'heavy' ? .39 : .73) * e.size };
  scatter(run, center, 'chunk', Math.round(12 * scale ** 1.25), .83 + e.size * .32, snow, dx * 2.6, dy * 2.6, scale);
  scatter(run, center, 'snow', Math.round(34 * scale ** 1.4), 1.05, snow, dx, dy, scale);
  scatter(run, center, 'powder', Math.round(8 * scale), .28, 0xeefaff, 0, 0, scale);
  if (e.kind === 'kamikaze') {
    e.shattered = true;
    e.charging = false;
    e.windup = 0;
    const origin = { x: e.x, y: e.y, z: e.z + e.size * .63 };
    explodeRocket(run, { ...origin, vx: 0, vy: 0, vz: 0, hostile: true, rocket: true, blast: ++run.blast,
      color: ROCKET_COLOR, life: 0 }, origin);
  } else run.events.push(`melt-${e.kind}`);
}

function shoot(run: Run) {
  const p = run.player, az = p.a, pitch = p.pitch, r = run.random;
  const blast = ++run.blast;
  run.ammo--;
  run.needsReload = true;
  run.firing = FIRE_TIME;
  p.kick = 1;
  run.events.push('fire');
  for (let i = 0; i < 16; i++) {
    const side = run.level.fitted && i === 0 ? 0 : i % 2 ? -.145 : .145;
    const a = az + (i < 2 ? 0 : (r() - .5) * .24);
    const up = pitch + (i < 2 ? 0 : (r() - .5) * .17);
    const x = p.x - Math.sin(az) * side, y = p.y + Math.cos(az) * side;
    const speed = 88 + r() * 12;
    run.shots.push({ x, y, z: (run.level.fitted ? p.eyeZ : p.z) + EYE, vx: Math.cos(a) * Math.cos(up) * speed, vy: Math.sin(a) * Math.cos(up) * speed,
      vz: Math.sin(up) * speed, hostile: false, life: .23, color: CHEESE[(i + blast) % CHEESE.length]!, blast, ...(i % 4 === 0 ? { steaming: true } : {}) });
  }
}

function tickMachineGun(run: Run, weapon: MachineGun, dt: number) {
  weapon.cooldown = Math.max(0, weapon.cooldown - dt);
  if (!weapon.reload || !weapon.selected) return;
  weapon.reload = Math.max(0, weapon.reload - dt);
  if (weapon.reload > 0) return;
  weapon.ammo = Math.min(weapon.reserve, MACHINE_GUN_MAGAZINE);
  weapon.reserve -= weapon.ammo;
  run.events.push('close');
}

function shootMachineGun(run: Run, weapon: MachineGun) {
  const p = run.player;
  const blast = ++run.blast;
  const index = MACHINE_GUN_MAGAZINE - weapon.ammo;
  const spread = .017 + Math.min(index, 18) * .0024;
  const a = p.a + (run.random() - .5) * spread * 2;
  const pitch = p.pitch + (run.random() - .5) * spread;
  const speed = 42;
  run.shots.push({ x: p.x, y: p.y, z: p.eyeZ + EYE,
    vx: Math.cos(a) * Math.cos(pitch) * speed, vy: Math.sin(a) * Math.cos(pitch) * speed, vz: Math.sin(pitch) * speed,
    hostile: false, machineGun: true, life: .54, blast, color: MACHINE_GUN_COLORS[index % MACHINE_GUN_COLORS.length]! });
  p.kick = 1;
  p.pitch = Math.min(1.23, p.pitch + .018 + Math.min(index, 14) * .0009);
  weapon.cooldown = MACHINE_GUN_INTERVAL;
  weapon.ammo--;
  run.events.push('machine-gun-fire');
  if (weapon.ammo === 0 && weapon.reserve > 0) {
    weapon.reload = MACHINE_GUN_RELOAD;
    run.events.push('machine-gun-reload');
  }
}

function meleeKick(run: Run, dx: number, dy: number) {
  run.meleeCooldown = KICK_COOLDOWN;
  run.events.push('kick');

  const p = run.player;
  const origin = { x: p.x, y: p.y, z: p.z + .85 };
  let target: { enemy: Enemy; hit: Vec; range: number } | undefined;
  for (const enemy of run.enemies) {
    if (!enemy.hp) continue;
    const x = enemy.x - p.x, y = enemy.y - p.y;
    const range = Math.hypot(x, y);
    const front = dx * x + dy * y;
    const height = bodyHeight(enemy);
    if (range > KICK_RANGE || (target && range >= target.range) || front < range * .67
      || origin.z < enemy.z || origin.z > enemy.z + height) continue;
    const hit = { x: enemy.x, y: enemy.y, z: enemy.z + Math.min(origin.z - enemy.z, height * .42) };
    if (!trace(run, origin, hit, 'reach')) target = { enemy, hit, range };
  }
  let nearestResident: { resident: ApartmentResident; hit: Vec; range: number } | undefined;
  if (run.level.wallPassages?.apartments.size) for (const { resident, top, bottom } of nearbySolids(run.level, p.x, p.y, KICK_RANGE)) {
    if (!resident || origin.z < bottom || origin.z > top) continue;
    const x = resident.x - p.x, y = resident.y - p.y, range = Math.hypot(x, y);
    if (range > KICK_RANGE || range >= (nearestResident?.range ?? target?.range ?? Infinity) || dx * x + dy * y < range * .67) continue;
    const hit = { x: resident.x, y: resident.y, z: origin.z };
    if (!trace(run, origin, hit)) nearestResident = { resident, hit, range };
  }
  if (nearestResident) {
    hurtApartmentResident(run, nearestResident.resident, nearestResident.hit, ++run.blast);
    return;
  }
  if (!target) return;

  const { enemy, hit } = target;
  damage(run, enemy, { vx: dx * 14, vy: dy * 14, blast: ++run.blast }, hit);
  if (!enemy.hp || enemy.visitor) return;
  const x = enemy.x + dx * .62, y = enemy.y + dy * .62;
  if (enemyCanMove(run, x, y, .25) && !trace(run, hit, { x, y, z: hit.z }, 'reach')) {
    enemy.x = x;
    enemy.y = y;
  }
}

function shootRocket(run: Run) {
  const p = run.player;
  const horizontal = Math.cos(p.pitch) * ROCKET_SPEED;
  run.rocketCooldown = ROCKET_COOLDOWN;
  if (run.weaponSlots && Number.isFinite(run.rocketAmmo)) run.rocketAmmo--;
  p.kick = 1;
  run.events.push('rocket-fire');
  if (run.rocketImpact) {
    p.vx -= Math.cos(p.a) * Math.cos(p.pitch) * 2.8;
    p.vy -= Math.sin(p.a) * Math.cos(p.pitch) * 2.8;
  }
  run.shots.push({ x: p.x, y: p.y, z: p.eyeZ + EYE,
    vx: Math.cos(p.a) * horizontal, vy: Math.sin(p.a) * horizontal, vz: Math.sin(p.pitch) * ROCKET_SPEED,
    hostile: false, rocket: true, life: 1.8, color: ROCKET_COLOR, blast: ++run.blast });
}

function iceUnder(run: Run, p: Point) {
  const tile = cellAt(run.level, p.x, p.y)?.iceTile;
  return tile === undefined ? undefined : run.iceTiles[tile];
}

function scatterIceSlabs(run: Run, center: Vec, count: number, spread: number) {
  const random = run.random;
  for (let i = 0; i < count; i++) {
    const angle = (i + random()) / count * Math.PI * 2;
    const radius = (.28 + random() * 1.06) * spread, speed = 3.2 + random() * 9.5;
    const dx = Math.cos(angle), dy = Math.sin(angle), life = 1.05 + random() * 1.9;
    run.particles.push({ x: center.x + dx * radius, y: center.y + dy * radius, z: center.z,
      vx: dx * speed, vy: dy * speed, vz: 3.5 + random() * 5.3, life, max: life,
      kind: 'ice-slab', size: .17 + random() * .28, color: i % 2 ? 0xb9f2f6 : 0x7dbad8, spin: 3 + random() * 8 });
  }
}

function hitIce(run: Run, index: number, strength: number, blast: number) {
  const state = run.iceTiles[index];
  const rink = run.level.iceRink;
  const tile = rink?.tiles[index];
  if (!rink || !state?.integrity || !tile || state.lastBlast === blast) return;
  state.lastBlast = blast;
  state.integrity = Math.max(0, state.integrity - strength);
  const base = rink.embedded?.floor ?? 0;
  const center = { x: tile.x, y: tile.y, z: base + .15 };
  scatter(run, center, 'shard', state.integrity ? 12 : 55, state.integrity ? .48 : 1.38, 0x9fe5ee, 0, 0, 1.55);
  run.events.push(state.integrity ? 'impact' : 'shatter');
  if (state.integrity) return;

  if (run.iceBreakOnHit) scatterIceSlabs(run, { ...center, z: base + .14 }, 16, 1);
  if (run.rinkSpikes) {
    for (const block of run.breakables) {
      if (!block.broken && cellAt(run.level, block.x, block.y)?.iceTile === index) block.fallSpeed ??= 0;
    }
    const supported = (p: Vec) => cellAt(run.level, p.x, p.y)?.iceTile !== index || p.z < base - .05;
    run.puddles = run.puddles.filter(supported);
    run.wetMarks = run.wetMarks.filter(supported);
    run.decals = run.decals.filter(supported);
    run.rinkLeaks = run.rinkLeaks.filter(supported);
  }

  for (const cell of tile.cells) run.level.grid[cell]!.floor = rink.pitFloor;
  if (iceUnder(run, run.player) === state) run.player.grounded = false;
  run.routeDirty = true;
}

function activeSpikesAt(run: Run, actor: Vec) {
  return run.breakables.some((block) => block.kind === 'spikes' && !block.broken && block.fallSpeed === undefined
    && actor.z >= block.base - .05 && actor.z < block.base + block.height * .76 && distance(block, actor) < block.width * .48);
}

function nearestPitStake(level: Level, actor: Point): Vec | undefined {
  const rink = level.iceRink;
  if (!rink?.detailedImpact || rink.spikeTip === undefined) return;
  const cell = cellAt(level, actor.x, actor.y);
  if (!cell || cell.floor !== rink.pitFloor) return;
  const tile = cell.iceTile === undefined ? undefined : rink.tiles[cell.iceTile];
  const center = tile ?? {
    x: actor.x < rink.left ? rink.left - RINK_TILE_SIZE / 2 : rink.right + RINK_TILE_SIZE / 2,
    y: rink.top + (Math.floor((actor.y - rink.top) / RINK_TILE_SIZE) + .5) * RINK_TILE_SIZE,
  };
  const nearest = PIT_STAKES.reduce((best, stake) =>
    Math.hypot(center.x + stake.x - actor.x, center.y + stake.y - actor.y)
      < Math.hypot(center.x + best.x - actor.x, center.y + best.y - actor.y) ? stake : best);
  return { x: center.x + nearest.x, y: center.y + nearest.y, z: rink.spikeTip - nearest.tipOffset };
}

function startRinkLeak(run: Run, actor: Vec, goo: boolean, impaled = false) {
  const ground = floorAt(run.level, actor.x, actor.y);
  const surface = { x: actor.x, y: actor.y, z: ground + .013 };
  const origin = { ...surface, z: Math.max(ground + .35, actor.z + .26) };
  scatter(run, origin, goo ? 'goo' : 'water', goo ? 32 : 30, 1.04, goo ? VISITOR_GOO : 0x8ddcef, 0, 0, 2.2);
  if (goo) paint(run, surface, { x: 0, y: 0, z: 1 }, 1.55, VISITOR_GOO);
  else collectMeltwater(run, surface, 1.62, run.random() * Math.PI * 2);
  run.rinkLeaks.push({ ...origin, goo, ends: run.elapsed + (impaled ? 2.45 : .55), nextDrop: run.elapsed + .09,
    ground: impaled ? ground : undefined });
}

function updateRinkHazards(run: Run, dt: number, pitFloor: number) {
  const embedded = run.level.iceRink?.embedded;
  for (const [index, block] of run.breakables.entries()) {
    if (block.broken || (embedded && cellAt(run.level, block.x, block.y)?.iceTile === undefined)) continue;
    let support = floorAt(run.level, block.x, block.y), supportSpeed: number | undefined;
    for (const below of run.breakables) {
      if (below === block || below.broken || below.kind !== 'ice-block') continue;
      const top = below.base + below.height;
      const overlap = (block.width + below.width) * .5;
      if (top > support && top <= block.base + .022
        && Math.abs(block.x - below.x) < overlap && Math.abs(block.y - below.y) < overlap) {
        support = top;
        supportSpeed = below.fallSpeed;
      }
    }
    if (block.fallSpeed === undefined && block.base - support <= .022) continue;

    const speed = (block.fallSpeed ?? 0) + GRAVITY * dt;
    const next = block.base - speed * dt;
    block.base = Math.max(support, next);
    block.fallSpeed = next > support ? speed : supportSpeed;
    if (block.base <= pitFloor) block.broken = true;
    if (block.kind === 'ice-block' || block.kind === 'barrel') {
      const solid = nearbySolids(run.level, block.x, block.y, 0).find(({ breakable }) => breakable === index);
      if (solid) {
        solid.bottom = block.base;
        solid.top = block.base + block.height;
      }
    }
  }
  run.rinkLeaks = run.rinkLeaks.filter((leak) => {
    if (run.elapsed >= leak.ends) return false;
    if (run.elapsed >= leak.nextDrop) {
      leak.nextDrop = run.elapsed + .09;
      if (leak.ground === undefined) {
        scatter(run, leak, leak.goo ? 'goo' : 'water', 3, .35, leak.goo ? VISITOR_GOO : 0x97e2f5, 0, 0, 1.55);
      } else {
        for (let i = 0; i < 5; i++) {
          const spread = run.random() * Math.PI * 2;
          const vx = Math.cos(spread) * .32, vy = Math.sin(spread) * .32;
          run.particles.push({ x: leak.x + vx, y: leak.y + vy, z: leak.z, vx, vy,
            vz: -1.3 - run.random() * 2.2, life: 1.8, max: 1.8, size: .095 + run.random() * .045,
            kind: leak.goo ? 'goo' : 'water', color: leak.goo ? VISITOR_GOO : 0xb9f1ff, spin: spread });
        }
      }
    }
    return true;
  });
}

function exhaust(run: Run, origin: Vec, vx: number, vy: number, vz: number, size: number, life: number, color: number) {
  run.particles.push({ x: origin.x, y: origin.y, z: origin.z, vx, vy, vz, size, life, max: life,
    kind: 'rocket-smoke', color, spin: run.random() * Math.PI * 2 });
}

function rocketDebris(run: Run, origin: Vec, count: number, color: number, force: number,
  normal: Vec, kind: 'rocket-fragment' | 'rocket-spark' = 'rocket-fragment') {
  const random = run.random;
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const elevation = random() * 2 - 1;
    const horizontal = Math.sqrt(1 - elevation ** 2);
    let dx = Math.cos(angle) * horizontal, dy = Math.sin(angle) * horizontal, dz = elevation;
    const dot = dx * normal.x + dy * normal.y + dz * normal.z;
    if (dot < 0) {
      dx -= 2 * dot * normal.x;
      dy -= 2 * dot * normal.y;
      dz -= 2 * dot * normal.z;
    }
    const speed = (.28 + random() * .72) * force;
    const spark = kind === 'rocket-spark';
    const life = spark ? .24 + random() * .48 : 1.15 + random() * 2.25;
    const size = spark ? .025 + random() * .035 : .045 + random() ** 2 * .18;
    run.particles.push({ x: origin.x, y: origin.y, z: origin.z, vx: dx * speed, vy: dy * speed, vz: dz * speed + 1.4,
      kind, size, color, life, max: life, spin: 7 + random() * 17 });
  }
}

function scatterWallRubble(run: Run, wall: DestructibleWall, hole: WallHole, normal: Vec, intensity = 1) {
  run.routeDirty = true;
  const onWall = (mark: Decal | WetMark) => mark.normal.z === 0 && mark.z > wall.bottom && mark.z < wall.top
    && Math.abs(mark.x - wall.x) <= wall.w + .03 && Math.abs(mark.y - wall.y) <= wall.d + .03 && inWallHole(hole, mark);
  run.decals = run.decals.filter((mark) => !onWall(mark));
  run.wetMarks = run.wetMarks.filter((mark) => !onWall(mark));

  const panel = wall.wallMaterial === 'panel';
  const depth = wall.axis === 'x' ? wall.w : wall.d;
  const halfWidth = Math.min(1.13, wall.axis === 'x' ? wall.d : wall.w);
  for (let i = 0; i < Math.ceil(9 * intensity); i++) {
    const across = (run.random() * 2 - 1) * halfWidth * .88;
    const edge = (i % 2 ? 1 : -1) * depth * .80;
    const origin = {
      x: wall.axis === 'x' ? wall.x + edge : hole.center.x + across,
      y: wall.axis === 'y' ? wall.y + edge : hole.center.y + across,
      z: Math.max(wall.bottom + .06, Math.min(wall.top - .06, hole.center.z + (run.random() - .5) * 2.5 * intensity)),
    };
    const color = panel ? (i % 2 ? 0xb98251 : 0xe7be96) : (i % 3 ? 0xa36954 : 0xccc6b8);
    rocketDebris(run, origin, Math.ceil((panel ? 4 : 7) * intensity), color, panel ? 8 : 13, normal);
    scatter(run, origin, 'snow-smoke', 1, .52, panel ? 0xcda986 : 0xb8aea3, normal.x, normal.y);
  }
  run.events.push(panel ? 'partition-break' : 'wall-break');
}

type SurfaceHit = NonNullable<ReturnType<typeof trace>>;

function destroyFixture(run: Run, solid: Solid, normal: Vec) {
  const prop = solid.fixture;
  if (!prop || prop.destroyed) return false;
  prop.destroyed = true;
  if (prop.breakable !== undefined) run.breakables[prop.breakable]!.broken = true;
  const origin = { x: solid.x, y: solid.y, z: (solid.bottom + solid.top) / 2 };
  const metal = prop.kind === 'rack' || prop.kind === 'copier' || prop.kind === 'locker'
    || prop.kind === 'cabinet' || prop.kind === 'fridge' || prop.kind === 'oven';
  const color = metal ? 0x687d8b : prop.kind === 'column' ? 0x9a8f83 : 0x9a7453;
  rocketDebris(run, origin, 34, color, 12, normal);
  if (metal) rocketDebris(run, origin, 30, 0x9eceff, 14, normal, 'rocket-spark');
  scatter(run, origin, 'snow-smoke', 9, .45, 0xaaa19b);
  run.events.push('shatter');
  run.routeDirty = true;
  return true;
}

function hurtApartmentResident(run: Run, resident: ApartmentResident, point: Vec, blast: number, lethal = false) {
  if (!resident.hp || resident.lastBlast === blast) return false;
  resident.lastBlast = blast;
  resident.hitAt = run.elapsed;
  resident.hp = Math.max(0, resident.hp - (lethal ? resident.hp : 1));
  if (resident.hp === 0) {
    resident.diedAt = run.elapsed;
    run.routeDirty = true;
  }
  const center = resident.hp ? point : { ...resident, z: resident.z + 1.14 };
  scatter(run, center, 'goo', resident.hp ? 18 : 76, resident.hp ? .86 : 1.85, VISITOR_GOO, 0, 0, resident.hp ? 1.04 : 1.65);
  scatter(run, center, 'goo-chunk', resident.hp ? 4 : 18, resident.hp ? .56 : 1.13, 0x79e835, 0, 0, resident.hp ? .98 : 1.64);
  if (!resident.hp) paint(run, { ...resident, z: resident.z + .02 }, { x: 0, y: 0, z: 1 }, 1.8, VISITOR_GOO);
  run.events.push('visitor-cry', 'impact');
  return true;
}

function dropHanging(run: Run, hanging: WallHanging) {
  if (hanging.fallAt !== undefined) return;
  hanging.fallAt = run.elapsed;
  if (hanging.television) {
    scatter(run, hanging, 'shard', 18, .72, 0xa2dbf4);
    rocketDebris(run, hanging, 8, 0xffc26e, 7, { x: Math.sin(hanging.facing), y: Math.cos(hanging.facing), z: .20 }, 'rocket-spark');
  } else {
    scatter(run, hanging, 'shard', 8, .91, 0xc3ac91);
  }
  run.events.push('shatter');
}

function dropHangingsAtBreach(run: Run, hole: WallHole) {
  for (const hanging of run.level.wallHangings?.values() ?? []) {
    if (hangingOverHole(hanging, hole)) dropHanging(run, hanging);
  }
}

function spawnRoomKamikaze(run: Run, spot: Vec, forward: Point, lastBlast: number) {
  const kind = 'kamikaze';
  run.enemies.push({ ...spot, kind, roomAmbush: true, home: spot, hp: stats[kind].hp, maxHp: stats[kind].hp,
    size: stats[kind].size, phase: run.random() * 6, facing: Math.atan2(-forward.y, -forward.x),
    gait: 0, wing: 0, awake: true, cooldown: 0, windup: 0, stagger: 0, lastBlast, downAt: null, flash: 0,
    dodgeUntil: 0, dodgeSide: 1, strike: 0, color: 'white', outfit: 'scarf', shed: [], climb: null,
    hatOff: null, form: 'crooked', material: 'snow', hat: null });
}

function floorCocoa(level: Level, point: Point): Cocoa {
  return { ...point, cup: { ...point, z: floorAt(level, point.x, point.y) + .4 } };
}

export function cardAvailable(run: Run, card: Run['cards'][number]) {
  const collected = run.collectedCards;
  return !card.taken && (!collected || (collected.size < LEVEL_CARD_LIMIT && !collected.has(card.id)));
}

export function populateBreachLoot(run: Run, blast = -1) {
  const { level } = run;
  for (const [id, room] of level.wallPassages?.apartments ?? []) {
    if (room.lootPlaced) continue;
    if (room.rink && !run.iceTiles.length) {
      run.iceTiles = room.rink.tiles.map(() => ({ integrity: 2, lastBlast: -1 }));
      if (run.rinkKamikazes) {
        for (const spot of rinkKamikazePositions(level, room.rink, run.enemies)) {
          spawnRoomKamikaze(run, { ...spot, z: floorAt(level, spot.x, spot.y) }, room.forward, blast);
        }
      }
    }
    const entry = room.rink?.embedded?.arena.entry;
    const points = (entry ? [entry, { x: entry.x + room.forward.x * 2, y: entry.y + room.forward.y * 2 },
      { x: entry.x + room.forward.y * .67, y: entry.y - room.forward.x * .67 }]
      : [apartmentPoint(room, 0, room.depth === 1 ? 0 : -.45), apartmentPoint(room, -.66, .05), apartmentPoint(room, .66, -.36),
        apartmentPoint(room, 0, -.95), apartmentPoint(room, 0, -room.depth / 2 + .64)])
      .filter(({ x, y }) => cellAt(level, x, y)?.apartment === id && free(level, x, y));
    const first = points.shift();
    if (!first) continue;
    room.lootPlaced = true;
    const needsMachineGun = run.secretMachineGun && !run.machineGunPickup && !run.machineGun;
    const needsLauncher = run.weaponSlots && !run.secretLauncher && !run.bombLauncherOwned;
    const available = run.breachCards;
    if (run.singleRoomReward) {
      const options: ('ammo' | 'launcher' | 'machineGun')[] = ['ammo'];
      if (needsLauncher) options.push('launcher');
      if (needsMachineGun) options.push('machineGun');
      const random = rng(room.seed ^ 0x4ea78529);
      const canPlaceCard = available?.length && (!run.collectedCards || run.collectedCards.size < LEVEL_CARD_LIMIT);
      const reward = canPlaceCard && random() < .125 ? 'card' : options[Math.floor(random() * options.length)];
      const position = { ...first, z: room.center.z + .86 };
      if (reward === 'launcher') run.secretLauncher = position;
      else if (reward === 'machineGun') run.machineGunPickup = position;
      else if (reward === 'card' && available?.length) {
        const [id] = available.splice(Math.floor(random() * available.length), 1);
        run.cards.push({ ...position, id: id!, taken: false });
      } else {
        const supply = run.sparseSupplies
          ? nearestSupplyCorner(supplyCorners(level, id), position, [...run.heals, ...run.packs], Infinity) : first;
        if (supply) {
          if (run.rebalanced && random() < (run.sparseSupplies ? .30 : .55)) {
            run.heals.push({ ...floorCocoa(level, supply), taken: false });
          } else {
            const weapon = run.bombLauncherOwned && random() < .24 ? 'grenade' : run.weaponSlots && random() < .70 ? 'rocket' : 'shotgun';
            run.packs.push({ ...supply, taken: false, weapon });
          }
        }
      }
      continue;
    }
    if (needsLauncher) {
      run.secretLauncher = { ...first, z: room.center.z + .86 };
      const second = needsMachineGun ? points.findIndex((point) => distance(first, point) > 1.24) : -1;
      if (second >= 0) run.machineGunPickup = { ...points.splice(second, 1)[0]!, z: room.center.z + .86 };
    } else if (needsMachineGun) {
      run.machineGunPickup = { ...first, z: room.center.z + .86 };
    } else {
      run.packs.push({ ...first, taken: false, weapon: run.secretLauncher && room.seed % 3 !== 0 ? 'grenade' : 'shotgun' });
    }
    const card = points.find(({ x, y }) => (x - room.center.x) * room.forward.x + (y - room.center.y) * room.forward.y
      > 1.3 - room.depth / 2);
    if (card && available?.length) {
      const [id] = available.splice(Math.floor(run.random() * available.length), 1);
      run.cards.push({ ...card, z: room.center.z + .84, id: id!, taken: false });
    }
    const ammo = points.find((point) => !card || distance(point, card) > 1);
    if (ammo) run.packs.push({ ...ammo, taken: false, weapon: run.bombLauncherOwned && room.seed % 3 === 0 ? 'grenade' : 'rocket' });
  }
}

function chipScale(hits: number) {
  return [.16, .24, .33, .44, .57, 1][Math.min(5, hits - 1)]!;
}

export const THROUGH_WALL_STRENGTH = 6;

function chipWallSurface(run: Run, hit: SurfaceHit, shot: Shot, key: number | DestructibleWall) {
  const impacts = run.level.wallImpacts!;
  const previous = impacts.get(key);
  if (previous?.blast === shot.blast) return;
  if (shot.machineGun && run.elapsed - (previous?.machineGunAt ?? -Infinity) < MACHINE_GUN_WALL_CHIP_INTERVAL) return;
  const near = previous && Math.hypot(previous.hole.center.x - hit.p.x, previous.hole.center.y - hit.p.y,
    previous.hole.center.z - hit.p.z) < .64;
  const strength = Math.min(12, (near ? previous.strength : 0) + (shot.machineGun ? 1 : 2));
  if (near && previous.strength === strength) return;
  const axis = hit.wall?.axis ?? (hit.normal.x ? 'x' : 'y');
  const scale = strength >= THROUGH_WALL_STRENGTH ? chipScale(Math.floor(strength / 2)) : .12 + strength * .025;
  const center = near ? previous.hole.center : hit.p;
  const hole = makeWallHole(axis, center, WALL_HOLE_RADIUS * scale, shot.blast, scale);
  const cell = cellAt(run.level, hit.p.x, hit.p.y);
  const bottom = hit.wall?.bottom ?? cell?.floor ?? hit.p.z - 1;
  const top = hit.wall?.top ?? cell?.ceiling ?? hit.p.z + 1;
  if (!previous && impacts.size >= 96) impacts.delete(impacts.keys().next().value!);
  impacts.set(key, { hole, normal: hit.normal, bottom, top, strength, blast: shot.blast,
    machineGunAt: shot.machineGun ? run.elapsed : previous?.machineGunAt });
  run.lastShotgunWall = shot.blast;
  if (strength < THROUGH_WALL_STRENGTH) {
    rocketDebris(run, hit.p, shot.machineGun ? 3 : 7, 0xab795f, 4.5, hit.normal);
    run.events.push('impact');
    return 0;
  }
  return scale;
}

function damageSurface(run: Run, hit: SurfaceHit, shot: Shot) {
  const hanging = hit.hanging?.hanging;
  if (hanging) {
    dropHanging(run, hanging);
    if (!shot.rocket) return Boolean(hanging.television);
    const tv = hanging.television;
    if (tv && !tv.stand && !tv.pitch && run.level.destructibleWalls && !run.level.infernal) {
      const mount = hanging.attachment;
      const dx = mount ? Math.sign(hanging.x - mount.x) : Math.sin(hanging.facing);
      const dy = mount ? Math.sign(hanging.y - mount.y) : Math.cos(hanging.facing);
      const behind = trace(run, hanging, { x: hanging.x - dx * .85, y: hanging.y - dy * .85, z: hanging.z }, 'shot');
      if (behind && behind.normal.z === 0 && (behind.wall || behind.terrain)) return damageSurface(run, behind, shot);
    }
  }
  const resident = hit.resident?.resident;
  if (resident) {
    if (!shot.hostile || shot.rocket) hurtApartmentResident(run, resident, hit.p, shot.blast, shot.rocket);
    return false;
  }
  if (shot.rocket && hit.fixture) return destroyFixture(run, hit.fixture, hit.normal);
  if (run.level.infernal || (shot.machineGun && !run.machineGunWallChips)) return false;
  const wall = hit.wall;
  if (!shot.rocket && run.lastShotgunWall === shot.blast) return false;
  if (wall && wall.lastBreachBlast !== shot.blast && (shot.rocket || (!shot.hostile && run.masonryChips))) {
    let scale = 1;
    if (shot.rocket) run.level.wallImpacts?.delete(wall);
    else if (run.level.wallImpacts && wall.wallMaterial === 'masonry') {
      const chip = chipWallSurface(run, hit, shot, wall);
      if (!chip) return chip === 0;
      scale = chip;
    } else {
      if (shot.machineGun) {
        if (run.elapsed - (wall.machineGunChipAt ?? -Infinity) < MACHINE_GUN_WALL_CHIP_INTERVAL) return false;
        wall.machineGunChipAt = run.elapsed;
      }
      if (wall.wallMaterial !== 'panel') scale = chipScale(wall.chips = (wall.chips ?? 0) + 1);
    }
    const hole = makeWallHole(wall.axis, hit.p, (wall.wallMaterial === 'panel' ? .98 : WALL_HOLE_RADIUS) * scale, shot.blast, scale);
    (wall.holes ??= []).push(hole);
    wall.lastBreachBlast = shot.blast;
    if (!shot.rocket) run.lastShotgunWall = shot.blast;
    markRoomPassage(run.level, wall, hit.p);
    scatterWallRubble(run, wall, hole, hit.normal, shot.rocket || wall.wallMaterial === 'panel' ? 1 : .45 * scale);
    dropHangingsAtBreach(run, hole);
    return true;
  }
  if (hit.terrain && (shot.rocket || (!shot.hostile && run.masonryChips && hit.normal.z === 0))) {
    let scale = 1;
    const tile = at(Math.floor(hit.outside.x), Math.floor(hit.outside.y));
    const key = tile * 4 + (hit.normal.x ? Number(hit.normal.x > 0) : 2 + Number(hit.normal.y > 0));
    if (shot.rocket) run.level.wallImpacts?.delete(key);
    else if (run.level.wallImpacts) {
      const chip = chipWallSurface(run, hit, shot, key);
      if (!chip) return chip === 0;
      scale = chip;
    } else if (run.masonryChips) {
      const chip = run.masonryChips.get(key);
      if (chip?.blast === shot.blast || (shot.machineGun
        && run.elapsed - (chip?.machineGunChipAt ?? -Infinity) < MACHINE_GUN_WALL_CHIP_INTERVAL)) return false;
      const hits = (chip?.hits ?? 0) + 1;
      run.masonryChips.set(key, { hits, blast: shot.blast, machineGunChipAt: shot.machineGun ? run.elapsed : chip?.machineGunChipAt });
      scale = chipScale(hits);
    }
    const section = breachTerrainWall(run.level, hit.p, hit.outside, hit.normal, shot.blast, scale);
    if (section) {
      if (!shot.rocket) run.lastShotgunWall = shot.blast;
      scatterWallRubble(run, section, section.holes![0]!, hit.normal, shot.rocket ? 1 : .45 * scale);
      dropHangingsAtBreach(run, section.holes![0]!);
      populateBreachLoot(run, shot.blast);
      for (const room of run.level.wallPassages?.apartments.values() ?? []) {
        if (!room.ambush) continue;
        spawnRoomKamikaze(run, room.ambush, room.forward, shot.blast);
        room.ambush = undefined;
      }
      return true;
    }
  }
  return false;
}

function rocketOrigin(spot: Vec, normal?: Vec): Vec {
  return normal ? { x: spot.x + normal.x * .06, y: spot.y + normal.y * .06, z: spot.z + normal.z * .06 } : spot;
}

function enemyBlastCenter(enemy: Enemy): Vec {
  return { x: enemy.x, y: enemy.y, z: enemy.z + bodyHeight(enemy) * .5 };
}

function shieldedEnemies(run: Run, origin: Vec) {
  return new Set(run.enemies.filter((enemy) => {
    if (!enemy.hp) return false;
    const center = enemyBlastCenter(enemy);
    return Math.hypot(center.x - origin.x, center.y - origin.y, center.z - origin.z) < HEAVY_ROCKET_SPLASH_RADIUS
      && Boolean(trace(run, origin, center, 'shot'));
  }));
}

function blastSurfaces(run: Run, shot: Shot, origin: Vec, directBreak: boolean, radius: number) {
  const hits: SurfaceHit[] = [];
  for (const solid of nearbySolids(run.level, origin.x, origin.y, radius)) {
    if (!solid.fixture && !solid.resident) continue;
    const center = { x: solid.x, y: solid.y, z: (solid.bottom + solid.top) / 2 };
    const hit = trace(run, origin, center, 'shot');
    if ((hit?.fixture === solid || hit?.resident === solid)
      && Math.hypot(hit.p.x - origin.x, hit.p.y - origin.y, hit.p.z - origin.z) < radius) hits.push(hit);
  }
  if (!directBreak) {
    const cell = cellAt(run.level, origin.x, origin.y);
    const z = cell ? Math.min(cell.ceiling - .08, Math.max(origin.z, cell.floor + 1.48)) : origin.z;
    const probe = { ...origin, z };
    if (openAt(run.level, probe)) {
      const walls: SurfaceHit[] = [];
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        const hit = trace(run, probe, { x: probe.x + Math.cos(angle) * radius,
          y: probe.y + Math.sin(angle) * radius, z }, 'shot');
        if (hit && hit.normal.z === 0 && (hit.wall || hit.terrain)) walls.push(hit);
      }
      const selected: SurfaceHit[] = [];
      walls.sort((a, b) => a.t - b.t);
      for (const hit of walls) {
        if (selected.some((other) => distance(hit.p, other.p) < 1.6)) continue;
        selected.push(hit);
        if (selected.length >= 2) break;
      }
      hits.push(...selected);
    }
  }
  for (const hit of hits) damageSurface(run, hit, shot);
}

function stunEnemy(run: Run, enemy: Enemy, shielded: boolean) {
  enemy.awake = true;
  enemy.stagger = shielded ? 1.15 : .65;
  enemy.blastStunUntil = run.elapsed + enemy.stagger;
  if (shielded) enemy.wallShockAt = run.elapsed;
  enemy.windup = 0;
  enemy.strike = 0;
  enemy.bridgeAim = undefined;
  enemy.throwingAt = undefined;
  enemy.chargeTarget = undefined;
  enemy.charging = false;
}

function heavyRocketImpact(run: Run, shot: Shot, spot: Vec, direct?: Enemy, normal?: Vec, destroyedWall?: boolean, covered?: Set<Enemy>, power = 1) {
  const radius = HEAVY_ROCKET_SPLASH_RADIUS * power;
  const upward = { x: 0, y: 0, z: 1 };
  const origin = rocketOrigin(spot, normal);
  run.rocketBursts.push({ x: origin.x, y: origin.y, z: origin.z, born: run.elapsed });
  if (normal && !destroyedWall) paint(run, spot, normal, 2.2, 0x40352f);
  const rink = run.level.iceRink;
  const rinkFloor = rink?.embedded?.floor ?? 0;
  if (rink && origin.z < rinkFloor + 2.5 && (!rink.embedded || origin.z > rinkFloor - .35)) rink.tiles.forEach((tile, index) => {
    if (distance(tile, origin) < 3.35 * power) hitIce(run, index, 2, shot.blast);
  });
  rocketDebris(run, origin, Math.round(80 * power), 0xffb13b, 23, normal ?? upward, 'rocket-spark');
  rocketDebris(run, origin, Math.round(64 * power), 0x908582, 17, normal ?? upward);
  const random = run.random;
  for (let i = 0; i < 31; i++) {
    const angle = random() * Math.PI * 2;
    const speed = 1.5 + random() * 5.8;
    exhaust(run, origin, Math.cos(angle) * speed + (normal?.x ?? 0) * 4,
      Math.sin(angle) * speed + (normal?.y ?? 0) * 4, .45 + random() * 3.7,
      .46 + random() * .62, .68 + random() * 1.08, i < 8 ? 0xf1ad6a : i % 2 ? 0x626367 : 0x9b8c83);
  }

  const preview = run.level.wallBreaches !== undefined;
  const previouslyCovered = preview ? covered ?? shieldedEnemies(run, origin) : undefined;
  if (preview) blastSurfaces(run, shot, origin, Boolean(destroyedWall), DEMOLITION_RADIUS * power);
  for (const enemy of run.enemies) {
    if (!enemy.hp || (enemy.roomAmbush && enemy.lastBlast === shot.blast)) continue;
    const center = enemyBlastCenter(enemy);
    const reach = Math.hypot(center.x - origin.x, center.y - origin.y, center.z - origin.z);
    if (enemy !== direct && (reach >= radius || trace(run, origin, center, 'shot'))) continue;
    if (preview && enemy !== direct) {
      const shielded = Boolean(previouslyCovered?.has(enemy)) || run.elapsed - (enemy.wallShockAt ?? -Infinity) < .05;
      if (shielded || reach > LETHAL_BLAST_RADIUS * power) {
        stunEnemy(run, enemy, shielded);
        continue;
      }
    }
    const color = enemy.visitor ? VISITOR_GOO : SNOW_LOOK[enemy.color].body;
    rocketDebris(run, center, Math.round(47 + 28 * enemy.size), color, 18 + enemy.size * 5, upward);
    damage(run, enemy, shot, center, enemy.hp);
    enemy.shattered = true;
    enemy.shed.length = 0;
  }

  for (const prop of run.breakables) {
    if (prop.broken) continue;
    const center = { x: prop.x, y: prop.y, z: prop.base + prop.height * .5 };
    const reach = Math.hypot(center.x - origin.x, center.y - origin.y, center.z - origin.z);
    if (reach < radius && !trace(run, origin, center, 'shot')) shatter(run, prop, center, shot);
  }

  const p = run.player, dx = p.x - origin.x, dy = p.y - origin.y;
  const body = { x: p.x, y: p.y, z: p.z + .86 };
  const dz = body.z - origin.z;
  const reach = Math.hypot(dx, dy, dz);
  if (reach >= radius || trace(run, origin, body, 'shot')) return;
  const strength = 1 - reach / radius;
  const hp = p.hp;
  const blastDamage = Math.ceil(ROCKET_SELF_DAMAGE * power * strength ** 1.65);
  p.hp = Math.max(0, p.hp - (shot.hostile ? hostileDamage(run, blastDamage) : blastDamage));
  if (hp > 0 && !p.hp) run.fatalBlast = true;
  p.hurt = Math.max(.18, .66 * strength);
  run.events.push('hurt');
  const horizontal = Math.hypot(dx, dy);
  const shotHorizontal = Math.hypot(shot.vx, shot.vy);
  const nearMuzzle = reach < 1 && shotHorizontal > ROCKET_SPEED * .60;
  if (run.rocketKnockback && origin.z >= p.z + .62 && (horizontal > .15 || nearMuzzle)) {
    const awayX = horizontal > .15 ? dx / horizontal : -shot.vx / shotHorizontal;
    const awayY = horizontal > .15 ? dy / horizontal : -shot.vy / shotHorizontal;
    const towardBlast = Math.min(0, p.vx * awayX + p.vy * awayY);
    const sideways = Math.max(nearMuzzle ? .85 : 0, horizontal / Math.max(.15, reach));
    const impulse = 26 * strength * sideways - towardBlast * Math.min(1, strength * 2.4);
    p.vx += awayX * impulse;
    p.vy += awayY * impulse;
    limitAirSpeed(p);
    run.knockbackUntil = Math.max(run.knockbackUntil, run.elapsed + .25 * strength);
    if (p.grounded && strength > .2 && origin.z <= p.z + BODY_HEIGHT) {
      p.grounded = false;
      p.vertical = 3.8 * strength;
    }
    return;
  }
  const impulse = 17 * strength / Math.max(.3, reach);
  p.vx += dx * impulse;
  p.vy += dy * impulse;
  if (origin.z < p.z + .62) {
    p.vertical = Math.max(p.vertical, 5 + 15.5 * strength);
    p.grounded = false;
  }
}

function explodeRocket(run: Run, shot: Shot, spot: Vec, direct?: Enemy, normal?: Vec, destroyedWall?: boolean, covered?: Set<Enemy>) {
  run.events.push('rocket-impact');
  if (run.rocketImpact) {
    heavyRocketImpact(run, shot, spot, direct, normal, destroyedWall, covered);
    return;
  }
  scatter(run, spot, 'cheese', 26, 1.25, ROCKET_COLOR, 0, 0, 2.4);
  scatter(run, spot, 'snow-smoke', 9, .51, 0xffa65e, 0, 0, 2);
  if (direct) damage(run, direct, shot, spot, 3);

  for (const enemy of run.enemies) {
    if (!enemy.hp || enemy === direct) continue;
    const center = { x: enemy.x, y: enemy.y, z: enemy.z + bodyHeight(enemy) * .5 };
    const reach = Math.hypot(center.x - spot.x, center.y - spot.y, center.z - spot.z);
    if (reach >= ROCKET_SPLASH_RADIUS || trace(run, spot, center, 'shot')) continue;
    damage(run, enemy, shot, center, reach < 1.6 ? 2 : 1);
  }

  const p = run.player, dx = p.x - spot.x, dy = p.y - spot.y;
  const feet = { x: p.x, y: p.y, z: p.z + .45 };
  const above = feet.z - spot.z;
  const reach = Math.hypot(dx, dy, above);
  if (above <= 0 || reach >= ROCKET_SPLASH_RADIUS || trace(run, spot, feet, 'shot')) return;
  const strength = 1 - reach / ROCKET_SPLASH_RADIUS;
  p.vx += dx / reach * 9 * strength;
  p.vy += dy / reach * 9 * strength;
  p.vertical = Math.max(p.vertical, 5 + 13.5 * strength);
  p.grounded = false;
}

function shootGrenade(run: Run) {
  const p = run.player;
  const speed = 16;
  run.grenadeAmmo--;
  run.grenadeCooldown = GRENADE_COOLDOWN;
  p.kick = .54;
  run.events.push('grenade-fire');
  run.grenades.push({ x: p.x, y: p.y, z: p.eyeZ + EYE - .12, life: GRENADE_FUSE,
    vx: Math.cos(p.a) * Math.cos(p.pitch) * speed + p.vx * .26,
    vy: Math.sin(p.a) * Math.cos(p.pitch) * speed + p.vy * .26,
    vz: Math.sin(p.pitch) * speed + 1.9 });
}

function burstGrenade(run: Run, origin: Grenade, direct?: Enemy) {
  const shot = { ...origin, hostile: false, blast: ++run.blast, color: 0xfeb465, rocket: true } as const;
  run.events.push('grenade-pop');
  heavyRocketImpact(run, shot, origin, direct, undefined, false, undefined, BOMB_POWER);
}

function updateGrenades(run: Run, dt: number) {
  const { fitted, toyVisitors, busyVisitors } = run.level;
  const toyHitboxes = run.grenadeContact ? toyVisitors : undefined;
  run.grenades = run.grenades.filter((grenade) => {
    grenade.life -= dt;
    if (grenade.life <= 0) {
      burstGrenade(run, grenade);
      return false;
    }
    grenade.vz -= GRAVITY * dt;
    const end = { x: grenade.x + grenade.vx * dt, y: grenade.y + grenade.vy * dt, z: grenade.z + grenade.vz * dt };
    const hit = trace(run, grenade, end, 'shot');
    const endT = hit?.t ?? 1;
    const steps = Math.max(1, Math.ceil(Math.hypot(end.x - grenade.x, end.y - grenade.y, end.z - grenade.z)
      / (run.grenadeContact ? .06 : .12)));
    for (let i = 0; i <= steps; i++) {
      const probe = lerp(grenade, end, endT * i / steps);
      const enemy = run.enemies.find((e) => {
        if (!e.hp || (e.visitor && e.color !== 'infernal')) return false;
        if (hitsSnowman(e, probe, fitted, toyHitboxes, busyVisitors)) return true;
        if (!run.grenadeContact || !hitsSnowman(e, probe, fitted, toyHitboxes, busyVisitors, GRENADE_RADIUS)) return false;
        const z = Math.max(e.z + .08, Math.min(probe.z, e.z + bodyHeight(e) - .08));
        return !trace(run, probe, { x: e.x, y: e.y, z }, 'shot');
      });
      if (!enemy) continue;
      burstGrenade(run, { ...grenade, ...probe }, enemy);
      return false;
    }
    if (!hit) {
      Object.assign(grenade, end);
      return true;
    }
    const { p, normal } = hit;
    const television = hit.hanging?.hanging;
    if (television?.television) dropHanging(run, television);
    const projection = grenade.vx * normal.x + grenade.vy * normal.y + grenade.vz * normal.z;
    grenade.x = p.x + normal.x * .012;
    grenade.y = p.y + normal.y * .012;
    grenade.z = p.z + normal.z * .012;
    grenade.vx = (grenade.vx - 1.65 * projection * normal.x) * .81;
    grenade.vy = (grenade.vy - 1.65 * projection * normal.y) * .81;
    grenade.vz = (grenade.vz - 1.54 * projection * normal.z) * .91;
    return true;
  });
}

const ENEMY_ROCKET_SPEED = 23;

function variedRocketVelocity(run: Run, enemy: Enemy, origin: Vec, aim: number, side: number): Vec | undefined {
  const roll = run.random();
  const headingOffset = side * (.44 + run.random() * .36);
  // He still occasionally lets a rocket go into the floor at his own feet.
  if (roll < .12) {
    const angle = aim + headingOffset;
    return { x: Math.cos(angle) * ENEMY_ROCKET_SPEED, y: Math.sin(angle) * ENEMY_ROCKET_SPEED, z: -11 };
  }

  const safeDistance = HEAVY_ROCKET_SPLASH_RADIUS + .65;
  if (roll < .34) {
    for (const ally of run.enemies) {
      if (ally === enemy || !ally.hp || ally.visitor) continue;
      const target = { x: ally.x, y: ally.y, z: ally.z + bodyHeight(ally) * .56 };
      const range = distance(origin, target);
      if (range < safeDistance || range > 17 || trace(run, origin, target, 'shot')) continue;
      const speed = ENEMY_ROCKET_SPEED / range;
      return { x: (target.x - origin.x) * speed, y: (target.y - origin.y) * speed, z: (target.z - origin.z) * speed };
    }
  }

  const ceiling = cellAt(run.level, origin.x, origin.y)?.ceiling;
  const high = roll >= .34 && roll < .62 && ceiling !== undefined && Number.isFinite(ceiling);
  const ceilingSlope = high ? Math.min(.60, (ceiling - origin.z) / 7.6) : .22;
  const angles = [headingOffset, -headingOffset, side * 1.24, -side * 1.24, side * 1.65, -side * 1.65, side * .24, -side * .24, 0];
  const slopes = high ? [ceilingSlope, ceilingSlope * .64, .09] : [.045, .12, ceilingSlope];
  const flightDistance = 32;
  let fallback: Vec | undefined;
  for (const slope of slopes) for (const offset of angles) {
    const angle = aim + offset;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const end = { x: origin.x + dx * flightDistance, y: origin.y + dy * flightDistance, z: origin.z + slope * flightDistance };
    const hit = trace(run, origin, end, 'shot');
    if (hit && Math.hypot(hit.p.x - origin.x, hit.p.y - origin.y, hit.p.z - origin.z) < safeDistance) continue;
    const velocity = { x: dx * ENEMY_ROCKET_SPEED, y: dy * ENEMY_ROCKET_SPEED, z: slope * ENEMY_ROCKET_SPEED };
    if (hit && (high ? hit.normal.z === -1 : hit.normal.z === 0)) return velocity;
    fallback ??= velocity;
  }
  return fallback;
}

function fireEnemyVolley(run: Run, enemy: Enemy, range: number) {
  snowVolley(run, enemy, range);
  enemy.cooldown = stats[enemy.kind].wait + run.random() * .38;
  enemy.dodgeUntil = run.elapsed + (enemy.kind === 'rush' ? .28 : .39);
  enemy.dodgeSide = -enemy.dodgeSide;
}

function snowVolley(run: Run, enemy: Enemy, distanceToPlayer: number) {
  const player = run.player;
  const z = enemy.z + Math.min(1.14 * enemy.size, bodyHeight(enemy) * .73);
  enemy.strike = .22;
  if (enemy.kind === 'rush' && distanceToPlayer < 2.85 && Math.abs(player.z - enemy.z) < .95) {
    player.hp = Math.max(0, player.hp - hostileDamage(run, 9));
    player.hurt = .43;
    run.events.push('impact', 'hurt');
    return;
  }
  if (enemy.kind === 'rocketeer') {
    const side = run.random() < .5 ? -1 : 1;
    const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    const aim = run.variedRocketAim ? angle : angle + side * (.24 + run.random() * .52);
    const speed = ENEMY_ROCKET_SPEED;
    const velocity = run.variedRocketAim ? variedRocketVelocity(run, enemy, { x: enemy.x, y: enemy.y, z }, aim, side)
      ?? (run.level.corridorVariety ? { x: Math.cos(aim) * speed, y: Math.sin(aim) * speed,
        z: (player.z + 1.2 - z) * speed / Math.max(1, distanceToPlayer) } : undefined)
      : { x: Math.cos(aim) * speed, y: Math.sin(aim) * speed,
        z: (player.z + .85 - z) * speed / Math.max(3, distanceToPlayer) - 1.8 - run.random() * 3.7 };
    if (!velocity) return;
    const { x: vx, y: vy, z: vz } = velocity;
    enemy.facing = run.variedRocketAim ? Math.atan2(vy, vx) : aim;
    enemy.flash = .18;
    run.shots.push({ x: enemy.x, y: enemy.y, z, vx, vy, vz,
      color: 0xff9b32, life: 1.55, hostile: true, rocket: true, blast: ++run.blast, owner: enemy });
    run.events.push('rocket-fire');
    return;
  }
  if (enemy.kind === 'gunner') {
    const damage = run.rebalanced && enemy.splitPart !== undefined ? 2 : enemy.ambush ? 3 : 4;
    fireEnemyShotgun(run, enemy, { x: enemy.x, y: enemy.y, z }, distanceToPlayer, damage);
    return;
  }
  lobSnow(run, enemy, z, { x: player.x, y: player.y, z: player.z + 1.27 }, distanceToPlayer);
}

function fireEnemyShotgun(run: Run, enemy: Enemy, origin: Vec, range: number, damage: number) {
  const aim = Math.atan2(run.player.y - origin.y, run.player.x - origin.x);
  for (let pellet = 0; pellet < 7; pellet++) {
    const angle = aim + (pellet - 3) * .048;
    const speed = 24 + run.random() * 4;
    run.shots.push({
      ...origin, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      vz: (run.player.z + 1.26 - origin.z) * speed / Math.max(2, range) + (run.random() - .5) * 2,
      color: 0xa4e7ff, life: .65, hostile: true, blast: 0, damage,
    });
  }
  enemy.strike = .22;
  enemy.flash = .17;
  run.events.push('enemy-fire');
}

function lobSnow(run: Run, enemy: Enemy, z: number, target: Vec, range: number, visitorTarget?: Enemy) {
  const time = Math.min(.71, Math.max(.20, range / 15));
  run.shots.push({
    x: enemy.x, y: enemy.y, z, vx: (target.x - enemy.x) / time, vy: (target.y - enemy.y) / time,
    vz: (target.z - z) / time + time * 4.3, color: SNOW_LOOK[enemy.color].body, life: 2, hostile: true, blast: 0, visitorTarget,
  });
}

function targetProp(run: Run, q: Vec, shot: Shot) {
  return run.breakables.find((prop) => {
    const tank = prop.kind === 'tank';
    if (prop.kind === 'window' && !prop.storefront && run.level.wallBreaches?.has(windowWallTile(prop))) return false;
    const sameBlast = run.mazeEncounters && prop.rupture?.blast === shot.blast;
    if ((prop.broken && !sameBlast) || (shot.hostile && prop.kind !== 'window' && prop.kind !== 'barrel' && !(run.mazeEncounters && tank))
      || q.z <= prop.base || q.z >= prop.base + prop.height) return false;
    if (prop.kind === 'window') {
      const depth = prop.axis === 'x' ? q.x - prop.x : q.y - prop.y;
      const across = prop.axis === 'x' ? q.y - prop.y : q.x - prop.x;
      return Math.abs(depth) < .15 && Math.abs(across) < prop.width / 2;
    }
    if (tank) return Math.abs(q.x - prop.x) < prop.width / 2 && Math.abs(q.y - prop.y) < TANK_DEPTH / 2;
    if (prop.kind === 'ice-block') return Math.abs(q.x - prop.x) < prop.width / 2 && Math.abs(q.y - prop.y) < prop.width / 2;
    return distance(prop, q) < prop.width * .58;
  });
}

function shatter(run: Run, prop: Run['breakables'][number], spot: Vec, shot: Shot) {
  prop.broken = true;
  if (prop.kind === 'barrel') {
    if (run.level.wallBreaches) for (const solid of nearbySolids(run.level, prop.x, prop.y, .04)) {
      if (solid.breakable !== undefined && run.breakables[solid.breakable] === prop) solid.disabled = true;
    }
    const center = { x: prop.x, y: prop.y, z: prop.base + prop.height * .58 };
    const explosion = { ...shot, ...center, vx: 0, vy: 0, vz: 0, blast: ++run.blast, rocket: true } as const;
    rocketDebris(run, center, 26, 0x9d3e31, 16, { x: 0, y: 0, z: 1 });
    explodeRocket(run, explosion, center);
    run.routeDirty = true;
    return;
  }
  if (prop.kind === 'spikes' || prop.kind === 'ice-block' || (run.rinkSpikes && prop.kind === 'ice')) {
    const origin = { x: prop.x, y: prop.y, z: prop.base + .28 };
    scatterIceSlabs(run, origin, 12, .43);
    scatter(run, spot, 'shard', 30, 1.14, 0xb6eefc, 0, 0, 1.5);
    if (prop.kind === 'ice-block') run.routeDirty = true;
    run.events.push('shatter');
    return;
  }
  if (run.rocketImpact && shot.rocket) {
    const color = prop.kind === 'crate' ? 0xb28a5d : prop.kind === 'monitor' ? 0x8e7c72 : 0xa3dbe9;
    rocketDebris(run, spot, 53, color, 19, { x: 0, y: 0, z: 1 });
  }
  if (prop.kind === 'tank') {
    const dx = spot.x - prop.x, dy = spot.y - prop.y;
    const outward = prop.width / 2 - Math.abs(dx) < TANK_DEPTH / 2 - Math.abs(dy)
      ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) || -Math.sign(shot.vy) || 1 };
    const x = outward.x ? prop.x + outward.x * prop.width / 2 : spot.x;
    const y = outward.y ? prop.y + outward.y * TANK_DEPTH / 2 : spot.y;
    prop.rupture = { x, y, at: run.elapsed, outward, ...(run.mazeEncounters ? { blast: shot.blast } : {}) };
    scatter(run, { ...spot, x, y }, 'shard', 24, .65, 0x9fe5ee, outward.x * 2.4, outward.y * 2.4);
    const waterColor = run.level.aquarium?.look?.murky ? 0x9aca5c : 0x52dafe;
    scatter(run, { x, y, z: prop.base + 1.4 }, 'water', 48, 1.15, waterColor, outward.x * 2.7, outward.y * 2.7, 1.35);
    collectMeltwater(run, { x: x + outward.x * .64, y: y + outward.y * .64, z: prop.base }, 2.32, Math.atan2(-outward.y, outward.x));
    run.events.push('shatter');
    return;
  }
  const wood = prop.kind === 'crate';
  const ice = prop.kind === 'ice' || prop.kind === 'window';
  const color = wood ? 0xbd8859 : ice ? 0xa9eaff : 0xaba1a6;
  const push = wood ? .027 : -.021;
  scatter(run, spot, 'shard', prop.kind === 'window' ? 14 : 11, .45, color, shot.vx * push, shot.vy * push);
  if (ice) scatter(run, spot, 'powder', 6, .19);
  run.events.push(wood ? 'impact' : 'shatter');
}

const VISITOR_WORK_SECONDS = 3.2;
const VISITOR_CYCLE_SECONDS = 5.2;
export const visitorAtWork = (gait: number) => gait % VISITOR_CYCLE_SECONDS < VISITOR_WORK_SECONDS;

function moveBusyVisitor(run: Run, e: Enemy, dt: number) {
  const radius = TOY_VISITOR_BODY.radius * BUSY_VISITOR_SCALE;
  e.gait += dt * (1.05 + e.phase * .055);
  const cycle = e.gait % VISITOR_CYCLE_SECONDS;
  const travel = Math.max(0, (cycle - VISITOR_WORK_SECONDS) / (VISITOR_CYCLE_SECONDS - VISITOR_WORK_SECONDS));
  const excursion = Math.sin(Math.PI * travel) ** 2;
  const work = e.visitorWork;
  const x = e.home.x + (work ? (work.flight.x - e.home.x) * excursion : Math.sin(e.gait * 2.3) * .63);
  const y = e.home.y + (work ? (work.flight.y - e.home.y) * excursion : Math.cos(e.gait * 1.9) * .61);
  if (enemyCanMove(run, x, y, radius)) { e.x = x; e.y = y; }
  const front = work && (travel === 0 || excursion < .15) ? work.target
    : work && travel < .5 ? work.flight : work ? e.home : run.player;
  const angle = Math.atan2(front.y - e.y, front.x - e.x);
  const turn = Math.atan2(Math.sin(angle - e.facing), Math.cos(angle - e.facing));
  e.facing += turn * Math.min(1, dt * 13);
  e.z = floorAt(run.level, e.x, e.y) + .28 + excursion * .39
    + Math.sin(e.gait * (travel > 0 ? 9 : 5)) * (travel > 0 ? .12 : .061);
}

function throwAtVisitor(run: Run, e: Enemy, dt: number, playerClose: boolean) {
  const origin = { x: e.x, y: e.y, z: e.z + Math.min(1.14 * e.size, bodyHeight(e) * .73) };
  const target = e.throwingAt;
  if (target) {
    e.windup = Math.max(0, e.windup - dt);
    e.facing = Math.atan2(target.y - e.y, target.x - e.x);
    if (!e.windup) {
      e.throwingAt = undefined;
      if (target.hp && !e.stagger) {
        e.strike = .25;
        lobSnow(run, e, origin.z, { x: target.x, y: target.y, z: target.z + TOY_VISITOR_BODY.height }, distance(e, target), target);
      }
    }
    return true;
  }
  if (playerClose || e.windup || e.stagger || run.elapsed < (e.visitorThrowAt ?? 3 + e.phase)) return false;
  e.visitorThrowAt = run.elapsed + 5.5 + e.phase * .55;
  e.throwingAt = run.enemies.find((toy) => toy.visitor && toy.hp && !toy.flash && distance(toy, e) < 8
    && !trace(run, origin, { x: toy.x, y: toy.y, z: toy.z + TOY_VISITOR_BODY.height }, 'shot'));
  if (!e.throwingAt) return false;
  e.windup = .30;
  return true;
}

function moveBridgeShooter(enemy: Enemy, destination: number, dt: number) {
  const remaining = destination - enemy.y;
  const step = Math.min(Math.abs(remaining), dt * 6.4);
  enemy.y += Math.sign(remaining) * step;
  enemy.gait += step * 4.8;
  return step >= Math.abs(remaining);
}

function aimAtBridge(run: Run, enemy: Enemy, dt: number) {
  const bridge = run.level.iceRink!;
  const aim = enemy.bridgeAim;
  if (aim) {
    const tile = bridge.tiles[aim.tile]!;
    enemy.facing = Math.atan2(tile.y - enemy.y, tile.x - enemy.x);
    if (aim.peekY !== undefined && !moveBridgeShooter(enemy, aim.peekY, dt)) return;
    aim.fireAt ??= run.elapsed + .65;
    enemy.windup = Math.max(0, aim.fireAt - run.elapsed);
    if (enemy.windup > 0) return;
    enemy.bridgeAim = undefined;
    enemy.cooldown = 1.15;
    if (!run.iceTiles[aim.tile]?.integrity) return;
    const z = enemy.z + 1.12;
    const dx = tile.x - enemy.x, dy = tile.y - enemy.y;
    const height = z - (bridge.embedded?.floor ?? 0);
    const life = Math.hypot(dx, dy, height) / 29;
    run.shots.push({ x: enemy.x, y: enemy.y, z, vx: dx / life, vy: dy / life, vz: -height / life,
      color: 0xa2e9ff, life, hostile: true, blast: ++run.blast, bridgeTile: aim.tile });
    enemy.flash = .16;
    run.events.push('enemy-fire');
    return;
  }

  enemy.flash = Math.max(0, enemy.flash - dt);
  enemy.cooldown -= dt;
  const cover = enemy.iceCover;
  if (cover && !moveBridgeShooter(enemy, enemy.home.y, dt)) return;
  const p = run.player;
  if (enemy.cooldown > 0 || p.y > bridge.bottom + 1 || p.y < bridge.top
    || p.z < (bridge.embedded?.floor ?? 0) - .15
    || (bridge.embedded && (p.x < bridge.left || p.x >= bridge.right))) return;
  // Other shooters reserve their entire row until their shot lands.
  const reserved = new Set<number>();
  if (cover) {
    for (const rival of run.enemies) if (rival.hp && rival.bridgeAim) reserved.add(rival.bridgeAim.tile >> 1);
    for (const shot of run.shots) if (shot.bridgeTile !== undefined) reserved.add(shot.bridgeTile >> 1);
  }
  let target: { index: number; score: number } | undefined;
  bridge.tiles.forEach((tile, index) => {
    const ahead = p.y - tile.y;
    if (ahead < 1.8 || ahead > 10 || reserved.has(index >> 1)
      || !run.iceTiles[index]?.integrity || !run.iceTiles[index ^ 1]?.integrity) return;
    const score = Math.abs(ahead - 4.15) + Math.abs(tile.x - p.x) * .68;
    if (!target || score < target.score) target = { index, score };
  });
  const tile = target && bridge.tiles[target.index];
  if (!tile || !target) return;
  enemy.facing = Math.atan2(tile.y - enemy.y, tile.x - enemy.x);
  if (cover) {
    const side = tile.y < cover.y ? -1 : 1;
    enemy.bridgeAim = { tile: target.index, peekY: cover.y + side * (cover.d + .63) };
  } else {
    enemy.windup = .65;
    enemy.bridgeAim = { tile: target.index, fireAt: run.elapsed + enemy.windup };
  }
}

function chargeKamikaze(run: Run, enemy: Enemy, dt: number) {
  const { player, level } = run;
  const tuning = stats.kamikaze;
  enemy.charging = false;
  enemy.z = floorAt(level, enemy.x, enemy.y);
  const reach = distance(enemy, player);
  if (reach > tuning.range + 6) {
    if (run.kamikazeAmbushes) {
      enemy.windup = 0;
      enemy.chargeTarget = undefined;
    }
    return;
  }
  if (!enemy.awake && enemy.kamikazeShop !== undefined && !insideShop(level.shops[enemy.kamikazeShop]!, player)) return;
  const origin = { x: enemy.x, y: enemy.y, z: enemy.z + .79 };
  const contact = { x: player.x, y: player.y, z: player.z + .86 };
  const clear = !trace(run, origin, contact, 'shot');
  if (clear && reach < tuning.range) {
    if (run.kamikazeAmbushes && !enemy.chargeTarget) {
      enemy.windup = .72;
      enemy.chargeSpeed = 3.7;
    }
    enemy.chargeTarget = { x: player.x, y: player.y };
  }
  const target = enemy.chargeTarget;
  if (!target) return;
  enemy.awake = true;
  if (run.kamikazeAmbushes && enemy.windup > 0) {
    if (!clear) {
      enemy.windup = 0;
      enemy.chargeTarget = undefined;
      return;
    }
    enemy.facing = Math.atan2(target.y - enemy.y, target.x - enemy.x);
    enemy.windup = Math.max(0, enemy.windup - dt);
    if (enemy.windup > 0) return;
  }
  if (clear && Math.hypot(reach, player.z - enemy.z) <= 1.48) {
    damage(run, enemy, { vx: 0, vy: 0, blast: ++run.blast, rocket: true }, origin, enemy.hp);
    return;
  }

  const remaining = distance(enemy, target);
  if (remaining < .18) {
    enemy.chargeTarget = undefined;
    return;
  }
  const heading = Math.atan2(target.y - enemy.y, target.x - enemy.x);
  const speed = run.kamikazeAmbushes ? Math.min(8.7, (enemy.chargeSpeed ?? 3.7) + dt * 10) : tuning.speed;
  if (run.kamikazeAmbushes) enemy.chargeSpeed = speed;
  const step = Math.min(remaining, speed * dt);
  for (const turn of [0, .51, -.51, .93, -.93, 1.42, -1.42]) {
    const angle = heading + turn;
    const x = enemy.x + Math.cos(angle) * step, y = enemy.y + Math.sin(angle) * step;
    if (!enemyCanMove(run, x, y, .23)) continue;
    enemy.x = x;
    enemy.y = y;
    enemy.z = floorAt(level, x, y);
    enemy.facing = angle;
    enemy.gait += step * 2.3;
    enemy.charging = true;
    break;
  }
}

function approachGaragePlayer(run: Run, guest: Enemy, slot: number, dt: number) {
  const { player, level } = run;
  const radius = .72;
  const goal = { x: player.x + Math.cos(slot) * radius, y: player.y + Math.sin(slot) * radius };
  const floor = floorAt(level, guest.x, guest.y);
  const height = Math.min(cellAt(level, guest.x, guest.y)!.ceiling - .35, Math.max(floor + 1.45, player.z + 1.24));
  guest.z += (height - TOY_VISITOR_BODY.height - guest.z) * Math.min(1, dt * 13);
  guest.awake = true;
  guest.strike = Math.max(0, guest.strike - dt);
  guest.facing = Math.atan2(player.y - guest.y, player.x - guest.x);
  if (distance(guest, goal) < .05) return;

  const heading = Math.atan2(goal.y - guest.y, goal.x - guest.x);
  const reach = Math.min(dt * 6.8, distance(guest, goal));
  for (const turn of [0, .48, -.48, .92, -.92, 1.48, -1.48]) {
    const x = guest.x + Math.cos(heading + turn) * reach;
    const y = guest.y + Math.sin(heading + turn) * reach;
    if (!terrainFree(level, x, y, .18) || !openAt(level, { x, y, z: height })
      || nearbySolids(level, x, y, .19).some((solid) => solid.top > height - .24 && solid.bottom < height + .23)) continue;
    guest.x = x;
    guest.y = y;
    guest.gait += reach * 2.8;
    break;
  }
}

function strikeInGarage(run: Run) {
  const attack = run.garageRevenge;
  if (!attack || run.elapsed < attack.strikeAt) return;
  const guests = run.enemies.filter((guest) => guest.garageGuest !== undefined && guest.hp > 0);
  if (!guests.length) return;
  const { player } = run;
  const close = guests.filter((guest) => distance(guest, player) < 1.35);
  if (!close.length && run.elapsed < attack.startedAt + 1.55) return;
  const attacker = close.length ? close[attack.attacker % close.length]!
    : guests.reduce((a, b) => distance(a, player) <= distance(b, player) ? a : b);
  attacker.strike = .25;
  attack.attacker++;
  attack.strikeAt = run.elapsed + .30;
  player.hp = Math.max(0, player.hp - hostileDamage(run, 18));
  player.hurt = .58;
  run.events.push('impact', 'hurt');
}

function splitSnowman(run: Run, enemy: Enemy, falling = false) {
  const facing = Math.atan2(run.player.y - enemy.y, run.player.x - enemy.x);
  const survivors = SPLITTER_SECTIONS.filter(({ part }) => !enemy.lostSplitParts?.includes(part)).slice(0, enemy.hp);
  const from = { x: enemy.x, y: enemy.y, z: enemy.z };
  const positions: Vec[] = [];
  const angles = falling ? [Math.PI / 2, -Math.PI / 2, 0, Math.PI, .78, -.78, 2.36, -2.36]
    : [Math.PI / 2, -Math.PI / 2, 2.45, -2.45, Math.PI];
  if (falling || enemyCanMove(run, from.x, from.y, .26)) positions.push(from);
  for (const length of falling ? [.86, .64, .38] : [1.06]) {
    for (const spread of angles) {
      if (positions.length === survivors.length) break;
      const x = from.x + Math.cos(facing + spread) * length;
      const y = from.y + Math.sin(facing + spread) * length;
      const z = floorAt(run.level, x, y);
      if (!enemyCanMove(run, x, y, .26) || Math.abs(z - from.z) > .27
        || trace(run, { ...from, z: from.z + .56 }, { x, y, z: z + .56 })
        || positions.some((other) => distance(other, { x, y }) < Math.min(.62, length - .02))) continue;
      positions.push({ x, y, z });
    }
  }
  if (!falling && positions.length !== survivors.length) return;
  const parts = survivors.map(({ part: splitPart, size }, index) => {
    const point = positions[index] ?? from;
    return { ...enemy, home: point, kind: 'gunner' as const, size,
      hp: 1, maxHp: 1, shed: [], splitPart, splitAt: run.elapsed,
      splitMotion: { from, to: point, at: 0, falling }, post: undefined, windup: 0,
      stagger: 0, cooldown: falling ? .08 + index * .15 : (run.previewSplitter ? 1.05 : .39) + splitPart * .22,
      facing, awake: true, hat: null, hatOff: null,
      color: enemy.color };
  });
  Object.assign(enemy, parts[0]);
  run.enemies.push(...parts.slice(1));
}

function updateInfernalVisitor(run: Run, enemy: Enemy, dt: number) {
  const { player, level } = run;
  enemy.flash = Math.max(0, enemy.flash - dt);
  enemy.cooldown = Math.max(0, enemy.cooldown - dt);
  enemy.strike = Math.max(0, enemy.strike - dt);
  const reach = distance(enemy, player);
  if (reach > 21) return;
  const heading = Math.atan2(player.y - enemy.y, player.x - enemy.x);
  const target = { x: player.x, y: player.y, z: player.z + 1.17 };
  const origin = { x: enemy.x, y: enemy.y, z: enemy.z + TOY_VISITOR_BODY.height - .23 };
  const clear = !trace(run, origin, target, 'shot');
  if (clear) enemy.awake = true;
  if (!enemy.awake) return;
  enemy.facing = heading;
  if (enemy.windup > 0) {
    enemy.windup = Math.max(0, enemy.windup - dt);
    if (!enemy.windup && clear) {
      const advance = Math.min(1.05, reach * .35);
      const muzzle = { x: origin.x + Math.cos(heading) * advance, y: origin.y + Math.sin(heading) * advance, z: origin.z };
      if (trace(run, origin, muzzle, 'shot')) fireEnemyShotgun(run, enemy, origin, reach, 2);
      else fireEnemyShotgun(run, enemy, muzzle, reach - advance, 2);
    }
    return;
  }
  if (clear && reach < 10 && !enemy.cooldown) {
    enemy.windup = .27;
    enemy.cooldown = 1.05;
    return;
  }
  if (clear && reach < 4.3) return;
  for (const offset of [0, -.52, .52, -1.02, 1.02]) {
    const x = enemy.x + Math.cos(heading + offset) * dt * 5.4;
    const y = enemy.y + Math.sin(heading + offset) * dt * 5.4;
    if (!enemyCanMove(run, x, y, .36)) continue;
    enemy.x = x;
    enemy.y = y;
    enemy.gait += dt * 8.4;
    enemy.z = floorAt(level, x, y) + .27 + Math.sin(enemy.gait * 1.65) * .10;
    break;
  }
}

function updateEnemy(run: Run, e: Enemy, dt: number) {
  if (e.hp && e.splitMotion) {
    const split = e.splitMotion;
    split.at = Math.min(1, split.at + dt / .42);
    const glide = split.at * split.at * (3 - 2 * split.at);
    e.x = split.from.x + (split.to.x - split.from.x) * glide;
    e.y = split.from.y + (split.to.y - split.from.y) * glide;
    e.z = split.from.z + (split.to.z - split.from.z) * glide;
    if (split.at === 1) e.splitMotion = undefined;
    return;
  }
  if (e.hp && e.blastStunUntil !== undefined) {
    e.stagger = Math.max(0, e.blastStunUntil - run.elapsed);
    e.flash = Math.max(0, e.flash - dt);
    if (e.stagger) return;
    e.blastStunUntil = undefined;
  }
  if (!e.hp) return;
  if (e.iceShooter) {
    aimAtBridge(run, e, dt);
    return;
  }
  if (e.iceFallSpeed !== undefined || iceUnder(run, e)?.integrity === 0) {
    e.charging = false;
    if (e.kind === 'kamikaze') e.windup = 0;
    e.iceFallSpeed = (e.iceFallSpeed ?? 0) + GRAVITY * dt;
    e.z -= e.iceFallSpeed * dt;
    const stake = nearestPitStake(run.level, e);
    const tip = stake?.z ?? run.level.iceRink?.spikeTip;
    if (tip === undefined ? e.z < (run.level.iceRink?.embedded?.floor ?? 0) - 7.5 : e.z <= tip) {
      if (tip !== undefined) {
        e.z = tip;
        const seat = stake && { ...stake, z: stake.z - bodyHeight(e) * 1.04 };
        e.pitImpact = { at: run.elapsed, hp: e.hp, seat };
        startRinkLeak(run, seat ? { ...seat, z: seat.z + bodyHeight(e) * .45 } : e, Boolean(e.skater), Boolean(seat));
        run.events.push('impact');
      }
      e.hp = 0;
      e.shattered = true;
      e.shed.length = 0;
      e.downAt = run.elapsed;
      run.melted++;
      run.score += e.maxHp * 100;
    }
    return;
  }
  if (e.skater) {
    if (e.skatePair) {
      const { x, y, facing } = rinkSkatePose(e.skatePair, run.elapsed);
      if (enemyCanMove(run, x, y, .25)) {
        const reach = 4.65 * dt;
        const fraction = Math.min(1, reach / Math.max(distance(e, { x, y }), .001));
        const nextX = e.x + (x - e.x) * fraction, nextY = e.y + (y - e.y) * fraction;
        if (enemyCanMove(run, nextX, nextY, .25)) {
          e.x = nextX;
          e.y = nextY;
          e.facing = facing;
          e.gait += dt * 7.8;
        }
      }
      return;
    }
    const spin = e.dodgeSide * (run.elapsed * 1.28 + e.phase);
    const x = e.home.x + Math.cos(spin) * 2.65, y = e.home.y + Math.sin(spin) * 3.55;
    const dx = x - e.x, dy = y - e.y;
    const length = Math.hypot(dx, dy), travel = Math.min(1, dt * 5.3 / Math.max(length, .001));
    const nx = e.x + dx * travel, ny = e.y + dy * travel;
    if (enemyCanMove(run, nx, ny, .25)) {
      e.x = nx;
      e.y = ny;
      e.facing = Math.atan2(dy, dx);
      e.gait += dt * 8;
    }
    return;
  }
  if (e.first) return;
  if (e.visitor) {
    if (e.color === 'infernal') {
      updateInfernalVisitor(run, e, dt);
      return;
    }
    if (run.visitorReactions) e.flash = Math.max(0, e.flash - dt);
    if (e.garageGuest !== undefined && run.level.garage) {
      if (run.garageRevenge) {
        const slot = run.garageRevenge.heading + (e.garageGuest + .5) * 2 * Math.PI / 5;
        approachGaragePlayer(run, e, slot, dt);
        return;
      }
      const room = run.level.garage;
      const pose = garagePose(e.garageGuest, garageCycle(run.elapsed, run.garageEnteredAt));
      e.x = room.x + pose.x * room.direction;
      e.y = room.y - pose.y;
      e.z = room.z + pose.height - TOY_VISITOR_BODY.height;
      return;
    }
    if (distance(e, run.player) > 24) return;
    if (e.deskAdmin) {
      const direction = Math.atan2(run.player.y - e.y, run.player.x - e.x);
      const turn = direction - e.facing;
      e.facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 13);
      return;
    }
    if (run.level.busyVisitors) {
      moveBusyVisitor(run, e, dt);
      return;
    }
    const wave = run.elapsed * (e.visitor === 'shopper' ? .72 : 1.4) + e.phase;
    const floating = run.level.toyVisitors;
    const x = e.home.x + Math.sin(wave) * (e.visitor === 'shopper' ? .65 : .1);
    const y = e.home.y + Math.cos(wave) * (floating ? .56 : .31);
    if (enemyCanMove(run, x, y, floating ? TOY_VISITOR_BODY.radius : .23)) { e.x = x; e.y = y; }
    e.z = floorAt(run.level, e.x, e.y) + (floating ? .26 : .10) + (1 + Math.sin(wave * 2)) * .10;
    e.facing = Math.PI * .5 + Math.sin(wave) * .48;
    e.gait = wave;
    return;
  }
  e.flash = Math.max(0, e.flash - dt);
  e.strike = Math.max(0, e.strike - dt);
  const p = run.player, data = stats[e.kind], level = run.level;
  const floor = floorAt(level, e.x, e.y), c = cellAt(level, e.x, e.y)!;
  const roof = Number.isFinite(c.ceiling) ? c.ceiling : floor + 4.5;
  if (!e.roomAmbush && !encounterReady(run)) {
    if (e.kind === 'kamikaze') e.charging = false;
    return;
  }
  if (e.kind === 'kamikaze') {
    chargeKamikaze(run, e, dt);
    return;
  }
  if (e.splitter && e.splitPart === undefined) {
    e.stagger = Math.max(0, e.stagger - dt);
    const target = { x: p.x, y: p.y, z: p.z + 1.2 };
    if (distance(e, p) < 8.5 && !trace(run, { ...e, z: e.z + 1.08 }, target)) {
      e.splitAt ??= run.elapsed;
      if (run.elapsed - e.splitAt >= (run.previewSplitter ? 1.35 : .42)) splitSnowman(run, e);
      return;
    }
  }
  if (e.kind === 'heavy' && e.hp === 1) {
    e.stagger = Math.max(0, e.stagger - dt);
    climbHead(run, e, dt);
    return;
  }
  const d = distance(e, p), infernal = e.color === 'infernal';
  if (d > (infernal ? 34 : e.post ? 32 : 23)) return;
  const targetZ = e.kind === 'flyer' ? Math.min(roof - 1.68 * e.size, floor + 1.55 + Math.sin(run.elapsed * 4 + e.phase) * .40)
    : e.kind === 'crawler' ? Math.min(roof - 1.74 * e.size, floor + .93 + Math.sin(e.gait * .68 + e.phase) * .37) : floor;
  e.z += (targetZ - e.z) * Math.min(1, dt * 10);
  e.wing = run.elapsed * 12 + e.phase;
  if (!infernal && run.visitorReactions && e.prank && e.hp === e.maxHp && d > 2.4) {
    if (e.throwingAt || d < 10) throwAtVisitor(run, e, dt, false);
    return;
  }
  const sight = !trace(run, { x: e.x, y: e.y, z: e.z + Math.min(1.18 * e.size, bodyHeight(e) * .81) }, { x: p.x, y: p.y, z: p.z + 1.45 });
  if (!infernal && run.visitorReactions && e.kind !== 'gunner' && e.kind !== 'rocketeer' && e.kind !== 'rush'
    && (e.throwingAt || d < 19) && throwAtVisitor(run, e, dt, sight && d < 5)) return;
  const instantRocket = level.corridorVariety && e.kind === 'rocketeer';
  const range = e.post ? 23 : e.ambush ? 14 : data.range + 1.1;
  if (!e.awake && d < (infernal ? 29 : e.post ? 28 : instantRocket ? range : 15) && sight) {
    e.awake = true;
    if (instantRocket) e.cooldown = 0;
  }
  if (!e.awake || (e.post && !e.windup && !e.stagger && (e.cooldown > 0 || !sight))) {
    const radius = e.ambush ? .70 : e.post ? 1.32 : .80;
    const angle = run.elapsed * .87 + e.phase;
    const x = e.home.x + Math.cos(angle) * radius, y = e.home.y + Math.sin(angle) * radius;
    const length = Math.hypot(x - e.x, y - e.y);
    if (length > .04 && distance(e, p) > 1.45) {
      const f = Math.min(1, dt * (e.post ? 2.1 : 1.3) / length);
      const nx = e.x + (x - e.x) * f, ny = e.y + (y - e.y) * f;
      if (enemyCanMove(run, nx, ny, .23)) {
        e.facing = Math.atan2(ny - e.y, nx - e.x);
        e.x = nx; e.y = ny; e.gait += dt * 9.4;
      }
    }
  }
  if (!e.awake) return;
  e.stagger = Math.max(0, e.stagger - dt);
  const angle = Math.atan2(p.y - e.y, p.x - e.x);
  e.facing = angle;
  if (e.windup) {
    e.windup = Math.max(0, e.windup - dt);
    if (!e.windup && sight) {
      fireEnemyVolley(run, e, d);
    }
    return;
  }
  e.cooldown -= dt * (infernal ? 1.38 : 1);
  if (sight && d < range && e.cooldown <= 0 && !e.stagger) {
    if (instantRocket) fireEnemyVolley(run, e, d);
    else e.windup = e.kind === 'rocketeer' ? .57 : e.ambush ? .16 : e.kind === 'gunner' ? .32 : e.kind === 'heavy' ? .33 : .21;
    return;
  }
  if (e.post || e.stagger || d > 18 || (e.ambush && d > 2.4)) return;
  const near = e.kind === 'rocketeer' ? 5.8 : e.kind === 'rush' ? 2.5 : e.kind === 'gunner' ? 4.7 : 3.4;
  const far = Math.max(near + .35, data.range * .82);
  const retreat = d < near;
  const dodge = sight && !retreat && d <= far && run.elapsed < e.dodgeUntil;
  const speed = data.speed * (infernal ? 1.23 : 1) * (dodge ? .85 : retreat ? .90 : 1);
  if (sight && !retreat && d <= far && !dodge) return;
  const reach = speed * dt;
  if (e.kind === 'crawler' && e.side && !retreat && !dodge) {
    const wall = Math.floor(e.y) + (e.side > 0 ? 1 : 0);
    const y = wall - e.side * .36;
    const x = e.x + Math.sign(p.x - e.x) * reach;
    if (enemyCanMove(run, x, y, .20) && !cellAt(level, x, wall + .05 * e.side)) {
      e.x = x; e.y += (y - e.y) * Math.min(1, dt * 9); e.gait += dt * 12;
    } else { e.gait += dt * 3; }
    return;
  }
  const steer = e.kind === 'flyer' ? Math.sin(run.elapsed * 2.5 + e.phase) * .57 : 0;
  const heading = retreat ? angle + Math.PI : dodge ? angle + e.dodgeSide * 1.68 : angle;
  const separation = Math.min(d, near * .87);
  for (const offset of [steer, .64, -.64, 1.2, -1.2]) {
    const x = e.x + Math.cos(heading + offset) * reach, y = e.y + Math.sin(heading + offset) * reach;
    if (Math.hypot(x - p.x, y - p.y) + .001 < separation) continue;
    if (enemyCanMove(run, x, y, .23)) {
      e.x = x; e.y = y; e.gait += dt * (e.kind === 'rush' ? 25 : 15);
      break;
    }
  }
}

function verticalSpace(level: Level, x: number, y: number) {
  let floor = -Infinity, ceiling = Infinity;
  for (const dx of [-PLAYER_RADIUS, 0, PLAYER_RADIUS]) for (const dy of [-PLAYER_RADIUS, 0, PLAYER_RADIUS]) {
    const cell = cellAt(level, x + dx, y + dy);
    if (!cell) return null;
    floor = Math.max(floor, floorAt(level, x + dx, y + dy) + (cell.cover ?? 0));
    ceiling = Math.min(ceiling, cell.ceiling);
  }
  return { floor, ceiling };
}

function closedGateAt(run: Run, x: number, y: number, radius: number) {
  return run.level.gates.find((gate) => Math.abs(x - gate.x) < gate.w + radius
    && Math.abs(y - gate.y) < gate.d + radius && gateClosed(run, gate));
}

function enemyCanMove(run: Run, x: number, y: number, radius: number) {
  return cellAt(run.level, x, y)?.finish !== 'sludge' && iceUnder(run, { x, y })?.integrity !== 0
    && free(run.level, x, y, radius, run.breakables) && !closedGateAt(run, x, y, radius);
}

const overlapsPlatform = (platform: Solid, x: number, y: number) =>
  Math.abs(x - platform.x) < platform.w + PLAYER_RADIUS && Math.abs(y - platform.y) < platform.d + PLAYER_RADIUS;

function platformUnder(run: Run, x: number, y: number, z: number) {
  return run.platforms.find((platform) => Math.abs(platform.top - z) <= .028 && overlapsPlatform(platform, x, y));
}

function movePlatforms(run: Run) {
  const room = run.level.platformRoom;
  if (!room) return;
  const p = run.player;
  run.platforms = room.platforms.map((platform, i) => {
    const moved = platformAt(platform, run.elapsed), previous = run.platforms[i]!;
    if (p.grounded && Math.abs(p.z - previous.top) <= .028 && overlapsPlatform(previous, p.x, p.y)) {
      p.x += moved.x - previous.x;
      p.y += moved.y - previous.y;
      p.z = moved.top;
    }
    return moved;
  });
}

function activeSolids(run: Run, x: number, y: number, includePlatforms = true) {
  const solids = nearbySolids(run.level, x, y, PLAYER_RADIUS).filter((solid) =>
    solid.breakable === undefined || !run.breakables[solid.breakable]?.broken);
  if (includePlatforms) for (const platform of run.platforms) {
    if (overlapsPlatform(platform, x, y)) solids.push(platform);
  }
  const gate = closedGateAt(run, x, y, PLAYER_RADIUS);
  if (gate) solids.push(gate);
  return solids;
}

export function gateClosed(run: Run, gate: CombatGate) {
  return !run.releasedPreviewGates?.has(gate.id) && run.enemies.some((enemy) => enemy.guard === gate.id && enemy.hp > 0);
}

function guardSpots(gate: CombatGate, side: number) {
  const offsets = [0, -.77, .77, -1.32, 1.32].filter((x) => Math.abs(x) < gate.w - .14);
  return [2.4, 3.25, 1.45, 4.35].flatMap((dy) => offsets.map((dx) => ({ x: gate.x + dx, y: gate.y + side * dy })));
}

function placePreviewGateGuards(level: Level) {
  for (const gate of level.gates) {
    const guards = level.spawns.filter((spawn) => spawn.guard === gate.id);
    const available = (point: Point, guard?: Spawn) => free(level, point.x, point.y, .34)
      && !level.spawns.some((spawn) => spawn !== guard && distance(spawn, point) < .92);
    const spots = [...guardSpots(gate, 1), ...guardSpots(gate, -1)];
    for (const guard of guards) {
      if (available(guard, guard)) continue;
      const spot = spots.find((point) => available(point, guard));
      if (spot) Object.assign(guard, spot);
    }
    if (!guards.length) {
      const spot = spots.find((point) => available(point));
      if (spot) level.spawns.push({ ...spot, kind: 'gunner', guard: gate.id, post: true });
    }
  }
}

export function guardAtNearbyGate(run: Run) {
  if (!run.level.wallPassages) return;
  const p = run.player;
  const gate = run.level.gates.find((item) => Math.abs(item.x - p.x) <= item.w + 1.2 && Math.abs(item.y - p.y) < 4.5
    && p.z + BODY_HEIGHT > item.bottom && p.z < item.top && gateClosed(run, item));
  if (gate) return run.enemies.find(({ guard, hp }) => guard === gate.id && hp > 0);
}

function ensurePreviewGateApproach(run: Run) {
  if (!run.level.wallPassages) return;
  const { level, player: p } = run;
  for (const gate of level.gates) {
    const dy = p.y - gate.y;
    if (Math.abs(dy) > 4.5 || Math.abs(p.x - gate.x) > gate.w + .75 || p.z + BODY_HEIGHT <= gate.bottom
      || p.z >= gate.top || !gateClosed(run, gate)) continue;
    const side = Math.sign(dy) || 1;
    const guards = run.enemies.filter(({ hp, guard }) => hp > 0 && guard === gate.id);
    const playerCanReach = (enemy: Enemy) => (enemy.y - gate.y) * side > gate.d
      && free(level, enemy.x, enemy.y, .30, run.breakables) && Math.abs(enemy.z - p.z) < 1;
    if (guards.some(playerCanReach)) continue;
    const guard = guards[0]!;
    const origin = { x: p.x, y: p.y, z: p.z + 1.3 };
    const spot = guardSpots(gate, side).find((point) => {
      const z = floorAt(level, point.x, point.y);
      return distance(p, point) > 1.45 && Math.abs(z - p.z) < .65 && free(level, point.x, point.y, .34, run.breakables)
        && !run.enemies.some((enemy) => enemy.hp && enemy !== guard && distance(enemy, point) < .95)
        && !trace(run, origin, { ...point, z: z + 1.15 });
    });
    if (spot) {
      Object.assign(guard, { ...spot, z: floorAt(level, spot.x, spot.y), home: { ...spot }, awake: true, windup: 0, cooldown: .5 });
    } else if (Math.abs(dy) < .75 && Math.abs(p.x - gate.x) <= gate.w) {
      // A landing on the back of a gate must never lock the local route.
      (run.releasedPreviewGates ??= new Set()).add(gate.id);
      run.events.push('open');
    }
  }
}

function crossingStep(run: Run, x: number, y: number, room: ReturnType<typeof verticalSpace>) {
  const p = run.player;
  const justLeftSupport = p.vertical <= 0 && (run.platformStepUntil ?? 0) >= run.elapsed;
  if (!room || (!p.grounded && !justLeftSupport)) return;
  let support = room.floor;
  for (const platform of run.platforms) {
    if (platform.top <= p.z + PLATFORM_STEP_HEIGHT && overlapsPlatform(platform, x, y)) support = Math.max(support, platform.top);
  }
  if (Math.abs(support - p.z) <= PLATFORM_STEP_HEIGHT && support + BODY_HEIGHT <= room.ceiling) return support;
}

function solidBlocksBody(solid: Solid, feet: Vec) {
  return feet.z + BODY_HEIGHT > solid.bottom + .008 && feet.z < solid.top - .019
    && !(isDestructibleWall(solid) && solid.holes?.some((hole) => fitsWallHole(hole, feet, PLAYER_RADIUS, BODY_HEIGHT)));
}

function movePlayer(run: Run, x: number, y: number) {
  const { level, player: p } = run;
  const there = cellAt(level, x, y);
  if (!there) return false;
  const apartment = there.apartment === undefined ? undefined : level.wallPassages?.apartments.get(there.apartment);
  if (apartment?.layout === 'rotating') {
    const { center, forward } = apartment;
    const across = (x - center.x) * forward.y - (y - center.y) * forward.x;
    const previousAcross = (p.x - center.x) * forward.y - (p.y - center.y) * forward.x;
    if (Math.abs(across) > rotatingRoomRadius(apartment) - PLAYER_RADIUS && Math.abs(across) > Math.abs(previousAcross)) return false;
  }
  if (run.enemies.some((e) => {
    const radius = PLAYER_RADIUS + e.size * .45;
    const next = Math.hypot(x - e.x, y - e.y);
    return e.hp && next < radius && next < distance(p, e)
      && p.z + BODY_HEIGHT > e.z && p.z < e.z + bodyHeight(e);
  })) return false;
  const solids = activeSolids(run, x, y, !level.corridorVariety && (!run.mazeEncounters || p.grounded));
  const deck = level.arenas.find((arena) => arena.catwalk)?.catwalk;
  const onDeck = p.grounded && deck && Math.abs(p.z - deck.top) <= .32
    && Math.abs(x - deck.x) <= deck.w + PLAYER_RADIUS
    && Math.abs(y - deck.y) <= deck.d - PLAYER_RADIUS;
  const platform = p.grounded && platformUnder(run, x, y, p.z);
  const nearCrossing = level.platformStep && (there.finish === 'sludge' || cellAt(level, p.x, p.y)?.finish === 'sludge');
  const room = nearCrossing ? verticalSpace(level, x, y) : undefined;
  const supported = room ? crossingStep(run, x, y, room) : undefined;
  const ground = supported ?? (platform ? platform.top : onDeck ? deck.top : floorAt(level, x, y));
  const onTerrain = supported !== undefined || platform || onDeck || (p.grounded && Math.abs(p.z - ground) <= .32 && terrainFree(level, x, y));
  const feet = onTerrain ? ground : p.z;
  const body = { x, y, z: feet };
  if (!fitsTerrainBreach(level, body, PLAYER_RADIUS, BODY_HEIGHT)) return false;
  if (solids.some((solid) => solidBlocksBody(solid, body))) return false;
  if (onTerrain) {
    p.x = x;
    p.y = y;
    p.z = ground;
    if (supported !== undefined) {
      p.grounded = true;
      p.vertical = 0;
      run.platformStepUntil = undefined;
    }
    return true;
  }
  const space = room === undefined ? verticalSpace(level, x, y) : room;
  if (!space || p.z + .026 < space.floor || p.z + BODY_HEIGHT > space.ceiling) return false;
  p.x = x;
  p.y = y;
  if (p.grounded && p.z > ground + .32 && !solids.some(({ top }) => Math.abs(top - p.z) < .028)) {
    p.grounded = false;
    p.vertical = 0;
    if (level.platformStep && there.finish === 'sludge') run.platformStepUntil = run.elapsed + .10;
  }
  return true;
}

function accelerateInAir(p: Run['player'], wishX: number, wishY: number, dt: number) {
  const wishSpeed = Math.hypot(wishX, wishY);
  if (!wishSpeed) return;
  const dx = wishX / wishSpeed, dy = wishY / wishSpeed;
  // Limit speed along the input direction so turning and strafing can add to forward momentum.
  const available = wishSpeed - (p.vx * dx + p.vy * dy);
  const acceleration = Math.max(0, Math.min(available, wishSpeed * AIR_ACCELERATION * dt));
  p.vx += dx * acceleration;
  p.vy += dy * acceleration;
  limitAirSpeed(p);
}

function limitAirSpeed(p: Run['player']) {
  const airSpeed = Math.hypot(p.vx, p.vy);
  if (airSpeed > AIR_SPEED_LIMIT) {
    p.vx *= AIR_SPEED_LIMIT / airSpeed;
    p.vy *= AIR_SPEED_LIMIT / airSpeed;
  }
}

function startJump(p: Run['player'], pressed: boolean, autoHop?: true) {
  if (pressed && (autoHop || !p.jumpHeld) && p.grounded) {
    p.grounded = false;
    p.vertical = JUMP_SPEED;
  }
  p.jumpHeld = pressed;
}

function moveVertically(run: Run, dt: number, jump: boolean) {
  const { level, player: p } = run;
  if (!run.rocketJump) startJump(p, jump);
  if (p.grounded) {
    p.eyeZ += (p.z - p.eyeZ) * Math.min(1, dt * 15);
    return;
  }
  const room = verticalSpace(level, p.x, p.y);
  let floor = Math.max(room?.floor ?? -Infinity, floorAt(level, p.x, p.y));
  let roof = (room?.ceiling ?? Infinity) - BODY_HEIGHT;
  for (const { bottom, top } of activeSolids(run, p.x, p.y, !level.corridorVariety)) {
    if (top <= p.z + .026) floor = Math.max(floor, top);
    if (bottom >= p.z + BODY_HEIGHT - .020) roof = Math.min(roof, bottom - BODY_HEIGHT);
  }
  if (level.corridorVariety) for (const platform of run.platforms) {
    if (platform.top <= p.z + .026 && overlapsPlatform(platform, p.x, p.y)) floor = Math.max(floor, platform.top);
  }
  p.vertical -= GRAVITY * dt;
  const next = p.z + p.vertical * dt;
  const body = { x: p.x, y: p.y, z: Math.max(floor, Math.min(next, roof)) };
  if (level.wallBreaches && (!fitsTerrainBreach(level, body, PLAYER_RADIUS, BODY_HEIGHT)
    || activeSolids(run, p.x, p.y, false).some((solid) => isDestructibleWall(solid) && solidBlocksBody(solid, body)))) {
    p.grounded = p.vertical < 0;
    p.vertical = 0;
  } else if (p.vertical < 0 && next <= floor) {
    p.z = floor;
    p.vertical = 0;
    p.grounded = true;
  } else if (next > roof) {
    p.z = roof;
    p.vertical = Math.min(p.vertical, 0);
  } else {
    p.z = next;
  }
  p.eyeZ += (p.z - p.eyeZ) * Math.min(1, dt * 26);
}

export function step(run: Run, dt: number, input: Controls) {
  if (run.status !== 'playing') return;
  if (run.cardInspection) {
    run.cardInspection.remaining -= dt;
    if (run.cardInspection.remaining <= 0) run.cardInspection = null;
    return;
  }
  run.elapsed += dt;
  if (run.rocketBursts.length) run.rocketBursts = run.rocketBursts.filter(({ born }) => run.elapsed - born < ROCKET_BURST_TIME);
  movePlatforms(run);
  if (run.rinkSpikes && run.level.iceRink) updateRinkHazards(run, dt, run.level.iceRink.pitFloor);
  const p = run.player, level = run.level;
  if (run.garageRevenge) {
    if (run.enemies.some((guest) => guest.garageGuest !== undefined && guest.hp > 0)) {
      input = { ...input, forward: 0, strafe: 0, jump: false, fire: false, weaponAction: undefined, switchWeapon: false, melee: false };
      p.vx = p.vy = 0;
    } else {
      run.garageRevenge = undefined;
    }
  }
  p.a += input.turn * dt * 2.65;
  p.hurt = Math.max(0, p.hurt - dt * 2.2);
  p.heal = Math.max(0, p.heal - dt * 2.2);
  p.kick = Math.max(0, p.kick - dt * 4);
  run.firing = Math.max(0, run.firing - dt);
  run.grenadeCooldown = Math.max(0, run.grenadeCooldown - dt);
  if (run.machineGun) tickMachineGun(run, run.machineGun, dt);
  run.meleeCooldown = Math.max(0, run.meleeCooldown - dt);
  if (run.rocketJump) {
    run.rocketCooldown = Math.max(0, run.rocketCooldown - dt);
    if (!run.weaponSlots && input.switchWeapon && (run.spareWeapon || !input.intro) && canSwitchWeapon(run)) {
      run.rocketSelected = !run.rocketSelected;
    }
  }
  if (level.fitted) {
    if (!input.fire) run.inspectFireHeld = false;
    else if (run.inspect > 0 && !run.interruptInspect) run.inspectFireHeld = true;
  }
  run.inspect = Math.max(0, run.inspect - dt);
  run.dry = Math.max(0, run.dry - dt);
  if (run.reload) {
    const previous = LOAD_TIME - run.reload;
    run.reload = Math.max(0, run.reload - dt);
    const progress = LOAD_TIME - run.reload;
    if (previous < RELOAD_FEED && progress >= RELOAD_FEED) run.events.push('feed');
    if (previous < RELOAD_CLOSE && progress >= RELOAD_CLOSE) run.events.push('close');
  }
  const standingIn = cellAt(level, p.x, p.y);
  const wetFloor = level.wading && p.z <= floorAt(level, p.x, p.y) + .04
    && (standingIn?.river === 'slime' || standingIn?.finish === 'sludge' || standingIn?.river === 'water');
  const standingTile = passageTile(p), height = p.z - floorAt(level, p.x, p.y);
  const inLavaRiver = level.lavaRiverTiles?.has(standingTile) && height <= .39;
  const inFire = !run.harmlessFlames && level.fireTiles?.has(standingTile) && height < 1.08;
  if ((inLavaRiver || inFire) && run.elapsed >= run.riverHurtAt) {
    p.hp = Math.max(0, p.hp - hostileDamage(run, inLavaRiver ? 10 : 7));
    p.hurt = .39;
    run.riverHurtAt = run.elapsed + (inLavaRiver ? .43 : .36);
    run.events.push('hurt');
  }
  const inRiver = p.grounded && (level.wading ? wetFloor : standingIn?.river === 'water');
  if (!level.infernal && inRiver && run.elapsed >= run.riverHurtAt) {
    p.hp = Math.max(0, p.hp - 2);
    p.hurt = Math.max(.25, p.hurt);
    run.riverHurtAt = run.elapsed + .95;
    run.events.push('hurt');
  }
  const length = Math.hypot(input.forward, input.strafe);
  const speed = (input.sprint ? RUN : WALK) * (inRiver ? .6 : 1) / Math.max(1, length);
  const facingX = Math.cos(p.a), facingY = Math.sin(p.a);
  const wantX = (facingX * input.forward - facingY * input.strafe) * speed;
  const wantY = (facingY * input.forward + facingX * input.strafe) * speed;
  const secretRink = standingIn?.apartment !== undefined && level.wallPassages?.apartments.get(standingIn.apartment)?.layout === 'rink';
  const blend = 1 - Math.exp(-dt * (inRiver ? 3.7 : secretRink && p.grounded ? 1.9 : length ? 8.0 : 7.2));
  const previousSpeed = Math.hypot(p.vx, p.vy);
  if (run.rocketJump && !inRiver) startJump(p, input.jump, true);
  if (run.elapsed < run.knockbackUntil) {
    // Movement input resumes after the impulse has had time to move the player.
    const drag = Math.exp(-dt * 2.4);
    p.vx *= drag;
    p.vy *= drag;
  } else if (run.rocketJump && !p.grounded) {
    accelerateInAir(p, wantX, wantY, dt);
  } else {
    p.vx += (wantX - p.vx) * blend;
    p.vy += (wantY - p.vy) * blend;
  }
  const x = p.x + p.vx * dt;
  const y = p.y + p.vy * dt;
  if (!level.wading && p.grounded && standingIn?.river !== 'slime') {
    const channel = level.slimeCrossings.find(({ from, to, halfWidth }) =>
      Math.abs(p.y - from.y) <= halfWidth + .5 && Math.min(Math.abs(p.x - from.x), Math.abs(p.x - to.x)) < 1.2);
    if (channel) {
      const bank = Math.abs(p.x - channel.from.x) < Math.abs(p.x - channel.to.x) ? channel.from : channel.to;
      run.slimeReturn = { bank, channel };
    }
  }
  const platformRoom = level.platformRoom;
  if (run.rocketJump ? inRiver : run.mazeEncounters && platformRoom && (standingIn?.finish === 'sludge'
    || distance(p, platformRoom.entry) < 2.5 || distance(p, platformRoom.exit) < 2.5)) startJump(p, input.jump, run.rocketJump);
  const previous = { x: p.x, y: p.y };
  if (!movePlayer(run, x, p.y)) p.vx = 0;
  if (!movePlayer(run, p.x, y)) p.vy = 0;
  const portalReady = !level.wallPassages?.separatePortalExits || !run.passageTravel
    || run.elapsed - run.passageTravel.at >= .35;
  if (level.wallPassages && portalReady) {
    const exit = walkThroughPassage(level, previous, p, run.reliablePortalLanding);
    if (exit && 'realmGate' in exit) {
      if (crossRealm(run, exit.realmGate)) return;
    } else if (exit) {
      const { x, y, z, a, tone } = exit;
      Object.assign(p, { x, y, z, a, eyeZ: z, vx: 0, vy: 0, vertical: 0, grounded: true,
        pitch: p.pitch * .4, lean: 0, strafe: 0, bob: 0 });
      run.knockbackUntil = 0;
      run.passageTravel = { at: run.elapsed, tone, arrival: exit };
      run.routeDirty = true;
      run.events.push('passage');
    }
  }
  ensurePreviewGateApproach(run);
  const velocity = Math.hypot(p.vx, p.vy);
  p.moving = Math.min(1, velocity / speed);
  const side = (p.vy * facingX - p.vx * facingY) / RUN;
  const pitch = Math.max(-1, Math.min(1, (velocity - previousSpeed) / (dt * 88)));
  p.strafe += (side - p.strafe) * Math.min(1, dt * 9);
  p.lean += (pitch - p.lean) * Math.min(1, dt * 6);
  p.bob += dt * (.61 * velocity + 3.5) * p.moving;
  moveVertically(run, dt, input.jump);
  const stake = nearestPitStake(level, p);
  const rink = level.iceRink;
  const tip = stake?.z ?? rink?.spikeTip;
  const overPit = rink && (!rink.embedded || cellAt(level, p.x, p.y)?.floor === rink.pitFloor);
  if (overPit && (tip === undefined ? p.z < (rink.embedded?.floor ?? 0) - 7.5 : p.z <= tip)) {
    if (tip !== undefined && p.hp) {
      if (stake) {
        Object.assign(p, { x: stake.x, y: stake.y, z: tip - 1.03, eyeZ: tip - 1.03, pitch: -.72 });
      } else p.z = tip;
      startRinkLeak(run, p, false, Boolean(stake));
      run.events.push('hurt');
    }
    p.hp = 0;
  }
  if (run.rinkSpikes && level.iceRink && p.hp && run.elapsed >= run.spikeHurtUntil && activeSpikesAt(run, p)) {
    run.spikeHurtUntil = run.elapsed + .78;
    p.hp = Math.max(0, p.hp - 14);
    p.hurt = .55;
    startRinkLeak(run, p, false);
    run.events.push('hurt');
  }
  if (level.platformRoom && p.grounded) {
    const floor = floorAt(level, p.x, p.y);
    if (cellAt(level, p.x, p.y)?.finish === 'sludge') {
      if (p.z <= floor + .04) {
        const escapeAt = level.wading ? (run.sludgeEscapeAt ??= run.elapsed + .55) : run.elapsed;
        if (run.elapsed >= escapeAt) {
          const bank = run.platformReturn ?? level.platformRoom.entry;
          const z = floorAt(level, bank.x, bank.y);
          Object.assign(p, { ...bank, z, eyeZ: z, vx: 0, vy: 0, vertical: 0 });
          run.knockbackUntil = 0;
          run.sludgeEscapeAt = undefined;
          if (!level.wading && !level.infernal) {
            p.hp = Math.max(0, p.hp - 12);
            p.hurt = .64;
            run.events.push('hurt');
          }
        }
      }
    } else if (Math.abs(p.z - floor) <= .04) {
      run.sludgeEscapeAt = undefined;
      for (const bank of [level.platformRoom.entry, level.platformRoom.exit]) {
        if (distance(p, bank) < 3.6) run.platformReturn = bank;
      }
    }
  }
  if (!level.wading && p.grounded && cellAt(level, p.x, p.y)?.river === 'slime') {
    const crossing = level.slimeCrossings.find(({ from, to, halfWidth }) =>
      p.x >= Math.min(from.x, to.x) && p.x <= Math.max(from.x, to.x)
      && Math.abs(p.y - from.y) <= halfWidth + .5);
    if (crossing) {
      const nearest = distance(p, crossing.from) < distance(p, crossing.to) ? crossing.from : crossing.to;
      const bank = run.slimeReturn?.channel === crossing ? run.slimeReturn.bank : nearest;
      const z = floorAt(level, bank.x, bank.y);
      Object.assign(p, { ...bank, z, eyeZ: z, vx: 0, vy: 0, vertical: 0, hp: Math.max(0, p.hp - (level.infernal ? 0 : 9)), hurt: level.infernal ? p.hurt : .5 });
      run.knockbackUntil = 0;
      run.events.push('hurt');
    }
  }
  if (level.secretGarden && !run.gardenFound && cellAt(level, p.x, p.y)?.secret) run.gardenFound = true;
  const card = run.cards.find((item) => cardAvailable(run, item) && distance(p, item) < 1.12
    && Math.abs(p.z + .84 - item.z) < .92 && p.hp
    && !trace(run, { x: p.x, y: p.y, z: p.z + 1.25 }, item, run.reachableSecrets ? 'reach' : 'sight'));
  if (card && !input.intro) {
    card.taken = true;
    run.collectedCards?.add(card.id);
    run.cardInspection = { id: card.id, remaining: CARD_INSPECT_TIME };
    p.vx = 0; p.vy = 0;
    run.events.push('pickup');
    return;
  }

  if (!run.missionRead && p.y <= level.start.y - 10) {
    run.missionRead = true;
    run.subtitleUntil = run.elapsed + 4.7;
  }
  const canTakeGun = !input.intro || (input.intro === 'gun' && run.heals[0]?.taken);
  if (canTakeGun && !run.armed && distance(p, level.gun) < 1.66) {
    run.armed = true; run.inspect = INSPECT_TIME;
    if (level.fitted) run.inspectFireHeld = input.fire;
    if (run.interruptInspect) run.ammo = Math.max(1, run.ammo);
    run.events.push('gun');
  }
  const spare = run.spareWeapon;
  if (spare && !spare.taken && distance(p, level.gun) < 1.4) {
    const z = floorAt(level, level.gun.x, level.gun.y);
    if (Math.abs(p.z - z) < 1.1 && !trace(run, { x: p.x, y: p.y, z: p.z + 1.25 }, { ...level.gun, z: z + 1 }, 'reach')) {
      spare.taken = true;
      if (spare.kind === 'shotgun') run.ammo = Math.max(run.ammo, run.generousAmmo ? 12 : PACK);
      else if (run.weaponSlots && Number.isFinite(run.rocketAmmo)) {
        const cap = run.generousAmmo ? SUPPLIED_ROCKET_CAP : ROCKET_CAP;
        run.rocketAmmo = Math.min(cap, run.rocketAmmo + (run.generousAmmo ? SUPPLIED_ROCKET_START : ROCKET_PACK));
      }
      run.events.push('gun');
    }
  }
  const canTakeSecretWeapon = (weapon: Vec & { taken?: true }) => !weapon.taken
    && cellAt(level, p.x, p.y)?.apartment === cellAt(level, weapon.x, weapon.y)?.apartment
    && distance(p, weapon) < 1.14 && Math.abs(p.z + .86 - weapon.z) < .75
    && !trace(run, { x: p.x, y: p.y, z: p.eyeZ + EYE }, weapon);
  const launcher = run.secretLauncher;
  if (launcher && canTakeSecretWeapon(launcher)) {
    launcher.taken = true;
    run.bombLauncherOwned = true;
    run.grenadeSelected = true;
    run.rocketSelected = false;
    run.grenadeAmmo = 12;
    if (run.machineGun) run.machineGun.selected = false;
    run.events.push('gun');
  }
  const machineGunPickup = run.machineGunPickup;
  if (machineGunPickup && !run.machineGun && canTakeSecretWeapon(machineGunPickup)) {
    machineGunPickup.taken = true;
    run.machineGun = { selected: true, ammo: MACHINE_GUN_MAGAZINE, reserve: MACHINE_GUN_MAGAZINE * 2, cooldown: 0, reload: 0 };
    run.grenadeSelected = run.rocketSelected = false;
    run.events.push('gun');
  }
  for (const [i, pack] of run.packs.entries()) {
    if (!run.armed || pack.taken || distance(p, pack) >= (i === 0 ? 1.66 : 1.25)) continue;
    const floor = floorAt(level, pack.x, pack.y);
    if (Math.abs(floor - p.z) > 1.1 || (run.sparseSupplies && trace(run, { ...p, z: p.z + 1.25 }, { ...pack, z: floor + .8 }, 'reach'))) continue;
    if (pack.weapon === 'grenade') {
      if (!run.bombLauncherOwned || run.grenadeAmmo >= GRENADE_CAP) continue;
      run.grenadeAmmo = Math.min(GRENADE_CAP, run.grenadeAmmo + (run.rebalanced ? BALANCED_AMMO_PACK.grenade : GRENADE_PACK));
    } else if (pack.weapon === 'rocket') {
      const cap = run.generousAmmo ? SUPPLIED_ROCKET_CAP : ROCKET_CAP;
      if (run.rocketAmmo >= cap) continue;
      const amount = run.rebalanced ? BALANCED_AMMO_PACK.rocket : run.generousAmmo ? SUPPLIED_ROCKET_PACK : ROCKET_PACK;
      run.rocketAmmo = Math.min(cap, run.rocketAmmo + amount);
    } else if (run.weaponSlots) {
      const cap = run.generousAmmo ? SUPPLIED_SHOTGUN_CAP : SHOTGUN_CAP;
      if (run.ammo >= cap) continue;
      const amount = run.rebalanced ? BALANCED_AMMO_PACK.shotgun : run.generousAmmo ? SUPPLIED_SHOTGUN_PACK : SHOTGUN_PACK;
      run.ammo = Math.min(cap, run.ammo + amount);
    } else {
      run.ammo = Math.min(CAP, run.ammo + (i === 0 && run.interruptInspect ? PACK - 1 : PACK));
    }
    pack.taken = true;
    run.events.push('pickup');
    if (i === 0) {
      run.encountersAt = run.elapsed + FIRST_ENCOUNTER_DELAY;
    }
  }
  for (const s of run.heals) {
    if (input.intro === 'controls') continue;
    if (s.taken || distance(p, s.cup) >= (run.cocoaSeen ? 1.46 : 2.18) || Math.abs(floorAt(level, s.x, s.y) - p.z) > 1.1) continue;
    if (trace(run, { x: p.x, y: p.y, z: p.z + 1.28 }, { ...s.cup, z: s.cup.z + .20 })) continue;
    run.cocoaSeen = true;
    if (distance(p, s.cup) >= 1.46) continue;
    if (p.hp === 100 && !(input.intro === 'cocoa' && s === run.heals[0])) continue;
    s.taken = true;
    p.hp = Math.min(100, p.hp + 24);
    p.heal = .36;
    run.events.push('heal');
  }
  if (run.weaponSlots) selectSlottedWeapon(run, input.weaponAction);
  else if (run.weaponLoadout && input.melee && !run.meleeCooldown) meleeKick(run, facingX, facingY);
  if (run.inspect && run.interruptInspect && input.fire && !run.rocketSelected && !run.inspectFireHeld && run.ammo > 0) run.inspect = 0;
  if (run.machineGun?.selected) {
    const weapon = run.machineGun;
    if (input.fire && !weapon.cooldown && !weapon.reload && weapon.ammo > 0) shootMachineGun(run, weapon);
  } else if (run.grenadeSelected) {
    if (input.fire && !run.grenadeCooldown && run.grenadeAmmo > 0) shootGrenade(run);
  } else if (run.rocketSelected) {
    if (input.fire && !run.rocketCooldown) {
      if (!run.weaponSlots || run.rocketAmmo > 0) shootRocket(run);
      else if (!run.dry) {
        run.dry = .35;
        run.events.push('empty');
      }
    }
  } else if (run.armed && !run.inspect && !run.reload && !run.firing) {
    if (run.needsReload && run.ammo > 0) {
      run.needsReload = false;
      run.reload = LOAD_TIME;
      run.events.push('open');
    } else if (input.fire && !run.inspectFireHeld && run.ammo > 0) {
      shoot(run);
    } else if (input.fire && !run.inspectFireHeld && run.packs[0]!.taken && !run.dry) {
      run.dry = .35;
      run.events.push('empty');
    }
  }

  if (level.garage?.guests && nearGarage(level.garage, p)) run.garageEnteredAt ??= run.elapsed;
  for (const e of run.enemies) {
    updateEnemy(run, e, dt);
    if (!run.rinkSpikes || !level.iceRink || !e.hp || run.elapsed < (e.spikeHurtUntil ?? 0) || !activeSpikesAt(run, e)) continue;
    e.spikeHurtUntil = run.elapsed + .78;
    startRinkLeak(run, e, Boolean(e.skater));
    damage(run, e, { blast: ++run.blast, vx: 0, vy: 0, spike: true }, { x: e.x, y: e.y, z: e.z + .28 });
    if (e.skater && !e.hp) {
      scatter(run, { x: e.x, y: e.y, z: e.z + .55 }, 'goo-chunk', 9, 1.12, VISITOR_GOO, 0, 0, 1.2);
    }
  }
  strikeInGarage(run);
  let pelletWall: { hit: SurfaceHit; shot: Shot } | undefined;
  run.shots = run.shots.filter((s) => {
    s.life -= dt;
    if (s.bridgeTile !== undefined) {
      if (s.life <= 0) {
        hitIce(run, s.bridgeTile, 2, s.blast);
        return false;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      return true;
    }
    if (s.life <= 0) {
      if (s.rocket && s.owner) explodeRocket(run, s, s);
      return false;
    }
    if (s.rocket && run.rocketImpact) {
      const r = run.random;
      exhaust(run, s, -.045 * s.vx + (r() - .5) * 2, -.045 * s.vy + (r() - .5) * 2,
        .6 - .025 * s.vz, .24 + r() * .21, .53 + r() * .42, r() > .40 ? 0x8c8580 : 0x56535a);
      run.particles.push({ x: s.x, y: s.y, z: s.z, vx: -.17 * s.vx, vy: -.17 * s.vy, vz: -.17 * s.vz,
        life: .14, max: .14, kind: 'rocket-spark', size: .042, color: 0xff8e3b, spin: s.life * 7 });
    } else if (s.rocket) {
      run.particles.push({ x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: .6,
        life: .24, max: .24, size: .24, kind: 'steam', spin: s.life * 8, color: ROCKET_COLOR });
    } else if (s.steaming) {
      const size = .11 + run.random() * .08;
      run.particles.push({ x: s.x, y: s.y, z: s.z, vx: s.vx * .011, vy: s.vy * .011, vz: .68,
        life: .24, max: .24, size, kind: 'steam', spin: s.life * 8, color: 0xfff0d4 });
    }
    const b = { x: s.x + s.vx * dt, y: s.y + s.vy * dt, z: s.z + s.vz * dt };
    const wall = trace(run, s, b, 'shot');
    const collision = wall ? wall.t : 1;
    const samples = Math.max(1, Math.ceil(Math.hypot(b.x - s.x, b.y - s.y, b.z - s.z) * 12));
    for (let i = 1; i <= samples; i++) {
      if (i / samples > collision) break;
      const q = lerp(s, b, i / samples);
      const prop = targetProp(run, q, s);
      if (prop?.kind === 'barrel') {
        shatter(run, prop, q, s);
        return false;
      }
      if (s.hostile) {
        if (s.rocket) {
          const ally = run.enemies.find((e) => e !== s.owner && e.hp > 0 && hitsSnowman(e, q, level.fitted, level.toyVisitors, level.busyVisitors));
          if (ally || (distance(p, q) < .43 && q.z > p.z + .08 && q.z < p.z + 1.77)) {
            explodeRocket(run, s, q, ally);
            return false;
          }
        }
        if (prop?.kind === 'tank') {
          scatter(run, q, 'powder', 3, .15);
          return false;
        }
        if (prop) shatter(run, prop, q, s);
        if (s.visitorTarget) {
          const toy = s.visitorTarget;
          if (!toy.hp || !hitsSnowman(toy, q, level.fitted, level.toyVisitors, level.busyVisitors)) continue;
          upsetVisitor(run, toy);
          scatter(run, q, 'powder', 12, .32);
          run.events.push('impact');
          return false;
        }
        if (distance(p, q) < .43 && q.z > p.z + .08 && q.z < p.z + 1.77) {
          p.hp = Math.max(0, p.hp - hostileDamage(run, s.damage ?? 9)); p.hurt = .43;
          scatter(run, q, 'powder', 5, .21);
          run.events.push('hurt');
          return false;
        }
      } else {
        if (prop) {
          const tankAlreadyHit = run.mazeEncounters && prop.kind === 'tank'
            && run.breakables.some(({ rupture }) => rupture?.blast === s.blast);
          if (!prop.broken && !tankAlreadyHit) shatter(run, prop, q, s);
          if (s.rocket) explodeRocket(run, s, q);
          return false;
        }
        const hit = run.enemies.find((e) => e.hp > 0 && hitsSnowman(e, q, level.fitted, level.toyVisitors, level.busyVisitors));
        if (hit) {
          if (s.rocket) explodeRocket(run, s, q, hit);
          else damage(run, hit, s, q);
          return false;
        }
      }
    }
    if (wall) {
      const covered = s.rocket && level.wallBreaches ? shieldedEnemies(run, rocketOrigin(wall.p, wall.normal)) : undefined;
      if (!s.rocket && (!s.machineGun || run.machineGunWallChips) && !s.hostile && run.masonryChips && !level.infernal
        && (wall.wall || (wall.terrain && wall.normal.z === 0)) && run.lastShotgunWall !== s.blast) {
        if (!pelletWall || pelletWall.hit.t > wall.t) pelletWall = { hit: wall, shot: s };
        return false;
      }
      const damaged = damageSurface(run, wall, s);
      if (s.rocket) {
        explodeRocket(run, s, wall.p, undefined, wall.normal, damaged, covered);
        return false;
      }
      if (damaged) return false;
      const ice = cellAt(level, wall.p.x, wall.p.y)?.iceTile;
      if (!s.hostile && wall.normal.z > 0 && ice !== undefined) hitIce(run, ice, run.iceBreakOnHit ? 2 : 1, s.blast);
      const invisible = cellAt(level, wall.p.x, wall.p.y)?.sector === 'street' && wall.normal.z === 0 && wall.p.z > 1.05;
      if (s.hostile) {
        if (!invisible) paint(run, wall.p, wall.normal, .34 + run.random() * .22, s.color);
        scatter(run, wall.p, 'powder', 3, .15);
      } else if (s.blast % 2 === 0 || run.random() < .5) {
        scatter(run, wall.p, 'cheese', 3, .23, s.color);
      }
      return false;
    }
    Object.assign(s, b);
    if (s.hostile && !s.damage) s.vz -= dt * 8.6;
    return true;
  });

  if (pelletWall) damageSurface(run, pelletWall.hit, pelletWall.shot);
  if (run.grenades.length) updateGrenades(run, dt);
  for (const enemy of run.enemies) {
    if (enemy.hp && enemy.splitPart === undefined && enemy.lostSplitParts?.some((part) => part < 2)) {
      splitSnowman(run, enemy, true);
    }
  }
  if (run.routeDirty) {
    refreshRinkRoute(level);
    run.routeDirty = false;
  }
  if (run.rocketImpact && run.particles.length > MAX_PARTICLES) {
    run.particles.splice(0, run.particles.length - MAX_PARTICLES);
  }
  const drops: Particle[] = [];
  for (const e of run.enemies) for (const part of e.shed) {
    if (part.wet || run.elapsed - part.born < sectionMotion[part.part].roll) continue;
    const pose = sectionPose(level, e, part, run.elapsed);
    collectMeltwater(run, { x: pose.x, y: pose.y, z: pose.floor }, e.size * sectionMotion[part.part].radius * 2.9, part.facing);
    part.wet = true;
  }
  run.particles = run.particles.filter((part) => {
    part.life -= dt;
    if (part.life <= 0) return false;
    if (part.rest) return part.landedAt === undefined || run.elapsed < part.landedAt + 1.36;
    const next = { x: part.x + part.vx * dt, y: part.y + part.vy * dt, z: part.z + part.vz * dt };
    const hit = trace(run, part, next);
    const gooChunk = part.kind === 'goo-chunk';
    if (!hit) {
      if ((part.kind === 'chunk' || gooChunk) && run.elapsed >= (part.dripAt ?? 0)) {
        part.dripAt = run.elapsed + (gooChunk ? .14 : .072);
        drops.push({ x: part.x, y: part.y, z: part.z, vx: part.vx * .39, vy: part.vy * .39,
          vz: Math.min(-.5, part.vz * .37), life: 1.35, max: 1.35, size: Math.max(.035, part.size * .26),
          kind: gooChunk ? 'goo' : 'water', spin: part.spin, color: gooChunk ? VISITOR_GOO : 0x8fdef6 });
      }
      Object.assign(part, next);
      part.vz -= dt * (part.kind === 'steam' ? -1 : part.kind === 'rocket-smoke' ? -.7
        : part.kind === 'snow-smoke' ? -.16 : part.kind === 'powder' ? 2 : 12);
      return true;
    }
    const { p: spot, normal } = hit;
    if (part.kind === 'goo') {
      paint(run, spot, normal, Math.min(.86, part.size * 5), part.color);
      return false;
    }
    if (part.kind === 'powder' || part.kind === 'cheese' || part.kind === 'steam' || part.kind === 'snow-smoke'
      || part.kind === 'rocket-smoke' || part.kind === 'rocket-spark'
      || (cellAt(level, spot.x, spot.y)?.sector === 'street' && normal.z === 0 && spot.z > 1.05)) return false;
    if (part.kind === 'chunk' || (part.kind === 'water' && part.color !== VISITOR_GOO)) {
      wetMark(run, spot, normal, Math.min(.84, part.size * 2.5), Math.atan2(-part.vy, part.vx));
    }
    if (part.kind === 'water') {
      if (part.color === VISITOR_GOO) paint(run, spot, normal, Math.min(.54, part.size * 2), part.color);
      return false;
    }
    if (gooChunk) paint(run, spot, normal, Math.min(1.12, part.size * 5), VISITOR_GOO);
    else if (part.kind !== 'shard' && part.kind !== 'rocket-fragment' && part.kind !== 'ice-slab' && (part.kind === 'snow' || normal.z !== 1)) paint(run, spot, normal,
      part.kind === 'chunk' ? part.size * 3.6 : part.size * (3.4 + run.random() * 4.1), part.color, true);
    if (part.kind === 'snow') return false;
    if (normal.z === 1 && Math.abs(part.vz) < 2.4) {
      Object.assign(part, { x: spot.x, y: spot.y, z: spot.z + part.size * .33, rest: true });
      if (part.kind === 'chunk') {
        part.landedAt = run.elapsed;
        collectMeltwater(run, spot, part.size * 3.55, part.spin);
      } else if (gooChunk) part.landedAt = run.elapsed;
      return true;
    }
    const dot = part.vx * normal.x + part.vy * normal.y + part.vz * normal.z;
    part.vx = (part.vx - 1.53 * dot * normal.x) * .68;
    part.vy = (part.vy - 1.53 * dot * normal.y) * .68;
    part.vz = (part.vz - 1.53 * dot * normal.z) * .76 - dt * 10;
    Object.assign(part, lerp(spot, { x: spot.x + normal.x, y: spot.y + normal.y, z: spot.z + normal.z }, .025));
    return true;
  });
  run.particles.push(...drops.slice(0, Math.max(0, MAX_PARTICLES - run.particles.length)));
  run.decals = run.decals.filter((decal) => {
    if (!decal.thaw) return true;
    const age = run.elapsed - decal.born;
    if (!decal.wet && age > .68) {
      const z = decal.normal.z ? decal.z : Math.max(floorAt(level, decal.x, decal.y) + .075, decal.z - decal.size * .19);
      wetMark(run, { x: decal.x, y: decal.y, z }, decal.normal, decal.size * .72, decal.angle);
      decal.wet = true;
    }
    return age < 2.35;
  });
  if (!p.hp) { run.status = 'lost'; run.events.push('lose'); }
  else if (distance(p, level.goal) < 1.43 && (level.wallPassages || !level.gates.some((gate) => gateClosed(run, gate)))) {
    run.status = 'won'; run.score += 500 + p.hp * 2; run.events.push('win');
  }
}
