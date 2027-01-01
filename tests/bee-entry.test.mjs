import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../bin/bee.js';

const BEE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bee.js');

// The entry guard is reachable only by spawning the CLI — the other
// tests import run() directly — and the documented install invokes it
// through a symlink (~/.local/bin/bee), so both paths are spawned
// here. The defect's failure mode was a SILENT exit 0 with no output,
// so both status and stdout are asserted.

function beeVia(argv0, args) {
  const r = spawnSync('node', [argv0, ...args], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, VERSION + '\n');
}

test('entry guard fires on direct invocation', () => {
  beeVia(BEE, ['version']);
});

test('entry guard fires through a symlink (IN-009)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-entry-'));
  try {
    const link = path.join(dir, 'bee');
    fs.symlinkSync(BEE, link);
    beeVia(link, ['version']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
