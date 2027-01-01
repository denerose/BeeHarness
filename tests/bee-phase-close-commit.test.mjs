import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run } from '../bin/bee.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-close-commit-'));
}

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).toString();
}

function seedRepo() {
  const dir = tmp();
  git(dir, 'init');
  git(dir, 'config', 'user.email', 'bee@test.local');
  git(dir, 'config', 'user.name', 'bee test');
  git(dir, 'commit',
    '--allow-empty', '--quiet', '-m', 'root');
  fs.mkdirSync(path.join(dir, '.hivemind', 'phases'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.hivemind', 'logbook'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.hivemind', 'plans'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.hivemind', 'phases', 'proj.md'),
    '| id | description | status | designs | plan | owner | escalations |\n' +
    '|---|---|---|---|---|---|---|\n' +
    '| P1 | test phase | in-progress | — | — | — | — |\n');
  git(dir, 'add', '.hivemind');
  git(dir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit',
    '--quiet', '-m', 'board');
  return dir;
}

test('close commits the row flip itself', () => {
  const dir = seedRepo();
  git(dir, 'checkout', '--quiet', '-b', 'phase/1');
  const entry = path.join(dir, '.hivemind', 'logbook',
    'p1-plan-task1-verify-r1.md');
  fs.writeFileSync(entry,
    '<!-- machine\nrole: po\ndate: 2027-01-01\nverdict: PASS\n' +
    'checks-run: 1\nplan: .hivemind/plans/p1-plan.md @ -\n' +
    'task: task-1\nlinks: -\n-->\n\nPASS\n');
  fs.writeFileSync(path.join(dir, '.hivemind', 'logbook',
    'p1-plan-decisions.toon'), 'D1: kickoff ruling\n');
  fs.writeFileSync(path.join(dir, '.hivemind', 'plans', 'p1-plan.md'),
    '<!-- machine\nphase: P1\nvalidation: task\nstate-source: checkboxes\n' +
    'targets:\n  - x\nchecks:\n  - id: task-1\n    cmd: true\n' +
    '    expect: exit 0\nsuite: true\n-->\n\n## Task 1: x\n\n- [x] done\n');
  git(dir, 'add', '.hivemind');
  git(dir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit',
    '--quiet', '-m', 'phase work');
  git(dir, 'checkout', '--quiet', 'main');
  const r = run(['phase', 'close', '1', '--root', dir]);
  assert.equal(r.code, 0, r.out + r.err);
  const log = git(dir, 'log', '--format=%s', '-3');
  assert.match(log, /P1 row: done, designs stamped at close/,
    'row-flip commit exists');
  const row = fs.readFileSync(
    path.join(dir, '.hivemind', 'phases', 'proj.md'), 'utf8');
  assert.match(row, /\| P1 \| test phase \| done \|/);
  assert.equal(git(dir, 'status', '--porcelain').trim(), '',
    'tree clean after close — nothing left for the operator');
});

test('re-run close after completion is a clean no-op', () => {
  const dir = seedRepo();
  git(dir, 'checkout', '--quiet', '-b', 'phase/1');
  const entry = path.join(dir, '.hivemind', 'logbook',
    'p1-plan-task1-verify-r1.md');
  fs.writeFileSync(entry,
    '<!-- machine\nrole: po\ndate: 2027-01-01\nverdict: PASS\n' +
    'checks-run: 1\nplan: .hivemind/plans/p1-plan.md @ -\n' +
    'task: task-1\nlinks: -\n-->\n\nPASS\n');
  fs.writeFileSync(path.join(dir, '.hivemind', 'logbook',
    'p1-plan-decisions.toon'), 'D1: kickoff ruling\n');
  fs.writeFileSync(path.join(dir, '.hivemind', 'plans', 'p1-plan.md'),
    '<!-- machine\nphase: P1\nvalidation: task\nstate-source: checkboxes\n' +
    'targets:\n  - x\nchecks:\n  - id: task-1\n    cmd: true\n' +
    '    expect: exit 0\nsuite: true\n-->\n\n## Task 1: x\n\n- [x] done\n');
  git(dir, 'add', '.hivemind');
  git(dir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit',
    '--quiet', '-m', 'phase work');
  git(dir, 'checkout', '--quiet', 'main');
  const r1 = run(['phase', 'close', '1', '--root', dir]);
  assert.equal(r1.code, 0, r1.out + r1.err);
  const before = git(dir, 'log', '--format=%h', '-1');
  // recreate the branch at the merged state — the interrupted-close
  // shape: branch exists, row already done
  git(dir, 'branch', 'phase/1', 'main');
  const r2 = run(['phase', 'close', '1', '--root', dir]);
  assert.equal(r2.code, 0, r2.out + r2.err);
  assert.match(r2.out, /already done/);
  const after = git(dir, 'log', '--format=%h', '-1');
  assert.equal(before, after, 'no new commit on the no-op re-run');
  assert.equal(git(dir, 'status', '--porcelain').trim(), '',
    'nothing left uncommitted');
});
