import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run } from '../bin/bee.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-pickup-snap-'));
}

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' })
    .toString();
}

function inDir(dir, fn) {
  const prev = process.cwd();
  process.chdir(dir);
  try {
    return fn();
  } finally {
    process.chdir(prev);
  }
}

test('pick-up snapshot-commits an untracked design doc, then stamps', () => {
  const dir = tmp();
  git(dir, 'init');
  git(dir, 'config', 'user.email', 'bee@test.local');
  git(dir, 'config', 'user.name', 'bee test');
  git(dir, 'commit',
    '--allow-empty', '--quiet', '-m', 'root');
  const designs = path.join(dir, '.hivemind', 'designs');
  fs.mkdirSync(designs, { recursive: true });
  const doc = path.join(designs, 'x-design.md');
  fs.writeFileSync(doc, '# X\n\n<!-- machine\nstatus: live\nphase: -\n' +
    'hash: -\nmerge: -\n-->\n\nbody\n');
  const r = inDir(dir, () =>
    run(['design', 'pick-up', '.hivemind/designs/x-design.md',
      '--phase', '9']));
  assert.equal(r.code, 0, r.err);
  git(dir, 'ls-files', '--error-unmatch',
    '.hivemind/designs/x-design.md'); // tracked — throws if not
  const shas = git(dir, 'log', '--format=%h', '-2').trim().split('\n');
  const subjects = git(dir, 'log', '--format=%s', '-2').trim()
    .split('\n');
  assert.match(subjects[0], /design pick-up/); // stamp commit
  assert.match(subjects[1], /design pick-up/); // snapshot commit
  const body = fs.readFileSync(doc, 'utf8');
  assert.match(body, /status: picked-up/);
  const m = /hash: (\S+)/.exec(body);
  assert.equal(m[1], shas[1], 'hash pins the snapshot (not HEAD)');
  assert.equal(git(dir, 'status', '--porcelain').trim(), '',
    'tree clean — the stamp rode its own commit');
});

test('pick-up of a clean committed live doc pins the prior commit', () => {
  const dir = tmp();
  git(dir, 'init');
  git(dir, 'config', 'user.email', 'bee@test.local');
  git(dir, 'config', 'user.name', 'bee test');
  git(dir, 'commit',
    '--allow-empty', '--quiet', '-m', 'root');
  const designs = path.join(dir, '.hivemind', 'designs');
  fs.mkdirSync(designs, { recursive: true });
  const doc = path.join(designs, 'x-design.md');
  fs.writeFileSync(doc, '# X\n\n<!-- machine\nstatus: live\nphase: -\n' +
    'hash: -\nmerge: -\n-->\n\nbody\n');
  git(dir, 'add', '.hivemind');
  git(dir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit',
    '--quiet', '-m', 'hand commit of a live design');
  const hand = git(dir, 'log', '-1', '--format=%h').trim();
  const r = inDir(dir, () =>
    run(['design', 'pick-up', '.hivemind/designs/x-design.md',
      '--phase', '9']));
  assert.equal(r.code, 0, r.err);
  const log = git(dir, 'log', '-1', '--format=%s');
  assert.match(log, /design pick-up/, 'only the stamp commit is new');
  const body = fs.readFileSync(doc, 'utf8');
  assert.match(body, /status: picked-up/);
  const m = /hash: (\S+)/.exec(body);
  assert.equal(m[1], hand, 'hash pins the prior hand commit');
  assert.equal(git(dir, 'status', '--porcelain').trim(), '',
    'tree clean');
});
