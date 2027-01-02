import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { run } from '../bin/bee.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-init6-'));
}
function git(cwd, ...args) {
  return execFileSync('git', args, { cwd }).toString();
}

test('green-fields: creates git + full scaffold, copy-free', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = path.join(dir, '..', path.basename(dir) + '-settings.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const repo = path.join(dir, 'notes');
  fs.mkdirSync(repo);
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /created git repository/);
  for (const rel of [
    'docs/.gitkeep',
    '.hivemind/phases/notes.md',
    '.hivemind/inbox.toon',
    '.hivemind/glossary.toon',
    '.hivemind/status.md',
    '.hivemind/config.toon',
    '.gitignore',
  ]) {
    assert.ok(fs.existsSync(path.join(repo, rel)), 'missing: ' + rel);
  }
  // copy-free (P12 task 2): no central role files, no roles dir,
  // no roles/README.md, no generic TEMPLATE.md copies — roles and
  // templates resolve from the harness at use
  for (const absent of [
    'roles',
    'roles/README.md',
    '.hivemind/phases/TEMPLATE.md',
    '.hivemind/designs/TEMPLATE.md',
  ]) {
    assert.ok(!fs.existsSync(path.join(repo, absent)),
      'must not exist: ' + absent);
  }
  // the phase list is the resolved central phase template verbatim
  assert.equal(
    fs.readFileSync(path.join(repo, '.hivemind/phases/notes.md'), 'utf8'),
    fs.readFileSync(path.join(TESTS_DIR, '..', '.hivemind', 'phases',
      'TEMPLATE.md'), 'utf8'));
  assert.match(fs.readFileSync(path.join(repo, '.hivemind/config.toon'), 'utf8'),
    /level :: L1/);
  assert.match(fs.readFileSync(path.join(repo, '.gitignore'), 'utf8'),
    /\.hivemind\/sessions\//);
  assert.match(r.out, /in sync|DRIFTED/); // registry + drift reported
});

test('existing docs/ gets docs/research/, no .gitkeep', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'docs'));
  fs.writeFileSync(path.join(dir, 'docs', 'keep.md'), 'x');
  git(dir, 'init');
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', dir]);
  assert.equal(r.code, 0, r.err);
  assert.ok(fs.existsSync(path.join(dir, 'docs', 'research')));
  assert.ok(!fs.existsSync(path.join(dir, 'docs', '.gitkeep')));
});

test('idempotent: second run reports exists everywhere, state survives', () => {
  const dir = tmp();
  git(dir, 'init');
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  run(['init', '--settings', sp, '--machine', machine, '--repo', dir]);
  const before = fs.readFileSync(path.join(dir, '.hivemind/config.toon'), 'utf8');
  // project-owned edits to born-at-init state must survive re-init
  const statusPath = path.join(dir, '.hivemind/status.md');
  const editedStatus = fs.readFileSync(statusPath, 'utf8') +
    '- project-role: a keeper line\n';
  fs.writeFileSync(statusPath, editedStatus);
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', dir]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /exists: /);
  assert.equal(
    fs.readFileSync(path.join(dir, '.hivemind/config.toon'), 'utf8'), before);
  assert.equal(fs.readFileSync(statusPath, 'utf8'), editedStatus);
  // no reseeding and still copy-free: re-init adds no roles, no
  // generic templates, no new scaffold bytes
  assert.ok(!fs.existsSync(path.join(dir, 'roles')));
  assert.ok(!fs.existsSync(path.join(dir, '.hivemind', 'phases',
    'TEMPLATE.md')));
  assert.ok(!fs.existsSync(path.join(dir, '.hivemind', 'designs',
    'TEMPLATE.md')));
});

test('--check scaffolds nothing', () => {
  const dir = tmp();
  git(dir, 'init');
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const r = run(['init', '--check', '--settings', sp, '--machine', machine, '--repo', dir]);
  assert.equal(r.code, 1); // skills unregistered drives exit 1
  assert.ok(!fs.existsSync(path.join(dir, '.hivemind')));
});

test('worktree edge: linked worktree refuses with instruction', () => {
  const dir = tmp();
  git(dir, 'init');
  git(dir, 'commit', '--allow-empty', '-m', 'x');
  git(dir, 'branch', 'phase/1');
  const wt = dir + '-wt';
  git(dir, 'worktree', 'add', '-b', 'task/1-a', wt, 'phase/1');
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', wt]);
  assert.equal(r.code, 0);
  assert.match(r.out, /return to the main worktree/);
  assert.ok(!fs.existsSync(path.join(wt, '.hivemind')));
});

test('harness repo: skip line, no scaffold writes beyond registry', () => {
  const machine = tmp();
  const sp = path.join(machine, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', path.resolve(TESTS_DIR, '..')]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /harness repo — scaffolding \+ managed block skipped/);
});

// ---- AXI pass (P6 task 6): init help reachability + next-step line

test('init: help exits 0 with the family usage (AXI 10)', () => {
  const r = run(['init', 'help']);
  assert.equal(r.code, 0);
  assert.match(r.out, /usage: bee init/);
});

test('init: misuse exits 1 with usage, never a raw parse error (AXI 10)', () => {
  const r = run(['init', '--bogus']);
  assert.equal(r.code, 1);
  assert.match(r.err, /usage: bee init/);
  assert.ok(!r.err.includes('TypeError'));
});

test('init: write run ends with exactly one next-step line when nothing scaffolds (AXI 9)', () => {
  const dir = tmp();
  const sp = path.join(dir, 'settings.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  const first = run(['init', '--settings', sp, '--machine', dir,
    '--repo', repo]);
  assert.equal(first.code, 0, first.err);
  assert.match(first.out, /bee init: next — commit the scaffold/);
  // re-runs converge on nothing-to-scaffold (docs/research lands on
  // the second pass — the docs/ branch adds research/ only once
  // docs/ exists); a registered consumer's applied commit never
  // moves on re-init (P12 task 2)
  let again;
  for (let i = 0; i < 2; i++) {
    again = run(['init', '--settings', sp, '--machine', dir,
      '--repo', repo]);
    assert.equal(again.code, 0, again.err);
  }
  assert.match(again.out,
    /bee init: next — bee init --check reports registration \+ drift/);
  assert.equal((again.out.match(/bee init: next —/g) ?? []).length, 1);
  // --check is a read: no next-step line
  const check = run(['init', '--check', '--settings', sp,
    '--machine', dir, '--repo', repo]);
  assert.equal(check.code, 0, check.err);
  assert.ok(!check.out.includes('bee init: next'));
});

test('harness repo: write run still ends with the next-step line (AXI 9)', () => {
  const machine = tmp();
  const sp = path.join(machine, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', path.resolve(TESTS_DIR, '..')]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /harness repo — scaffolding \+ managed block skipped/);
  assert.match(r.out,
    /bee init: next — bee init --check reports registration \+ drift/);
});

// ---- settings prune (P8 task 4, D6): dead entries self-heal

function targetEntry() {
  return path.resolve(TESTS_DIR, '..', 'skills');
}

test('init: dead settings entry drops on a write run, live kept (D6)', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  const dead = path.join(dir, 'gone-skill');
  fs.writeFileSync(sp, JSON.stringify(
    { skills: [targetEntry(), dead] }, null, 2));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /already registered: /);
  assert.match(r.out, /pruned 1 dead entry\(ies\): .*gone-skill/);
  const after = JSON.parse(fs.readFileSync(sp, 'utf8'));
  assert.deepEqual(after.skills, [targetEntry()]);
});

test('init: --check names would-prune entries, writes nothing (D6)', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  const dead = path.join(dir, 'gone-skill');
  const original = JSON.stringify(
    { skills: [targetEntry(), dead] }, null, 2) + '\n';
  fs.writeFileSync(sp, original);
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  const r = run(['init', '--check', '--settings', sp,
    '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /would prune: .*gone-skill/);
  assert.ok(!r.out.includes('pruned 1'));
  assert.equal(fs.readFileSync(sp, 'utf8'), original);
});

test('init: settings with only live entries stay byte-unchanged (D6)', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  const other = path.join(dir, 'other-skill');
  fs.mkdirSync(other);
  const original = JSON.stringify(
    { skills: [targetEntry(), other] }, null, 2) + '\n';
  fs.writeFileSync(sp, original);
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.ok(!r.out.includes('pruned'));
  assert.equal(fs.readFileSync(sp, 'utf8'), original);
});

test('init: miss path prunes too — one write registers without the dead (D6)', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  const dead = path.join(dir, 'gone-skill');
  fs.writeFileSync(sp, JSON.stringify({ skills: [dead] }, null, 2));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /bee init: registered /);
  assert.match(r.out, /pruned 1 dead entry\(ies\): .*gone-skill/);
  const after = JSON.parse(fs.readFileSync(sp, 'utf8'));
  assert.equal(after.skills.length, 1); // registered, dead gone
  assert.ok(after.skills[0].endsWith('skills'));
});

// ---- template glossary seed (P8 task 17, item 4, D10)

const SEEDED_BEE_LOOP_LINE =
  'bee-loop :: the plan → implement → verify → review cycle; ' +
  'entered only by explicit direction :: -';
const SEEDED_KEEPER_LINE =
  'keeper :: the human owner; final authority on every decision ' +
  'that matters :: -';
// P12 task 7: the seeded role text names the CLI surfaces —
// roles resolve centrally, never copied consumer roles
const SEEDED_ROLE_LINE =
  'role :: a named agent spec: mandate plus attributes; assumed ' +
  'by direction, never inferred; listed with bee role list, read ' +
  'with bee role show :: -';

test('green-fields: glossary.toon seeded with the core terms (D10)', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  const store = fs.readFileSync(
    path.join(repo, '.hivemind/glossary.toon'), 'utf8');
  const termLines = store.split('\n')
    .filter((l) => l !== '' && !l.startsWith('#'));
  assert.ok(termLines.length >= 21,
    `expected >= 21 term lines, got ${termLines.length}`);
  assert.ok(store.includes(SEEDED_BEE_LOOP_LINE + '\n'),
    'missing bee-loop line verbatim');
  assert.ok(store.includes(SEEDED_KEEPER_LINE + '\n'),
    'missing keeper line verbatim');
  assert.ok(store.includes(SEEDED_ROLE_LINE + '\n'),
    'missing role line verbatim (names bee role list/show)');
});

test('init: seeded glossary.toon is never re-seeded (D10)', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  const store = path.join(repo, '.hivemind/glossary.toon');
  const before = fs.readFileSync(store, 'utf8');
  const edited = before + 'local term :: added by the project :: -\n';
  fs.writeFileSync(store, edited); // keeper-owned line must survive
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /exists: /);
  assert.equal(fs.readFileSync(store, 'utf8'), edited);
});

// ---- managed AGENTS.md block (P12 task 2: role/sync pointers) ----

test('managed block: created with the role and sync pointers', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  const ag = fs.readFileSync(path.join(repo, 'AGENTS.md'), 'utf8');
  assert.match(ag, /bee role list/);
  assert.match(ag, /bee role show <name>/);
  assert.match(ag, /- Sync: re-run `bee init`/);
  // the regeneration comment names the one regenerator
  assert.match(ag, /regenerated by `bee init`;/);
  assert.ok(!/bee\supdate/.test(ag));
});

test('managed block: update refreshes a stale block, outside bytes preserved', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = path.join(dir, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  git(repo, 'init');
  // an AGENTS.md from a pre-P12 init: old inner bullets, project
  // prose on both sides of the fences
  fs.writeFileSync(path.join(repo, 'AGENTS.md'),
    '# Project\n\nOur own rule: be kind.\n\n' +
    '<!-- bee:managed:start -->\n' +
    '<!-- BeeHarness managed section — regenerated by `bee init`; ' +
    'everything outside these fences is the project\'s own. -->\n' +
    '- This project runs BeeHarness. Vocabulary: ' +
    '`bee glossary <term>` · `bee glossary` lists all.\n' +
    '<!-- bee:managed:end -->\n\nTrailing project note.\n');
  const r = run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /managed block: updated/);
  const after = fs.readFileSync(path.join(repo, 'AGENTS.md'), 'utf8');
  // outside-fence bytes preserved exactly
  assert.ok(after.startsWith('# Project\n\nOur own rule: be kind.\n\n'),
    'leading project bytes must survive');
  assert.ok(after.endsWith('\n\nTrailing project note.\n'),
    'trailing project bytes must survive');
  // between the fences: the canonical block, pointers included
  assert.match(after, /bee role list/);
  assert.match(after, /bee role show <name>/);
  assert.match(after, /- Sync: re-run `bee init`/);
  assert.ok(!/bee\supdate/.test(after));
  // idempotent second run: current, byte-identical
  const r2 = run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  assert.equal(r2.code, 0, r2.err);
  assert.match(r2.out, /managed block: current/);
  assert.equal(fs.readFileSync(path.join(repo, 'AGENTS.md'), 'utf8'), after);
});

// ---- central-tooling docs links (P12 task 7) ------------------------
// The shipped user-facing surfaces must point at the CLI: sync
// instructions center on bee init (the only sync command — the
// CLI never pulls the harness), role guidance resolves through
// bee role, the handoff pair reads role law through the CLI.

test('adoption doc: init is the only sync command, central roles', () => {
  const root = path.resolve(TESTS_DIR, '..');
  const adoption = fs.readFileSync(
    path.join(root, 'docs', 'adoption.md'), 'utf8');
  assert.ok(!/bee\supdate/.test(adoption),
    'the retired command must not appear in adoption.md');
  assert.match(adoption, /never pulls/);
  assert.match(adoption, /removed <path>/);
  assert.match(adoption, /review-required <path>/);
  assert.match(adoption, /would remove <path>/);
  assert.match(adoption, /bee role list/);
  assert.match(adoption, /bee role show <name>/);
  assert.match(adoption, /role-overrides :: <name>/);
  assert.match(adoption, /template-overrides :: design/);
  assert.match(adoption, /commit -/);
  assert.match(adoption, /never commits or pushes/);
  // P11 task 11: the Levels section ships — L0/L1/L2 semantics and
  // the pure read are user-facing law, not implementation detail
  assert.match(adoption, /## Levels/);
  assert.match(adoption, /bee level/);
});

test('shipped guidance and handoff skills resolve role law through the CLI', () => {
  const root = path.resolve(TESTS_DIR, '..');
  const read = (rel) => fs.readFileSync(path.join(root, ...rel), 'utf8');
  const howto = read(['docs', 'guidance', 'how-to-be-a-bee.md']);
  assert.match(howto, /bee role list/);
  assert.match(howto, /bee role show <name>/);
  for (const rel of [
    ['skills', 'thinking', 'bee-pickup-handoff', 'SKILL.md'],
    ['skills', 'thinking', 'bee-handoff', 'SKILL.md'],
  ]) {
    const skill = read(rel);
    assert.match(skill, /bee role show/, rel.join('/') +
      ' must read role law through bee role show');
    assert.match(skill, /never an assumed\s+(repo\s+)?copy/,
      rel.join('/') + ' must not assume a consumer role copy');
  }
});

// ---- legacy central-copy removal (rectification 2027-01-02) ------
// init is the only sync command: it removes consumer copies of
// central files when their bytes match the current or a historical
// central version; anything else stays and is reported
// review-required. Content comparison is the safety — no git state
// on the consumer, no git writes ever.

const ROOT = path.resolve(TESTS_DIR, '..');

function consumerFixture(dir, name = 'repo') {
  const repo = path.join(dir, name);
  fs.mkdirSync(repo);
  git(repo, 'init');
  return repo;
}

function initSettings(dir) {
  const sp = path.join(dir, 's.json');
  fs.writeFileSync(sp, JSON.stringify({ skills: [] }, null, 2));
  return sp;
}

test('legacy copy matching current central bytes: removed', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = initSettings(dir);
  const repo = consumerFixture(dir);
  fs.mkdirSync(path.join(repo, 'roles'));
  fs.copyFileSync(path.join(ROOT, 'roles', 'task-orc.md'),
    path.join(repo, 'roles', 'task-orc.md'));
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.ok(r.out.includes('removed roles/task-orc.md\n'),
    'missing line: removed roles/task-orc.md');
  assert.ok(!fs.existsSync(path.join(repo, 'roles', 'task-orc.md')));
  // the roles dir itself stays the project's own
  assert.ok(fs.existsSync(path.join(repo, 'roles')));
});

test('legacy copy matching a historical central blob: removed', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = initSettings(dir);
  const repo = consumerFixture(dir);
  fs.mkdirSync(path.join(repo, 'roles'));
  // an old blob of a central role, straight from the harness
  // repo's main history — the pre-central-resolution copy case
  const oldBlob = git(ROOT, 'show',
    '525af748e52211ca28bada15a077bbcb65d338e2:roles/power-planner.md');
  fs.writeFileSync(path.join(repo, 'roles', 'power-planner.md'), oldBlob);
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.ok(r.out.includes('removed roles/power-planner.md\n'),
    'missing line: removed roles/power-planner.md');
  assert.ok(!fs.existsSync(path.join(repo, 'roles', 'power-planner.md')));
});

test('roles/README.md candidate: removed on match', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = initSettings(dir);
  const repo = consumerFixture(dir);
  fs.mkdirSync(path.join(repo, 'roles'));
  fs.copyFileSync(path.join(ROOT, 'roles', 'README.md'),
    path.join(repo, 'roles', 'README.md'));
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.ok(r.out.includes('removed roles/README.md\n'));
  assert.ok(!fs.existsSync(path.join(repo, 'roles', 'README.md')));
});

test('no content match: stays, review-required, write exits 1', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = initSettings(dir);
  const repo = consumerFixture(dir);
  fs.mkdirSync(path.join(repo, 'roles'));
  const edited = fs.readFileSync(
    path.join(ROOT, 'roles', 'task-orc.md'), 'utf8') +
    '\nlocal edit — deliberate divergence\n';
  fs.writeFileSync(path.join(repo, 'roles', 'task-orc.md'), edited);
  // write mode: review-required drives exit 1, file stays
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 1);
  assert.equal(r.err, '');
  assert.ok(r.out.includes(
    'review-required roles/task-orc.md — no central content match'));
  assert.ok(r.out.includes(
    'remove it, or declare it an explicit override in ' +
    '.hivemind/config.toon'));
  assert.equal(fs.readFileSync(
    path.join(repo, 'roles', 'task-orc.md'), 'utf8'), edited);
  // fresh registration still records the running HEAD, but the
  // "in sync" tail is suppressed (the run is not fully in step)
  assert.match(r.out, /— registered .* @ [0-9a-f]{7}/);
  assert.ok(!r.out.includes('in sync'));
  // check mode: a pure report — same line, exit 0, file stays
  const r2 = run(['init', '--check', '--settings', sp,
    '--machine', machine, '--repo', repo]);
  assert.equal(r2.code, 0, r2.err);
  assert.ok(r2.out.includes('review-required roles/task-orc.md'));
  assert.equal(fs.readFileSync(
    path.join(repo, 'roles', 'task-orc.md'), 'utf8'), edited);
});

test('--check: would-remove line, file stays, nothing written', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = initSettings(dir);
  const repo = consumerFixture(dir);
  // register clean first so check mode's skills step exits 0
  run(['init', '--settings', sp, '--machine', machine, '--repo', repo]);
  fs.mkdirSync(path.join(repo, 'roles'));
  fs.copyFileSync(path.join(ROOT, 'roles', 'task-orc.md'),
    path.join(repo, 'roles', 'task-orc.md'));
  const before = fs.readFileSync(
    path.join(machine, 'registry.toon'), 'utf8');
  const r = run(['init', '--check', '--settings', sp,
    '--machine', machine, '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.ok(r.out.includes('would remove roles/task-orc.md\n'));
  assert.ok(!r.out.includes('removed roles/task-orc.md\n'));
  // pure report: the candidate stays, the registry is untouched
  assert.ok(fs.existsSync(path.join(repo, 'roles', 'task-orc.md')));
  assert.equal(fs.readFileSync(
    path.join(machine, 'registry.toon'), 'utf8'), before);
});

test('harness repo: its central files are never removal candidates', () => {
  const machine = tmp();
  const sp = initSettings(machine);
  const r = run(['init', '--settings', sp, '--machine', machine,
    '--repo', ROOT]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /harness repo — scaffolding \+ managed block skipped/);
  assert.ok(!r.out.includes('removed '));
  assert.ok(!r.out.includes('would remove '));
  assert.ok(!r.out.includes('review-required '));
});

test('failed removal: exit 1, cannot-remove error, no later writes', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = initSettings(dir);
  const repo = consumerFixture(dir);
  fs.mkdirSync(path.join(repo, 'roles'));
  const candidate = path.join(repo, 'roles', 'task-orc.md');
  fs.copyFileSync(path.join(ROOT, 'roles', 'task-orc.md'), candidate);
  fs.chmodSync(path.join(repo, 'roles'), 0o555);
  let r;
  try {
    r = run(['init', '--settings', sp, '--machine', machine,
      '--repo', repo]);
  } finally {
    fs.chmodSync(path.join(repo, 'roles'), 0o755);
  }
  assert.equal(r.code, 1);
  assert.match(r.err, /bee init: cannot remove .*task-orc\.md: /);
  // the candidate stays; nothing past the failed removal is
  // written (no machine registry, no scaffold)
  assert.ok(fs.existsSync(candidate));
  assert.ok(!fs.existsSync(path.join(machine, 'registry.toon')));
  assert.ok(!fs.existsSync(path.join(repo, '.hivemind')));
});

// ---- Paseo PATH probe (P11 task 6): diagnostic only, never exit ---
// init probes `sh -c 'command -v bee'` with a PATH a non-login
// shell (the Paseo daemon) would see; BEE_PROBE_PATH is the test
// seam so these never depend on machine-global PATH state.

test('init PATH probe: bee on the probe PATH → no note', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = initSettings(dir);
  const repo = consumerFixture(dir);
  const probeDir = tmp();
  const fake = path.join(probeDir, 'bee');
  fs.writeFileSync(fake, '#!/bin/sh\nexit 0\n');
  fs.chmodSync(fake, 0o755);
  process.env.BEE_PROBE_PATH = probeDir;
  let r;
  try {
    r = run(['init', '--settings', sp, '--machine', machine,
      '--repo', repo]);
  } finally {
    delete process.env.BEE_PROBE_PATH;
  }
  assert.equal(r.code, 0, r.err);
  assert.ok(!/not on PATH/.test(r.out),
    'no PATH note when bee resolves on the probe PATH');
});

test('init PATH probe: empty probe PATH → note, exit code unchanged', () => {
  const dir = tmp();
  const machine = tmp();
  const sp = initSettings(dir);
  const repo = consumerFixture(dir);
  const probeDir = tmp(); // empty: nothing resolves on this PATH
  process.env.BEE_PROBE_PATH = probeDir;
  let r;
  try {
    r = run(['init', '--settings', sp, '--machine', machine,
      '--repo', repo]);
  } finally {
    delete process.env.BEE_PROBE_PATH;
  }
  // diagnostic only: the note prints, the exit code stays clean
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /'bee' is not on PATH for non-login shells/);
  assert.match(r.out,
    /symlink ~\/\.local\/bin\/bee into \/usr\/local\/bin/);
});

test('init PATH probe: the default daemon PATH list ships in bee.js', () => {
  const src = fs.readFileSync(path.join(ROOT, 'bin', 'bee.js'), 'utf8');
  assert.match(src,
    /\/usr\/local\/sbin:\/usr\/local\/bin:\/usr\/sbin:\/usr\/bin:\/sbin:\/bin/,
    'the fixed daemon PATH (the real-world probe case) is the shipped default');
});
