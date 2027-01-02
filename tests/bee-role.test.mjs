// bee-role.test.mjs — `bee role` + central/template resolution
// (P12 task 1). Central lookup reads this checkout read-only;
// consumer behavior runs against temp git repos with cwd parked
// inside them; the zero-roles and clone fixtures spawn node
// subprocesses against throwaway harness copies. Never writes
// the live config, roles, or templates.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, legacyCentralCopyPaths } from '../bin/bee.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TESTS_DIR, '..');
// The central set this suite pins (task 8's live dogfood names the
// same five files incl. README); structural assertions stay
// count-vs-lines so future central roles don't break the file.
const CENTRAL_ROLES = ['keeper-secretary', 'power-planner',
  'project-orchestrator', 'task-orc'];

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-role-'));
}

// Run bee in-process with cwd parked in dir; cwd restored after.
function inCwd(dir, argv) {
  const prev = process.cwd();
  process.chdir(dir);
  try {
    return run(argv);
  } finally {
    process.chdir(prev);
  }
}

// A throwaway git consumer repo (.hivemind + roles/ ready).
function consumerRepo() {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, '.hivemind'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'roles'), { recursive: true });
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir });
  execFileSync('git', ['config', 'user.email', 'bee@test.local'],
    { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'bee-test'],
    { cwd: dir });
  return dir;
}

function writeConfig(dir, text) {
  fs.writeFileSync(path.join(dir, '.hivemind', 'config.toon'), text);
}

// Role lines from a list output (count line excluded).
function roleLines(out) {
  return out.split('\n')
    .filter((l) => / · (central|project|override)$/.test(l));
}

function roleLine(out, name) {
  return roleLines(out).find((l) => l.startsWith(name + ' · '));
}

// ---- central lookup from a nonrepo cwd (no consumer needed) ----

test('central list from a nonrepo cwd: count first, central lines, no README', () => {
  const r = inCwd(tmp(), ['role', 'list']);
  assert.equal(r.code, 0, r.err);
  const m = /^(\d+) roles\n/.exec(r.out);
  assert.ok(m, 'count line comes first');
  const lines = roleLines(r.out);
  assert.equal(lines.length, Number(m[1]), 'one line per role');
  for (const name of CENTRAL_ROLES) {
    const line = roleLine(r.out, name);
    assert.ok(line, `${name} is listed`);
    assert.equal(line,
      `${name} · ${path.join(REPO_ROOT, 'roles', name + '.md')} · central`);
  }
  assert.ok(!r.out.includes('README'), 'README is never a role name');
});

test('central show from a nonrepo cwd writes only the Markdown', () => {
  const r = inCwd(tmp(), ['role', 'show', 'task-orc']);
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out,
    fs.readFileSync(path.join(REPO_ROOT, 'roles', 'task-orc.md'), 'utf8'));
  assert.equal(r.err, '');
});

test('central path from a nonrepo cwd: the absolute path only', () => {
  const r = inCwd(tmp(), ['role', 'path', 'power-planner']);
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out,
    path.join(REPO_ROOT, 'roles', 'power-planner.md') + '\n');
});

test('bare bee role defaults to list', () => {
  const d = tmp();
  const bare = inCwd(d, ['role']);
  const list = inCwd(d, ['role', 'list']);
  assert.equal(bare.code, 0, bare.err);
  assert.equal(bare.out, list.out);
});

// ---- consumer resolution ----

test('project-specific roles: listed as project, resolve to the consumer copy', () => {
  const dir = consumerRepo();
  fs.writeFileSync(path.join(dir, 'roles', 'gardener.md'),
    '# gardener — project-local law\n');
  const r = inCwd(dir, ['role', 'list']);
  assert.equal(r.code, 0, r.err);
  const m = /^(\d+) roles\n/.exec(r.out);
  const lines = roleLines(r.out);
  assert.equal(lines.length, Number(m[1]));
  assert.ok(lines.length >= CENTRAL_ROLES.length + 1,
    'project role joins the central set');
  assert.equal(roleLine(r.out, 'gardener'),
    `gardener · ${path.join(dir, 'roles', 'gardener.md')} · project`);
  const show = inCwd(dir, ['role', 'show', 'gardener']);
  assert.equal(show.code, 0, show.err);
  assert.equal(show.out, '# gardener — project-local law\n');
  const p = inCwd(dir, ['role', 'path', 'gardener']);
  assert.equal(p.out, path.join(dir, 'roles', 'gardener.md') + '\n');
});

test('explicit config override: the local copy wins for that name only', () => {
  const dir = consumerRepo();
  fs.writeFileSync(path.join(dir, 'roles', 'task-orc.md'),
    '# task-orc — OVERRIDDEN local copy\n');
  writeConfig(dir, '# bee config\nlevel :: L1\n' +
    'gates :: SOUL/identity · irreversible acts\n' +
    'role-overrides :: task-orc\n');
  const show = inCwd(dir, ['role', 'show', 'task-orc']);
  assert.equal(show.code, 0, show.err);
  assert.equal(show.out, '# task-orc — OVERRIDDEN local copy\n');
  const list = inCwd(dir, ['role', 'list']);
  assert.equal(list.code, 0, list.err);
  assert.equal(roleLine(list.out, 'task-orc'),
    `task-orc · ${path.join(dir, 'roles', 'task-orc.md')} · override`);
  // the other central roles stay central — an override is per name
  assert.equal(roleLine(list.out, 'keeper-secretary'),
    `keeper-secretary · ${path.join(REPO_ROOT, 'roles', 'keeper-secretary.md')} · central`);
  const showKs = inCwd(dir, ['role', 'show', 'keeper-secretary']);
  assert.equal(showKs.out,
    fs.readFileSync(path.join(REPO_ROOT, 'roles', 'keeper-secretary.md'),
      'utf8'));
});

test('unlisted leftover copy never shadows central', () => {
  const dir = consumerRepo();
  // a stale local copy with NO config entry — central must win
  fs.writeFileSync(path.join(dir, 'roles', 'keeper-secretary.md'),
    '# keeper-secretary — STALE local copy\n');
  const show = inCwd(dir, ['role', 'show', 'keeper-secretary']);
  assert.equal(show.code, 0, show.err);
  assert.equal(show.out,
    fs.readFileSync(path.join(REPO_ROOT, 'roles', 'keeper-secretary.md'),
      'utf8'));
  const list = inCwd(dir, ['role', 'list']);
  const line = roleLine(list.out, 'keeper-secretary');
  assert.ok(line.endsWith(' · central'));
  assert.ok(line.includes(path.join(REPO_ROOT, 'roles',
    'keeper-secretary.md')));
});

test('README stays out of role names and lists (legacy doc only)', () => {
  const dir = consumerRepo();
  fs.writeFileSync(path.join(dir, 'roles', 'README.md'),
    '# consumer roles readme\n');
  const r = inCwd(dir, ['role', 'list']);
  assert.equal(r.code, 0, r.err);
  assert.ok(!r.out.includes('README'));
  const show = inCwd(dir, ['role', 'show', 'README']);
  assert.equal(show.code, 1);
  assert.match(show.err, /unknown role 'README'/);
});

// ---- name rejection ----

test('unknown name: exit 1, error lists available central + project names', () => {
  const dir = consumerRepo();
  fs.writeFileSync(path.join(dir, 'roles', 'gardener.md'), '# g\n');
  const r = inCwd(dir, ['role', 'show', 'bogus']);
  assert.equal(r.code, 1);
  assert.match(r.err, /unknown role 'bogus'/);
  for (const name of CENTRAL_ROLES) {
    assert.ok(r.err.includes(name), `${name} in available list`);
  }
  assert.match(r.err, /project roles:.*gardener/);
  // from a nonrepo cwd: central names only, no project section
  const nr = inCwd(tmp(), ['role', 'path', 'bogus']);
  assert.equal(nr.code, 1);
  assert.match(nr.err, /available central roles/);
  assert.ok(!nr.err.includes('project roles'));
});

test('invalid names rejected: path separators and ..', () => {
  const d = tmp();
  for (const bad of ['a/b', 'a\\b', '..', '.']) {
    const r = inCwd(d, ['role', 'show', bad]);
    assert.equal(r.code, 1, JSON.stringify(bad));
    assert.match(r.err, /invalid role name/, JSON.stringify(bad));
    assert.ok(r.err.includes(bad), JSON.stringify(bad));
  }
});

// ---- config reader: fail loud, path-specific ----

test('malformed config line: path-specific structured error', () => {
  const dir = consumerRepo();
  writeConfig(dir, 'level :: L1\nthis is not a field\n');
  const r = inCwd(dir, ['role', 'list']);
  assert.equal(r.code, 1);
  const cfg = path.join(dir, '.hivemind', 'config.toon');
  assert.ok(r.err.includes(cfg), 'error names the config path');
  assert.match(r.err, /line 2/);
  assert.match(r.err, /key :: value/);
});

test('unknown role override entry fails, never silently ignored', () => {
  const dir = consumerRepo();
  writeConfig(dir, 'role-overrides :: bogus\n');
  const r = inCwd(dir, ['role', 'list']);
  assert.equal(r.code, 1);
  assert.ok(r.err.includes(path.join(dir, '.hivemind', 'config.toon')));
  assert.match(r.err, /unknown role override 'bogus'/);
});

test('unknown template override entry fails', () => {
  const dir = consumerRepo();
  writeConfig(dir, 'template-overrides :: stages\n');
  const r = inCwd(dir, ['role', 'list']);
  assert.equal(r.code, 1);
  assert.match(r.err, /unknown template override 'stages'/);
});

test('role override without a local file fails', () => {
  const dir = consumerRepo();
  writeConfig(dir, 'role-overrides :: task-orc\n');
  const r = inCwd(dir, ['role', 'show', 'task-orc']);
  assert.equal(r.code, 1);
  assert.match(r.err, /role override 'task-orc' has no local/);
});

test('duplicate override entry fails', () => {
  const dir = consumerRepo();
  writeConfig(dir, 'role-overrides :: task-orc · task-orc\n');
  const r = inCwd(dir, ['role', 'list']);
  assert.equal(r.code, 1);
  assert.match(r.err, /lists 'task-orc' twice/);
});

// ---- spawned fixtures ----

test('definitive 0 roles: empty central roles dir (spawned fixture)', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'roles')); // present but empty
  fs.copyFileSync(path.join(REPO_ROOT, 'bin', 'bee.js'),
    path.join(dir, 'bin', 'bee.js'));
  const r = spawnSync(process.execPath,
    [path.join(dir, 'bin', 'bee.js'), 'role', 'list'],
    { cwd: dir, encoding: 'utf8' }); // nonrepo cwd — central only
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '0 roles\n');
});

test('clone: central design template rides git; other design docs stay local-fluid', () => {
  // the live rule itself (read-only): template un-ignored, other
  // design docs ignored
  const ignored = (p) => spawnSync('git', ['check-ignore', '-q', '--', p],
    { cwd: REPO_ROOT }).status;
  assert.equal(ignored('.hivemind/designs/TEMPLATE.md'), 1,
    'TEMPLATE.md must NOT be ignored');
  assert.equal(ignored('.hivemind/designs/zz-fluid-doc.md'), 0,
    'other design docs must stay ignored');

  // fixture harness: the live .gitignore + tracked template + an
  // untracked local-fluid doc. Plain `git add` of the template
  // (no -f) proves the negation; the clone proves the template
  // needs no local-fluid hydration while the fluid doc never
  // rides git.
  const dir = tmp();
  const repo = path.join(dir, 'harness');
  fs.mkdirSync(path.join(repo, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(repo, '.hivemind', 'designs'),
    { recursive: true });
  fs.copyFileSync(path.join(REPO_ROOT, 'bin', 'bee.js'),
    path.join(repo, 'bin', 'bee.js'));
  fs.copyFileSync(path.join(REPO_ROOT, '.gitignore'),
    path.join(repo, '.gitignore'));
  fs.copyFileSync(path.join(REPO_ROOT, '.hivemind', 'designs',
    'TEMPLATE.md'),
  path.join(repo, '.hivemind', 'designs', 'TEMPLATE.md'));
  fs.writeFileSync(
    path.join(repo, '.hivemind', 'designs', '2027-01-01-pp-local.md'),
    '# local-fluid design doc\n');
  const git = (args) => execFileSync('git', args, { cwd: repo });
  git(['init', '-q', '-b', 'main']);
  git(['config', 'user.email', 'bee@test.local']);
  git(['config', 'user.name', 'bee-test']);
  git(['add', 'bin/bee.js', '.gitignore',
    '.hivemind/designs/TEMPLATE.md']);
  git(['commit', '-qm', 'seed']);
  const clone = path.join(dir, 'clone');
  execFileSync('git', ['clone', '-q', repo, clone]);
  assert.ok(fs.existsSync(
    path.join(clone, '.hivemind', 'designs', 'TEMPLATE.md')),
  'template reaches a fresh clone without local-fluid hydration');
  assert.ok(!fs.existsSync(
    path.join(clone, '.hivemind', 'designs', '2027-01-01-pp-local.md')),
  'local-fluid design docs never ride git');
});

// ---- help + misuse ----

test('help exits 0; misuse exits 1 with usage', () => {
  const d = tmp();
  const h = inCwd(d, ['role', 'help']);
  assert.equal(h.code, 0);
  assert.match(h.out, /usage:\n  bee role/);
  for (const argv of [['show'], ['path'], ['show', 'a', 'b'],
    ['list', 'extra'], ['bogus'], ['show', 'x', '--bogus'],
    ['--bogus']]) {
    const r = inCwd(d, ['role', ...argv]);
    assert.equal(r.code, 1, JSON.stringify(argv));
    assert.match(r.err, /bee role: /, JSON.stringify(argv));
    assert.match(r.err, /usage:\n  bee role/, JSON.stringify(argv));
  }
});

// ---- shared legacy-candidate enumerator (feeds later migration) ----

test('legacyCentralCopyPaths: central copies + README + templates; overrides and project names excluded', () => {
  const dir = consumerRepo();
  // legacy copies of every central file incl. README + templates
  for (const name of [...CENTRAL_ROLES, 'README']) {
    fs.writeFileSync(path.join(dir, 'roles', `${name}.md`), '# copy\n');
  }
  fs.mkdirSync(path.join(dir, '.hivemind', 'phases'),
    { recursive: true });
  fs.mkdirSync(path.join(dir, '.hivemind', 'designs'),
    { recursive: true });
  fs.copyFileSync(
    path.join(REPO_ROOT, '.hivemind', 'phases', 'TEMPLATE.md'),
    path.join(dir, '.hivemind', 'phases', 'TEMPLATE.md'));
  fs.copyFileSync(
    path.join(REPO_ROOT, '.hivemind', 'designs', 'TEMPLATE.md'),
    path.join(dir, '.hivemind', 'designs', 'TEMPLATE.md'));
  // a project-specific role — never a candidate
  fs.writeFileSync(path.join(dir, 'roles', 'gardener.md'), '# project\n');
  // deliberate overrides — their copies stay, but are NOT candidates
  fs.writeFileSync(path.join(dir, 'roles', 'keeper-secretary.md'),
    '# deliberately overridden\n');
  writeConfig(dir, 'role-overrides :: keeper-secretary\n' +
    'template-overrides :: design\n');
  const r = legacyCentralCopyPaths(dir);
  assert.ok(!r.err, r.err);
  const rel = r.paths.map((p) => path.relative(dir, p));
  assert.deepEqual(rel, [
    '.hivemind/phases/TEMPLATE.md',
    'roles/README.md',
    'roles/power-planner.md',
    'roles/project-orchestrator.md',
    'roles/task-orc.md',
  ]);
});
