import assert from 'node:assert/strict';
import { districts, puzzleForDate } from './catalog.ts';
import { witnesses } from './witnesses.ts';
import { analyze, toPoint } from '../shared/engine.ts';

export function validateCatalog() {
  assert.equal(districts.length, 14);
  assert.equal(witnesses.length, districts.length);
  assert.equal(new Set(districts.map(district => district.rows.join(''))).size, districts.length);

  return districts.map((district, index) => {
    assert.equal(district.rows.length, 7, district.name);
    assert.ok(district.rows.every(row => /^[.P~ABSHW]{7}$/.test(row)), district.name);
    const puzzle = puzzleForDate(new Date(Date.UTC(2026, 10, 28 + index)));
    assert.equal(new Set(puzzle.terminals.map(terminal => terminal.id)).size, 5, district.name);
    assert.equal(puzzle.terminals.length, 5, district.name);
    assert.ok(puzzle.budget >= 14 && puzzle.budget <= 22, district.name);
    const roads = witnesses[index].map(id => toPoint(id, puzzle.size));
    const network = analyze(puzzle, roads);
    assert.equal(network.connected, 6, district.name);
    assert.ok(network.score !== null, district.name);
    return { district: district.name, roads: roads.length, budget: puzzle.budget, score: network.score };
  });
}

if (import.meta.main) console.table(validateCatalog());
