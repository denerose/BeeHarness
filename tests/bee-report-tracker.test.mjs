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
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-tracker-'));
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

test('tracker renders the four sections from the stores', () => {
  const dir = consumerRepo();
  const s = path.join(dir, '.hivemind', 'inbox.toon');
  bee(dir, ['inbox', 'add', 'keeper', 'agent ask']);
  bee(dir, ['inbox', 'add', 'keeper', 'keeper thought',
    '--origin', 'keeper']);
  const r = bee(dir, ['report']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /## In flight/);
  assert.match(r.stdout, /## Done since/);
  assert.match(r.stdout, /## Needs the keeper/);
  assert.match(r.stdout, /## Next/);
  assert.match(r.stdout, /none/, 'empty sections render none');
  assert.ok(r.stdout.indexOf('keeper thought') <
    r.stdout.indexOf('agent ask'), 'keeper-origin pinned');
  const file = path.join(dir, '.hivemind', 'keeper-report.md');
  assert.ok(fs.existsSync(file), 'tracker file written');
  assert.match(fs.readFileSync(file, 'utf8'), /## Needs the keeper/);
  assert.match(r.stdout, /bee: writing .*keeper-report\.md/,
    'write target announced');
});

test('tracker shows the in-progress phase row and next', () => {
  const dir = consumerRepo();
  const phases = path.join(dir, '.hivemind', 'phases');
  fs.mkdirSync(phases);
  fs.writeFileSync(path.join(phases, 'proj.md'),
    '| id | description | status | designs | plan | owner | escalations |\n' +
    '|---|---|---|---|---|---|---|\n' +
    '| P1 | first build | in-progress | — | — | — | — |\n' +
    '| P2 | second build | planned | — | — | — | — |\n');
  const r = bee(dir, ['report']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /P1 · first build/);
  assert.match(r.stdout, /P2 · second build/);
});

test('--check prints without writing; removed flags error', () => {
  const dir = consumerRepo();
  const r = bee(dir, ['report', '--check']);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /bee: writing/);
  assert.ok(!fs.existsSync(path.join(dir, '.hivemind',
    'keeper-report.md')), 'nothing written under --check');
  const bad = bee(dir, ['report', '--status', 'x.md']);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /usage:/);
});
