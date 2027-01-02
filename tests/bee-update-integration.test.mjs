// tests/bee-update-integration.test.mjs — spawned integration
// suite for `bee update` stage B's consumer classification and
// migration (P12 task 4). Every fixture is a temp harness repo
// (working bin/roles/skills/scripts + tracked templates, committed
// and pushed to a local BARE remote) plus temp consumers, temp
// settings, and a temp machine registry. The live harness, live
// settings, and live registry are NEVER fixtures.
//
// Pinned scenarios (the plan's task-4 contract): current central
// copies, historical central copies without consumer-history
// proof (D3 as amended by D11), deleting commits skipped in the
// central-history walk (D16), unmatched copies, explicit
// overrides, project-specific roles, shallow central history,
// dirty-no-pending, dirty-pending (untracked-only dirty + pending
// removals → blocked-dirty, zero consumer writes), corrupt fences,
// idempotent second runs, no consumer commits or pushes, write
// containment, and check-mode `would-update` without writes.
// Unmatched and override bytes are asserted explicitly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..');

const MANAGED_START = '<!-- bee:managed:start -->';
const MANAGED_END = '<!-- bee:managed:end -->';

const REGISTRY_HEADER =
  '# bee machine registry — one line per harnessed repo\n' +
  '# repo :: <absolute path> :: commit <last harness version ' +
  'successfully applied> :: <ISO date>\n' +
  '# commit - :: unapplied — registered for bee update, not yet ' +
  'migrated\n';

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-update-int-'));
}

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' });
}

// `bee update` under test — always spawned from the fixture
// harness, never the live checkout.
function beeUpdate(harness, args, opts = {}) {
  return spawnSync(process.execPath,
    [path.join(harness, 'bin', 'bee.js'), 'update', ...args],
    { cwd: opts.cwd ?? harness, encoding: 'utf8' });
}

function configureRepo(repo) {
  git(repo, 'config', 'user.email', 'bee@test');
  git(repo, 'config', 'user.name', 'bee-test');
  git(repo, 'config', 'commit.gpgsign', 'false');
}

function commitIn(repo, message) {
  git(repo, 'add', '-A');
  git(repo, 'commit', '--allow-empty', '-m', message);
}

// The working implementation, copied into a seed repo and pushed
// to a local bare remote; the fixture harness is a CLONE (branch
// main, upstream origin/main). Same pattern as
// tests/bee-update.test.mjs.
function harnessFixture() {
  const dir = tmp();
  const seed = path.join(dir, 'seed');
  fs.mkdirSync(seed, { recursive: true });
  for (const rel of ['bin', 'roles', 'skills', 'scripts']) {
    fs.cpSync(path.join(ROOT, rel), path.join(seed, rel),
      { recursive: true });
  }
  fs.copyFileSync(path.join(ROOT, 'package.json'),
    path.join(seed, 'package.json'));
  fs.copyFileSync(path.join(ROOT, '.gitignore'),
    path.join(seed, '.gitignore'));
  for (const d of ['designs', 'phases']) {
    fs.mkdirSync(path.join(seed, '.hivemind', d), { recursive: true });
    fs.copyFileSync(path.join(ROOT, '.hivemind', d, 'TEMPLATE.md'),
      path.join(seed, '.hivemind', d, 'TEMPLATE.md'));
  }
  git(seed, 'init', '-b', 'main');
  configureRepo(seed);
  git(seed, 'add', '-A');
  git(seed, 'commit', '-m', 'seed harness');
  const bare = path.join(dir, 'remote.git');
  git(seed, 'init', '--bare', '-b', 'main', bare);
  git(seed, 'remote', 'add', 'origin', bare);
  git(seed, 'push', '--quiet', 'origin', 'main');
  const harness = path.join(dir, 'harness');
  git(dir, 'clone', '--quiet', bare, harness);
  configureRepo(harness);
  return { dir, seed, bare, harness };
}

function short(sha) {
  return sha.slice(0, 7);
}

// Central history with real content changes: h1 = seed head,
// h2 = one advanced commit (a central role file's content changed
// and pushed). The default harness clone stays AT h1 (behind —
// write mode exercises the real pull + re-exec); `pulled` fast-
// forwards it to h2 first (equal — check mode can classify); a
// `shallow` harness is a fresh depth-1 clone at h2 (shallow
// central history).
function integrationFixture(opts = {}) {
  const fx = harnessFixture();
  fx.h1 = git(fx.seed, 'rev-parse', 'HEAD').trim();
  fs.appendFileSync(path.join(fx.seed, 'roles', 'task-orc.md'),
    '\n<!-- central advance -->\n');
  commitIn(fx.seed, 'advance: central role content');
  git(fx.seed, 'push', '--quiet', 'origin', 'main');
  fx.h2 = git(fx.seed, 'rev-parse', 'HEAD').trim();
  fx.settings = path.join(fx.dir, 'settings.json');
  fs.writeFileSync(fx.settings, JSON.stringify({ skills: [] }, null, 2));
  fx.machine = path.join(fx.dir, 'machine');
  fs.mkdirSync(fx.machine, { recursive: true });
  fs.writeFileSync(path.join(fx.machine, 'registry.toon'),
    REGISTRY_HEADER);
  if (opts.shallow) {
    // --depth is ignored for plain local clone paths; the file://
    // URL forces the real transport so the clone is genuinely
    // shallow (depth 1, only h2's history visible).
    const shallow = path.join(fx.dir, 'harness-shallow');
    git(fx.dir, 'clone', '--depth', '1', '--quiet',
      'file://' + fs.realpathSync(fx.bare), shallow);
    configureRepo(shallow);
    fx.harness = shallow;
  } else if (opts.pulled) {
    git(fx.harness, 'pull', '--quiet', '--ff-only');
  }
  return fx;
}

function addRegistryEntry(fx, repo, commit) {
  const reg = path.join(fx.machine, 'registry.toon');
  const text = fs.readFileSync(reg, 'utf8');
  fs.writeFileSync(reg,
    (text.endsWith('\n') ? text : text + '\n') +
    `${repo} :: commit ${commit} :: 2027-01-01T00:00:00+00:00\n`);
}

// A temp consumer repo: committed `files`, plus optional
// UNCOMMITTED `untracked` files (untracked-only dirtiness).
// `register` ('-' or a sha) adds the machine-registry entry.
// The commit message deliberately carries NO init provenance —
// D3/D11: consumer history is never consulted.
function makeConsumer(fx, opts = {}) {
  const consumer = path.join(fx.dir, `consumer-${opts.name}`);
  fs.mkdirSync(consumer, { recursive: true });
  git(consumer, 'init', '-b', 'main');
  configureRepo(consumer);
  fs.writeFileSync(path.join(consumer, 'README.md'), `${opts.name}\n`);
  for (const [rel, content] of Object.entries(opts.files ?? {})) {
    const p = path.join(consumer, ...rel.split('/'));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
  git(consumer, 'add', '-A');
  git(consumer, 'commit', '-m',
    opts.commitMsg ?? `consumer ${opts.name} seed`);
  for (const [rel, content] of Object.entries(opts.untracked ?? {})) {
    const p = path.join(consumer, ...rel.split('/'));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
  if (opts.register !== undefined) {
    addRegistryEntry(fx, consumer, opts.register);
  }
  return { consumer };
}

function argsFor(fx, extra = []) {
  return ['--settings', fx.settings, '--machine', fx.machine, ...extra];
}

// Content hash over every regular file under root (dot-dirs
// included), sorted by relative path — byte-for-byte evidence.
function hashTree(root) {
  const st = fs.statSync(root);
  if (st.isFile()) {
    return crypto.createHash('sha256').update(fs.readFileSync(root))
      .digest('hex');
  }
  const entries = [];
  const walk = (dir, rel) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const child = path.join(dir, ent.name);
      const crel = rel === '' ? ent.name : `${rel}/${ent.name}`;
      if (ent.isDirectory()) walk(child, crel);
      else if (ent.isFile()) {
        entries.push(`${crel} ${crypto.createHash('sha256')
          .update(fs.readFileSync(child)).digest('hex')}`);
      }
    }
  };
  walk(root, '');
  entries.sort();
  return crypto.createHash('sha256').update(entries.join('\n'))
    .digest('hex');
}

function read(consumer, rel) {
  return fs.readFileSync(path.join(consumer, ...rel.split('/')));
}

function exists(consumer, rel) {
  return fs.existsSync(path.join(consumer, ...rel.split('/')));
}

function clean(fx) {
  fs.rmSync(fx.dir, { recursive: true, force: true });
}

test('write: current central copies (role + template) migrate — updated, no commit, no push', () => {
  const fx = integrationFixture();
  try {
    const role = git(fx.seed, 'show', `${fx.h2}:roles/task-orc.md`);
    const tpl = git(fx.seed, 'show',
      `${fx.h2}:.hivemind/phases/TEMPLATE.md`);
    const { consumer } = makeConsumer(fx, { name: 'c', register: fx.h1,
      files: {
        'roles/task-orc.md': role,
        '.hivemind/phases/TEMPLATE.md': tpl,
      } });
    // a consumer remote proves the update never pushes
    const cr = path.join(fx.dir, 'consumer-remote.git');
    git(consumer, 'init', '--bare', '-b', 'main', cr);
    git(consumer, 'remote', 'add', 'origin', cr);
    git(consumer, 'push', '--quiet', 'origin', 'main');
    const remoteBefore = git(cr, 'rev-parse', 'HEAD').trim();
    const logBefore = git(consumer, 'rev-list', '--count', 'HEAD')
      .trim();
    const machineBefore = read(fx.machine, 'registry.toon').toString();
    const settingsBefore = fs.readFileSync(fx.settings, 'utf8');

    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout,
      /stage A — git pull --ff-only \(origin\/main → main\)/);
    assert.match(r.stdout, /marker stage-b-1/);
    // the harness changed ONLY through the fast-forward pull
    assert.equal(git(fx.harness, 'rev-parse', 'HEAD').trim(), fx.h2);
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — updated · applied ${short(fx.h1)} · ` +
      `central ${short(fx.h2)}`));
    assert.match(r.stdout,
      /removed roles\/task-orc\.md \(central content match: current\)/);
    assert.match(r.stdout, new RegExp(
      'removed \\.hivemind/phases/TEMPLATE\\.md ' +
      '\\(central content match: current\\)'));
    // both copies gone, deletions unstaged (never committed)
    assert.ok(!exists(consumer, 'roles/task-orc.md'));
    assert.ok(!exists(consumer, '.hivemind/phases/TEMPLATE.md'));
    const st = git(consumer, 'status', '--porcelain');
    assert.ok(st.split('\n').includes(' D roles/task-orc.md'), st);
    assert.ok(st.split('\n')
      .includes(' D .hivemind/phases/TEMPLATE.md'), st);
    // no commits, no pushes, registry and settings untouched
    assert.equal(
      git(consumer, 'rev-list', '--count', 'HEAD').trim(), logBefore);
    assert.equal(git(cr, 'rev-parse', 'HEAD').trim(), remoteBefore);
    assert.equal(read(fx.machine, 'registry.toon').toString(),
      machineBefore);
    assert.equal(fs.readFileSync(fx.settings, 'utf8'), settingsBefore);
  } finally {
    clean(fx);
  }
});

test('write: historical central copy without consumer provenance migrates (D3/D11)', () => {
  const fx = integrationFixture();
  try {
    // the OLD central blob, committed in the consumer with a
    // message that is deliberately NOT init provenance — content
    // equality alone must suffice
    const old = git(fx.seed, 'show', `${fx.h1}:roles/task-orc.md`);
    const { consumer } = makeConsumer(fx, { name: 'c', register: '-',
      commitMsg: 'hand-vendored role for offline work',
      files: { 'roles/task-orc.md': old } });
    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — updated · applied - · ` +
      `central ${short(fx.h2)}`));
    assert.match(r.stdout, new RegExp(
      'removed roles/task-orc\\.md ' +
      '\\(central content match: historical [0-9a-f]{7}\\)'));
    assert.ok(!exists(consumer, 'roles/task-orc.md'));
  } finally {
    clean(fx);
  }
});

test('write: deleting commits in the central walk are skipped, not mismatches (D16)', () => {
  const fx = integrationFixture();
  try {
    // central history: h1 (content A) → h2 (content B, advanced) →
    // delete the role → re-add different content C. The consumer
    // holds A: the walk must skip the deleting commit and match h1.
    const original = git(fx.seed, 'show', `${fx.h1}:roles/task-orc.md`);
    git(fx.seed, 'rm', 'roles/task-orc.md');
    commitIn(fx.seed, 'advance: delete central role');
    fs.writeFileSync(path.join(fx.seed, 'roles', 'task-orc.md'),
      'a third, different central body\n');
    commitIn(fx.seed, 'advance: re-add different content');
    git(fx.seed, 'push', '--quiet', 'origin', 'main');
    const h4 = git(fx.seed, 'rev-parse', 'HEAD').trim();
    git(fx.harness, 'pull', '--quiet', '--ff-only');
    const { consumer } = makeConsumer(fx, { name: 'c', register: '-',
      files: { 'roles/task-orc.md': original } });
    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — updated · applied - · ` +
      `central ${short(h4)}`));
    assert.match(r.stdout, new RegExp(
      'removed roles/task-orc\\.md ' +
      '\\(central content match: historical [0-9a-f]{7}\\)'));
    assert.ok(!exists(consumer, 'roles/task-orc.md'));
  } finally {
    clean(fx);
  }
});

test('write: unmatched copy → review-required, bytes untouched (write and check)', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const old = git(fx.seed, 'show', `${fx.h1}:roles/task-orc.md`);
    const custom = old + '\n<!-- local customization -->\n';
    const { consumer } = makeConsumer(fx, { name: 'c', register: fx.h2,
      files: { 'roles/task-orc.md': custom } });
    const bytes = read(consumer, 'roles/task-orc.md');
    const before = hashTree(consumer);

    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — review-required · ` +
      `applied ${short(fx.h2)} · central ${short(fx.h2)}`));
    assert.match(r.stdout,
      /review roles\/task-orc\.md — no central content match · remove it or record an explicit override/);
    // byte-for-byte untouched
    assert.deepEqual(read(consumer, 'roles/task-orc.md'), bytes);
    assert.equal(hashTree(consumer), before);

    // check mode agrees — review-required, zero writes
    const c = beeUpdate(fx.harness, argsFor(fx, ['--check']));
    assert.equal(c.status, 1, c.stdout);
    assert.match(c.stdout, /— review-required/);
    assert.match(c.stdout,
      /review roles\/task-orc\.md — no central content match/);
    assert.deepEqual(read(consumer, 'roles/task-orc.md'), bytes);
    assert.equal(hashTree(consumer), before);
  } finally {
    clean(fx);
  }
});

test('write: mixed consumer — safe removal applies, unmatched stays, review-required', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const current = git(fx.seed, 'show', `${fx.h2}:roles/task-orc.md`);
    const keeper = git(fx.seed, 'show',
      `${fx.h1}:roles/keeper-secretary.md`);
    const custom = keeper + '\n<!-- local edit -->\n';
    const { consumer } = makeConsumer(fx, { name: 'c', register: '-',
      files: {
        'roles/task-orc.md': current,
        'roles/keeper-secretary.md': custom,
      } });
    const keeperBytes = read(consumer, 'roles/keeper-secretary.md');
    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — review-required · applied - · ` +
      `central ${short(fx.h2)}`));
    // the provably-central copy was removed...
    assert.match(r.stdout,
      /removed roles\/task-orc\.md \(central content match: current\)/);
    assert.ok(!exists(consumer, 'roles/task-orc.md'));
    // ...the unmatched one stayed byte-identical and reviews
    assert.match(r.stdout,
      /review roles\/keeper-secretary\.md — no central content match/);
    assert.deepEqual(read(consumer, 'roles/keeper-secretary.md'),
      keeperBytes);
  } finally {
    clean(fx);
  }
});

test('write: explicit overrides and project roles stay byte-untouched and named', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const { consumer } = makeConsumer(fx, { name: 'c', register: fx.h2,
      files: {
        'roles/keeper-secretary.md': 'local override bytes\n',
        '.hivemind/designs/TEMPLATE.md': 'local template override\n',
        'roles/my-project-role.md': 'project-specific role\n',
        '.hivemind/config.toon':
          'level :: 2\n' +
          'role-overrides :: keeper-secretary\n' +
          'template-overrides :: design\n',
      } });
    const overrideBytes = read(consumer, 'roles/keeper-secretary.md');
    const tplBytes = read(consumer, '.hivemind/designs/TEMPLATE.md');
    const projectBytes = read(consumer, 'roles/my-project-role.md');
    const before = hashTree(consumer);

    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — current · ` +
      `applied ${short(fx.h2)} · central ${short(fx.h2)}`));
    assert.match(r.stdout,
      /override roles\/keeper-secretary\.md — explicit config, untouched/);
    assert.match(r.stdout, new RegExp(
      'override \\.hivemind/designs/TEMPLATE\\.md — ' +
      'explicit config, untouched'));
    assert.match(r.stdout,
      /project role roles\/my-project-role\.md — project-specific, untouched/);
    // byte-untouched, zero writes
    assert.deepEqual(read(consumer, 'roles/keeper-secretary.md'),
      overrideBytes);
    assert.deepEqual(read(consumer, '.hivemind/designs/TEMPLATE.md'),
      tplBytes);
    assert.deepEqual(read(consumer, 'roles/my-project-role.md'),
      projectBytes);
    assert.equal(hashTree(consumer), before);
  } finally {
    clean(fx);
  }
});

test('write: shallow central history names shallow as the review cause', () => {
  const fx = integrationFixture({ shallow: true });
  try {
    assert.equal(
      git(fx.harness, 'rev-parse', '--is-shallow-repository').trim(),
      'true');
    // the h1 blob is real central history, but a depth-1 clone
    // cannot see it — shallow history is the cause, not unmatched
    const old = git(fx.seed, 'show', `${fx.h1}:roles/task-orc.md`);
    const { consumer } = makeConsumer(fx, { name: 'c', register: '-',
      files: { 'roles/task-orc.md': old } });
    const bytes = read(consumer, 'roles/task-orc.md');
    const before = hashTree(consumer);
    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /— review-required · applied - · /);
    assert.match(r.stdout,
      /review roles\/task-orc\.md — shallow central history · remove it or record an explicit override/);
    assert.deepEqual(read(consumer, 'roles/task-orc.md'), bytes);
    assert.equal(hashTree(consumer), before);
  } finally {
    clean(fx);
  }
});

test('write: untracked-only dirty with no pending changes → current', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const { consumer } = makeConsumer(fx, { name: 'c', register: fx.h2,
      untracked: { 'notes.txt': 'scratch\n' } });
    const before = hashTree(consumer);
    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — current · ` +
      `applied ${short(fx.h2)} · central ${short(fx.h2)}`));
    assert.match(r.stdout,
      /worktree dirty \(1 path\(s\), untracked included\)/);
    // dirt alone is not a failure — and nothing was written
    assert.equal(hashTree(consumer), before);
  } finally {
    clean(fx);
  }
});

test('write: untracked-only dirty + pending removals → blocked-dirty, zero consumer writes', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const role = git(fx.seed, 'show', `${fx.h2}:roles/task-orc.md`);
    const { consumer } = makeConsumer(fx, { name: 'c', register: '-',
      files: { 'roles/task-orc.md': role },
      untracked: { 'notes.txt': 'scratch\n' } });
    const before = hashTree(consumer);
    const machineBefore = hashTree(fx.machine);

    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — blocked-dirty · applied - · ` +
      `central ${short(fx.h2)}`));
    assert.match(r.stdout,
      /would remove roles\/task-orc\.md \(central content match: current\)/);
    assert.match(r.stdout,
      /worktree dirty \(1 path\(s\), untracked included\)/);
    // NO consumer writes: the candidate stays, the tree (and the
    // machine store) are byte-identical
    assert.ok(exists(consumer, 'roles/task-orc.md'));
    assert.equal(hashTree(consumer), before);
    assert.equal(hashTree(fx.machine), machineBefore);

    // check mode knows the same blocked state, still zero writes
    const c = beeUpdate(fx.harness, argsFor(fx, ['--check']));
    assert.equal(c.status, 1, c.stdout);
    assert.match(c.stdout, /— blocked-dirty/);
    assert.match(c.stdout,
      /would remove roles\/task-orc\.md/);
    assert.equal(hashTree(consumer), before);
    assert.equal(hashTree(fx.machine), machineBefore);
  } finally {
    clean(fx);
  }
});

test('write: corrupt managed fences → failed, fix-by-hand error, no AGENTS write, no removals', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const role = git(fx.seed, 'show', `${fx.h2}:roles/task-orc.md`);
    const agents = '# AGENTS.md — c\n\nproject prose\n\n' +
      MANAGED_START + '\ninner\n' + MANAGED_START + '\n' + MANAGED_END +
      '\n';
    const { consumer } = makeConsumer(fx, { name: 'c', register: '-',
      files: {
        'AGENTS.md': agents,
        'roles/task-orc.md': role,
      } });
    const agentsBytes = read(consumer, 'AGENTS.md');
    const before = hashTree(consumer);

    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — failed · applied - · ` +
      `central ${short(fx.h2)}`));
    // the existing fix-by-hand error, verbatim, on stderr
    assert.match(r.stderr, /corrupt managed block/);
    assert.match(r.stderr, /expected a start\/end pair; fix by hand/);
    // no AGENTS write — and no consumer writes at all: the safe
    // removal never ran either
    assert.deepEqual(read(consumer, 'AGENTS.md'), agentsBytes);
    assert.ok(exists(consumer, 'roles/task-orc.md'));
    assert.equal(hashTree(consumer), before);
  } finally {
    clean(fx);
  }
});

test('write: managed-block refresh — fenced bytes only; absent AGENTS.md never created', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const stale = '# AGENTS.md — c\n\nproject prose before\n\n' +
      MANAGED_START + '\n<!-- old managed inner -->\n' + MANAGED_END +
      '\n\nproject prose after\n';
    const { consumer } = makeConsumer(fx, { name: 'c', register: fx.h2,
      files: { 'AGENTS.md': stale } });
    const noBlock = makeConsumer(fx, { name: 'd', register: fx.h2,
      files: { 'AGENTS.md': '# AGENTS.md — d\n\njust prose, no fences\n' } });
    const none = makeConsumer(fx, { name: 'e', register: fx.h2,
      files: {} });

    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 0, r.stderr);
    // c: the stale fenced region refreshes — only fenced bytes
    assert.match(r.stdout, new RegExp(
      `bee update: ${consumer} — updated · ` +
      `applied ${short(fx.h2)} · central ${short(fx.h2)}`));
    assert.match(r.stdout, /managed block: updated/);
    const after = read(consumer, 'AGENTS.md').toString();
    assert.ok(after.startsWith('# AGENTS.md — c\n\nproject prose before\n\n'),
      after);
    assert.ok(after.endsWith('\n\nproject prose after\n'), after);
    const inner = after.slice(
      after.indexOf(MANAGED_START) + MANAGED_START.length,
      after.indexOf(MANAGED_END)).trim();
    assert.ok(inner.includes('bee role list'), after);
    assert.ok(inner.includes('bee update'), after);
    assert.ok(!inner.includes('old managed inner'), after);
    // d: a fence-less AGENTS.md gains the managed block
    assert.match(r.stdout,
      new RegExp(`bee update: ${noBlock.consumer} — updated`));
    assert.match(r.stdout, /managed block: appended/);
    const dAfter = read(noBlock.consumer, 'AGENTS.md').toString();
    assert.ok(dAfter.startsWith('# AGENTS.md — d\n\njust prose, no fences\n'),
      dAfter);
    assert.ok(dAfter.includes(MANAGED_START), dAfter);
    // e: no AGENTS.md at all — update never creates one (init does)
    assert.match(r.stdout,
      new RegExp(`bee update: ${none.consumer} — current`));
    assert.ok(!exists(none.consumer, 'AGENTS.md'));
  } finally {
    clean(fx);
  }
});

test('write: idempotent second run — current, zero further writes', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const role = git(fx.seed, 'show', `${fx.h2}:roles/task-orc.md`);
    const { consumer } = makeConsumer(fx, { name: 'c', register: '-',
      files: { 'roles/task-orc.md': role } });
    const r1 = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r1.status, 0, r1.stderr);
    assert.match(r1.stdout, /— updated · applied - · /);
    assert.ok(!exists(consumer, 'roles/task-orc.md'));
    const after1 = {
      consumer: hashTree(consumer),
      machine: hashTree(fx.machine),
      settings: hashTree(fx.settings),
    };
    // second run: the consumer is dirty (the unstaged deletion)
    // but nothing is pending — current, and byte-identical again
    const r2 = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r2.status, 0, r2.stderr);
    assert.match(r2.stdout, /— current · applied - · /);
    assert.equal(hashTree(consumer), after1.consumer);
    assert.equal(hashTree(fx.machine), after1.machine);
    assert.equal(hashTree(fx.settings), after1.settings);
  } finally {
    clean(fx);
  }
});

test('write: missing registered path → missing, entry retained', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const gone = path.join(fx.dir, 'gone-repo');
    addRegistryEntry(fx, gone, fx.h2);
    const regBefore = read(fx.machine, 'registry.toon').toString();
    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, new RegExp(
      `bee update: ${gone} — missing · ` +
      `applied ${short(fx.h2)} · central ${short(fx.h2)}`));
    assert.match(r.stdout,
      /registered path absent — entry retained, never auto-unregistered/);
    // never silently unregistered: registry bytes unchanged
    assert.equal(read(fx.machine, 'registry.toon').toString(), regBefore);
  } finally {
    clean(fx);
  }
});

test('write: containment — only the selected consumer changes; others, settings, registry untouched', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const role = git(fx.seed, 'show', `${fx.h2}:roles/task-orc.md`);
    const a = makeConsumer(fx, { name: 'a', register: '-',
      files: { 'roles/task-orc.md': role } });
    const b = makeConsumer(fx, { name: 'b', register: fx.h2,
      files: {} });
    const c = makeConsumer(fx, { name: 'c', register: '-',
      files: { 'roles/task-orc.md': role } });
    const beforeB = hashTree(b.consumer);
    const beforeC = hashTree(c.consumer);
    const machineBefore = hashTree(fx.machine);
    const settingsBefore = hashTree(fx.settings);

    // --repo a: only a is inspected and changed
    const r = beeUpdate(fx.harness, argsFor(fx, ['--repo', a.consumer]));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(
      `bee update: ${a.consumer} — updated`));
    assert.ok(!r.stdout.includes(b.consumer));
    assert.ok(!r.stdout.includes(c.consumer));
    assert.ok(!exists(a.consumer, 'roles/task-orc.md'));
    assert.equal(hashTree(b.consumer), beforeB);
    assert.equal(hashTree(c.consumer), beforeC);
    assert.equal(hashTree(fx.machine), machineBefore);
    assert.equal(hashTree(fx.settings), settingsBefore);

    // an existing but unregistered --repo is a structured error
    // with no writes
    const regText = read(fx.machine, 'registry.toon').toString();
    const un = beeUpdate(fx.harness, argsFor(fx, ['--repo', fx.dir]));
    assert.equal(un.status, 1, un.stdout);
    assert.match(un.stderr,
      new RegExp(`--repo [^ ]+: no machine-registry entry for ${fx.dir}`));
    assert.equal(read(fx.machine, 'registry.toon').toString(), regText);
    assert.equal(hashTree(c.consumer), beforeC);
  } finally {
    clean(fx);
  }
});

test('check: would-update without writes; write then applies exactly that', () => {
  const fx = integrationFixture({ pulled: true });
  try {
    const role = git(fx.seed, 'show', `${fx.h2}:roles/task-orc.md`);
    const { consumer } = makeConsumer(fx, { name: 'c', register: '-',
      files: { 'roles/task-orc.md': role } });
    const before = {
      harness: hashTree(fx.harness),
      consumer: hashTree(consumer),
      settings: hashTree(fx.settings),
      machine: hashTree(fx.machine),
    };
    const c = beeUpdate(fx.harness, argsFor(fx, ['--check']));
    assert.equal(c.status, 0, c.stderr);
    assert.match(c.stdout,
      /consumer inspection: exact — 1 consumer\(s\) at head [0-9a-f]{7}/);
    assert.match(c.stdout, new RegExp(
      `bee update: ${consumer} — would-update · applied - · ` +
      `central ${short(fx.h2)}`));
    assert.match(c.stdout,
      /would remove roles\/task-orc\.md \(central content match: current\)/);
    // strictly read-only: harness, consumer, settings, machine
    // trees (indexes and refs included) are byte-identical
    assert.equal(hashTree(fx.harness), before.harness);
    assert.equal(hashTree(consumer), before.consumer);
    assert.equal(hashTree(fx.settings), before.settings);
    assert.equal(hashTree(fx.machine), before.machine);

    // the write run then applies exactly what check described
    const w = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(w.status, 0, w.stderr);
    assert.match(w.stdout,
      /removed roles\/task-orc\.md \(central content match: current\)/);
    assert.ok(!exists(consumer, 'roles/task-orc.md'));
  } finally {
    clean(fx);
  }
});

test("write: the harness's own registry entries never migrate itself (review r1 fix)", () => {
  // A differently-spelled entry that still resolves to the harness
  // checkout (a symlink) plus the exact spelling: a string-only
  // compare misses the alias and classifies the harness as a
  // consumer — its own central roles all "match current central
  // content" and would be deleted from the harness itself.
  const fx = integrationFixture({ pulled: true });
  try {
    const alias = path.join(fx.dir, 'harness-alias');
    fs.symlinkSync(fx.harness, alias);
    addRegistryEntry(fx, fx.harness, fx.h2);
    addRegistryEntry(fx, alias, '-');
    const roleContent = git(fx.seed, 'show',
      `${fx.h2}:roles/task-orc.md`);
    const env = makeConsumer(fx, { name: 'c',
      files: { 'roles/task-orc.md': roleContent }, register: '-' });
    const rolesBefore = fs.readdirSync(
      path.join(fx.harness, 'roles')).sort();
    const regBefore = fs.readFileSync(
      path.join(fx.machine, 'registry.toon'), 'utf8');
    const settingsBefore = fs.readFileSync(fx.settings, 'utf8');
    // check mode: one consumer row, no harness row, zero writes
    const c = beeUpdate(fx.harness, argsFor(fx, ['--check']));
    assert.equal(c.status, 0, c.stderr);
    assert.match(c.stdout, /consumer inspection: exact — 1 consumer\(s\)/);
    assert.ok(!c.stdout.includes(`bee update: ${fx.harness} — `));
    assert.ok(!c.stdout.includes(`bee update: ${alias} — `));
    // write mode: the consumer migrates; the harness does not
    const r = beeUpdate(fx.harness, argsFor(fx));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout,
      new RegExp(`bee update: ${env.consumer} — updated`));
    assert.ok(!r.stdout.includes(`bee update: ${fx.harness} — `));
    assert.ok(!r.stdout.includes(`bee update: ${alias} — `));
    assert.ok(!exists(env.consumer, 'roles/task-orc.md'));
    // byte-for-byte: every central role still present, the
    // harness worktree untouched, registry + settings unwritten
    assert.deepEqual(fs.readdirSync(
      path.join(fx.harness, 'roles')).sort(), rolesBefore);
    assert.equal(git(fx.harness, 'status', '--porcelain',
      '--untracked-files=all'), '');
    assert.equal(fs.readFileSync(
      path.join(fx.machine, 'registry.toon'), 'utf8'), regBefore);
    assert.equal(fs.readFileSync(fx.settings, 'utf8'), settingsBefore);
  } finally {
    clean(fx);
  }
});
