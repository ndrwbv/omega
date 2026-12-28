export const FEAST_ART = {
  themes: [
    { x: [13.7, 32.3, 50, 68, 86.7], edge: 57.4 },
    { x: [13.3, 32.2, 50, 68, 86.5], edge: 58.6 },
    { x: [13.6, 32.1, 50.5, 68, 86.5], edge: 57.8 },
    { x: [13.4, 32.3, 50, 67.9, 86.5], edge: 57.9 },
  ],
  outfitNecks: [
    [.211, .208, .211, .208, .196, .196, .196, .202],
    [.196, .211, .211, .211, .202, .202, .202, .208],
  ],
  seatScale: .121,
};

const scenes = [
  () => import('./assets/feast/feast-pizza.webp?url'),
  () => import('./assets/feast/feast-apartment.webp?url'),
  () => import('./assets/feast/feast-dacha.webp?url'),
  () => import('./assets/feast/feast-front.webp?url'),
];

export const loadFeastScene = (index: number) => scenes[index]?.().then((asset) => asset.default);
export const loadFeastOutfits = () => Promise.all([
  import('./assets/feast/feast-guests.webp?url'),
  import('./assets/feast/feast-guests-knit.webp?url'),
]).then((assets) => assets.map((asset) => asset.default));
