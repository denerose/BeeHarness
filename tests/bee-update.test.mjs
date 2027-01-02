// tests/bee-update.test.mjs — suite for `bee update` stage A and
// strict --check (P12 task 3). Every case runs against a SPAWNED
// harness fixture: the working bin/, roles/, skills/, scripts/,
// package.json, .gitignore, and the two tracked templates are
// copied into a temp repo, committed, and pushed to a local BARE
// remote — a plain clone never has to carry uncommitted
// implementation. The fixture under test is a clone of that
// remote (branch main, upstream origin/main). The live harness,
// live settings, and live registry are never fixtures: every
// spawned call points --settings/--machine at temp paths.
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

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-update-'));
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
// to a local bare remote; the fixture is a CLONE, so committed
// content is exactly the working tree. noRemote: the seed itself
// becomes the harness (branch main, no upstream — the missing-
// upstream guard fixture).
function harnessFixture(opts = {}) {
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
  if (opts.noRemote) return { dir, harness: seed };
  const bare = path.join(dir, 'remote.git');
  git(seed, 'init', '--bare', '-b', 'main', bare);
  git(seed, 'remote', 'add', 'origin', bare);
  git(seed, 'push', '--quiet', 'origin', 'main');
  const harness = path.join(dir, 'harness');
  git(dir, 'clone', '--quiet', bare, harness);
  configureRepo(harness);
  return { dir, seed, bare, harness };
}

// Advance the remote by one upstream commit, bumping the stage-B
// marker in the seed's bin/bee.js — the visible marker proving a
// re-executed child ran the UPDATED code, not the stale parent.
function advanceRemote(fx, marker = 'stage-b-2') {
  const beePath = path.join(fx.seed, 'bin', 'bee.js');
  const decl = "const UPDATE_STAGE_B_MARKER = 'stage-b-1';";
  const text = fs.readFileSync(beePath, 'utf8');
  assert.ok(text.includes(decl), 'marker declaration moved');
  fs.writeFileSync(beePath,
    text.replace(decl,
      `const UPDATE_STAGE_B_MARKER = '${marker}';`));
  commitIn(fx.seed, 'advance: bump stage-B marker');
  git(fx.seed, 'push', '--quiet', 'origin', 'main');
  return git(fx.seed, 'rev-parse', 'HEAD').trim();
}

// A temp consumer repo + settings + machine registry with the
// consumer registered at the harness head: consumer-side surfaces
// update must never touch except through its own stages.
function consumerEnv(fx) {
  const settings = path.join(fx.dir, 'settings.json');
  fs.writeFileSync(settings, JSON.stringify({ skills: [] }, null, 2));
  const machine = path.join(fx.dir, 'machine');
  fs.mkdirSync(machine, { recursive: true });
  const consumer = path.join(fx.dir, 'consumer');
  fs.mkdirSync(consumer, { recursive: true });
  git(consumer, 'init', '-b', 'main');
  configureRepo(consumer);
  fs.writeFileSync(path.join(consumer, 'README.md'), 'consumer\n');
  git(consumer, 'add', '-A');
  git(consumer, 'commit', '-m', 'consumer seed');
  const head = git(fx.harness, 'rev-parse', 'HEAD').trim();
  fs.writeFileSync(path.join(machine, 'registry.toon'),
    '# bee machine registry — one line per harnessed repo\n' +
    `${consumer} :: commit ${head} :: 2027-01-01T00:00:00+00:00\n`);
  return { settings, machine, consumer };
}

// Content hash over every regular file under root (dot-dirs
// included: .git/index, .git/refs, and friends are all in scope),
// sorted by relative path — byte-for-byte equality evidence.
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

// The complete state the write-containment proofs compare: the
// whole temp harness (worktree + .git, index and refs included),
// the consumer repo, the settings file, and the machine store.
function hashState(fx, env) {
  return {
    harness: hashTree(fx.harness),
    consumer: hashTree(env.consumer),
    settings: hashTree(env.settings),
    machine: hashTree(env.machine),
  };
}

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

function argsFor(env, extra = []) {
  return ['--settings', env.settings, '--machine', env.machine, ...extra];
}

test('usage: help 0; unknown flag / extra positional 1; --repo must exist', () => {
  const fx = harnessFixture();
  try {
    const help = beeUpdate(fx.harness, ['help']);
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /usage: bee update/);
    const bad = beeUpdate(fx.harness, ['--bogus']);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /unknown option '--bogus'/i);
    assert.match(bad.stderr, /usage: bee update/);
    const pos = beeUpdate(fx.harness, ['stray']);
    assert.equal(pos.status, 1);
    assert.match(pos.stderr, /unexpected argument 'stray'/i);
    assert.match(pos.stderr, /usage: bee update/);
    const repo = beeUpdate(fx.harness,
      ['--repo', path.join(fx.dir, 'no-such-dir'), '--check']);
    assert.equal(repo.status, 1);
    assert.match(repo.stderr, /--repo .*: not a directory/);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('write mode: fast-forward pull, exactly one re-exec, UPDATED code, stage B registers settings + advances the consumer', () => {
  const fx = harnessFixture();
  try {
    const env = consumerEnv(fx);
    const remoteHead = advanceRemote(fx, 'stage-b-2');
    const before = hashState(fx, env);
    // cwd sits in the consumer repo: the harness resolves from
    // REPO_ROOT (the bee.js file location), never from cwd
    const r = beeUpdate(fx.harness, argsFor(env), { cwd: env.consumer });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /stage A — git pull --ff-only \(origin\/main → main\)/);
    assert.match(r.stdout, /Fast-forward/);
    // one pull, one re-exec: no recursive stage A or stage B
    assert.equal(count(r.stdout, 'stage A — git pull --ff-only'), 1);
    assert.equal(count(r.stdout, 'marker stage-b-2'), 1);
    // the re-exec ran the UPDATED code — the bumped marker, never
    // the pre-pull one
    assert.ok(!r.stdout.includes('stage-b-1'),
      `stale marker in output:\n${r.stdout}`);
    // the harness actually advanced to the remote head
    assert.equal(git(fx.harness, 'rev-parse', 'HEAD').trim(), remoteHead);
    // stage B is real now: the settings registered the UPDATED
    // harness's skills dir (tilde-free temp path), the consumer's
    // applied commit advanced to the new head, and the consumer
    // repo itself stayed byte-identical (nothing pending for it)
    const settingsAfter = JSON.parse(
      fs.readFileSync(env.settings, 'utf8'));
    assert.deepEqual(settingsAfter.skills,
      [path.join(fx.harness, 'skills')]);
    const regAfter = fs.readFileSync(
      path.join(env.machine, 'registry.toon'), 'utf8');
    assert.ok(regAfter.includes(
      `${env.consumer} :: commit ${remoteHead} :: `),
      `registry after:\n${regAfter}`);
    assert.match(r.stdout, new RegExp(
      `bee update: ${env.consumer} — current · applied ` +
      `[0-9a-f]{7} · central ${remoteHead.slice(0, 7)}`));
    assert.match(r.stdout, /1 selected repo\(s\) — 1 current/);
    const after = hashState(fx, env);
    assert.equal(after.consumer, before.consumer);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('write mode: already-current reports it and still runs stage B', () => {
  const fx = harnessFixture();
  try {
    const env = consumerEnv(fx);
    const headBefore = git(fx.harness, 'rev-parse', 'HEAD').trim();
    const r = beeUpdate(fx.harness, argsFor(env));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Already up to date\./);
    assert.match(r.stdout, /marker stage-b-1/);
    assert.equal(count(r.stdout, 'stage A — git pull --ff-only'), 1);
    assert.equal(git(fx.harness, 'rev-parse', 'HEAD').trim(), headBefore);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('check: equal — exact consumer inspection, zero writes anywhere', () => {
  const fx = harnessFixture();
  try {
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = beeUpdate(fx.harness, argsFor(env, ['--check']));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout,
      /--check — read-only inspection \(git ls-remote, never fetch\)/);
    assert.match(r.stdout,
      /equal — head [0-9a-f]{7} == origin\/main \(harness current\)/);
    // task 4: the placeholder became real classification rows —
    // the count header plus one row per registered consumer
    assert.match(r.stdout,
      /consumer inspection: exact — 1 consumer\(s\) at head [0-9a-f]{7}/);
    assert.match(r.stdout, new RegExp(
      `bee update: ${env.consumer} — current · applied [0-9a-f]{7} · ` +
      'central [0-9a-f]{7}'));
    // task 5: settings report (read-only — the note lands on
    // stderr), the counts-first summary, and one next-step line
    // that never claims a running agent reloaded anything
    assert.match(r.stderr, /NOT registered \(/);
    assert.match(r.stdout, /1 selected repo\(s\) — 1 current/);
    assert.match(r.stdout,
      /next — re-verify any time with bee update --check/);
    assert.ok(!/reload/i.test(r.stdout + r.stderr),
      'no reload claim: ' + r.stdout + r.stderr);
    // zero writes: the complete temp harness (worktree + .git
    // including the index), consumer, settings, and machine trees
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('check: ahead — exact plan plus unpushed count; write pull is a no-op that still runs stage B', () => {
  const fx = harnessFixture();
  try {
    // one local, unpushed commit on the harness's main
    fs.writeFileSync(path.join(fx.harness, 'local.md'), 'ahead\n');
    commitIn(fx.harness, 'local ahead work');
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const check = beeUpdate(fx.harness, argsFor(env, ['--check']));
    assert.equal(check.status, 0, check.stderr);
    assert.match(check.stdout,
      /ahead — head [0-9a-f]{7} is 1 unpushed commit\(s\) beyond origin\/main/);
    assert.match(check.stdout, /consumer inspection: exact/);
    assert.deepEqual(hashState(fx, env), before);
    const write = beeUpdate(fx.harness, argsFor(env));
    assert.equal(write.status, 0, write.stderr);
    assert.match(write.stdout, /Already up to date\./);
    assert.match(write.stdout, /marker stage-b-1/);
    assert.equal(count(write.stdout, 'stage A — git pull --ff-only'), 1);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('check: behind — would-pull + deferred wording, then consumer-driven exit (reworked row)', () => {
  const fx = harnessFixture();
  try {
    advanceRemote(fx);
    // fetch first: the remote sha exists locally, so ancestry is
    // provable without --check ever fetching
    git(fx.harness, 'fetch', '--quiet', 'origin');
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = beeUpdate(fx.harness, argsFor(env, ['--check']));
    // a clean consumer drives exit 0 (the behind row defers to
    // the consumer rows — task 5's exit table)
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout,
      /behind — would-pull \(fast-forward [0-9a-f]{7} → [0-9a-f]{7} from origin\/main\)/);
    assert.match(r.stdout, /post-pull plan: deferred/);
    // the rows still print, honestly labeled pre-pull
    assert.match(r.stdout,
      /consumer inspection: pre-pull \(current code\) — 1 consumer\(s\) at head [0-9a-f]{7}/);
    assert.match(r.stdout, new RegExp(
      `bee update: ${env.consumer} — current · applied [0-9a-f]{7}`));
    assert.match(r.stdout, /1 selected repo\(s\) — 1 current/);
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('check: unfetched remote tip — unknown ancestry, deferred, zero writes', () => {
  const fx = harnessFixture();
  try {
    advanceRemote(fx);
    // NO fetch: the remote sha exists only on the remote —
    // ancestry cannot be known without fetching
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = beeUpdate(fx.harness, argsFor(env, ['--check']));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout,
      /unknown ancestry — remote tip [0-9a-f]{7} is not present locally/);
    assert.match(r.stdout, /post-pull plan: deferred/);
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('check: diverged — refusal with ff-only preview, nonzero, zero writes', () => {
  const fx = harnessFixture();
  try {
    advanceRemote(fx);
    git(fx.harness, 'fetch', '--quiet', 'origin');
    fs.writeFileSync(path.join(fx.harness, 'local.md'), 'diverged\n');
    commitIn(fx.harness, 'local divergence');
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = beeUpdate(fx.harness, argsFor(env, ['--check']));
    assert.equal(r.status, 1);
    assert.match(r.stderr,
      /refusing — local main and origin\/main diverged \(head [0-9a-f]{7} · upstream [0-9a-f]{7}\)/);
    assert.match(r.stderr,
      /ff-only preview: 'git pull --ff-only' would not fast-forward/);
    assert.ok(!r.stdout.includes('stage A'));
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('check: unreachable remote — structured nonzero error naming upstream + read-only query', () => {
  const fx = harnessFixture();
  try {
    git(fx.harness, 'remote', 'set-url', 'origin',
      path.join(fx.dir, 'nonexistent.git'));
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = beeUpdate(fx.harness, argsFor(env, ['--check']));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /cannot query upstream origin\/main/);
    assert.match(r.stderr, /'git ls-remote .* refs\/heads\/main' failed/);
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('guards: dirty tracked tree refuses before any write (both modes)', () => {
  const fx = harnessFixture();
  try {
    fs.appendFileSync(path.join(fx.harness, 'package.json'), '\n');
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const write = beeUpdate(fx.harness, argsFor(env));
    assert.equal(write.status, 1);
    assert.match(write.stderr, /worktree not clean \(1 /);
    assert.match(write.stderr, /M  package\.json| M package\.json/);
    assert.ok(!write.stdout.includes('stage A'));
    const check = beeUpdate(fx.harness, argsFor(env, ['--check']));
    assert.equal(check.status, 1);
    assert.match(check.stderr, /worktree not clean/);
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('guards: untracked files count as dirty (untracked-files=all)', () => {
  const fx = harnessFixture();
  try {
    fs.writeFileSync(path.join(fx.harness, 'untracked.txt'), 'x');
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = beeUpdate(fx.harness, argsFor(env));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /worktree not clean \(1 /);
    assert.match(r.stderr, /untracked\.txt/);
    assert.ok(!r.stdout.includes('stage A'));
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('guards: detached HEAD refuses before any write', () => {
  const fx = harnessFixture();
  try {
    git(fx.harness, 'checkout', '--quiet', '--detach', 'HEAD');
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = beeUpdate(fx.harness, argsFor(env));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /detached HEAD — check out main/);
    assert.ok(!r.stdout.includes('stage A'));
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('guards: linked worktree refuses — before branch, upstream, or any write', () => {
  const fx = harnessFixture();
  const wt = path.join(fx.dir, 'wt');
  try {
    // the linked worktree sits on a non-main branch: the
    // linked-worktree refusal must win over the branch complaint
    // (guard order is the contract)
    git(fx.harness, 'worktree', 'add', '--quiet', '-b', 'task/wt', wt);
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = beeUpdate(wt, argsFor(env));
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /linked worktree — run bee update from the main checkout/);
    assert.ok(!r.stderr.includes('current branch'));
    assert.ok(!r.stdout.includes('stage A'));
    // the main checkout is untouched too
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    try { git(fx.harness, 'worktree', 'remove', '--force', wt); }
    catch { /* rmSync below handles it */ }
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('guards: no configured upstream refuses with setup guidance', () => {
  const fx = harnessFixture({ noRemote: true });
  try {
    const env = consumerEnv(fx);
    const r = beeUpdate(fx.harness, argsFor(env));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no upstream configured for branch 'main'/);
    assert.ok(!r.stdout.includes('stage A'));
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('write mode: failed (non-ff) pull stops before stage B — settings, registry, consumer, index, refs unchanged', () => {
  const fx = harnessFixture();
  try {
    advanceRemote(fx);
    // pre-fetch so the failed pull's own fetch phase is a no-op:
    // then NOTHING the pull touches changes — refs, index,
    // FETCH_HEAD, all byte-for-byte
    git(fx.harness, 'fetch', '--quiet', 'origin');
    fs.writeFileSync(path.join(fx.harness, 'local.md'), 'diverged\n');
    commitIn(fx.harness, 'local divergence');
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = beeUpdate(fx.harness, argsFor(env));
    assert.equal(r.status, 1);
    // git's own non-ff refusal, forwarded
    assert.match(r.stderr, /Not possible to fast-forward/);
    assert.match(r.stderr, /stage A failed — stopped before stage B/);
    assert.ok(!r.stdout.includes('marker stage-b'));
    // byte-for-byte: the COMPLETE temp harness (.git/index and
    // refs included), consumer, settings, and machine trees
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('guarded invocation: stray stage-B guard never bypasses --check (review r1 fix)', () => {
  // A legitimately spawned guarded child never carries --check
  // (check mode returns before stage A ever spawns one). A guard
  // env var on a --check invocation is therefore stray or forged:
  // refuse, write nothing — --check stays strictly read-only on
  // every path (D2).
  const fx = harnessFixture();
  try {
    const env = consumerEnv(fx);
    const before = hashState(fx, env);
    const r = spawnSync(process.execPath,
      [path.join(fx.harness, 'bin', 'bee.js'), 'update',
        ...argsFor(env, ['--check'])],
      { cwd: fx.harness, encoding: 'utf8',
        env: { ...process.env, BEE_UPDATE_STAGE_B: '1' } });
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stderr, /refusing — internal stage-B guard set on a --check invocation/);
    assert.match(r.stderr, /unset BEE_UPDATE_STAGE_B/);
    // the write stage never ran and nothing changed anywhere
    assert.ok(!r.stdout.includes('stage B'));
    assert.deepEqual(hashState(fx, env), before);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('empty registry: 0 registered repos · nothing to update, exit 0 (both modes)', () => {
  const fx = harnessFixture();
  try {
    const settings = path.join(fx.dir, 'settings.json');
    fs.writeFileSync(settings, JSON.stringify({ skills: [] }, null, 2));
    // a header-only registry (zero entries) and an absent one
    const machine = path.join(fx.dir, 'machine');
    fs.mkdirSync(machine, { recursive: true });
    fs.writeFileSync(path.join(machine, 'registry.toon'),
      '# bee machine registry — one line per harnessed repo\n');
    const machine2 = path.join(fx.dir, 'machine2');
    fs.mkdirSync(machine2, { recursive: true });
    const args = ['--settings', settings];
    const check = beeUpdate(fx.harness,
      [...args, '--check', '--machine', machine]);
    assert.equal(check.status, 0, check.stderr);
    assert.match(check.stdout, /0 registered repos · nothing to update/);
    const check2 = beeUpdate(fx.harness,
      [...args, '--check', '--machine', machine2]);
    assert.equal(check2.status, 0, check2.stderr);
    assert.match(check2.stdout, /0 registered repos · nothing to update/);
    // check never creates the registry file
    assert.ok(!fs.existsSync(path.join(machine2, 'registry.toon')),
      '--check must not create the registry');
    // write mode: the same line, still exit 0 — settings refresh
    // (stage B's own step) but the registry stays entry-free
    const write = beeUpdate(fx.harness, [...args, '--machine', machine]);
    assert.equal(write.status, 0, write.stderr);
    assert.match(write.stdout, /0 registered repos · nothing to update/);
    const after = JSON.parse(fs.readFileSync(settings, 'utf8'));
    assert.deepEqual(after.skills, [path.join(fx.harness, 'skills')]);
    const regText = fs.readFileSync(
      path.join(machine, 'registry.toon'), 'utf8');
    assert.ok(!/ :: commit /.test(regText),
      `no entries materialized:\n${regText}`);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('selection: --repo linked worktree refused naming the main path; no other surface touched', () => {
  const fx = harnessFixture();
  const wt = path.join(fx.dir, 'consumer-wt');
  let env;
  try {
    env = consumerEnv(fx);
    // a linked worktree of the registered consumer
    git(env.consumer, 'worktree', 'add', '--quiet', '-b', 'task/c', wt);
    const before = hashState(fx, env);
    // check mode: structured refusal naming the main path,
    // zero writes anywhere
    const c = beeUpdate(fx.harness, argsFor(env, ['--check', '--repo', wt]));
    assert.equal(c.status, 1, c.stdout);
    assert.match(c.stderr, new RegExp(
      `--repo [^ ]+: linked worktree — select the main checkout ` +
      `\\(${env.consumer}\\) instead`));
    assert.deepEqual(hashState(fx, env), before);
    // write mode: the pull may run (the harness's own write), but
    // the refusal lands before the settings refresh — settings,
    // registry, and the consumer stay byte-identical
    const w = beeUpdate(fx.harness, argsFor(env, ['--repo', wt]));
    assert.equal(w.status, 1, w.stdout);
    assert.match(w.stderr, /linked worktree — select the main checkout/);
    const after = hashState(fx, env);
    assert.equal(after.consumer, before.consumer);
    assert.equal(after.settings, before.settings);
    assert.equal(after.machine, before.machine);
  } finally {
    try {
      if (env) git(env.consumer, 'worktree', 'remove', '--force', wt);
    } catch { /* rmSync below handles it */ }
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});
