import { rng } from './level';

export const FIRE_SPRITE = { width: 40, height: 54, variants: 6 };
const MAX_HEAT = 63;
const paletteStops = [
  [0, 20, 3, 5], [12, 72, 10, 8], [26, 176, 21, 8], [37, 238, 56, 9],
  [48, 255, 115, 14], [56, 255, 191, 44], [63, 255, 240, 150],
] as const;

/** Uneven pockets of fuel feed rising, thinning tongues of fire. */
export function makeFireSprites(seed: number) {
  const { width, height, variants } = FIRE_SPRITE;
  const stride = width * variants;
  const random = rng(seed);
  const burners = Array.from({ length: variants }, () => [-.24, 0, .24].map((center, i) => ({
    center: center + (random() - .5) * .10,
    radius: (i === 1 ? .23 : .19) + random() * .05,
    height: (i === 1 ? .76 : .44) + random() * .16,
    phase: random() * Math.PI * 2,
  })));
  const heat = new Uint8Array(stride * height);
  const rgba = new Uint8Array(heat.length * 4);
  const palette = new Uint8Array((MAX_HEAT + 1) * 3);
  for (let i = 1; i < paletteStops.length; i++) {
    const [low, r0, g0, b0] = paletteStops[i - 1]!;
    const [high, r1, g1, b1] = paletteStops[i]!;
    for (let value = low; value <= high; value++) {
      const t = (value - low) / (high - low);
      palette.set([r0 + (r1 - r0) * t, g0 + (g1 - g0) * t, b0 + (b1 - b0) * t], value * 3);
    }
  }

  let tick = 0;
  const centers = new Float32Array(3), widths = new Float32Array(3), strengths = new Float32Array(3);
  function advance() {
    tick++;
    for (let frame = 0; frame < variants; frame++) {
      const base = frame * width;
      for (let y = height - 1; y >= 0; y--) {
        const previous = (y - 1) * stride + base;
        const row = y * stride + base;
        const rise = y / (height - 1);
        for (const [i, tongue] of burners[frame]!.entries()) {
          const pulse = tick * .11 + tongue.phase;
          const tip = Math.min(.95, tongue.height + Math.sin(pulse) * .11);
          centers[i] = tongue.center + rise * .105 * Math.sin(pulse - rise * 5 + frame);
          widths[i] = tongue.radius * (1 - .84 * Math.min(1, rise / tip));
          strengths[i] = Math.max(0, Math.min(1, (tip - rise) / .16));
        }
        for (let x = 1; x < width - 1; x++) {
          const offset = (x + .5) / width - .5;
          let shape = 0;
          for (let i = 0; i < centers.length; i++) {
            const span = 1 - Math.abs(offset - centers[i]!) / widths[i]!;
            shape = Math.max(shape, span * strengths[i]!);
          }
          const drift = Math.floor(random() * 3) - 1;
          const cooling = Math.floor(random() * 3);
          const fuel = y === 0 ? MAX_HEAT - cooling * 3 : heat[previous + x + drift]! - cooling;
          heat[row + x] = Math.max(0, Math.min(fuel, Math.round(shape * 124)));
        }
      }
    }

    for (let i = 0; i < heat.length; i++) {
      const value = heat[i]!;
      const color = value * 3;
      const row = Math.floor(i / stride);
      const baseFade = Math.min(1, (row + .6) / 3);
      rgba[i * 4] = palette[color]!;
      rgba[i * 4 + 1] = palette[color + 1]!;
      rgba[i * 4 + 2] = palette[color + 2]!;
      rgba[i * 4 + 3] = Math.round(Math.min(255, Math.max(0, (value - 5) * 15)) * baseFade);
    }
  }
  for (let row = 0; row < height; row++) advance();
  return { rgba, advance };
}
