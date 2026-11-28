import { toPoint } from '../shared/engine.ts';
import type { Block, Puzzle, Terminal, Theme } from '../shared/types.ts';

type District = { name: string; theme: Theme; budget: number; rows: string[] };

export const districts: District[] = [
  { name: 'Clover Park', theme: 'park', budget: 18, rows: [
    '..P..S.', '.A...P.', '...P...', 'P.....H', '..P....', '.B...W.', '...PP..',
  ] },
  { name: 'Willow Bend', theme: 'river', budget: 22, rows: [
    'A..~..S', '...~...', '.P.~...', '......H', '~~...P.', 'B......', '....~.W',
  ] },
  { name: 'Market Square', theme: 'town', budget: 16, rows: [
    '...S..P', '.A...H.', '....P..', '..P.P..', '..P....', '.B...W.', 'P......',
  ] },
  { name: 'Fern Terrace', theme: 'hill', budget: 19, rows: [
    'A.P..S.', '..P....', 'P...P..', '..P...H', '.P...P.', '...P...', '.B....W',
  ] },
  { name: 'Juniper Common', theme: 'park', budget: 18, rows: [
    'P..P...', '..S..A.', '....PP.', 'H..P...', '..P....', '.W...B.', '...PP..',
  ] },
  { name: 'Reed Crossing', theme: 'river', budget: 22, rows: [
    'A...~.H', '.P..~..', '....~..', '....~..', '.......', '.P..~.S', 'B.W.~..',
  ] },
  { name: 'Clocktower Lane', theme: 'town', budget: 17, rows: [
    '...A...', '.PP.P..', 'S....H.', '...P...', '.P....P', '..B....', 'P....W.',
  ] },
  { name: 'Heather Steps', theme: 'hill', budget: 18, rows: [
    '..A..P.', 'P...P.S', '..P....', 'H...P..', '.P.....', '....PP.', '.B..W..',
  ] },
  { name: 'Orchard Green', theme: 'park', budget: 14, rows: [
    'P.....P', '..A.S..', '.P...P.', '...P...', '.H...W.', '..B.P..', 'P.....P',
  ] },
  { name: 'Kingfisher Quay', theme: 'river', budget: 21, rows: [
    'A..~~.S', '....~..', '.P.....', '~~~....', '....~.H', '...~~..', 'B..~.W.',
  ] },
  { name: 'Brickworks Row', theme: 'town', budget: 17, rows: [
    '.S....P', '....PA.', '.PP....', '.....P.', 'H..P...', '.....B.', '..W.P..',
  ] },
  { name: 'Bluebell Rise', theme: 'hill', budget: 20, rows: [
    'A..P..S', '.P...P.', '....P..', 'P.P....', '...P..H', '.P....P', 'B....W.',
  ] },
  { name: 'Linden Walk', theme: 'park', budget: 16, rows: [
    '...P..A', 'P...S..', '..P..P.', '...H...', '.P...P.', 'B..W...', '...PP..',
  ] },
  { name: 'Lockkeeper’s End', theme: 'river', budget: 20, rows: [
    '.A.~..S', '...~...', '.......', '.~..~.H', '~~..~..', '.......', '.B.~.W.',
  ] },
];

const epoch = Date.UTC(2026, 10, 28);
const day = 86_400_000;
const buildings = {
  A: ['home-a', 'home'], B: ['home-b', 'home'], S: ['school', 'school'],
  H: ['hospital', 'hospital'], W: ['workplace', 'workplace'],
} as const;
const terminalOrder: string[] = Object.values(buildings).map(([id]) => id);

export function puzzleForDate(date: Date): Puzzle {
  const dateUTC = date.toISOString().slice(0, 10);
  const offset = Math.floor((date.getTime() - epoch) / day);
  const index = ((offset % districts.length) + districts.length) % districts.length;
  const { name, budget, theme, rows } = districts[index];
  const terminals: Terminal[] = [];
  const blockedCells: Block[] = [];
  rows.join('').split('').forEach((symbol, id) => {
    const point = toPoint(id, 7);
    if (symbol === 'P' || symbol === '~') {
      blockedCells.push({ ...point, type: symbol === 'P' ? 'park' : 'water' });
    } else if (symbol in buildings) {
      const [terminalId, type] = buildings[symbol as keyof typeof buildings];
      terminals.push({ ...point, id: terminalId, type });
    }
  });
  terminals.sort((a, b) => terminalOrder.indexOf(a.id) - terminalOrder.indexOf(b.id));
  return { id: `tt-${dateUTC}-v1`, dateUTC, version: 1, size: 7, name, theme, terminals, blockedCells, budget };
}
