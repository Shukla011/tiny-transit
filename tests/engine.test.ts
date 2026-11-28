import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyze, toPoint } from '../shared/engine.ts';
import { tutorial } from '../shared/tutorial.ts';
import { puzzleForDate } from '../content/catalog.ts';
import { validateCatalog } from '../content/validate.ts';

test('road coordinates must be in bounds, unique, buildable, and within budget', () => {
  for (const layout of [null, [null], [{ row: 1.1, col: 2 }], [{ row: 4, col: 2 }],
    [{ row: 0, col: 1 }], [{ row: 1, col: 0 }], [{ row: 1, col: 1 }, { row: 1, col: 1 }],
    Array.from({ length: 5 }, (_, col) => ({ row: 0, col }))]) {
    const result = analyze(tutorial, layout);
    assert.ok(result.error);
    assert.equal(result.score, null);
  }
});

test('diagonals and buildings do not extend a road path', () => {
  const diagonal = analyze(tutorial, [{ row: 2, col: 1 }, { row: 3, col: 3 }]);
  assert.equal(diagonal.connected, 0);
  const throughSchool = analyze(tutorial, [{ row: 1, col: 1 }, { row: 2, col: 2 }]);
  assert.equal(throughSchool.connected, 1);
  assert.equal(throughSchool.routes.find(route => route.to === 'hospital')?.path, null);
  assert.equal(throughSchool.score, null);
});

test('BFS returns the known shortest routes and uses the scoring formula', () => {
  const result = analyze(tutorial, [5, 9, 10].map(id => toPoint(id, 4)));
  assert.equal(result.connected, 2);
  assert.equal(result.distanceSum, 6);
  assert.equal(result.manhattanSum, 6);
  assert.equal(result.score, 850);
  assert.deepEqual(result.routes[1].path, [4, 5, 9, 10, 14].map(id => toPoint(id, 4)));
});

test('every catalog map has a known solution and daily IDs roll over at midnight UTC', () => {
  assert.equal(validateCatalog().length, 14);
  const last = puzzleForDate(new Date('2026-11-28T23:59:59.999Z'));
  const next = puzzleForDate(new Date('2026-11-29T00:00:00.000Z'));
  const repeated = puzzleForDate(new Date('2026-12-12T00:00:00.000Z'));
  assert.equal(last.name, 'Clover Park');
  assert.equal(next.name, 'Willow Bend');
  assert.notEqual(last.id, next.id);
  assert.deepEqual(last, puzzleForDate(new Date('2026-11-29T02:30:00+05:30')));
  assert.equal(repeated.name, last.name);
  assert.notEqual(repeated.id, last.id);
});
