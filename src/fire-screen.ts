import { FIRE_SPRITE, makeFireSprites } from './fire-sprites';
import { rng } from './level';

export function makeFireScreen(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')!;
  const { width, height, variants } = FIRE_SPRITE;
  const atlas = document.createElement('canvas');
  atlas.width = width * variants;
  atlas.height = height;
  const atlasContext = atlas.getContext('2d')!;
  const pixels = atlasContext.createImageData(atlas.width, height);
  const sprites = makeFireSprites(9325);
  const random = rng(5279);
  const flames = Array.from({ length: 16 }, (_, i) => ({
    x: (i + random() * .6) / 15, width: .075 + random() * .10, height: .50 + random() * .62,
    variant: Math.floor(random() * variants),
  }));
  let lastFrame = -Infinity;

  return (time: number, heat: number, reduced: boolean) => {
    const scale = 420 / Math.max(1, canvas.clientWidth, canvas.clientHeight);
    const w = Math.max(1, Math.round(canvas.clientWidth * scale));
    const h = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (lastFrame === -Infinity || (!reduced && time - lastFrame >= .042)) {
      lastFrame = time;
      sprites.advance();
      const pitch = atlas.width * 4;
      for (let row = 0; row < height; row++) {
        const start = (height - 1 - row) * pitch;
        pixels.data.set(sprites.rgba.subarray(start, start + pitch), row * pitch);
      }
      atlasContext.putImageData(pixels, 0, 0);
    }
    context.clearRect(0, 0, w, h);
    context.imageSmoothingEnabled = false;
    context.globalAlpha = .43 + heat * .49;
    for (const flame of flames) {
      const breadth = Math.ceil(w * flame.width);
      const rise = Math.ceil(h * (.04 + heat * .31) * flame.height);
      context.drawImage(atlas, flame.variant * width, 0, width, height,
        Math.round(w * flame.x - breadth * .5), h - rise + 1, breadth, rise);
    }
  };
}
