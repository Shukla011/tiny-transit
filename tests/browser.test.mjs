import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { witnesses } from '../content/witnesses.ts';
import { toPoint } from '../shared/engine.ts';

test('mobile onboarding, keyboard editing, reload, submission, community, and replay', { timeout: 45_000 }, async t => {
  const server = spawn(process.execPath, ['server/index.ts'], {
    env: { ...process.env, PORT: '0', TINY_TRANSIT_DB: ':memory:' },
  });
  t.after(() => server.kill());
  const url = await new Promise((resolve, reject) => {
    server.stderr.on('data', chunk => process.stderr.write(chunk));
    server.once('error', reject);
    server.once('exit', code => reject(new Error(`Tiny Transit exited with status ${code}`)));
    server.stdout.on('data', chunk => {
      const url = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (url) resolve(url);
    });
  });
  const systemChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync(systemChrome) ? systemChrome : undefined),
  });
  t.after(() => browser.close());

  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.route('**/api/puzzle', async route => {
    await new Promise(resolve => setTimeout(resolve, 350));
    await route.continue();
  });
  await page.goto(url);
  await page.getByText('Loading today’s map…').waitFor();
  await page.getByRole('button', { name: 'How to play' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Try the tutorial' }).click();

  await page.getByRole('heading', { name: 'First Stop' }).waitFor();
  const tile = coordinate => page.getByRole('button', { name: new RegExp(`^${coordinate} `) });
  await tile('A2').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await tile('B2').getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Test Network' }).click();
  await page.getByRole('status').getByText('Home A → School · 2 steps').waitFor();
  assert.ok(await page.locator('.route-overlay').isVisible());
  assert.ok(!(await page.locator('.trip-animation').isVisible()));
  await tile('B3').click();
  await tile('C3').click();
  await page.getByText('Both destinations are connected.', { exact: false }).waitFor();
  await page.getByRole('button', { name: 'Play today’s puzzle' }).click();
  assert.equal(await page.locator('.tile').count(), 49);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  assert.ok(await page.getByRole('button', { name: 'Submit network' }).isDisabled());
  const puzzle = await (await context.request.get(url + '/api/puzzle')).json().then(data => data.puzzle);
  const blocked = puzzle.blockedCells[0];
  const name = ({ row, col }) => `${String.fromCharCode(65 + col)}${row + 1}`;
  await tile(name(blocked)).click();
  await page.getByRole('status').getByText(/protected|water/).waitFor();

  const offset = (Date.parse(puzzle.dateUTC) - Date.UTC(2026, 10, 28)) / 86_400_000;
  const roadCells = witnesses[((offset % 14) + 14) % 14].map(id => toPoint(id, 7));
  const first = tile(name(roadCells[0]));
  await first.click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  assert.equal(await first.getAttribute('aria-pressed'), 'false');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.equal(await first.getAttribute('aria-pressed'), 'true');
  await page.reload();
  await first.waitFor();
  assert.equal(await first.getAttribute('aria-pressed'), 'true');

  for (const road of roadCells.slice(1)) await tile(name(road)).click();
  await page.getByRole('button', { name: 'Test Network' }).click();
  await page.locator('.route-overlay').waitFor();
  await page.getByRole('button', { name: 'Submit network' }).click();
  await page.getByRole('heading', { name: 'City connected!' }).waitFor();
  await page.getByText('1 player finished', { exact: true }).waitFor();
  assert.equal(await page.getByText('Show community overlay').count(), 0);
  await page.reload();
  await page.getByRole('heading', { name: 'City connected!' }).waitFor();

  for (let i = 0; i < 4; i++) {
    const player = await browser.newContext();
    await player.request.get(url + '/api/puzzle');
    const response = await player.request.post(url + '/api/submit', {
      data: { puzzleId: puzzle.id, version: puzzle.version, roadCells },
    });
    assert.equal(response.status(), 200);
    await player.close();
  }
  await page.getByRole('button', { name: 'Refresh community' }).click();
  await page.getByRole('checkbox', { name: 'Show community overlay' }).check();
  assert.equal(await page.locator('.tile-heat').count(), roadCells.length);
  if (process.env.TINY_TRANSIT_QA_DIR) await page.screenshot({ path: process.env.TINY_TRANSIT_QA_DIR + '/mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Replay', exact: true }).click();
  await page.getByText('Unranked replay', { exact: true }).waitFor();
  assert.equal(await page.locator('.tile.road').count(), 0);
  await page.getByRole('button', { name: 'Back to results' }).click();
  await page.getByRole('heading', { name: 'City connected!' }).waitFor();
  assert.equal(await page.locator('.tile.road').count(), roadCells.length);
  assert.deepEqual(failures, []);

  const desktop = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  await desktop.goto(url);
  await desktop.getByRole('button', { name: 'Play today’s puzzle' }).waitFor();
  assert.equal(await desktop.evaluate(() => document.documentElement.scrollWidth), 1280);
  if (process.env.TINY_TRANSIT_QA_DIR) await desktop.screenshot({ path: process.env.TINY_TRANSIT_QA_DIR + '/desktop.png', fullPage: true });
});
