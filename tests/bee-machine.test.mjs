import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run, updateMachineRegistryEntry } from '../bin/bee.js';

// Registry semantics (P12 task 2): commit is the LAST harness
// version successfully applied; `commit -` is the explicit
// unapplied marker. Consumers register through explicit --repo
// temp repos; the live harness/settings/registry are never
// touched. P12 task 5 adds the exported fresh-read mutation
// helper: the update run's per-repo advance, proven in-process
// (deterministic — no spawned CLI needed for the merge itself).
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

test('drifted consumer: DRIFTED — run bee update, commit unchanged', () => {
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
  assert.match(r.out, /DRIFTED — run bee update/);
  assert.ok(!r.out.includes('re-register'));
  // init never advances the applied commit — only update does
  assert.equal(fs.readFileSync(regPath, 'utf8'), stale);
  // a third run is still drifted, still unchanged
  const r2 = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r2.code, 0, r2.err);
  assert.match(r2.out, /DRIFTED — run bee update/);
  assert.equal(fs.readFileSync(regPath, 'utf8'), stale);
});

test('legacy central copies register as commit - (unapplied)', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  // legacy copies from a pre-P12 init: a central role, the README,
  // and both generic templates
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
  assert.match(r.out, /legacy central copies \(4\) — bee update required/);
  assert.match(r.out, /— registered .* @ - \(unapplied\)/);
  const lines = entryLines(machine);
  assert.equal(lines.length, 1);
  assert.ok(lines[0].startsWith(`${repo} :: commit - :: `),
    `entry: ${lines[0]}`);
  // init never deletes or classifies anything — copies remain
  assert.ok(fs.existsSync(path.join(repo, 'roles', 'power-planner.md')));
  assert.ok(fs.existsSync(
    path.join(repo, '.hivemind', 'designs', 'TEMPLATE.md')));
});

test('the unapplied marker round-trips: update-reachable, never in sync/DRIFTED', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  fs.mkdirSync(path.join(repo, 'roles'));
  fs.copyFileSync(path.join(ROOT, 'roles', 'task-orc.md'),
    path.join(repo, 'roles', 'task-orc.md'));
  run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  // the marker survives the store's reader: a later run sees the
  // entry as prior state — exactly how `bee update` will reach it
  const r = run(['init', '--check', '--settings', sp,
    '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /unapplied — bee update required/);
  assert.ok(!r.out.includes('in sync'));
  assert.ok(!r.out.includes('DRIFTED'));
  // write mode does not un-mark it either — update owns that
  const r2 = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r2.code, 0, r2.err);
  assert.match(r2.out, /unapplied — bee update required/);
  assert.ok(entryLines(machine)[0]
    .startsWith(`${repo} :: commit - :: `));
});

test('legacy copies with an existing entry: no advance, update required', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = tmpSettings(dir);
  const repo = consumerRepo(dir);
  // registered copy-free first (applied = running head)…
  run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  // …then legacy copies appear (an old checkout restored)
  fs.mkdirSync(path.join(repo, 'roles'));
  fs.copyFileSync(path.join(ROOT, 'roles', 'keeper-secretary.md'),
    path.join(repo, 'roles', 'keeper-secretary.md'));
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /legacy central copies \(1\) — bee update required/);
  // the applied commit is neither advanced nor reset to -
  assert.ok(entryLines(machine)[0]
    .startsWith(`${repo} :: commit ${headSha()} :: `));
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
  // (not a consumer, no legacy migration)
  const regPath = path.join(machine, 'registry.toon');
  fs.writeFileSync(regPath, fs.readFileSync(regPath, 'utf8')
    .replace(/commit [0-9a-f]+/, 'commit 0000000'));
  const r2 = run(['init', '--settings', sp, '--machine', machine,
    '--repo', ROOT]);
  assert.equal(r2.code, 0, r2.err);
  assert.match(r2.out, /DRIFTED — run bee update/);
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

// ---- updateMachineRegistryEntry (P12 task 5) ----------------------
// The fresh-read merge seam: the update run holds its selection
// snapshot from run start, but every per-repo advance re-reads
// the real store immediately before merging and writing.

const MACHINE_HEADER =
  '# bee machine registry — one line per harnessed repo\n' +
  '# repo :: <absolute path> :: commit <last harness version ' +
  'successfully applied> :: <ISO date>\n' +
  '# commit - :: unapplied — registered for bee update, not yet ' +
  'migrated\n';

function registryBytes(machine) {
  return fs.readFileSync(path.join(machine, 'registry.toon'), 'utf8');
}

// The caller-side snapshot stand-in: what readMachineRegistry
// handed the update run at selection time.
function readRegistryEntries(machine) {
  return registryBytes(machine).split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const parts = l.split(' :: ');
      return { repo: parts[0],
        commit: parts[1].slice('commit '.length), date: parts[2] };
    });
}

test('fresh-read merge: a stale snapshot never clobbers concurrent registrations', () => {
  const machine = tmp();
  const repoA = path.join(machine, 'repo-a');
  const repoB = path.join(machine, 'repo-b');
  fs.mkdirSync(machine, { recursive: true });
  fs.writeFileSync(path.join(machine, 'registry.toon'),
    MACHINE_HEADER +
    `${repoA} :: commit aaaaaaa :: 2027-01-01T00:00:00+00:00\n`);
  // the caller's all-run snapshot, read BEFORE the mutation
  // (retained deliberately — the helper must never see it)
  const staleSnapshot = readRegistryEntries(machine);
  // a concurrent unrelated registration lands in the REAL store
  // after the snapshot was taken
  fs.appendFileSync(path.join(machine, 'registry.toon'),
    `${repoB} :: commit bbbbbbb :: 2027-01-02T00:00:00+00:00\n`);
  const r = updateMachineRegistryEntry(machine, repoA, 'ccccccc',
    '2027-01-03T00:00:00+00:00');
  assert.equal(r.changed, true);
  // the unrelated entry survives; order is preserved (A stays
  // first); the advanced entry carries its new commit + date
  const lines = entryLines(machine);
  assert.deepEqual(lines, [
    `${repoA} :: commit ccccccc :: 2027-01-03T00:00:00+00:00`,
    `${repoB} :: commit bbbbbbb :: 2027-01-02T00:00:00+00:00`,
  ]);
  // the stale snapshot itself is untouched (it was never a write
  // source) — proof the write came from the fresh read
  assert.deepEqual(staleSnapshot.map((e) => e.repo), [repoA]);
});

test('idempotent: an entry already at the target commit writes nothing', () => {
  const machine = tmp();
  const repoA = path.join(machine, 'repo-a');
  fs.mkdirSync(machine, { recursive: true });
  const before = MACHINE_HEADER +
    `${repoA} :: commit ccccccc :: 2027-01-01T00:00:00+00:00\n`;
  fs.writeFileSync(path.join(machine, 'registry.toon'), before);
  const r = updateMachineRegistryEntry(machine, repoA, 'ccccccc',
    '2027-09-09T00:00:00+00:00');
  assert.equal(r.changed, false);
  // byte-identical — not even the date moves
  assert.equal(registryBytes(machine), before);
});

test('a genuinely absent entry appends instead of failing or unregistering', () => {
  const machine = tmp();
  const repoA = path.join(machine, 'repo-a');
  const repoC = path.join(machine, 'repo-c');
  fs.mkdirSync(machine, { recursive: true });
  fs.writeFileSync(path.join(machine, 'registry.toon'),
    MACHINE_HEADER +
    `${repoA} :: commit aaaaaaa :: 2027-01-01T00:00:00+00:00\n`);
  const r = updateMachineRegistryEntry(machine, repoC, 'ccccccc',
    '2027-01-03T00:00:00+00:00');
  assert.equal(r.changed, true);
  const lines = entryLines(machine);
  assert.deepEqual(lines, [
    `${repoA} :: commit aaaaaaa :: 2027-01-01T00:00:00+00:00`,
    `${repoC} :: commit ccccccc :: 2027-01-03T00:00:00+00:00`,
  ]);
});

test('an empty/absent store starts from zero entries', () => {
  const machine = tmp();
  fs.mkdirSync(machine, { recursive: true });
  const repoA = path.join(machine, 'repo-a');
  const r = updateMachineRegistryEntry(machine, repoA, 'ccccccc',
    '2027-01-03T00:00:00+00:00');
  assert.equal(r.changed, true);
  assert.deepEqual(entryLines(machine),
    [`${repoA} :: commit ccccccc :: 2027-01-03T00:00:00+00:00`]);
});
