import { type Breed } from './level';
import { type SnowColor, type SnowForm } from './simulation';

export const SCARVES: Record<Breed, number> = {
  scout: 0x679857, roller: 0xb94e37, heavy: 0x7a3d58, flyer: 0x5788ac,
  crawler: 0x8b74a7, gunner: 0x344d87, rocketeer: 0xc48137,
  rush: 0xd7a632, kamikaze: 0x9b443b,
};

export const SNOW_LOOK: Record<SnowColor, { body: number; shadow: number; face: number; ramp: string[] }> = {
  white: { body: 0xedf6ef, shadow: 0xafcadb, face: 0x252731, ramp: ['#526f86', '#7997ad', '#aac5d6', '#d7e9ed', '#f6faf0'] },
  blue: { body: 0x91cbea, shadow: 0x4c82b0, face: 0x243950, ramp: ['#315d83', '#437ca8', '#6fa9ce', '#94c9e5', '#b4e2f2'] },
  infernal: { body: 0x321017, shadow: 0x17090d, face: 0xff402a, ramp: ['#0f0609', '#290a10', '#4b1018', '#78201f', '#dc4233'] },
  black: { body: 0x353841, shadow: 0x161b26, face: 0xffcf9a, ramp: ['#121623', '#1f2534', '#333946', '#505b69', '#76818c'] },
  pink: { body: 0xf2b1d6, shadow: 0xc485b4, face: 0x543b54, ramp: ['#6f537b', '#a46d9a', '#ca86b9', '#eca0ce', '#fbc6e2'] },
  mint: { body: 0xafe1c8, shadow: 0x71a898, face: 0x243e41, ramp: ['#41696f', '#568e83', '#7bb1a1', '#a4d3b5', '#cff0d7'] },
  sand: { body: 0xf1dcab, shadow: 0xc6ac80, face: 0x483c32, ramp: ['#765f52', '#a88c6b', '#c5a976', '#ead29f', '#fff0c8'] },
};

export const SNOW_SECTIONS = {
  base: { center: .324, rx: .50, ry: .326, rz: .399, drop: 0 },
  torso: { center: .871, rx: .337, ry: .235, rz: .318, drop: .60 },
  head: { center: 1.355, rx: .262, ry: .246, rz: .250, drop: 1.065 },
} as const;

export const SPLITTER_SECTIONS = [
  { part: 0, radius: .47, center: .43, size: .76 },
  { part: 1, radius: .39, center: 1.12, size: .68 },
  { part: 2, radius: .31, center: 1.73, size: .59 },
] as const;

export type SplitPart = typeof SPLITTER_SECTIONS[number]['part'];

export function snowHeadForm(form: SnowForm): Exclude<SnowForm, 'square'> {
  return form === 'square' ? 'lumpy' : form;
}
