import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const BEE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bee.js');
const HARNESS = path.dirname(path.dirname(BEE));

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-cwd-'));
}

// A minimal consuming repo (the IN-010 shape): git + .hivemind +
// status.md — enough for the store-family commands to resolve
// per-repo and for report to regen.
function consumerRepo() {
  const dir = tmp();
  spawnSync('git', ['init'], { cwd: dir });
  fs.mkdirSync(path.join(dir, '.hivemind'));
  fs.writeFileSync(path.join(dir, '.hivemind', 'status.md'),
    '# Status\n\n## Notes\n\n- quiet\n');
  return dir;
}

function bee(cwd, args) {
  return spawnSync('node', [BEE, ...args], { cwd, encoding: 'utf8' });
}

function sha(p) {
  return createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

// The entry guard is reachable only by spawning the CLI; the
// documented install invokes it through a symlink from a consuming
// repo — so every case here spawns with a controlled cwd (IN-010).

test('report from a consuming repo writes that repo, never the harness', () => {
  const dir = consumerRepo();
  try {
    const harnessReport = path.join(HARNESS, '.hivemind', 'keeper-report.md');
    const before = sha(harnessReport);
    const r = bee(dir, ['report']);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(path.join(dir, '.hivemind', 'keeper-report.md')),
      'consumer report written');
    assert.match(r.stdout, /bee: writing .*keeper-report\.md/);
    assert.equal(sha(harnessReport), before, 'harness report untouched');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('inbox add from a consuming repo writes that repo store', () => {
  const dir = consumerRepo();
  try {
    const r = bee(dir, ['inbox', 'add', 'keeper', 'consumer ask']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(fs.readFileSync(path.join(dir, '.hivemind', 'inbox.toon'),
      'utf8'), /consumer ask/);
    assert.match(r.stdout, /bee: writing .*inbox\.toon/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('store commands refuse outside a .hivemind repo', () => {
  const dir = tmp();
  try {
    const cases = [
      ['report'], ['inbox', 'list'], ['capture', 'a thought'],
      ['memory', 'list'], ['park', 'list'], ['logbook'], ['glossary'],
    ];
    for (const args of cases) {
      const r = bee(dir, args);
      assert.equal(r.status, 1, `${args.join(' ')}: exit ${r.status}`);
      assert.match(r.stderr, /run bee init first/);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('explicit --report bypasses the .hivemind guard', () => {
  const dir = tmp();
  try {
    // --status/--store were removed with the zones (P9 task 4);
    // --report is the tracker's one path flag and stays guard-free
    const r = bee(dir, ['report', '--report', 'out.md']);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(path.join(dir, 'out.md')),
      'an explicit --report writes without a local .hivemind');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// The write side of the family, table-driven: every store writer
// lands in the consuming repo only (its harness counterpart
// byte-identical), and refuses from an unharnessed cwd (IN-012).
test('every store writer isolates the consumer repo and refuses unharnessed', () => {
  const cases = [
    { args: ['capture', 'a thought'],
      file: path.join('.hivemind', 'inbox.toon'),
      match: /a thought/,
      harness: path.join(HARNESS, '.hivemind', 'inbox.toon') },
    { args: ['park', 'add', 'a parked thought'],
      file: path.join('.hivemind', 'memory', 'parking-lot.toon'),
      match: /a parked thought/,
      harness: path.join(HARNESS, '.hivemind', 'memory',
        'parking-lot.toon') },
    { args: ['memory', 'add', 'a lesson', '--type', 'lesson'],
      file: path.join('.hivemind', 'memory', 'memory.toon'),
      match: /a lesson/,
      harness: path.join(HARNESS, '.hivemind', 'memory',
        'memory.toon') },
    { args: ['glossary', 'add', 'sample-term', 'sample gist'],
      file: path.join('.hivemind', 'glossary.toon'),
      match: /sample-term/,
      harness: path.join(HARNESS, '.hivemind', 'glossary.toon') },
  ];
  for (const c of cases) {
    const dir = consumerRepo();
    try {
      const before = sha(c.harness);
      const r = bee(dir, c.args);
      assert.equal(r.status, 0,
        `${c.args[0]}: ${r.stderr}`);
      assert.match(
        fs.readFileSync(path.join(dir, c.file), 'utf8'), c.match,
        `${c.args[0]}: store written in the consumer repo`);
      assert.match(r.stdout, /bee: writing /,
        `${c.args[0]}: write target announced`);
      assert.equal(sha(c.harness), before,
        `${c.args[0]}: harness counterpart untouched`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    const bare = tmp();
    try {
      const r = bee(bare, c.args);
      assert.equal(r.status, 1,
        `${c.args[0]} unharnessed: exit ${r.status}`);
      assert.match(r.stderr, /run bee init first/);
    } finally {
      fs.rmSync(bare, { recursive: true, force: true });
    }
  }
});

test('per-repo root follows the worktree, not the main checkout', () => {
  const dir = consumerRepo();
  const wt = dir + '-wt';
  try {
    const git = (...a) => spawnSync('git', a, { cwd: dir });
    git('add', '.hivemind');
    git('-c', 'user.email=t@t', '-c', 'user.name=t',
      'commit', '--quiet', '-m', 'x');
    git('worktree', 'add', '--quiet', wt, '-b', 'wt');
    const r = bee(wt, ['logbook']);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(
      r.stdout.includes(path.join(wt, '.hivemind', 'logbook')),
      `resolved the worktree store, got: ${r.stdout}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(wt, { recursive: true, force: true });
  }
});

test('plain non-git cwd with .hivemind resolves per-repo', () => {
  const dir = tmp();
  try {
    fs.mkdirSync(path.join(dir, '.hivemind'));
    const r = bee(dir, ['inbox', 'list']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /0 items/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the harness checkout resolves to itself', () => {
  const r = bee(HARNESS, ['inbox', 'list']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /open/);
});
