import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { cellId } from '../shared/engine.ts';
import type { Puzzle, Result, Results } from '../shared/types.ts';

type Row = { roads: string; score: number; distance: number; submitted: string };

export class Store {
  private db: DatabaseSync;
  readonly secret: string;

  constructor(filename: string) {
    this.db = new DatabaseSync(filename, { timeout: 5000 });
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS results (
        puzzle TEXT NOT NULL, player TEXT NOT NULL, roads TEXT NOT NULL,
        score INTEGER NOT NULL, distance INTEGER NOT NULL, submitted TEXT NOT NULL,
        PRIMARY KEY (puzzle, player)
      );
      CREATE INDEX IF NOT EXISTS results_score ON results(puzzle, score);
    `);
    this.db.prepare("INSERT OR IGNORE INTO settings VALUES ('cookie', ?)").run(randomBytes(32).toString('hex'));
    this.secret = this.db.prepare("SELECT value FROM settings WHERE key = 'cookie'").get()?.value as string;
  }

  close() {
    this.db.close();
  }

  getResult(puzzleId: string, player: string): Result | null {
    const row = this.db.prepare('SELECT roads, score, distance, submitted FROM results WHERE puzzle = ? AND player = ?')
      .get(puzzleId, player) as Row | undefined;
    return row ? {
      puzzleId, roadCells: JSON.parse(row.roads), score: row.score,
      distanceSum: row.distance, submittedAt: row.submitted,
    } : null;
  }

  save(player: string, result: Result) {
    this.db.prepare('INSERT OR IGNORE INTO results VALUES (?, ?, ?, ?, ?, ?)')
      .run(result.puzzleId, player, JSON.stringify(result.roadCells), result.score, result.distanceSum, result.submittedAt);
  }

  getResults(puzzle: Puzzle, player: string): Results | null {
    const result = this.getResult(puzzle.id, player);
    if (!result) return null;

    const perCellCounts = Array<number>(puzzle.size ** 2).fill(0);
    let count = 0;
    let rank = 1;
    const rows = this.db.prepare('SELECT roads, score FROM results WHERE puzzle = ?').iterate(puzzle.id);
    for (const row of rows) {
      count++;
      if (Number(row.score) > result.score) rank++;
      for (const road of JSON.parse(row.roads as string) as Result['roadCells']) {
        perCellCounts[cellId(road, puzzle.size)]++;
      }
    }
    return { result, rank, community: { count, perCellCounts: count >= 5 ? perCellCounts : null } };
  }
}
