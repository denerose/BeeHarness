import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../bin/bee.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-keeper-class-'));
}

function store(dir) {
  return path.join(dir, 'inbox.toon');
}

test('list pins keeper-origin first within a group', () => {
  const dir = tmp();
  const s = store(dir);
  run(['inbox', 'add', 'keeper', 'agent suggestion older', '--store', s]);
  run(['inbox', 'add', 'keeper', 'keeper thought newer',
    '--origin', 'keeper', '--store', s]);
  const r = run(['inbox', 'list', '--store', s]);
  assert.equal(r.code, 0, r.err);
  const keeperAt = r.out.indexOf('keeper thought newer');
  const agentAt = r.out.indexOf('agent suggestion older');
  assert.ok(keeperAt !== -1 && agentAt !== -1, 'both items listed');
  assert.ok(keeperAt < agentAt, 'keeper-origin pinned above agent-origin');
  assert.match(r.out, /keeper \(1 open/);
  assert.match(r.out, /other \(1 open/);
});

test('render region pins keeper-origin first within a group', () => {
  const dir = tmp();
  const s = store(dir);
  const st = path.join(dir, 'status.md');
  fs.writeFileSync(st, '# Status\n\n## Notes\n\n- x\n');
  run(['inbox', 'add', 'keeper', 'agent note', '--store', s]);
  run(['inbox', 'add', 'keeper', 'keeper note',
    '--origin', 'keeper', '--store', s]);
  const r = run(['inbox', 'render', '--store', s, '--status', st]);
  assert.equal(r.code, 0, r.err);
  const text = fs.readFileSync(st, 'utf8');
  assert.ok(text.indexOf('keeper note') < text.indexOf('agent note'),
    'keeper-origin pinned in the rendered region');
});

test('done on a keeper-origin item records the origin line', () => {
  const dir = tmp();
  const s = store(dir);
  run(['inbox', 'add', 'keeper', 'keeper thought',
    '--origin', 'keeper', '--store', s]);
  const r = run(['inbox', 'done', 'IN-001', '--note', 'keeper said drop',
    '--store', s]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /keeper-origin/);
  const text = fs.readFileSync(s, 'utf8');
  assert.match(text, /state: done/);
});

test('agent-origin items keep the plain done output', () => {
  const dir = tmp();
  const s = store(dir);
  run(['inbox', 'add', 'keeper', 'agent note', '--store', s]);
  const r = run(['inbox', 'done', 'IN-001', '--store', s]);
  assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.out, /keeper-origin/);
});
