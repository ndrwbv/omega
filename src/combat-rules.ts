import { rng, type IceLayout } from './level';
import type { OmegaRules } from './simulation';

export const OMEGA_LOCAL_RULES = {
  expandedShops: true, interruptInspect: true, visitorReactions: true, variedRoutes: true, headBursts: true,
  furnishedRooms: true, mazeEncounters: true, wideServerAisles: true, coatroomDoorway: true, garageGuests: true,
  startingLoadout: true, enclosedShops: true, linearOpening: true, progressiveRoutes: true, reachableSecrets: true,
} as const;

export const OMEGA_COMBAT_RULES = {
  rocketJump: true, weaponLoadout: 'random', rocketImpact: true, rocketKnockback: true, weaponSlots: true,
  iceBreakOnHit: true, rinkSpikes: true, pitSpikes: true, indoorIce: true, iceArenaDetails: true, mixedCombat: true, kamikazeEnemies: true,
  kamikazeAmbushes: true, variedRocketAim: true, featuredRooms: true, garageRetaliation: true, rinkArena: true, iceRooms: true, corridorVariety: true, platformStep: true,
} as const;

export const OMEGA_INFERNAL_RULES = {
  destructibleWalls: true, infernalPassages: true, infernalPortalChance: .10, ordinaryPortalChance: .40,
  randomizedEncounters: true, reliablePortalLanding: true, grenadeContact: true,
} as const;

export const OMEGA_BREACH_RULES = {
  infernalPortalChance: .015, ordinaryPortalChance: .20, harmlessFlames: true,
  reliableRooms: true, generousAmmo: true, breakableTelevisions: true, machineGunWallChips: true, shallowWallDamage: true, startingPanels: false, singleRoomReward: true,
} as const;

export const OMEGA_PORTAL_FREQUENCY_RULES = { ordinaryPortalChance: .35 } as const;

export const OMEGA_PORTAL_PLACEMENT_RULES = { rollPortalsBeforeRooms: true, separatePortalExits: true } as const;

export const OMEGA_BALANCE_RULES = { rebalanced: true, ordinaryPortalChance: .40 } as const;

export const OMEGA_SUPPLY_RULES = { ...OMEGA_BALANCE_RULES, sparseSupplies: true, infernalPortalChance: .50 } as const;

export const OMEGA_RULES = {
  ...OMEGA_LOCAL_RULES,
  ...OMEGA_COMBAT_RULES,
  ...OMEGA_INFERNAL_RULES,
  ...OMEGA_BREACH_RULES,
  ...OMEGA_PORTAL_PLACEMENT_RULES,
  ...OMEGA_SUPPLY_RULES,
  televisionRooms: true,
  routeBalance: true,
  localWallPortals: true,
  variedPortalDestinations: true,
  secretMachineGun: true,
  rinkKamikazes: true,
} as const;

export function omegaIceLayout(seed: number, number: number, rules: OmegaRules): IceLayout | undefined {
  if (rules.rinkPreview || rules.classicRinkPreview) return 'rink';
  if (rules.bridgePreview) return 'bridge';
  if (rules.standardPreview || !rules.weaponSlots || number < 5) return;
  const variety = rng(seed ^ Math.imul(number, 0x6da913))();
  if (variety < (rules.featuredRooms ? .31 : .23)) return 'rink';
  if (rules.pitSpikes && variety < (rules.iceRooms ? .62 : rules.featuredRooms ? .54 : .38)) return 'bridge';
}

export function nextOmegaSeed(seed: number, number: number, previous?: { layout?: IceLayout }) {
  if (!previous || number < 5) return seed;
  const random = rng(seed ^ 0x681078);
  while (omegaIceLayout(seed, number, OMEGA_COMBAT_RULES) === previous.layout) {
    seed = Math.floor(random() * 0x80000000);
  }
  return seed;
}
