import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { puzzleForDate } from '../content/catalog.ts';
import { analyze } from '../shared/engine.ts';
import type { Point } from '../shared/types.ts';
import { Store } from './store.ts';

class RequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function identity(request: IncomingMessage, response: ServerResponse, secret: string) {
  const sign = (id: string) => createHmac('sha256', secret).update(id).digest('hex');
  const cookie = request.headers.cookie?.match(/(?:^|;\s*)tt_player=([a-f0-9-]{36})\.([a-f0-9]{64})(?:;|$)/);
  if (cookie && timingSafeEqual(Buffer.from(sign(cookie[1]), 'hex'), Buffer.from(cookie[2], 'hex'))) return cookie[1];

  const id = randomUUID();
  response.setHeader('Set-Cookie', `tt_player=${id}.${sign(id)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000`);
  return id;
}

function readBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    request.resume();
    throw new RequestError(415, 'Send the layout as JSON.');
  }
  return new Promise((resolve, reject) => {
    let length = 0;
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => {
      length += chunk.length;
      if (length > 4096) {
        reject(new RequestError(413, 'This layout is too large.'));
      } else {
        chunks.push(chunk);
      }
    });
    request.once('error', reject);
    request.once('end', () => {
      if (length > 4096) return;
      try {
        const body: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
        resolve(body as Record<string, unknown>);
      } catch {
        reject(new RequestError(400, 'The layout could not be read.'));
      }
    });
  });
}

export function makeApi(store: Store, now = () => new Date()) {
  return async (request: IncomingMessage, response: ServerResponse) => {
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(body));
    };

    try {
      const path = request.url?.split('?')[0];
      const puzzle = puzzleForDate(now());
      const player = identity(request, response, store.secret);
      if (path === '/api/puzzle' && request.method === 'GET') {
        return send(200, { puzzle, completed: !!store.getResult(puzzle.id, player) });
      }
      if (path === '/api/results' && request.method === 'GET') {
        const results = store.getResults(puzzle, player);
        return results ? send(200, results) : send(403, { error: 'Finish today’s puzzle to see the community network.' });
      }
      if (path === '/api/submit' && request.method === 'POST') {
        const body = await readBody(request);
        const currentTime = now();
        const current = puzzleForDate(currentTime);
        if (body.puzzleId !== current.id || body.version !== current.version) {
          return send(409, { error: 'A new daily map is available. Reload to play it.' });
        }
        const network = analyze(current, body.roadCells);
        if (network.score === null) {
          return send(422, { error: network.error ?? 'Connect all six routes before submitting.' });
        }
        const roadCells = (body.roadCells as Point[]).map(({ row, col }) => ({ row, col }));
        store.save(player, {
          puzzleId: current.id, roadCells, score: network.score,
          distanceSum: network.distanceSum, submittedAt: currentTime.toISOString(),
        });
        return send(200, store.getResults(current, player));
      }
      return send(404, { error: 'This endpoint does not exist.' });
    } catch (error) {
      if (error instanceof RequestError) return send(error.status, { error: error.message });
      console.error(error);
      return send(500, { error: 'The city server could not finish that request. Please try again.' });
    }
  };
}
