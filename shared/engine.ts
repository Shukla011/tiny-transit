import type { Network, Point, Puzzle, Route } from './types.ts';

export const cellId = ({ row, col }: Point, size: number) => row * size + col;
export const toPoint = (id: number, size: number): Point => ({
  row: Math.floor(id / size),
  col: id % size,
});
export const directions = [[-1, 0], [0, 1], [1, 0], [0, -1]] as const;
export const inBounds = ({ row, col }: Point, size: number) =>
  Number.isInteger(row) && Number.isInteger(col) && row >= 0 && col >= 0 && row < size && col < size;

export function analyze(puzzle: Puzzle, input: unknown): Network {
  const { size, budget, terminals, blockedCells } = puzzle;
  const invalid = (error: string): Network => ({
    routes: [], connected: 0, distanceSum: 0, manhattanSum: 0, score: null, error,
  });
  if (!Array.isArray(input)) return invalid('Send a list of road tiles.');
  if (input.length > budget) return invalid('This network exceeds the road budget.');

  const occupied = new Set([...terminals, ...blockedCells].map(point => cellId(point, size)));
  const roads = new Set<number>();
  for (const point of input) {
    if (!point || typeof point !== 'object' || !inBounds(point, size)) {
      return invalid('Every road needs a valid board coordinate.');
    }
    const id = cellId(point, size);
    if (occupied.has(id)) return invalid('Roads can only go on empty tiles.');
    if (roads.has(id)) return invalid('Each road tile can only be counted once.');
    roads.add(id);
  }

  const homes = terminals.filter(terminal => terminal.type === 'home');
  const destinations = terminals.filter(terminal => terminal.type !== 'home');
  const destinationIds = new Set(destinations.map(point => cellId(point, size)));
  const routes: Route[] = [];
  let distanceSum = 0;
  let manhattanSum = 0;
  let connected = 0;

  for (const home of homes) {
    const start = cellId(home, size);
    const previous = new Map<number, number | null>([[start, null]]);
    const queue = [start];
    for (let index = 0; index < queue.length; index++) {
      const current = queue[index];
      const { row, col } = toPoint(current, size);
      for (const [dr, dc] of directions) {
        const neighbor = { row: row + dr, col: col + dc };
        if (!inBounds(neighbor, size)) continue;
        const next = cellId(neighbor, size);
        if (previous.has(next) || (!roads.has(next) && !destinationIds.has(next))) continue;
        previous.set(next, current);
        if (roads.has(next)) queue.push(next);
      }
    }

    for (const destination of destinations) {
      const end = cellId(destination, size);
      let path: Point[] | null = null;
      manhattanSum += Math.abs(home.row - destination.row) + Math.abs(home.col - destination.col);
      if (previous.has(end)) {
        path = [];
        for (let current: number | null = end; current !== null; current = previous.get(current) ?? null) {
          path.push(toPoint(current, size));
        }
        path.reverse();
        distanceSum += path.length - 1;
        connected++;
      }
      routes.push({ from: home.id, to: destination.id, path });
    }
  }

  const score = connected === routes.length && distanceSum > 0
    ? Math.round(600 + 200 * (budget - roads.size) / budget + 200 * manhattanSum / distanceSum)
    : null;
  return { score, routes, connected, distanceSum, manhattanSum };
}
