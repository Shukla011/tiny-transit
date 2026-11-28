export type Point = { row: number; col: number };
export type TerminalType = 'home' | 'school' | 'hospital' | 'workplace';
export type Terminal = Point & { id: string; type: TerminalType };
export type Block = Point & { type: 'park' | 'water' };
export type Theme = 'park' | 'river' | 'town' | 'hill';

export type Puzzle = {
  id: string;
  dateUTC: string;
  version: number;
  size: number;
  name: string;
  theme: Theme;
  terminals: Terminal[];
  blockedCells: Block[];
  budget: number;
};

export type Route = { from: string; to: string; path: Point[] | null };
export type Network = {
  routes: Route[];
  connected: number;
  distanceSum: number;
  manhattanSum: number;
  score: number | null;
  error?: string;
};

export type Result = {
  puzzleId: string;
  roadCells: Point[];
  score: number;
  distanceSum: number;
  submittedAt: string;
};

export type Aggregate = { count: number; perCellCounts: number[] | null };
export type Results = { result: Result; community: Aggregate; rank: number };
export type PuzzleResponse = { puzzle: Puzzle; completed: boolean };
