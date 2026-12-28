import * as T from 'three';
import { type Resources } from './models';
import { type Vec } from './level';
import { type Run } from './simulation';

const TILE = 5;
const PIXELS = 64;
const STEP = TILE / PIXELS;
const FLOOR = { x: 0, y: 0, z: 1 };
type Stamp = { u: number; v: number; rx: number; ry: number; sin: number; cos: number; opacity: number };
type Tile = {
  mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  context: CanvasRenderingContext2D;
  pixels: ImageData;
};

function rasterize(stamps: Stamp[], pixels: ImageData, u0: number, v0: number) {
  const rgba = pixels.data;
  rgba.fill(0);
  for (const { u, v, rx, ry, sin, cos, opacity } of stamps) {
    const range = Math.max(rx, ry) * 1.13;
    const x0 = Math.max(0, Math.floor((u - range - u0) / STEP));
    const x1 = Math.min(PIXELS - 1, Math.ceil((u + range - u0) / STEP));
    const y0 = Math.max(0, Math.floor((v - range - v0) / STEP));
    const y1 = Math.min(PIXELS - 1, Math.ceil((v + range - v0) / STEP));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const wx = u0 + (x + .5) * STEP, wy = v0 + (y + .5) * STEP;
      const dx = wx - u, dy = wy - v;
      const along = (dx * cos + dy * sin) / rx;
      const across = (-dx * sin + dy * cos) / ry;
      const ripple = Math.sin(wx * 14 + wy * 10) * .046 + Math.sin(wx * 5 - wy * 11) * .039;
      const boundary = along * along + across * across * (1 + along * .19) + ripple;
      const cover = Math.min(1, (1.05 - boundary) * 4.2) * opacity;
      const i = (y * PIXELS + x) * 4;
      const alpha = Math.round(cover * 255);
      if (alpha <= rgba[i + 3]!) continue;
      const glint = Math.sin(wx * 9 + wy * 17 + Math.sin(wx * 8) * .74);
      const bright = glint > .75 ? 45 + (glint - .75) * 144 : 7 + glint * 6;
      rgba[i] = 34 + bright;
      rgba[i + 1] = 71 + bright;
      rgba[i + 2] = 92 + bright;
      rgba[i + 3] = alpha;
    }
  }
}

export function makeWetSurfaces(res: Resources, scene: T.Scene, geometry: T.PlaneGeometry) {
  const tiles = new Map<string, Tile>(), bases = new Map<string, {
    normal: T.Vector3; rotation: T.Quaternion; right: T.Vector3; down: T.Vector3;
  }>();
  const position = new T.Vector3();
  let last = -Infinity, lastPuddles = '', lastMark: Run['wetMarks'][number] | undefined;

  function addStamp(batches: Map<string, { tile: Tile; u0: number; v0: number; stamps: Stamp[] }>,
    point: Vec, normal: Vec, rx: number, ry: number, angle: number, opacity: number) {
    const facing = `${normal.x}:${normal.y}:${normal.z}`;
    let basis = bases.get(facing);
    if (!basis) {
      const direction = new T.Vector3(normal.x, normal.z, normal.y);
      const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), direction);
      basis = { normal: direction, rotation, right: new T.Vector3(1, 0, 0).applyQuaternion(rotation),
        down: new T.Vector3(0, -1, 0).applyQuaternion(rotation) };
      bases.set(facing, basis);
    }
    position.set(point.x, point.z, point.y);
    const u = position.dot(basis.right), v = position.dot(basis.down);
    const surface = Math.round(position.dot(basis.normal) * 4) / 4;
    const radius = 1.13 * Math.max(rx, ry);
    const stamp = { u, v, rx, ry, sin: Math.sin(angle), cos: Math.cos(angle), opacity };
    for (let y = Math.floor((v - radius) / TILE); y <= Math.floor((v + radius) / TILE); y++) {
      for (let x = Math.floor((u - radius) / TILE); x <= Math.floor((u + radius) / TILE); x++) {
        const key = `${facing}:${surface}:${x}:${y}`;
        let batch = batches.get(key);
        if (!batch) {
          let tile = tiles.get(key);
          const u0 = x * TILE, v0 = y * TILE;
          if (!tile) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = PIXELS;
            const context = canvas.getContext('2d')!;
            const map = res.own(new T.CanvasTexture(canvas));
            map.colorSpace = T.SRGBColorSpace;
            map.magFilter = T.NearestFilter;
            map.minFilter = T.LinearFilter;
            map.generateMipmaps = false;
            const material = res.own(new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, alphaTest: .021 }));
            const mesh = new T.Mesh(geometry, material);
            mesh.position.copy(basis.normal).multiplyScalar(surface + .024)
              .addScaledVector(basis.right, u0 + TILE / 2).addScaledVector(basis.down, v0 + TILE / 2);
            mesh.quaternion.copy(basis.rotation);
            mesh.scale.set(TILE, TILE, 1);
            scene.add(mesh);
            tile = { mesh, context, pixels: context.createImageData(PIXELS, PIXELS) };
            tiles.set(key, tile);
          }
          batch = { tile, u0, v0, stamps: [] };
          batches.set(key, batch);
        }
        batch.stamps.push(stamp);
      }
    }
  }

  return (run: Run) => {
    if (run.elapsed - last < .075) return;
    last = run.elapsed;
    const mark = run.wetMarks.at(-1);
    const puddles = run.puddles.map(({ born, size }) => `${born}:${size}`).join('|');
    const spreading = run.puddles.some(({ born }) => run.elapsed - born < 2.8);
    if (mark === lastMark && puddles === lastPuddles && !spreading) return;
    lastMark = mark;
    lastPuddles = puddles;
    const batches = new Map<string, { tile: Tile; u0: number; v0: number; stamps: Stamp[] }>();
    for (const mark of run.wetMarks) addStamp(batches, mark, mark.normal, mark.size * .88, mark.size * .38, -mark.angle, .63);
    for (const puddle of run.puddles) {
      const age = run.elapsed - puddle.born;
      const spread = puddle.size * (.12 + .88 * (1 - Math.exp(-age * 2.15)));
      const wave = .042 * Math.sin(age * 10 + puddle.angle) * Math.exp(-age * 1.35);
      addStamp(batches, puddle, FLOOR, spread * (.60 + wave), spread * (.48 - wave), -puddle.angle, .73);
    }
    for (const [key, tile] of tiles) tile.mesh.visible = batches.has(key);
    // Use maximum coverage before compositing once so overlapping streaks share the same water and reflections.
    for (const { tile, u0, v0, stamps } of batches.values()) {
      rasterize(stamps, tile.pixels, u0, v0);
      tile.context.putImageData(tile.pixels, 0, 0);
      tile.mesh.material.map!.needsUpdate = true;
    }
  };
}
