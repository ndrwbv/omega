import { rng, type Vec } from './level';

type Edge = { across: number; height: number; offset: number };
type Course = { left: number; right: number; bottom: number; top: number; edges: Edge[] };
type Corner = { across: number; height: number };
export type WallHole = { axis: 'x' | 'y'; center: Vec; outline: Corner[]; courses: Course[] };

export const WALL_HOLE_RADIUS = 1.51;
const STEP_CLEARANCE = .18;
const COURSE_HEIGHT = .24;
const COURSE_WIDTH = .44;

export function makeWallHole(axis: WallHole['axis'], impact: Vec, width = WALL_HOLE_RADIUS, blast = 0, scale = 1): WallHole {
  const across = axis === 'x' ? impact.y : impact.x;
  const center = { ...impact };
  const random = rng(Math.imul(Math.round(across * 64), 0x45d9f3b)
    ^ Math.imul(Math.round(impact.z * 64), 0x27d4eb2d) ^ Math.imul(blast, 0x9e3779b9));
  const shape = Math.floor(random() * 4);
  const tilt = (random() - .5) * .68;
  const leftNotch = Math.floor(random() * 12), rightNotch = Math.floor(random() * 12);
  const firstRow = Math.floor((impact.z - 1.46 * scale) / COURSE_HEIGHT);
  const rows = Math.max(2, Math.round(12 * scale));
  const courses: Course[] = [];
  for (let i = 0; i < rows; i++) {
    const row = firstRow + i;
    const bottom = row * COURSE_HEIGHT, top = (row + 1) * COURSE_HEIGHT;
    const stagger = (row % 2) * COURSE_WIDTH * .5;
    const joint = (value: number) => stagger + Math.round((value - stagger) / (COURSE_WIDTH * .5)) * COURSE_WIDTH * .5;
    const height = (i - (rows - 1) / 2) / (rows / 2);
    const arch = Math.sqrt(1 - height * height);
    const reach = shape === 0 ? 1 - Math.abs(height) * .53
      : shape === 1 ? Math.min(1, .53 + (1 - Math.abs(height)) * .82)
      : shape === 2 ? Math.min(1, arch * 1.16) : .59 + .41 * Math.cos(height * Math.PI / 2);
    const shift = tilt * height;
    const jag = (.16 + random() * .15) * scale;
    const core = Math.min(.52, width * .75);
    const left = Math.min(across - core, joint(across + shift - width * reach - (i === leftNotch ? jag : 0)));
    const right = Math.max(across + core, joint(across + shift + width * reach + (i === rightNotch ? jag : 0)));
    courses.push({ left, right, bottom, top, edges: [
      { across: 1, height: 0, offset: -left },
      { across: -1, height: 0, offset: right },
      { across: 0, height: 1, offset: -bottom },
      { across: 0, height: -1, offset: top },
    ] });
  }
  const outline = [
    ...courses.flatMap(({ right, bottom, top }) => [{ across: right, height: bottom }, { across: right, height: top }]),
    ...[...courses].reverse().flatMap(({ left, bottom, top }) => [{ across: left, height: top }, { across: left, height: bottom }]),
  ].filter((p, i, points) => i === 0 || points[i - 1]!.across !== p.across || points[i - 1]!.height !== p.height);
  return { axis, center, outline, courses };
}

export function wallHoleEdge(hole: Pick<WallHole, 'axis'>, edge: Edge, point: Vec) {
  return edge.across * (hole.axis === 'x' ? point.y : point.x) + edge.height * point.z + edge.offset;
}

export function inWallHole(hole: WallHole, point: Vec) {
  const across = hole.axis === 'x' ? point.y : point.x;
  return hole.courses.some(({ left, right, bottom, top }) =>
    point.z >= bottom && point.z <= top && across >= left && across <= right);
}

export function fitsWallHole(hole: WallHole, point: Vec, radius: number, height: number) {
  const across = hole.axis === 'x' ? point.y : point.x;
  const bottom = point.z + STEP_CLEARANCE, top = point.z + height;
  return bottom >= hole.courses[0]!.bottom && top <= hole.courses.at(-1)!.top
    && hole.courses.every((row) => row.top <= bottom || row.bottom >= top || (row.left <= across - radius && row.right >= across + radius));
}
