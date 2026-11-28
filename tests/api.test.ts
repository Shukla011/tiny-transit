import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { makeApi } from '../server/api.ts';
import { Store } from '../server/store.ts';
import { analyze, cellId, toPoint } from '../shared/engine.ts';
import type { PuzzleResponse, Results } from '../shared/types.ts';
import { witnesses } from '../content/witnesses.ts';

test('authoritative scoring, atomic first finish, and thresholded community results', async t => {
  const store = new Store(':memory:');
  let time = new Date('2026-11-28T12:00:00Z');
  const server = createServer(makeApi(store, () => time)).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); store.close(); });

  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  const open = async () => {
    const response = await fetch(url + '/api/puzzle');
    const cookie = response.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie);
    return { cookie, ...(await response.json() as PuzzleResponse) };
  };
  const guest = await open();
  const { puzzle } = guest;
  const roadCells = witnesses[0].map(id => toPoint(id, 7));
  const alternative = [...roadCells, { row: 0, col: 0 }];
  const data = { puzzleId: puzzle.id, version: puzzle.version, roadCells };
  const call = (path: string, cookie: string, body?: string) => fetch(url + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body,
  });
  const send = (cookie: string, body: object) => call('/api/submit', cookie, JSON.stringify(body));

  assert.equal(guest.completed, false);
  assert.equal((await call('/api/results', guest.cookie)).status, 403);
  assert.equal((await send(guest.cookie, { ...data, version: 0 })).status, 409);
  assert.equal((await send(guest.cookie, { ...data, roadCells: [] })).status, 422);
  assert.equal((await call('/api/submit', guest.cookie, '{broken')).status, 400);
  assert.equal((await call('/api/submit', guest.cookie, ' '.repeat(4097))).status, 413);

  const attempts = await Promise.all(Array.from({ length: 12 }, () =>
    send(guest.cookie, { ...data, score: 99999, userId: 'forged' })));
  for (const response of attempts) {
    assert.equal(response.status, 200);
    const result = await response.json() as Results;
    assert.equal(result.result.score, analyze(puzzle, roadCells).score);
    assert.equal(result.community.count, 1);
    assert.equal(result.community.perCellCounts, null);
    assert.equal(result.rank, 1);
  }
  const replacement = await send(guest.cookie, { ...data, roadCells: alternative });
  assert.deepEqual((await replacement.json() as Results).result.roadCells, roadCells);
  const forged = guest.cookie.slice(0, -1) + (guest.cookie.at(-1) === '0' ? '1' : '0');
  assert.equal((await call('/api/results', forged)).status, 403);
  const returning = await call('/api/puzzle', guest.cookie);
  assert.equal((await returning.json() as PuzzleResponse).completed, true);

  for (let i = 0; i < 4; i++) {
    const player = await open();
    const response = await send(player.cookie, { ...data, roadCells: i === 0 ? alternative : roadCells });
    const scored = await response.json() as Results;
    assert.equal(scored.rank, i === 0 ? 2 : 1);
    if (i < 3) assert.equal(scored.community.perCellCounts, null);
  }
  const response = await call('/api/results', guest.cookie);
  const results = await response.json() as Results;
  assert.equal(results.community.count, 5);
  assert.equal(results.community.perCellCounts?.[0], 1);
  assert.equal(results.community.perCellCounts?.[cellId(roadCells[0], 7)], 5);

  time = new Date('2026-11-29T00:00:00Z');
  assert.equal((await send(guest.cookie, data)).status, 409);
  assert.equal((await call('/api/results', guest.cookie)).status, 403);
});
