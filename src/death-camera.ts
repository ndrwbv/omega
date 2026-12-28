import { EYE, isDestructibleWall, nearbySolids, openAt, type Vec } from './level';
import { gateClosed, type Run } from './simulation';
import { inWallHole } from './wall-hole';

const STEP = 1 / 120;
const CLEARANCE = .13;
const GRAVITY = 19;
export const DEATH_CAMERA_SECONDS = 1.24;
export type DeathCameraPose = Vec & { yaw: number; pitch: number; roll: number };

function cameraClear(run: Run, point: Vec) {
  const { level } = run;
  for (const [x, y, z] of [[0, 0, 0], [-CLEARANCE, 0, 0], [CLEARANCE, 0, 0],
    [0, -CLEARANCE, 0], [0, CLEARANCE, 0], [0, 0, -CLEARANCE], [0, 0, CLEARANCE]] as const) {
    if (!openAt(level, { x: point.x + x, y: point.y + y, z: point.z + z })) return false;
  }
  const solids = nearbySolids(level, point.x, point.y, CLEARANCE);
  solids.push(...run.platforms, ...level.gates.filter((gate) => gateClosed(run, gate)));
  const deck = level.arenas.find(({ catwalk }) => catwalk)?.catwalk;
  if (deck) solids.push(deck);
  return !solids.some((solid) => Math.abs(point.x - solid.x) < solid.w + CLEARANCE
    && Math.abs(point.y - solid.y) < solid.d + CLEARANCE
    && point.z + CLEARANCE > solid.bottom && point.z - CLEARANCE < solid.top
    && (solid.breakable === undefined || !run.breakables[solid.breakable]?.broken)
    && !(isDestructibleWall(solid) && solid.holes?.some((hole) => inWallHole(hole, { ...point, z: point.z - CLEARANCE })
      && inWallHole(hole, { ...point, z: point.z + CLEARANCE }))));
}

export function makeDeathCamera(run: Run, reduced = false) {
  const p = run.player;
  const blast = run.fatalBlast;
  const pose: DeathCameraPose = { x: p.x, y: p.y, z: p.eyeZ + EYE, yaw: -(p.a + Math.PI / 2), pitch: p.pitch, roll: 0 };
  const drag = blast ? 2.4 : 7;
  const scale = reduced ? 0 : blast ? 1 : .24;
  let vx = p.vx * scale, vy = p.vy * scale;
  let vz = p.grounded ? 0 : Math.min(7.5, p.vertical) * (reduced ? .12 : 1);
  let age = 0, bounces = 0;
  let settled = false;
  const side = blast ? p.vy * Math.cos(p.a) - p.vx * Math.sin(p.a) : p.strafe;

  return (elapsed: number): DeathCameraPose => {
    const until = Math.min(elapsed, DEATH_CAMERA_SECONDS);
    while (age + STEP <= until && !settled) {
      age += STEP;
      vx *= Math.exp(-STEP * drag);
      vy *= Math.exp(-STEP * drag);
      const x = pose.x + vx * STEP, y = pose.y + vy * STEP;
      if (cameraClear(run, { ...pose, x })) pose.x = x;
      else vx = 0;
      if (cameraClear(run, { ...pose, y })) pose.y = y;
      else vy = 0;
      vz -= STEP * GRAVITY;
      const z = pose.z + vz * STEP;
      if (cameraClear(run, { ...pose, z })) {
        pose.z = z;
      } else if (vz > 0) {
        vz = 0;
      } else {
        // Settle at the vertical contact before the shorter rebound.
        let safe = pose.z, blocked = z;
        for (let i = 0; i < 6; i++) {
          const height = (safe + blocked) / 2;
          if (cameraClear(run, { ...pose, z: height })) safe = height;
          else blocked = height;
        }
        pose.z = safe;
        if (bounces >= 2 || vz > -1.1) settled = true;
        else {
          vz *= reduced ? -.10 : -.29;
          vx *= .47;
          vy *= .47;
          bounces++;
        }
      }
    }
    const turn = Math.min(1, until / (blast ? .64 : .43));
    const fall = turn * turn * (3 - 2 * turn);
    pose.pitch = p.pitch * (1 - fall) - fall * .085;
    pose.roll = (side < -.08 ? -1 : 1) * (reduced ? .15 : 1.28) * fall;
    return pose;
  };
}
