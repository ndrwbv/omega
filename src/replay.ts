import { newRun, step, WEAPON_ACTIONS, type Controls, type OmegaRules, type Run, type Status } from './simulation';

import { OMEGA_TICKS_PER_SECOND } from './copy';

export const OMEGA_TICK_SECONDS = 1 / OMEGA_TICKS_PER_SECOND;
export const OMEGA_MAX_TICKS = 108_000;
export const OMEGA_BYTES_PER_TICK = 6;
const BYTES_PER_LOG = OMEGA_MAX_TICKS * OMEGA_BYTES_PER_TICK;
export const OMEGA_MAX_REPLAY_LENGTH = BYTES_PER_LOG / 3 * 4;

const TAU = 2 * Math.PI;
const YAW_UNITS = 0x10000;
const MAX_PITCH = 1.23;
const PITCH_UNITS = 0x7fff;
const ENCODE_BLOCK = 8192;
const REPLAY_BATCH = 512;
const ROCKET_SWITCH = 1 << 13;
const MELEE_KICK = 1 << 14;
const INTRO_STAGES = ['controls', 'cocoa', 'gun', undefined] as const;

export type OmegaReplayInput = Controls & { yaw: number; pitch: number };
export type OmegaReplayConfig = OmegaRules & { seed: number; level: number; ownedCards: readonly number[]; fitted?: true; toyVisitors?: true; busyVisitors?: true; shopPassages?: true; wading?: true };
export type OmegaReplayResult = { ticks: number; status: Status; points: number; melted: number; cards: number[]; infernal?: true };

export class OmegaReplayError extends Error {
  override name = 'OmegaReplayError';
}

export function decodeOmegaReplay(replay: string): Uint8Array {
  if (replay.length > OMEGA_MAX_REPLAY_LENGTH || replay.length % 8 !== 0) {
    throw new OmegaReplayError('Invalid replay size');
  }
  let binary: string;
  try {
    binary = atob(replay);
  } catch {
    throw new OmegaReplayError('Invalid replay encoding');
  }
  if (binary.length % OMEGA_BYTES_PER_TICK !== 0 || btoa(binary) !== replay) {
    throw new OmegaReplayError('Invalid replay encoding');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// A tick records actions and aim, never simulated positions or outcomes.
// The little-endian layout is flags, unsigned yaw, and signed pitch (16 bits each).
function writeTick(view: DataView, offset: number, input: OmegaReplayInput, weaponSlots?: true) {
  const { forward, strafe, turn, fire, jump, sprint, intro, yaw, pitch, weaponAction, switchWeapon, melee } = input;
  const stage = INTRO_STAGES.indexOf(intro);
  const action = weaponAction === undefined ? 0 : WEAPON_ACTIONS.indexOf(weaponAction) + 1;
  if ((weaponSlots && (switchWeapon || melee || (weaponAction !== undefined && action === 0)))
    || (!weaponSlots && weaponAction !== undefined)) throw new OmegaReplayError('Invalid weapon action');
  if (!Number.isInteger(forward) || Math.abs(forward) > 2 || !Number.isInteger(strafe) || Math.abs(strafe) > 2
    || !Number.isInteger(turn) || Math.abs(turn) > 1 || stage < 0 || !Number.isFinite(yaw) || Math.abs(pitch) > MAX_PITCH
    || !Number.isFinite(pitch)) {
    throw new OmegaReplayError('Invalid replay input');
  }
  const flags = (forward + 2) | ((strafe + 2) << 3) | ((turn + 1) << 6)
    | (Number(fire) << 8) | (Number(jump) << 9) | (Number(sprint) << 10) | (stage << 11)
    | (weaponSlots ? action << 13 : (switchWeapon ? ROCKET_SWITCH : 0) | (melee ? MELEE_KICK : 0));
  const wrappedYaw = ((yaw + Math.PI) % TAU + TAU) % TAU;
  view.setUint16(offset, flags, true);
  view.setUint16(offset + 2, Math.round(wrappedYaw / TAU * YAW_UNITS) % YAW_UNITS, true);
  view.setInt16(offset + 4, Math.round(pitch / MAX_PITCH * PITCH_UNITS), true);
}

function applyTick(run: Run, view: DataView, offset: number, previousStage: number): number {
  const flags = view.getUint16(offset, true);
  const forward = (flags & 0b111) - 2;
  const strafe = ((flags >> 3) & 0b111) - 2;
  const turn = ((flags >> 6) & 0b11) - 1;
  const stage = (flags >> 11) & 0b11;
  const pitch = view.getInt16(offset + 4, true);
  const action = flags >> 13;
  // Older attempts use two independent bits for toggle and melee. New attempts use a slot command.
  const switchWeapon = !run.weaponSlots && Boolean(flags & ROCKET_SWITCH);
  const melee = !run.weaponSlots && Boolean(flags & MELEE_KICK);
  const invalidAction = run.weaponSlots ? action > WEAPON_ACTIONS.length
    : action > 3 || (switchWeapon && !run.rocketJump) || (melee && !run.weaponLoadout);
  if (invalidAction || forward > 2 || strafe > 2 || turn > 1 || stage < previousStage || pitch < -PITCH_UNITS) {
    throw new OmegaReplayError('Invalid replay tick');
  }
  run.player.a = view.getUint16(offset + 2, true) / YAW_UNITS * TAU - Math.PI;
  run.player.pitch = pitch / PITCH_UNITS * MAX_PITCH;
  step(run, OMEGA_TICK_SECONDS, {
    forward, strafe, turn,
    fire: Boolean(flags & (1 << 8)), jump: Boolean(flags & (1 << 9)), sprint: Boolean(flags & (1 << 10)),
    intro: INTRO_STAGES[stage], switchWeapon, melee, weaponAction: run.weaponSlots ? WEAPON_ACTIONS[action - 1] : undefined,
  });
  return stage;
}

export class OmegaRecorder {
  private readonly bytes = new Uint8Array(BYTES_PER_LOG);
  private readonly view = new DataView(this.bytes.buffer);
  private ticks = 0;
  private introStage = 0;

  get length() { return this.ticks; }

  step(run: Run, input: OmegaReplayInput): boolean {
    if (this.ticks >= OMEGA_MAX_TICKS || run.status !== 'playing') return false;
    const offset = this.ticks * OMEGA_BYTES_PER_TICK;
    writeTick(this.view, offset, input, run.weaponSlots);
    this.introStage = applyTick(run, this.view, offset, this.introStage);
    this.ticks++;
    return true;
  }

  encode(): string {
    const chunks: string[] = [];
    const end = this.ticks * OMEGA_BYTES_PER_TICK;
    for (let offset = 0; offset < end; offset += ENCODE_BLOCK) {
      chunks.push(String.fromCharCode(...this.bytes.subarray(offset, Math.min(end, offset + ENCODE_BLOCK))));
    }
    return btoa(chunks.join(''));
  }
}

export async function replayOmega(config: OmegaReplayConfig, replay: string): Promise<OmegaReplayResult> {
  const bytes = decodeOmegaReplay(replay);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const run = newRun(config.seed, config.level, config.ownedCards, config.fitted, config.toyVisitors, config.busyVisitors, config.shopPassages, config.wading, config);
  const ticks = bytes.byteLength / OMEGA_BYTES_PER_TICK;
  let introStage = 0;
  for (let tick = 0; tick < ticks; tick++) {
    if (run.status !== 'playing') throw new OmegaReplayError('Replay continued after the game ended');
    introStage = applyTick(run, view, tick * OMEGA_BYTES_PER_TICK, introStage);
    run.events.length = 0;
    if ((tick + 1) % REPLAY_BATCH === 0 && tick + 1 < ticks) {
      await new Promise<void>((resume) => setTimeout(resume, 0));
    }
  }
  const status = run.status === 'playing' && ticks === OMEGA_MAX_TICKS ? 'lost' : run.status;
  const cards = new Set(run.realms?.collected);
  for (const card of run.cards) if (card.taken) cards.add(card.id);
  return { ticks, status, points: run.score, melted: run.melted, cards: [...cards],
    ...(run.level.infernal ? { infernal: true as const } : {}) };
}
