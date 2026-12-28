import * as T from 'three';
import type { Point, Vec, WallImpact } from './level';
import { wallHoleEdge, type WallHole } from './wall-hole';

type Vertex = { point: Vec; values: number[][] };

type Course = WallHole['courses'][number];
type Span = Pick<Course, 'left' | 'right'>;
type CourseRow = Pick<Course, 'bottom' | 'top'> & { spans: Span[] };
const coursesCache = new WeakMap<readonly WallHole[], {
  count: number; axes: Map<WallHole['axis'], CourseRow[]>; cuts: { axis: WallHole['axis']; course: Course }[];
}>();

function unionOfCourses(holes: readonly WallHole[]) {
  const cached = coursesCache.get(holes);
  if (cached?.count === holes.length) return cached;
  const rowsByAxis = new Map<WallHole['axis'], Map<number, CourseRow>>();
  for (const { axis, courses } of holes) {
    let rows = rowsByAxis.get(axis);
    if (!rows) rowsByAxis.set(axis, rows = new Map());
    for (const { left, right, bottom, top } of courses) {
      let row = rows.get(bottom);
      if (!row) rows.set(bottom, row = { bottom, top, spans: [] });
      row.spans.push({ left, right });
    }
  }
  const axes = new Map<WallHole['axis'], CourseRow[]>();
  const cuts: { axis: WallHole['axis']; course: Course }[] = [];
  for (const [axis, rows] of rowsByAxis) {
    const ordered = [...rows.values()].sort((a, b) => a.bottom - b.bottom);
    axes.set(axis, ordered);
    for (const row of ordered) {
      const merged: Span[] = [];
      for (const span of row.spans.sort((a, b) => a.left - b.left)) {
        const previous = merged.at(-1);
        if (previous && span.left <= previous.right + 1e-8) previous.right = Math.max(previous.right, span.right);
        else merged.push(span);
      }
      row.spans = merged;
      for (const { left, right } of merged) cuts.push({ axis, course: {
        left, right, bottom: row.bottom, top: row.top, edges: [
          { across: 1, height: 0, offset: -left },
          { across: -1, height: 0, offset: right },
          { across: 0, height: 1, offset: -row.bottom },
          { across: 0, height: -1, offset: row.top },
        ],
      } });
    }
  }
  const result = { count: holes.length, axes, cuts };
  coursesCache.set(holes, result);
  return result;
}

function exposedSpans(left: number, right: number, occluded: readonly Span[]) {
  const spans: Span[] = [];
  let start = left;
  for (const span of occluded) {
    if (span.right <= start) continue;
    if (span.left >= right) break;
    if (span.left > start) spans.push({ left: start, right: span.left });
    start = Math.max(start, span.right);
    if (start >= right) break;
  }
  if (start < right) spans.push({ left: start, right });
  return spans;
}


function mix(a: Vertex, b: Vertex, t: number): Vertex {
  return {
    point: { x: T.MathUtils.lerp(a.point.x, b.point.x, t), y: T.MathUtils.lerp(a.point.y, b.point.y, t),
      z: T.MathUtils.lerp(a.point.z, b.point.z, t) },
    values: a.values.map((attribute, i) => attribute.map((value, j) => T.MathUtils.lerp(value, b.values[i]![j]!, t))),
  };
}

function subtractCourse(polygon: Vertex[], hole: Pick<WallHole, 'axis'>, course: Course) {
  const across = hole.axis === 'x' ? 'y' : 'x';
  if (polygon.every(({ point }) => point.z <= course.bottom) || polygon.every(({ point }) => point.z >= course.top)
    || polygon.every(({ point }) => point[across] <= course.left) || polygon.every(({ point }) => point[across] >= course.right)) return [polygon];
  const kept: Vertex[][] = [];
  let remainder = polygon;
  for (const edge of course.edges) {
    if (remainder.length < 3) break;
    const inside: Vertex[] = [], outside: Vertex[] = [];
    for (let i = 0; i < remainder.length; i++) {
      const a = remainder[i]!, b = remainder[(i + 1) % remainder.length]!;
      const da = wallHoleEdge(hole, edge, a.point), db = wallHoleEdge(hole, edge, b.point);
      (da >= 0 ? inside : outside).push(a);
      if ((da >= 0) !== (db >= 0)) {
        const crossing = mix(a, b, da / (da - db));
        inside.push(crossing);
        outside.push(crossing);
      }
    }
    if (outside.length >= 3) kept.push(outside);
    remainder = inside;
  }
  return remainder.length >= 3 ? kept : [polygon];
}

export function holesAtWallFace(source: T.BufferGeometry, indices: readonly number[], holes: readonly WallHole[], tile: Point) {
  const position = source.attributes.position!;
  return holes.filter((hole) => {
    const component = hole.axis === 'x' ? 0 : 2;
    return [-.5, .5].some((side) =>
      indices.every((index) => Math.abs(position.getComponent(index, component) - tile[hole.axis] - side) < .20));
  });
}

export function clipWallGeometry(source: T.BufferGeometry, matrix: T.Matrix4, holes: readonly WallHole[], indices?: number[]) {
  const attributes = Object.entries(source.attributes);
  const output = attributes.map(() => [] as number[]);
  const point = new T.Vector3(), position = source.attributes.position!;
  const index = source.getIndex();
  const count = indices?.length ?? index?.count ?? position.count;
  const read = (offset: number): Vertex => {
    const i = indices?.[offset] ?? index?.getX(offset) ?? offset;
    point.fromBufferAttribute(position, i).applyMatrix4(matrix);
    return { point: { x: point.x, y: point.z, z: point.y },
      values: attributes.map(([, attr]) => Array.from({ length: attr.itemSize }, (_, j) => attr.getComponent(i, j))) };
  };
  const write = (vertex: Vertex) => vertex.values.forEach((value, i) => output[i]!.push(...value));
  const { cuts } = unionOfCourses(holes);
  for (let i = 0; i < count; i += 3) {
    let polygons = [[read(i), read(i + 1), read(i + 2)]];
    for (const cut of cuts) {
      polygons = polygons.flatMap((polygon) => subtractCourse(polygon, cut, cut.course));
      if (!polygons.length) break;
    }
    for (const polygon of polygons) for (let j = 1; j + 1 < polygon.length; j++) {
      write(polygon[0]!);
      write(polygon[j]!);
      write(polygon[j + 1]!);
    }
  }
  const geometry = new T.BufferGeometry();
  attributes.forEach(([name, attr], i) => geometry.setAttribute(name, new T.Float32BufferAttribute(output[i]!, attr.itemSize)));
  return geometry;
}

export function wallScarGeometry(impact: WallImpact) {
  const { hole, normal, bottom, top } = impact;
  const plane = hole.center[hole.axis] + normal[hole.axis] * .0035;
  const positions: number[] = [], colors: number[] = [];
  function band(left: number, right: number, low: number, high: number, color: readonly [number, number, number]) {
    for (const [across, height] of [[left, low], [right, low], [right, high], [left, low], [right, high], [left, high]] as const) {
      positions.push(hole.axis === 'x' ? plane : across, height, hole.axis === 'x' ? across : plane);
      colors.push(...color);
    }
  }
  for (const [i, course] of hole.courses.entries()) {
    const low = Math.max(course.bottom, bottom + .01), high = Math.min(course.top, top - .01);
    if (high - low < .011) continue;
    const edge = Math.min(.035, (high - low) / 3);
    const shade = .77 + i % 3 * .08;
    band(course.left, course.right, low, low + edge, [.53 * shade, .30 * shade, .19 * shade]);
    band(course.left, course.right, low + edge, high - edge, [.27 * shade, .14 * shade, .093 * shade]);
    band(course.left, course.right, high - edge, high, [.47 * shade, .24 * shade, .15 * shade]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return geometry;
}

export type WallBounds = { x: number; y: number; w: number; d: number; bottom: number; top: number };

export function wallHoleRim(wall: WallBounds, holes: readonly WallHole[]) {
  const positions: number[] = [], colors: number[] = [];
  for (const [axis, rows] of unionOfCourses(holes).axes) {
    const sidePositions: number[] = [], sideColors: number[] = [];
    const across = axis === 'x' ? wall.y : wall.x;
    const width = axis === 'x' ? wall.d : wall.w;
    const depth = axis === 'x' ? wall.x : wall.y;
    const halfDepth = axis === 'x' ? wall.w : wall.d;
    const bands = halfDepth >= .4 ? [-1, -.31, .31, 1] : [-1, 1];
    let edgeIndex = 0;
    function edge(start: number, low: number, end: number, high: number) {
      let from = 0, to = 1;
      for (const [a, b] of [
        [start - across + width, end - across + width],
        [across + width - start, across + width - end],
        [low - wall.bottom, high - wall.bottom],
        [wall.top - low, wall.top - high],
      ] as const) {
        if (a < 0 && b < 0) return;
        if (a < 0) from = Math.max(from, a / (a - b));
        else if (b < 0) to = Math.min(to, a / (a - b));
      }
      if (from >= to) return;
      for (let i = 0; i < bands.length - 1; i++) {
        const f = depth + bands[i]! * halfDepth, b = depth + bands[i + 1]! * halfDepth;
        const shade = .64 + (edgeIndex % 5) * .056 + (i % 2 ? -.06 : .04);
        for (const [t, d] of [[from, f], [to, f], [to, b], [from, f], [to, b], [from, b]] as const) {
          const u = T.MathUtils.lerp(start, end, t), h = T.MathUtils.lerp(low, high, t);
          sidePositions.push(axis === 'x' ? d : u, h, axis === 'x' ? u : d);
          sideColors.push(shade, shade, shade);
        }
      }
      edgeIndex++;
    }
    for (const [i, row] of rows.entries()) {
      const previous = rows[i - 1], next = rows[i + 1];
      const below = previous && Math.abs(previous.top - row.bottom) < 1e-8 ? previous.spans : [];
      const above = next && Math.abs(next.bottom - row.top) < 1e-8 ? next.spans : [];
      for (const { left, right } of row.spans) {
        edge(left, row.bottom, left, row.top);
        edge(right, row.bottom, right, row.top);
        for (const span of exposedSpans(left, right, below)) edge(span.left, row.bottom, span.right, row.bottom);
        for (const span of exposedSpans(left, right, above)) edge(span.left, row.top, span.right, row.top);
      }
    }
    const otherAxes = holes.filter((hole) => hole.axis !== axis);
    if (!otherAxes.length) {
      positions.push(...sidePositions);
      colors.push(...sideColors);
      continue;
    }
    const original = new T.BufferGeometry();
    original.setAttribute('position', new T.Float32BufferAttribute(sidePositions, 3));
    original.setAttribute('color', new T.Float32BufferAttribute(sideColors, 3));
    const clipped = clipWallGeometry(original, new T.Matrix4(), otherAxes);
    positions.push(...clipped.attributes.position!.array);
    colors.push(...clipped.attributes.color!.array);
    clipped.dispose();
    original.dispose();
  }
  const rim = new T.BufferGeometry();
  rim.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  rim.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return rim;
}
