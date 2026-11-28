import type { Point, Puzzle } from './types.ts';

export const tutorial: Puzzle = {
  id: 'tutorial',
  dateUTC: '',
  version: 1,
  size: 4,
  name: 'First Stop',
  theme: 'park',
  budget: 4,
  terminals: [
    { id: 'home-a', type: 'home', row: 1, col: 0 },
    { id: 'school', type: 'school', row: 1, col: 2 },
    { id: 'hospital', type: 'hospital', row: 3, col: 2 },
  ],
  blockedCells: [
    { type: 'park', row: 0, col: 1 }, { type: 'park', row: 0, col: 2 },
    { type: 'water', row: 3, col: 0 }, { type: 'water', row: 3, col: 1 },
  ],
};
export const firstRoad: Point = { row: 1, col: 1 };
