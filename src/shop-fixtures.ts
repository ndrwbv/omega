export const TOY_VISITOR_BODY = { height: 1.03, radius: .51, halfHeight: .47 };
export const BUSY_VISITOR_SCALE = 1.38;

export type FittedShopKind = 'drinkit' | 'bakery' | 'confectionery' | 'books' | 'eurospar' | 'dumplings';
export type ShopFixture = readonly [
  kind: 'coffee' | 'table' | 'bread' | 'oven' | 'pastry' | 'books' | 'till' | 'fridge' | 'produce' | 'booth',
  x: number, depth: number, width: number, span: number, height: number,
];

export const SHOP_INTERIORS: Record<FittedShopKind, {
  fixtures: readonly ShopFixture[];
  palette: readonly [number, number];
}> = {
  drinkit: {
    fixtures: [['coffee', 0, 3.6, 3.65, .9, 1.22], ['table', -2.4, 2.25, 1.22, .94, .79], ['table', 2.4, 3.45, 1.1, .94, .79]],
    palette: [0x234f81, 0x7bdbfb],
  },
  bakery: {
    fixtures: [['oven', -2.8, 6.4, 2.45, 1.12, 2.2], ['bread', 2.4, 6.4, 2.6, 1.02, 1.83],
      ['bread', -3.4, 3.4, 1.37, 2.48, 1.17], ['till', 3.15, 2, 1.85, .85, 1.12]],
    palette: [0x88532d, 0xf3be79],
  },
  confectionery: {
    fixtures: [['pastry', -2.91, 4.12, 2.48, 1.12, 1.40], ['pastry', 2.73, 5.85, 2.82, 1.12, 1.40],
      ['till', -.35, 6.42, 1.65, .89, .97], ['table', 3.82, 2.35, 1.1, .95, .76]],
    palette: [0x9e446a, 0xffb5c5],
  },
  books: {
    fixtures: [['books', -3.24, 6.53, 2.58, .86, 2.56], ['books', 3.35, 6.53, 2.70, .86, 2.38],
      ['books', -2.48, 3.87, 2.49, .85, 1.44], ['books', 2.87, 2.62, 1.86, .83, 1.6],
      ['table', .95, 4.91, 1.52, .78, .77]],
    palette: [0x44477b, 0xc3b5f2],
  },
  eurospar: {
    fixtures: [['fridge', -2.97, 6.45, 2.71, .98, 2.45], ['fridge', .57, 6.45, 3.51, .98, 2.45],
      ['produce', -2.3, 3.35, 2.51, 1.19, 1.03], ['produce', 2.64, 4.22, 2.45, 1.19, 1.03],
      ['till', 3.3, 1.98, 1.98, .86, 1.28]],
    palette: [0x315e4b, 0xbfe392],
  },
  dumplings: {
    fixtures: [['till', 0, 6.47, 5.66, 1.09, 1.14], ['booth', -3.64, 4.34, 1.66, 1.85, 1.16],
      ['booth', 3.59, 4.06, 1.66, 1.85, 1.16], ['table', -2.17, 1.9, 1.37, .88, .78]],
    palette: [0x69364c, 0xffb085],
  },
};

const EXPANDED_FIXTURES: Record<FittedShopKind, readonly ShopFixture[]> = {
  drinkit: [
    ['table', -2.72, 1.94, 1.28, 1.05, .79], ['table', 2.61, 2.26, 1.24, .99, .79],
    ['table', -2.85, 4.13, 1.25, 1.13, .79], ['table', 2.72, 4.49, 1.24, 1.05, .79],
    ['table', -2.71, 6.42, 1.17, .99, .79], ['table', 2.60, 6.66, 1.25, 1.05, .79],
    ['coffee', 0, 8.19, 3.65, .9, 1.22],
  ],
  bakery: [
    ['bread', -3.72, 1.89, 2.13, 1.04, 1.25], ['bread', 3.44, 1.94, 2.25, 1.04, 1.31],
    ['bread', -3.75, 3.86, 2.27, 1.06, 1.69], ['bread', 3.84, 3.88, 2.27, 1.06, 1.44],
    ['bread', -3.83, 5.94, 2.32, 1.02, 1.83], ['bread', 3.83, 5.94, 2.32, 1.02, 1.83],
    ['oven', -1.75, 6.98, 1.48, .79, 2.2],
  ],
  confectionery: [
    ['pastry', -3.18, 1.74, 2.68, .99, 1.40], ['pastry', 3.12, 1.75, 2.67, .99, 1.40],
    ['pastry', -4.08, 3.98, 2.27, 1.13, 1.40], ['pastry', 3.94, 3.92, 2.24, 1.12, 1.40],
    ['pastry', -3.20, 6.18, 2.70, 1.10, 1.40], ['pastry', 3.23, 6.12, 2.66, 1.10, 1.40],
    ['till', 4.81, .89, 1.49, .73, .97],
  ],
  books: [
    ['books', -3.71, 1.73, 2.35, .9, 1.47], ['books', 3.65, 1.78, 2.44, .9, 1.54],
    ['books', -3.84, 3.81, 2.64, .9, 1.93], ['books', 3.79, 3.92, 2.69, .9, 1.99],
    ['books', -3.92, 6.32, 2.87, .91, 2.54], ['books', 3.82, 6.32, 2.75, .91, 2.46],
    ['table', 1.29, 5.21, 1.18, .72, .77],
  ],
  eurospar: [
    ['produce', -3.69, 1.85, 2.68, 1.16, 1.03], ['produce', 3.64, 1.85, 2.66, 1.16, 1.03],
    ['produce', -3.68, 3.94, 2.59, 1.23, 1.03], ['produce', 3.76, 4.12, 2.63, 1.19, 1.03],
    ['fridge', -3.86, 6.38, 2.69, .97, 2.45], ['fridge', 3.88, 6.38, 2.70, .97, 2.45],
    ['till', -4.79, .78, 1.54, .77, 1.28],
  ],
  dumplings: [
    ['table', -2.84, 1.77, 1.49, .91, .78], ['booth', 3.86, 1.82, 1.69, 1.31, 1.16],
    ['table', -3.31, 3.79, 1.53, .93, .78], ['booth', 4.05, 3.91, 1.69, 1.36, 1.16],
    ['table', -3.85, 6.05, 1.62, .98, .78], ['table', 3.72, 6.15, 1.62, .98, .78],
    ['till', -5.15, 3.68, .98, 1.29, 1.14],
  ],
};

export function shopFixtures(kind: FittedShopKind, expanded?: true) {
  return expanded ? EXPANDED_FIXTURES[kind] : SHOP_INTERIORS[kind].fixtures;
}
