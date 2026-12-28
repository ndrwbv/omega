import * as T from 'three';
import { SIZE, type Level } from './level';
import type { PassageAperture } from './wall-passages';

export function liquidPortalMaterial(color: number, red = false) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { baseColor: { value: new T.Color(color) }, clock: { value: 0 }, emberPortal: { value: red } },
    vertexShader: `
      varying vec2 portalUv;
      void main() {
        portalUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform vec3 baseColor;
      uniform float clock;
      uniform bool emberPortal;
      varying vec2 portalUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(147.9, 68.2))) * 42614.31); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
          mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
      }
      void main() {
        vec2 p = portalUv * 2. - 1.;
        float time = clock * .56;
        float tide = noise(p * 4. + vec2(-time, time * .43));
        vec2 flow = p + .29 * vec2(noise(p * 3.2 + vec2(time * .62, -time)),
          noise(p * 4.2 + vec2(-time * .38, time * .60)));
        float depth = noise(flow * 6. + vec2(time, -time * .31));
        float current = flow.x * 5.2 + sin(flow.y * 5.0 - time) * 1.55 + depth * 2.5;
        float glint = pow(.5 + .5 * sin(current - time * 1.7), 7.);
        float threads = pow(.5 + .5 * sin(current * 2.4 + tide * 3. + time), 14.);
        vec3 ice = emberPortal ? vec3(1., .20, .04) : vec3(.38, .77, 1.);
        vec3 pearl = emberPortal ? vec3(1., .76, .27) : vec3(.84, .93, 1.);
        vec3 pigment = mix(baseColor, ice, smoothstep(.33, .85, depth));
        vec3 color = pigment * (.19 + depth * .52 + glint * .35) + pearl * (.15 * glint + .18 * threads);
        color += mix(baseColor, pearl, .35) * (.12 + tide * .14);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function portalOpeningGeometry(level: Level, aperture: PassageAperture) {
  const rows = new Map<number, { bottom: number; top: number; left: number; right: number }[]>();
  for (const tile of aperture.tiles) {
    const breach = level.wallBreaches?.get(tile);
    if (!breach) continue;
    const across = aperture.axis === 'x' ? Math.floor(tile / SIZE) : tile % SIZE;
    for (const hole of breach.holes) {
      if (hole.axis !== aperture.axis || Math.round(hole.center[hole.axis]) !== aperture.plane) continue;
      for (const course of hole.courses) {
        const bottom = Math.max(course.bottom, breach.cell.floor), top = Math.min(course.top, breach.cell.ceiling);
        const left = Math.max(course.left, across), right = Math.min(course.right, across + 1);
        if (bottom >= top || left >= right) continue;
        const row = rows.get(bottom) ?? [];
        row.push({ bottom, top, left, right });
        rows.set(bottom, row);
      }
    }
  }
  const spans: { bottom: number; top: number; left: number; right: number }[] = [];
  for (const segments of rows.values()) {
    segments.sort((a, b) => a.top - b.top || a.left - b.left);
    for (const segment of segments) {
      const last = spans.at(-1);
      if (last && last.bottom === segment.bottom && last.top === segment.top && segment.left <= last.right) {
        last.right = Math.max(last.right, segment.right);
      } else spans.push(segment);
    }
  }
  const min = Math.min(...spans.map(({ left }) => left)), max = Math.max(...spans.map(({ right }) => right));
  const low = Math.min(...spans.map(({ bottom }) => bottom)), high = Math.max(...spans.map(({ top }) => top));
  const positions: number[] = [], uv: number[] = [];
  for (const { left, right, bottom, top } of spans) {
    for (const [across, height] of [[left, bottom], [right, bottom], [right, top], [left, bottom], [right, top], [left, top]] as const) {
      positions.push(aperture.axis === 'x' ? aperture.plane : across, height, aperture.axis === 'x' ? across : aperture.plane);
      uv.push((across - min) / (max - min), (height - low) / (high - low));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return geometry;
}
