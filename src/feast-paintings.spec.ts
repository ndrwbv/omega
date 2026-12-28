import * as T from 'three';
import { expect, it, vi } from 'vitest';
import { feastTablePhotos, hangFeastPaintings } from './feast-paintings';
import { generateLevel } from './level';
import { kit, Resources } from './models';

it('на каждый новый забег заново выбирает случайных снеговиков без повторов внутри галереи', () => {
  const casts = new Set<string>();
  const firstPaintings = new Set<number>();
  for (let seed = 0; seed < 32; seed++) {
    const photos = feastTablePhotos(18, seed);
    expect(photos).toHaveLength(18);
    const cast = photos.flatMap(({ guests }) => guests.map(({ variant }) => variant));
    expect(new Set(cast).size).toBe(22);
    firstPaintings.add(cast[0]!);
    casts.add(JSON.stringify(photos.map(({ guests }) => guests.map(({ name }) => name))));
  }
  expect(casts.size).toBe(32);
  expect(firstPaintings.size).toBeGreaterThan(15);
});

it('рисует снеговиков в свитерах за столом и подписывает картины', async () => {
  const drawImage = vi.fn(), fillText = vi.fn();
  const paint = {
    beginPath() {}, rect() {}, clip() {}, translate() {}, scale() {}, save() {}, restore() {}, fillRect() {},
    drawImage, fillText,
  };
  vi.stubGlobal('document', { createElement: () => {
    const canvas = { width: 0, height: 0, getContext: () => ({ ...paint, canvas }) };
    return canvas;
  } });
  vi.stubGlobal('Image', class {
    naturalWidth = 1536;
    naturalHeight = 879;
    decode() { return Promise.resolve(); }
  });

  const resources = new Resources();
  try {
    const scene = new T.Scene();
    const level = generateLevel(7);
    level.feastPaintings = [
      { x: 16.5, y: 29.93, z: 3.5, facing: Math.PI },
      { x: 22.5, y: 29.93, z: 3.5, facing: Math.PI },
    ];
    hangFeastPaintings(resources, kit(resources), scene, level, 42);
    await vi.waitFor(() => {
      expect(scene.children).toHaveLength(2);
      expect(scene.children.every(({ visible }) => visible)).toBe(true);
    });
    const text = fillText.mock.calls.map(([label]) => label);
    expect(text).toContain('Снеговики за столом');
    expect(text.some((label) => typeof label === 'string' && label.endsWith(' на застолье'))).toBe(true);
    expect(drawImage.mock.calls.filter((args) => args.length === 9)).toHaveLength(6);
    expect(drawImage.mock.calls.filter((args) => args.length === 5)).toHaveLength(4);
  } finally {
    resources.dispose();
    vi.unstubAllGlobals();
  }
});
