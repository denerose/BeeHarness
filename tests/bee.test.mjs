import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, VERSION } from '../bin/bee.js';

test('help exits 0 with usage', () => {
  const r = run(['help']);
  assert.equal(r.code, 0);
  assert.match(r.out, /usage:/);
});

test('no args = help', () => {
  assert.equal(run([]).code, 0);
});

test('unknown command exits 1', () => {
  const r = run(['bogus']);
  assert.equal(r.code, 1);
  assert.match(r.err, /unknown command/);
});

test('version prints VERSION', () => {
  assert.match(run(['version']).out, new RegExp(VERSION));
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-init-'));
}

test('init: adds skills entry, preserves other keys', () => {
  const dir = tmp();
  const sp = path.join(dir, 'settings.json');
  // The pre-existing entry must be a live path — D6 (P8 task 4)
  // prunes entries whose resolved path no longer exists.
  const other = path.join(dir, 'other-skills');
  fs.mkdirSync(other);
  fs.writeFileSync(sp, JSON.stringify({
    theme: 'dark',
    skills: [other],
  }, null, 2));
  const r = run(['init', '--settings', sp, '--machine', tmp()]);
  assert.equal(r.code, 0);
  const after = JSON.parse(fs.readFileSync(sp, 'utf8'));
  assert.equal(after.theme, 'dark');
  assert.deepEqual(after.skills,
    [other, BEE_SKILLS]);
});

test('init: --check on unregistered exits 1, writes nothing', () => {
  const dir = tmp();
  const sp = path.join(dir, 'settings.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const before = fs.readFileSync(sp, 'utf8');
  const r = run(['init', '--check', '--settings', sp]);
  assert.equal(r.code, 1);
  assert.match(r.err, /NOT registered/);
  assert.equal(fs.readFileSync(sp, 'utf8'), before);
});

test('init: already registered exits 0 (tilde entry)', () => {
  const dir = tmp();
  const sp = path.join(dir, 'settings.json');
  fs.writeFileSync(sp, JSON.stringify({
    skills: [BEE_SKILLS],
  }, null, 2));
  const r = run(['init', '--settings', sp, '--machine', tmp()]);
  assert.equal(r.code, 0);
  assert.match(r.out, /already registered/);
});

test('init: malformed settings exits 1, writes nothing', () => {
  const dir = tmp();
  const sp = path.join(dir, 'settings.json');
  fs.writeFileSync(sp, '{broken');
  const r = run(['init', '--settings', sp, '--machine', tmp()]);
  assert.equal(r.code, 1);
  assert.match(r.err, /cannot parse/);
});

test('init: missing settings file is created fresh', () => {
  const dir = tmp();
  const sp = path.join(dir, 'nested', 'settings.json');
  const r = run(['init', '--settings', sp, '--machine', tmp()]);
  assert.equal(r.code, 0);
  const after = JSON.parse(fs.readFileSync(sp, 'utf8'));
  assert.deepEqual(after.skills, [BEE_SKILLS]);
});

import { fileURLToPath } from 'node:url';
const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.join(TESTS_DIR, 'fixtures');
// What `bee init` registers: tilde form of this checkout's skills dir
// (bee.js derives it from its own location, so tests must too — the
// suite runs in worktrees where the checkout is not ~/BeeHarness).
const SKILLS_ABS = path.resolve(TESTS_DIR, '..', 'skills');
const BEE_SKILLS = SKILLS_ABS.startsWith(os.homedir() + path.sep)
  ? '~' + SKILLS_ABS.slice(os.homedir().length)
  : SKILLS_ABS;

// ---- AXI pass (P6 task 6): report help reachability

test('report: help exits 0 with the family usage (AXI 10)', () => {
  const r = run(['report', 'help']);
  assert.equal(r.code, 0);
  assert.match(r.out, /usage: bee report/);
});

test('report: misuse exits 1 with usage, never a raw parse error (AXI 10)', () => {
  const r = run(['report', '--bogus']);
  assert.equal(r.code, 1);
  assert.match(r.err, /usage: bee report/);
  assert.ok(!r.err.includes('TypeError'));
});
