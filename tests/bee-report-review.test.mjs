import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BEE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bee.js');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-review-'));
}

function consumerRepo() {
  const dir = tmp();
  spawnSync('git', ['init'], { cwd: dir });
  fs.mkdirSync(path.join(dir, '.hivemind'));
  return dir;
}

function bee(cwd, args) {
  return spawnSync('node', [BEE, ...args], { cwd, encoding: 'utf8' });
}

test('review digests keeper items, marks candidates, stamps the walk', () => {
  const dir = consumerRepo();
  bee(dir, ['park', 'add', 'deferred thing', '--unpark-when',
    'later', '--store', path.join(dir, '.hivemind', 'memory',
      'parking-lot.toon')]);
  const parkId = 'PL-001';
  bee(dir, ['inbox', 'add', 'keeper',
    `revisit ${parkId} when quiet`]);
  const r = bee(dir, ['report', 'review']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /IN-001 · \d+d? · revisit PL-001 when quiet/);
  assert.match(r.stdout, /PL-001 · parked/);
  assert.match(r.stdout, /resolutions run through the store commands/);
  const cfg = path.join(dir, '.hivemind', 'report-walk.toon');
  assert.match(fs.readFileSync(cfg, 'utf8'), /walk: /,
    'walk stamp written');
  assert.match(r.stdout, /bee: writing .*report-walk\.toon/);
});

test('review flags stale items without dropping them', () => {
  const dir = consumerRepo();
  const s = path.join(dir, '.hivemind', 'inbox.toon');
  const r0 = bee(dir, ['inbox', 'add', 'keeper', 'old ask']);
  assert.equal(r0.status, 0, r0.stderr);
  // backdate the item's opened stamp
  const text = fs.readFileSync(s, 'utf8')
    .replace(/opened: [^\n]+/, 'opened: 2026-11-01T00:00:00+11:00');
  fs.writeFileSync(s, text);
  const r = bee(dir, ['report', 'review']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /STALE/);
  assert.match(fs.readFileSync(s, 'utf8'), /state: open/,
    'item untouched — flags only');
});

test('candidate detection: resolved park + done phase', () => {
  const dir = consumerRepo();
  const park = path.join(dir, '.hivemind', 'memory', 'parking-lot.toon');
  bee(dir, ['park', 'add', 'settled thing', '--store', park]);
  bee(dir, ['park', 'resolve', 'PL-001', '--how', 'done', '--store', park]);
  bee(dir, ['inbox', 'add', 'keeper', 'PL-001 follow-up']);
  const phases = path.join(dir, '.hivemind', 'phases');
  fs.mkdirSync(phases);
  fs.writeFileSync(path.join(phases, 'proj.md'),
    '| id | description | status | designs | plan | owner | escalations |\n' +
    '|---|---|---|---|---|---|---|\n' +
    '| P2 | landed build | done | — | — | — | — |\n');
  bee(dir, ['inbox', 'add', 'keeper', 'P2 follow-up']);
  const r = bee(dir, ['report', 'review']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /resolution candidate: PL-001 resolved/);
  assert.match(r.stdout, /resolution candidate: P2 done/);
});
