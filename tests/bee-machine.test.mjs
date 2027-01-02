import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run } from '../bin/bee.js';

// Registry semantics (rectification 2027-01-02): commit is the
// harness HEAD the repo's init ran with; a legacy `commit -`
// marker from retired tooling stays readable and is never
// rewritten — only its keeper resolves it. Consumers register
// through explicit --repo temp repos; the live
// harness/settings/registry are never touched.
const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-machine-'));
}

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd }).toString();
}

function tmpSettings(dir) {
  const sp = path.join(dir, 'settings.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  return sp;
}

// A throwaway consumer repo (git init'd, no central copies).
function consumerRepo(dir, name = 'consumer') {
  const repo = path.join(dir, name);
  fs.mkdirSync(repo);
  git(repo, 'init');
  return repo;
}

function entryLines(machine) {
  return fs.readFileSync(path.join(machine, 'registry.toon'), 'utf8')
    .split('\n').filter((l) => l && !l.startsWith('#'));
}

function headSha() {
  return git(ROOT, 'rev-parse', 'HEAD').trim();
}

test('fresh copy-free registration records the running harness HEAD', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /machine registry: .* — registered .* @ [0-9a-f]{7}/);
  assert.match(r.out, /in sync/);
  const lines = entryLines(machine);
  assert.equal(lines.length, 1);
  assert.ok(lines[0].startsWith(`${repo} :: commit ${headSha()} :: `),
    `entry: ${lines[0]}`);
});

test('plain re-init leaves a registered consumer entry untouched', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  const before = fs.readFileSync(path.join(machine, 'registry.toon'),
    'utf8');
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /in sync/);
  // no re-registration: the applied commit (and date) never move
  assert.ok(!r.out.includes('machine registry:'));
  assert.equal(
    fs.readFileSync(path.join(machine, 'registry.toon'), 'utf8'),
    before);
});

test('drifted consumer: DRIFTED — harness moved, commit unchanged', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  // a forged stale entry forces drift without mutating the harness
  const regPath = path.join(machine, 'registry.toon');
  const stale = fs.readFileSync(regPath, 'utf8')
    .replace(/commit [0-9a-f]+/, 'commit 0000000');
  fs.writeFileSync(regPath, stale);
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out,
    /DRIFTED — harness moved since this repo's registration/);
  assert.ok(!r.out.includes('re-register'));
  // init never advances the registered commit — only a fresh
  // registration writes one
  assert.equal(fs.readFileSync(regPath, 'utf8'), stale);
  // a third run is still drifted, still unchanged
  const r2 = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r2.code, 0, r2.err);
  assert.match(r2.out,
    /DRIFTED — harness moved since this repo's registration/);
  assert.equal(fs.readFileSync(regPath, 'utf8'), stale);
});

test('legacy central copies: removed, registered at HEAD, in sync', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  // legacy copies from a pre-P12 init: a central role, the README,
  // and both generic templates — current central bytes, so every
  // candidate matches and init removes them all
  fs.mkdirSync(path.join(repo, 'roles'));
  fs.copyFileSync(path.join(ROOT, 'roles', 'power-planner.md'),
    path.join(repo, 'roles', 'power-planner.md'));
  fs.copyFileSync(path.join(ROOT, 'roles', 'README.md'),
    path.join(repo, 'roles', 'README.md'));
  fs.mkdirSync(path.join(repo, '.hivemind', 'phases'),
    { recursive: true });
  fs.copyFileSync(path.join(ROOT, '.hivemind', 'phases', 'TEMPLATE.md'),
    path.join(repo, '.hivemind', 'phases', 'TEMPLATE.md'));
  fs.mkdirSync(path.join(repo, '.hivemind', 'designs'),
    { recursive: true });
  fs.copyFileSync(path.join(ROOT, '.hivemind', 'designs', 'TEMPLATE.md'),
    path.join(repo, '.hivemind', 'designs', 'TEMPLATE.md'));
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  for (const rel of ['roles/README.md', 'roles/power-planner.md',
    '.hivemind/phases/TEMPLATE.md',
    '.hivemind/designs/TEMPLATE.md']) {
    assert.ok(r.out.includes(`removed ${rel}\n`),
      `missing line: removed ${rel}`);
    assert.ok(!fs.existsSync(path.join(repo, rel)),
      `must be removed: ${rel}`);
  }
  assert.match(r.out, /in sync/);
  const lines = entryLines(machine);
  assert.equal(lines.length, 1);
  assert.ok(lines[0].startsWith(`${repo} :: commit ${headSha()} :: `),
    `entry: ${lines[0]}`);
});

test('legacy marker entries: reported, never rewritten', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  // forge the retired tooling's marker into the entry — the store
  // must keep reading it without ever rewriting it
  const regPath = path.join(machine, 'registry.toon');
  fs.writeFileSync(regPath, fs.readFileSync(regPath, 'utf8')
    .replace(/commit [0-9a-f]+/, 'commit -'));
  const r = run(['init', '--check', '--settings', sp,
    '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out,
    /unapplied — legacy marker \(update tooling retired\)/);
  assert.match(r.out, /remove the entry to re-register/);
  assert.ok(!r.out.includes('in sync'));
  assert.ok(!r.out.includes('DRIFTED'));
  // write mode does not rewrite it either — only its keeper does,
  // by removing the entry so a later init re-registers
  const r2 = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r2.code, 0, r2.err);
  assert.match(r2.out,
    /unapplied — legacy marker \(update tooling retired\)/);
  assert.ok(entryLines(machine)[0]
    .startsWith(`${repo} :: commit - :: `));
});

test('legacy copies with an existing entry: removed, entry untouched', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  // registered copy-free first (commit = running head)…
  run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  const before = fs.readFileSync(path.join(machine, 'registry.toon'),
    'utf8');
  // …then a legacy copy appears (an old checkout restored)
  fs.mkdirSync(path.join(repo, 'roles'));
  fs.copyFileSync(path.join(ROOT, 'roles', 'keeper-secretary.md'),
    path.join(repo, 'roles', 'keeper-secretary.md'));
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.ok(r.out.includes('removed roles/keeper-secretary.md\n'));
  assert.ok(!fs.existsSync(
    path.join(repo, 'roles', 'keeper-secretary.md')));
  // the entry is neither advanced nor rewritten
  assert.equal(
    fs.readFileSync(path.join(machine, 'registry.toon'), 'utf8'),
    before);
});

test('harness exception: the harness entry may advance on init', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  // the harness repo itself: scaffold skipped, registration runs
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', ROOT]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out,
    /harness repo — scaffolding \+ managed block skipped/);
  // forge drift; a re-init advances the harness entry back to head
  // (not a consumer, no legacy copies)
  const regPath = path.join(machine, 'registry.toon');
  fs.writeFileSync(regPath, fs.readFileSync(regPath, 'utf8')
    .replace(/commit [0-9a-f]+/, 'commit 0000000'));
  const r2 = run(['init', '--settings', sp, '--machine', machine,
    '--repo', ROOT]);
  assert.equal(r2.code, 0, r2.err);
  assert.match(r2.out,
    /DRIFTED — harness moved since this repo's registration/);
  assert.match(r2.out, /machine registry: .* — registered .* @ [0-9a-f]{7}/);
  assert.ok(entryLines(machine)[0].includes(`commit ${headSha()}`));
  // converged: in sync again
  const r3 = run(['init', '--settings', sp, '--machine', machine,
    '--repo', ROOT]);
  assert.equal(r3.code, 0, r3.err);
  assert.match(r3.out, /in sync/);
});

test('--check reports without writing the registry', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  const r = run(['init', '--check', '--settings', sp,
    '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 1); // skills NOT registered drives exit 1 (P2 rule)
  assert.match(r.err, /NOT registered/);
  assert.ok(!fs.existsSync(path.join(machine, 'registry.toon')),
    '--check must not create the registry');
});

test('fresh registration keeps unrelated entries (read-modify-write)', () => {
  const dir = tmp();
  const machine = tmp();
  fs.mkdirSync(machine, { recursive: true });
  fs.writeFileSync(path.join(machine, 'registry.toon'),
    '/elsewhere/other :: commit abcdef1 :: 2026-01-01T00:00:00+00:00\n');
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  const after = entryLines(machine);
  assert.equal(after.length, 2);
  assert.ok(after.some((l) => l.startsWith('/elsewhere/other ::')));
  assert.ok(after.some((l) => l.startsWith(`${repo} ::`)));
});

