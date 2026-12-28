import type { Cell } from './level';

export type FloorSurface = 'stone' | 'wood' | 'tile' | 'industrial' | 'road' | 'water' | 'bridge' | 'sludge';

export function isStairTread(cell: Cell) {
  return cell.sector === 'stairs' || cell.gallery === 'ramp' || (cell.sector === 'street' && cell.finish === 'metal');
}

export function floorSurface(cell: Cell): FloorSurface {
  if (cell.river === 'slime' || cell.finish === 'sludge') return 'sludge';
  if (cell.river) return cell.river;
  if (cell.sector === 'street') return cell.finish === 'metal' ? 'stone' : 'road';
  if (cell.sector === 'stairs') return 'stone';
  if (cell.sector === 'dodo' || cell.finish === 'tobacco') return 'wood';
  switch (cell.finish) {
    case 'locker':
    case 'shower':
    case 'grocery':
    case 'aquarium':
      return 'tile';
    case 'metal':
    case 'server':
    case 'garage':
      return 'industrial';
    default:
      return 'stone';
  }
}

export function hasFloorJoint(cell: Cell, neighbor: Cell | undefined) {
  if (!neighbor || cell.cover || neighbor.cover || cell.river || neighbor.river || cell.floor !== neighbor.floor) {
    return false;
  }
  const a = floorSurface(cell), b = floorSurface(neighbor);
  return a !== b && a !== 'sludge' && b !== 'sludge';
}

export function floorUv(x: number, y: number, repeatsPerUnit: number): [number, number] {
  return [x * repeatsPerUnit, -y * repeatsPerUnit];
}
