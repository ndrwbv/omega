import { BufferGeometry, Float32BufferAttribute } from 'three';
import { bridgeRise, type Level } from './level';
import { routeArrowMarkers } from './route-markers';

const ARROW_OUTLINE = [[0, .40], [-.36, .02], [.36, .02], [-.12, .025], [.12, .025], [.12, -.34], [-.12, -.34]] as const;

export function makeRouteArrowGeometry(level: Level) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  for (const { at, direction: { x: dx, y: dy }, floor, bridgeRow } of routeArrowMarkers(level)) {
    for (const border of [true, false]) {
      const n = positions.length / 3;
      const scale = border ? 1.17 : 1;
      for (const [right, ahead] of ARROW_OUTLINE) {
        const x = at.x + (dx * ahead - dy * right) * scale;
        const y = at.y + (dy * ahead + dx * right) * scale;
        const z = bridgeRow === undefined ? floor : bridgeRise(y - bridgeRow);
        positions.push(x, z + (border ? .039 : .041), y);
        colors.push(...(border ? [.025, .04, .058] : [.98, .78, .29]));
      }
      indices.push(n, n + 1, n + 2, n + 3, n + 4, n + 5, n + 3, n + 5, n + 6);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}
