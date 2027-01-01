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
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-status-view-'));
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

test('render regenerates the whole file — hand edits revert', () => {
  const dir = consumerRepo();
  const st = path.join(dir, '.hivemind', 'status.md');
  fs.writeFileSync(st, '# hand-written\n\n## Awaiting keeper\n\n- old\n');
  bee(dir, ['inbox', 'add', 'keeper', 'live ask']);
  const r = bee(dir, ['inbox', 'render']);
  assert.equal(r.status, 0, r.stderr);
  const text = fs.readFileSync(st, 'utf8');
  assert.doesNotMatch(text, /hand-written/, 'hand prose replaced');
  assert.match(text, /derived view/);
  assert.match(text, /## Awaiting keeper/);
  assert.match(text, /live ask/);
  assert.match(text, /## Pointers/);
  assert.match(r.stdout, /bee: writing .*status\.md/);
});

test('render carries the keeper-origin pinning into the queue', () => {
  const dir = consumerRepo();
  bee(dir, ['inbox', 'add', 'keeper', 'agent ask']);
  bee(dir, ['inbox', 'add', 'keeper', 'keeper note',
    '--origin', 'keeper']);
  const r = bee(dir, ['inbox', 'render']);
  assert.equal(r.status, 0, r.stderr);
  const text = fs.readFileSync(
    path.join(dir, '.hivemind', 'status.md'), 'utf8');
  assert.ok(text.indexOf('keeper note') < text.indexOf('agent ask'));
});

test('--check prints, writes nothing', () => {
  const dir = consumerRepo();
  const st = path.join(dir, '.hivemind', 'status.md');
  fs.writeFileSync(st, '# original\n');
  const r = bee(dir, ['inbox', 'render', '--check']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Awaiting keeper/);
  assert.equal(fs.readFileSync(st, 'utf8'), '# original\n');
});
