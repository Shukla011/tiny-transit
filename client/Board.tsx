import { useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { cellId, directions, inBounds, toPoint } from '../shared/engine.ts';
import type { Network, Point, Puzzle, Route, Terminal } from '../shared/types.ts';
import { Building, Icon, Terrain } from './art.tsx';

export const terminalLabel = (terminal: Terminal) => ({
  'home-a': 'Home A', 'home-b': 'Home B', school: 'School', hospital: 'Hospital', workplace: 'Workplace',
})[terminal.id] ?? terminal.type;

function Road({ branches }: { branches: boolean[] }) {
  const edges = [[32, 0], [64, 32], [32, 64], [0, 32]];
  const path = edges.map(([x, y], index) => branches[index] ? `M32 32L${x} ${y}` : '').join(' ');
  return <svg className="road-art" viewBox="0 0 64 64" aria-hidden="true">
    <path d={path} stroke="#354840" strokeWidth="22"/>
    <circle cx="32" cy="32" r="11" fill="#354840"/>
    <path d={path} stroke="#52635a" strokeWidth="18"/>
    <circle cx="32" cy="32" r="9" fill="#52635a"/>
    <path d={path} stroke="#e8d8a8" strokeWidth="1.5" strokeDasharray="3 5" strokeLinecap="round"/>
    {!branches.some(Boolean) && <path d="M28 32h8" stroke="#e8d8a8" strokeWidth="1.5" strokeLinecap="round"/>}
  </svg>;
}

type Props = {
  puzzle: Puzzle;
  roads: Point[];
  network: Network;
  onMove?: (point: Point) => void;
  highlight?: Point;
  trip?: Route;
  trace?: number;
  counts?: number[];
  playerCount?: number;
};

export function Board({ puzzle, roads, network, onMove, highlight, trip, trace, counts, playerCount }: Props) {
  const { size } = puzzle;
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const terminals = new Map(puzzle.terminals.map(terminal => [cellId(terminal, size), terminal]));
  const blocked = new Map(puzzle.blockedCells.map(block => [cellId(block, size), block]));
  const paved = new Set(roads.map(road => cellId(road, size)));
  const coordinate = (point: Point) => `${point.col + 0.5},${point.row + 0.5}`;
  const polyline = trip?.path?.map(coordinate).join(' ');

  function navigate(event: KeyboardEvent<HTMLButtonElement>, point: Point) {
    const steps: Record<string, readonly [number, number]> = {
      ArrowUp: directions[0], ArrowRight: directions[1], ArrowDown: directions[2], ArrowLeft: directions[3],
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const next = { row: point.row + step[0], col: point.col + step[1] };
    if (inBounds(next, size)) buttons.current[cellId(next, size)]?.focus();
  }

  return <div className="map" data-theme={puzzle.theme} style={{ '--size': size } as CSSProperties}>
    <div className="coordinates columns" aria-hidden="true">{Array.from({ length: size }, (_, i) => <span key={i}>{String.fromCharCode(65 + i)}</span>)}</div>
    <div className="coordinates rows" aria-hidden="true">{Array.from({ length: size }, (_, i) => <span key={i}>{i + 1}</span>)}</div>
    <div className="map-grid" role="grid" aria-label={`${puzzle.name} map`}>
      {Array.from({ length: size }, (_, row) => <div role="row" className="map-row" key={row}>
        {Array.from({ length: size }, (_, col) => {
          const point = { row, col };
          const id = cellId(point, size);
          const terminal = terminals.get(id);
          const block = blocked.get(id);
          const road = paved.has(id);
          const guided = highlight && id === cellId(highlight, size);
          const branches = directions.map(([dr, dc]) => {
            const other = { row: row + dr, col: col + dc };
            const j = cellId(other, size);
            return inBounds(other, size) && (paved.has(j) || terminals.has(j));
          });
          const relevant = terminal && network.routes.filter(route => route.from === terminal.id || route.to === terminal.id);
          const served = relevant && relevant.length > 0 && relevant.every(route => route.path);
          const heat = counts && playerCount ? counts[id] / playerCount : 0;
          const tile = terminal?.type ?? block?.type ?? (road ? 'road' : 'empty');
          const label = terminal ? terminalLabel(terminal) + (served ? ', all routes connected' : ', missing routes') : tile;
          return <div role="gridcell" className="grid-cell" key={id}>
            <button type="button" className={`tile ${tile}${guided ? ' guided' : ''}${onMove ? ' editable' : ''}`}
              ref={element => { buttons.current[id] = element; }}
              tabIndex={active === id ? 0 : -1}
              aria-label={`${String.fromCharCode(65 + col)}${row + 1} ${label}${counts && !terminal && !block ? `, used by ${Math.round(heat * 100)} percent` : ''}`}
              aria-pressed={onMove && !terminal && !block ? road : undefined}
              onFocus={() => setActive(id)} onKeyDown={event => navigate(event, point)}
              onClick={() => onMove?.(toPoint(id, size))}
            >
              {terminal ? <>
                <Building type={terminal.type}/>
                <span className="tile-name">{terminalLabel(terminal)}</span>
                <span className={`tile-status ${served ? 'served' : ''}`}>{served ? <Icon name="check" size={9}/> : '·'}</span>
              </> : block ? <Terrain type={block.type}/> : road ? <Road branches={branches}/> : <span className="tile-dot"/>}
              {guided && <span className="guided-plus">+</span>}
              {!!heat && <span className="tile-heat" style={{ opacity: 0.18 + heat * .68 }}/>}
            </button>
          </div>;
        })}
      </div>)}
      {polyline && <svg className="route-overlay" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <polyline points={polyline} className="route-shadow"/>
        <polyline points={polyline} className="route-line"/>
        <g key={trace} className="trip-animation">
          <circle r=".13" fill="#fff6d2" stroke="#1d4636" strokeWidth=".045"/>
          <animateMotion dur={`${Math.max(1.5, (trip?.path?.length ?? 3) * .20)}s`} path={`M${polyline.replaceAll(' ', ' L')}`} fill="freeze"/>
        </g>
      </svg>}
    </div>
  </div>;
}
