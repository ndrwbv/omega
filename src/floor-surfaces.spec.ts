import { describe, expect, it } from 'vitest';
import { floorSurface, floorUv, hasFloorJoint, isStairTread } from './floor-surfaces';
import { cellAt, generateLevel, type Cell, type Finish, type Sector } from './level';

const cell = (finish: Finish, sector: Sector = 'tower', floor = 0): Cell => ({ finish, sector, floor, ceiling: 5 });

describe('отделка «Омеги»', () => {
  it('сохраняет цельный пол в опенспейсе с разными цветами стен', () => {
    const level = generateLevel(14, 8, true);
    const office = level.arenas.find(({ theme }) => theme === 'cubicles')!;
    const cells = Array.from({ length: office.width }, (_, i) => cellAt(level, office.x - office.width / 2 + i + .5, office.y));
    const finishes = new Set(cells.flatMap((cell) => cell ? [cell.finish] : []));
    expect(finishes.size).toBeGreaterThan(1);
    expect(new Set(cells.flatMap((cell) => cell ? [floorSurface(cell)] : []))).toEqual(new Set(['stone']));
    expect(hasFloorJoint(cell('navy'), cell('rust'))).toBe(false);
  });

  it('сохраняет материал марша для всех ступеней и площадок', () => {
    const level = generateLevel(14, 8, true, true, true, true, true, true, true, true);
    const stairs = level.grid.filter((cell) => cell?.sector === 'stairs');
    const floors = new Set(stairs.flatMap((cell) => cell ? [floorSurface(cell)] : []));
    expect(new Set(stairs.map((cell) => cell?.floor)).size).toBeGreaterThan(3);
    expect(floors).toEqual(new Set(['stone']));
    const outdoorTread = cell('metal', 'street', .25);
    expect(isStairTread(outdoorTread)).toBe(true);
    expect(floorSurface(outdoorTread)).toBe('stone');
    const ramp = { ...cell('metal', 'tower', 4), gallery: 'ramp' } as const;
    expect(isStairTread(ramp)).toBe(true);
    expect(floorSurface(ramp)).toBe(floorSurface({ ...ramp, gallery: 'deck' }));
    expect(hasFloorJoint(outdoorTread, cell('metal', 'street', .50))).toBe(false);
  });

  it('продолжает рисунок через границу клеток и добавляет порог только при смене покрытия', () => {
    const sharedX = 12.5 + .5;
    const neighboringX = 13.5 - .5;
    expect(floorUv(sharedX, 9.5, .5)).toEqual(floorUv(neighboringX, 9.5, .5));
    expect(hasFloorJoint(cell('glass'), cell('orange', 'dodo'))).toBe(true);
    expect(hasFloorJoint(cell('locker'), cell('shower'))).toBe(false);
    expect(hasFloorJoint(cell('concrete', 'street'), { ...cell('metal', 'street'), river: 'bridge' })).toBe(false);
  });
});
