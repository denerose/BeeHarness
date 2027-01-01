import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../bin/bee.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-capture-origin-'));
}

test('capture default origin stays capture', () => {
  const dir = tmp();
  const s = path.join(dir, 'inbox.toon');
  const r = run(['capture', 'a thought', '--store', s]);
  assert.equal(r.code, 0, r.err);
  assert.match(fs.readFileSync(s, 'utf8'), /origin: capture/);
});

test('capture --origin keeper stamps the class', () => {
  const dir = tmp();
  const s = path.join(dir, 'inbox.toon');
  const r = run(['capture', 'keeper aside', '--origin', 'keeper',
    '--store', s]);
  assert.equal(r.code, 0, r.err);
  assert.match(fs.readFileSync(s, 'utf8'), /origin: keeper/);
});

test('capture rejects multi-line origin', () => {
  const dir = tmp();
  const s = path.join(dir, 'inbox.toon');
  const r = run(['capture', 'x', '--origin', 'two\nlines', '--store', s]);
  assert.equal(r.code, 1);
  assert.match(r.err, /single-line/);
});
