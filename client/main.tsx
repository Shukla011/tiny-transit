import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { analyze, cellId, toPoint } from '../shared/engine.ts';
import { firstRoad, tutorial } from '../shared/tutorial.ts';
import type { Network, Point, Puzzle, PuzzleResponse, Results, Route } from '../shared/types.ts';
import { Board, terminalLabel } from './Board.tsx';
import { Building, Icon, Terrain } from './art.tsx';
import type { IconName } from './art.tsx';
import './styles.css';

type Mode = 'intro' | 'tutorial' | 'game' | 'result' | 'replay';
type Draft = { roads: Point[]; history: Point[][] };

const emptyDraft = (): Draft => ({ roads: [], history: [] });
const themes = { park: 'Park district', river: 'Riverbank', town: 'Old town', hill: 'Hill garden' };

function readDraft(puzzle: Puzzle): Draft | null {
  try {
    const value = JSON.parse(localStorage.getItem(`tiny-transit:${puzzle.id}`) ?? 'null') as Draft | null;
    if (value && !analyze(puzzle, value.roads).error && Array.isArray(value.history)) {
      return { roads: value.roads, history: value.history.filter(roads => !analyze(puzzle, roads).error) };
    }
  } catch { /* Play remains available when storage is disabled. */ }
  return null;
}

function saveDraft(puzzle: Puzzle, draft: Draft | null) {
  try {
    const key = `tiny-transit:${puzzle.id}`;
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
  } catch { /* Draft persistence is optional. */ }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'The city server could not be reached.');
  return body as T;
}

function Button({ children, icon, onClick, kind = 'plain', disabled = false }: {
  children: React.ReactNode; icon?: IconName; onClick: () => void; kind?: 'plain' | 'solid' | 'soft'; disabled?: boolean;
}) {
  return <button type="button" className={`button ${kind}`} onClick={onClick} disabled={disabled}>
    {icon && <Icon name={icon} size={17}/>} {children}
  </button>;
}

function Banner({ onHelp }: { onHelp: () => void }) {
  return <header className="site-header">
    <div className="frame header-inner">
      <div className="brand"><span className="brand-mark"><Icon name="brand" size={24}/></span><span>Tiny Transit<small>DAILY CITY PUZZLE</small></span></div>
      <button className="header-help" type="button" onClick={onHelp}><Icon name="help" size={18}/> How to play</button>
    </div>
  </header>;
}

function Legend() {
  return <div className="legend" aria-label="Map legend">
    <span><i className="legend-icon home"><Building type="home"/></i>Home</span>
    <span><i className="legend-icon school"><Building type="school"/></i>School</span>
    <span><i className="legend-icon hospital"><Building type="hospital"/></i>Hospital</span>
    <span><i className="legend-icon workplace"><Building type="workplace"/></i>Workplace</span>
    <span><i className="legend-icon park"><Terrain type="park"/></i>Park</span>
    <span><i className="legend-icon water"><Terrain type="water"/></i>Water</span>
  </div>;
}

function Help({ close, practice, canPractice }: { close: () => void; practice: () => void; canPractice: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return <dialog ref={dialog} className="help-dialog" onCancel={close} aria-labelledby="help-title">
    <button className="dialog-close" type="button" aria-label="Close help" onClick={close}><Icon name="close"/></button>
    <div className="panel-icon"><Icon name="help"/></div>
    <h2 id="help-title">How to play</h2>
    <ol>
      <li>Connect both homes to the school, hospital, and workplace. That’s six routes.</li>
      <li>Tap a clear tile to lay one road, or tap a road to pick it up. Roads meet at their sides. Buildings are endpoints.</li>
      <li>Test Network previews a trip. Submit once all six routes are connected. Shorter trips and spare roads earn more points.</li>
    </ol>
    <p>On a keyboard, Tab to the map, move with the arrow keys, and press Enter or Space to place or remove a road.</p>
    {canPractice && <Button kind="solid" icon="arrow" onClick={practice}>Try the tutorial</Button>}
  </dialog>;
}

function LiveStats({ puzzle, roads, network }: { puzzle: Puzzle; roads: Point[]; network: Network }) {
  return <section className="panel stats-panel" aria-label="Network progress">
    <div className="stat-heading"><span className="panel-icon"><Icon name="road"/></span><span>Roads remaining</span><strong>{puzzle.budget - roads.length}<small>/{puzzle.budget}</small></strong></div>
    <div className="meter" aria-hidden="true"><span style={{ width: `${(puzzle.budget - roads.length) / puzzle.budget * 100}%` }}/></div>
    <div className="stat-heading second"><span className="panel-icon"><Icon name="link"/></span><span>Routes connected</span><strong>{network.connected}<small>/{network.routes.length}</small></strong></div>
    <div className="route-progress" aria-hidden="true">{Array.from({ length: network.routes.length }, (_, index) =>
      <span key={index} className={index < network.connected ? 'filled' : ''}/>)}</div>
  </section>;
}

function RouteList({ puzzle, network, onRoute }: { puzzle: Puzzle; network: Network; onRoute: (route: Route) => void }) {
  const homes = puzzle.terminals.filter(terminal => terminal.type === 'home');
  const destinations = puzzle.terminals.filter(terminal => terminal.type !== 'home');
  return <section className="panel route-panel">
    <h2>Route checklist</h2>
    <table>
      <thead><tr><th scope="col">Destination</th>{homes.map(home => <th key={home.id} scope="col">{terminalLabel(home)}</th>)}</tr></thead>
      <tbody>{destinations.map(terminal => <tr key={terminal.id}>
        <th scope="row"><span className={`legend-icon ${terminal.type}`}><Building type={terminal.type}/></span>{terminalLabel(terminal)}</th>
        {homes.map(home => {
          const route = network.routes.find(item => item.from === home.id && item.to === terminal.id);
          return <td key={home.id}>{route?.path ?
            <button type="button" className="route-chip linked" onClick={() => onRoute(route)}
              aria-label={`Preview ${terminalLabel(home)} to ${terminalLabel(terminal)}, ${route.path.length - 1} steps`}><Icon name="check" size={14}/></button> :
            <span className="route-chip" aria-label={`${terminalLabel(home)} to ${terminalLabel(terminal)} missing`}>–</span>}</td>;
        })}
      </tr>)}</tbody>
    </table>
  </section>;
}

function communityInsight(puzzle: Puzzle, results: Results) {
  const counts = results.community.perCellCounts;
  if (!counts) return '';
  const personal = new Set(results.result.roadCells.map(road => cellId(road, puzzle.size)));
  const ranked = counts.map((count, id) => ({ count, id })).filter(tile => tile.count > 0)
    .sort((a, b) => b.count - a.count);
  const alternative = ranked.find(tile => !personal.has(tile.id));
  const tile = alternative ?? ranked[0];
  if (!tile) return '';
  const { row, col } = toPoint(tile.id, puzzle.size);
  const percent = Math.round(tile.count / results.community.count * 100);
  const location = `${String.fromCharCode(65 + col)}${row + 1}`;
  return alternative
    ? `${percent}% of players paved ${location}, a tile you left open. Turn on the overlay to see where they used their road budget.`
    : `${location} was one of the most-used roads. ${percent}% of players paved it, including you.`;
}

function Game({ daily, initialResults }: { daily: Puzzle; initialResults: Results | null }) {
  const [stored] = useState(() => readDraft(daily));
  const [mode, setMode] = useState<Mode>(initialResults ? 'result' : stored ? 'game' : 'intro');
  const [draft, setDraft] = useState(stored ?? emptyDraft);
  const [practice, setPractice] = useState(emptyDraft);
  const [replay, setReplay] = useState(emptyDraft);
  const [results, setResults] = useState(initialResults);
  const [note, setNote] = useState('');
  const [help, setHelp] = useState(false);
  const [pending, setPending] = useState(false);
  const [heat, setHeat] = useState(false);
  const [trip, setTrip] = useState<Route>();
  const [trace, setTrace] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);

  const puzzle = mode === 'tutorial' ? tutorial : daily;
  const working = mode === 'tutorial' ? practice : mode === 'replay' ? replay : draft;
  const roads = mode === 'result' ? results!.result.roadCells : working.roads;
  const network = useMemo(() => analyze(puzzle, roads), [puzzle, roads]);
  const editable = mode === 'tutorial' || mode === 'game' || mode === 'replay';
  const guided = mode === 'tutorial' && roads.length === 0 && working.history.length === 0;
  const counts = mode === 'result' && heat ? results?.community.perCellCounts ?? undefined : undefined;
  const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(daily.dateUTC + 'T00:00:00Z'));

  function switchMode(next: Mode) {
    setMode(next);
    setTrip(undefined);
    setNote('');
    setHelp(false);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function start() {
    saveDraft(daily, draft);
    switchMode('game');
  }

  function update(next: Draft) {
    setTrip(undefined);
    setNote('');
    if (mode === 'tutorial') setPractice(next);
    else if (mode === 'replay') setReplay(next);
    else {
      setDraft(next);
      saveDraft(daily, next);
    }
  }

  function edit(point: Point) {
    const same = (a: Point, b: Point) => a.row === b.row && a.col === b.col;
    if (puzzle.terminals.some(terminal => same(terminal, point))) return setNote('Buildings are destinations. Lay a road beside them.');
    const block = puzzle.blockedCells.find(tile => same(tile, point));
    if (block) return setNote(block.type === 'park' ? 'This park is protected. Build around it.' : 'Roads can’t be placed on water.');
    if (guided && !same(point, firstRoad)) return setNote('Start on the highlighted tile, B2.');
    const exists = roads.some(road => same(road, point));
    if (!exists && roads.length >= puzzle.budget) return setNote('You’re out of roads. Pick up a road to free a token.');
    update({ roads: exists ? roads.filter(road => !same(road, point)) : [...roads, point],
      history: [...working.history.slice(-99), roads] });
  }

  function preview(route = network.routes.find(item => item.path)) {
    if (!route?.path) return setNote('No trip is ready yet. Connect a home to a destination with side-by-side roads.');
    const from = puzzle.terminals.find(terminal => terminal.id === route.from)!;
    const to = puzzle.terminals.find(terminal => terminal.id === route.to)!;
    setTrip(route);
    setTrace(value => value + 1);
    setNote(`${terminalLabel(from)} → ${terminalLabel(to)} · ${route.path.length - 1} steps`);
  }

  async function submit() {
    setPending(true);
    setNote('');
    try {
      const result = await request<Results>('/api/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ puzzleId: daily.id, version: daily.version, roadCells: roads }),
      });
      setResults(result);
      saveDraft(daily, null);
      switchMode('result');
    } catch (error) {
      setNote((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  async function refresh() {
    setPending(true);
    try {
      const refreshed = await request<Results>('/api/results');
      if (refreshed.result.puzzleId !== daily.id) throw new Error('A new daily map is available. Reload to play it.');
      setResults(refreshed);
      setNote('Community totals updated.');
    } catch (error) {
      setNote((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  async function share() {
    if (!results) return;
    const message = `Tiny Transit · ${daily.name} · ${daily.dateUTC}\n${results.result.score} points · ${results.result.roadCells.length}/${daily.budget} roads · 6/6 routes`;
    try {
      await navigator.clipboard.writeText(message);
      setNote('Spoiler-free result copied.');
    } catch {
      setNote(message);
    }
  }

  const playButton = <Button kind="solid" icon="arrow" onClick={start}>Play today’s puzzle</Button>;
  const addPractice = () => { setPractice(emptyDraft()); switchMode('tutorial'); };
  const tutorialText = guided ? 'Place your first road on the highlighted tile to connect Home A to the school.'
    : network.score !== null ? 'Both destinations are connected. You’re ready for the daily map.'
      : 'Now connect Home A to the hospital too. The road can branch, but it can’t pass through the school.';
  const prompt = mode === 'tutorial' ? tutorialText
    : mode === 'result' ? 'Your first layout is saved. Compare it with the community below.'
    : mode === 'replay' ? 'Try a different layout and see how its score compares.'
    : 'Connect both homes to the school, hospital, and workplace.';

  return <>
    <Banner onHelp={() => setHelp(true)}/>
    <main className="frame">
      <section className="intro-heading">
        <div className="date-line"><Icon name={mode === 'tutorial' ? 'flag' : 'calendar'} size={15}/>{mode === 'tutorial' ? 'Tutorial' : `Daily puzzle · ${date} UTC`}</div>
        <h1 ref={heading} tabIndex={-1}>{mode === 'result' ? 'City connected!' : puzzle.name}</h1>
        <p>{prompt}</p>
        {mode === 'intro' && <div className="mobile-start">{playButton}</div>}
      </section>

      <div className={`workspace ${mode === 'result' ? 'finished' : ''}`}>
        <section className="map-panel panel" aria-label="Puzzle board">
          <div className="map-top">
            <div><span className="map-title">{mode === 'result' ? (heat && counts ? 'Community overlay' : 'Your network') : 'City map'}</span><small>{puzzle.size} × {puzzle.size} GRID</small></div>
            <span className="district"><i/>{mode === 'replay' ? 'Unranked replay' : themes[puzzle.theme]}</span>
          </div>
          {editable && <div className="mobile-stats" aria-live="polite"><span><Icon name="road" size={15}/>{puzzle.budget - roads.length} roads left</span><span><Icon name="link" size={15}/>{network.connected}/{network.routes.length} routes connected</span></div>}
          <Board key={puzzle.id} puzzle={puzzle} roads={roads} network={network}
            onMove={editable && !pending ? edit : undefined} highlight={guided ? firstRoad : undefined}
            trip={trip} trace={trace} counts={counts} playerCount={results?.community.count}/>
          <Legend/>
          {mode === 'result' && results?.community.perCellCounts && <>
            <label className="heat-toggle"><input type="checkbox" checked={heat} onChange={event => { setHeat(event.target.checked); setTrip(undefined); }}/> Show community overlay</label>
            {heat && <div className="heat-scale" aria-label="Road usage from rare to common"><span>Rare</span><i/><span>Common</span></div>}
          </>}
          {editable && <div className="map-controls">
            <Button icon="undo" disabled={!working.history.length || pending} onClick={() =>
              update({ roads: working.history.at(-1) ?? [], history: working.history.slice(0, -1) })}>Undo</Button>
            <Button icon="reset" disabled={!roads.length || pending} onClick={() =>
              update({ roads: [], history: [...working.history.slice(-99), roads] })}>Reset</Button>
            <Button kind="soft" icon="test" onClick={() => preview()}>Test Network</Button>
          </div>}
          {editable && <div className="live-note" role="status">{note || 'Tap an empty tile to place a road. Tap a road to remove it.'}</div>}
        </section>

        <aside className="side">
          {mode === 'result' && results ? <>
            <section className="panel result-panel">
              <div className="result-label"><Icon name="trophy" size={18}/> Daily score</div>
              <div className="score">{results.result.score}</div>
              <p>{daily.name} · {date} UTC</p>
              <dl>
                <div><dt>Roads used</dt><dd>{roads.length}/{daily.budget}</dd></div>
                <div><dt>Trip distance</dt><dd>{network.distanceSum} steps</dd></div>
                <div><dt>Rank</dt><dd>#{results.rank}</dd></div>
              </dl>
              <details><summary>Score breakdown</summary>
                <p>600 for connecting all six routes, plus points for spare roads ({(200 * (daily.budget - roads.length) / daily.budget).toFixed(2)}) and direct trips ({(200 * network.manhattanSum / network.distanceSum).toFixed(2)}). The final score rounds the full total.</p>
              </details>
              <div className="result-actions">
                <Button icon="share" kind="solid" onClick={share}>Copy result</Button>
                <Button icon="reset" onClick={() => { setReplay(emptyDraft()); switchMode('replay'); }}>Replay</Button>
              </div>
              <p className="result-note" role="status">{note}</p>
            </section>
            <section className="panel community">
              <span className="panel-icon"><Icon name="layers"/></span>
              <h2>Community Ghost Network</h2>
              <p className="player-count">{results.community.count} {results.community.count === 1 ? 'player' : 'players'} finished</p>
              <p>{results.community.perCellCounts
                ? communityInsight(daily, results)
                : 'The map appears after five players finish. Check back to see which roads your city shares.'}</p>
              <button type="button" className="text-button" onClick={refresh} disabled={pending}>{pending ? 'Refreshing…' : 'Refresh community'}</button>
            </section>
          </> : <>
            <LiveStats puzzle={puzzle} roads={roads} network={network}/>
            <RouteList puzzle={puzzle} network={network} onRoute={preview}/>
            {mode === 'intro' ? <section className="panel action-panel">
              <div className="desktop-start">{playButton}</div>
              <Button icon="flag" onClick={addPractice}>Try the tutorial</Button>
            </section> : mode === 'tutorial' ? <section className="panel action-panel">
              {network.score !== null ? <Button kind="solid" icon="arrow" onClick={() => results ? switchMode('result') : start()}>{results ? 'Back to results' : 'Play today’s puzzle'}</Button>
                : <Button icon="chevron" onClick={() => results ? switchMode('result') : start()}>Skip tutorial</Button>}
            </section> : mode === 'replay' ? <section className="panel action-panel">
              <p>{network.score === null ? 'Connect all six routes to score this replay.' : `Replay score: ${network.score} · First score: ${results!.result.score}`}</p>
              <Button kind="solid" icon="arrow" onClick={() => switchMode('result')}>Back to results</Button>
            </section> : <section className="panel action-panel">
              <Button kind="solid" icon="arrow" disabled={network.score === null || pending} onClick={submit}>
                {pending ? 'Saving…' : 'Submit network'}
              </Button>
              <p>{network.score === null ? 'Connect all six routes to submit.' : 'Your first submission counts toward today’s rank.'}</p>
            </section>}
          </>}
        </aside>
      </div>
      <footer><span><Icon name="brand" size={18}/> Tiny Transit</span><span>Small city. Big decisions.</span></footer>
    </main>
    {help && <Help close={() => setHelp(false)} practice={addPractice} canPractice={mode === 'intro' || mode === 'result'}/>}
  </>;
}

function App() {
  const [data, setData] = useState<{ daily: Puzzle; initialResults: Results | null }>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    async function load() {
      const { puzzle, completed } = await request<PuzzleResponse>('/api/puzzle', options);
      const initialResults = completed ? await request<Results>('/api/results', options) : null;
      if (initialResults && initialResults.result.puzzleId !== puzzle.id) {
        throw new Error('The daily map changed. Try loading it again.');
      }
      if (!controller.signal.aborted) setData({ daily: puzzle, initialResults });
    }
    load().catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [attempt]);

  if (data) return <Game {...data}/>;
  return <main className="loading frame"><div className="brand-mark"><Icon name="brand" size={26}/></div><h1>Tiny Transit</h1>
    <p role="status">{error || 'Loading today’s map…'}</p>
    {error && <Button kind="solid" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Try again</Button>}
  </main>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
