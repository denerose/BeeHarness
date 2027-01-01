# Plan: P9 — keeper-secretary build

**Date:** 2027-01-01
**Design doc:** `.hivemind/designs/2026-11-01-pp-keeper-secretary.md` (incl. the 2027-01-01 plan-input addendum) · `.hivemind/designs/2027-01-01-pp-inbox-read-side-plan.md` · `.hivemind/designs/2026-11-07-pp-commit-record-map.md` (revised 2027-01-01)
**Validation level:** phase — multi-surface CLI, law, and repo-tracking changes; every task gates on the full suite; the close runs suite + structure.
**Detail:** full — verbatim blocks for new files, law edits, and pinned tests; behavior specs for `bin/bee.js` regions (the file is ~6000 lines; verbatim patches there invite anchor rot — the P8 precedent).
**Reviewed:** bee-plan-review passed 2027-01-01 (r1 fail — 2 blocking fixed; r2 pass — 5 should-fix fixed; r3 change-isolation pass; --run sandbox limitation waived as the declared P8-precedent tradeoff, receiver-recorded)

**Kickoff rulings this plan implements** (row `escalations` cell, 2027-01-01): D1 clean start at the report cutover — old `keeper-report.md` untracked as the keeper's local archive, no migration task, the tracker renders the stores as they stand; D2 IN-007 + IN-005 fold as tasks (task-8, task-6); IN-004/IN-008 apply as plan practice; D3 one plan, three waves. Pre-made rulings: commit-record execution rides here (task-6/task-7); the fresh report is per-repo, a local render; PL-PP-014 defers; the ADR-008 amendment lands with the fresh report (PP's law window).

<!-- machine
phase: P9
validation: phase
state-source: checkboxes below
targets:
  - bin/bee.js (modify)
  - tests/bee-inbox-keeper-class.test.mjs (create)
  - tests/bee-capture-origin.test.mjs (create)
  - roles/project-orchestrator.md (modify)
  - tests/bee-report-tracker.test.mjs (create)
  - tests/bee-report-review.test.mjs (create)
  - tests/bee-status-view.test.mjs (create)
  - AGENTS.md (modify)
  - roles/keeper-secretary.md (modify)
  - roles/power-planner.md (modify)
  - .gitignore (modify)
  - scripts/structure.map (modify)
  - scripts/design.sh (modify)
  - tests/bee-design-pickup-snapshot.test.mjs (create)
  - tests/bee-phase-close-commit.test.mjs (create)
  - .hivemind/decisions/008-keeper-oversight-model.md (modify)
  - tests/bee-render.test.mjs (modify)
checks:
  - id: task-1
    cmd: node --test tests/bee-inbox-keeper-class.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-inbox-keeper-class.test.mjs]
  - id: task-2
    cmd: node --test tests/bee-capture-origin.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-capture-origin.test.mjs]
  - id: task-3
    cmd: grep -q "keeper-inbox review" roles/project-orchestrator.md
    expect: exit 0
    files: [roles/project-orchestrator.md]
  - id: task-4
    cmd: node --test tests/bee-report-tracker.test.mjs
    expect: exit 0
    files: [bin/bee.js, .hivemind/decisions/008-keeper-oversight-model.md, tests/bee-report-tracker.test.mjs, tests/bee-render.test.mjs]
  - id: task-5
    cmd: node --test tests/bee-report-review.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-report-review.test.mjs]
  - id: task-6
    cmd: node --test tests/bee-status-view.test.mjs
    expect: exit 0
    files: [bin/bee.js, AGENTS.md, roles/keeper-secretary.md, roles/power-planner.md, roles/project-orchestrator.md, tests/bee-status-view.test.mjs]
  - id: task-7
    cmd: bash scripts/structure-check.sh . && git check-ignore .hivemind/keeper-report.md .hivemind/status.md .hivemind/memory/memory.toon .hivemind/report-walk.toon
    expect: exit 0
    files: [.gitignore, scripts/structure.map]
  - id: task-8
    cmd: node --test tests/bee-design-pickup-snapshot.test.mjs
    expect: exit 0
    files: [scripts/design.sh, bin/bee.js, tests/bee-design-pickup-snapshot.test.mjs]
  - id: task-9
    cmd: node --test tests/bee-phase-close-commit.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-phase-close-commit.test.mjs]
suite: node --test tests/*.test.mjs
task-1: done 2027-01-01T15:50:42+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p9-keeper-secretary-task1-verify-r1.md
task-2: done 2027-01-01T15:50:42+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p9-keeper-secretary-task2-verify-r1.md
task-3: done 2027-01-01T15:50:42+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p9-keeper-secretary-task3-verify-r1.md
task-4: done 2027-01-01T16:13:41+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p9-keeper-secretary-task4-verify-r1.md
task-6: done 2027-01-01T16:13:41+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p9-keeper-secretary-task6-verify-r1.md
task-5: done 2027-01-01T16:25:52+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p9-keeper-secretary-task5-verify-r1.md
task-7: done 2027-01-01T16:33:20+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p9-keeper-secretary-task7-verify-r2.md
task-8: done 2027-01-01T16:54:15+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p9-keeper-secretary-task8-verify-r1.md
task-9: done 2027-01-01T16:54:15+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p9-keeper-secretary-task9-verify-r2.md
-->

## Task 1: keeper-origin class — pinned in every inbox view

**Files:** modify `bin/bee.js` (inbox list + inbox render region ordering); create `tests/bee-inbox-keeper-class.test.mjs`
**Depends on:** nothing
**Provides:** `originOf` ordering rule used by task-4 and task-5 renders — keeper-origin items sort FIRST within their addressee group, ahead of agent-origin items; age order within each origin class unchanged.

Behavior spec (`bin/bee.js`):

- `bee inbox list`: within each addressee group, split items into `origin === 'keeper'` and the rest; render the keeper-origin block first (same `- ID · age — text` line shape, same age sort within the block), then the agent-origin block. The group header line gains the split: `keeper (N open · oldest …):` then, only when agent items exist, `other (N open · oldest …):`.
- `bee inbox render` region view: same split within each group.
- Never-aged / never-auto-resolved: already structural (nothing resolves or drops by age — `bee inbox done` is the only resolution path and stays manual). Add one guard so it stays true: `bee inbox done` on an `origin: keeper` item prints a confirmation line naming the origin — `IN-<id> is keeper-origin — resolved by the keeper's word (recorded via --note)` — and proceeds. No new flag; the line is the audit trail the review-walk reads.

Pinned tests — `tests/bee-inbox-keeper-class.test.mjs` (verbatim):

```javascript path=tests/bee-inbox-keeper-class.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../bin/bee.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-keeper-class-'));
}

function store(dir) {
  return path.join(dir, 'inbox.toon');
}

test('list pins keeper-origin first within a group', () => {
  const dir = tmp();
  const s = store(dir);
  run(['inbox', 'add', 'keeper', 'agent suggestion older', '--store', s]);
  run(['inbox', 'add', 'keeper', 'keeper thought newer',
    '--origin', 'keeper', '--store', s]);
  const r = run(['inbox', 'list', '--store', s]);
  assert.equal(r.code, 0, r.err);
  const keeperAt = r.out.indexOf('keeper thought newer');
  const agentAt = r.out.indexOf('agent suggestion older');
  assert.ok(keeperAt !== -1 && agentAt !== -1, 'both items listed');
  assert.ok(keeperAt < agentAt, 'keeper-origin pinned above agent-origin');
  assert.match(r.out, /keeper \(1 open/);
  assert.match(r.out, /other \(1 open/);
});

test('render region pins keeper-origin first within a group', () => {
  const dir = tmp();
  const s = store(dir);
  const st = path.join(dir, 'status.md');
  fs.writeFileSync(st, '# Status\n\n## Notes\n\n- x\n');
  run(['inbox', 'add', 'keeper', 'agent note', '--store', s]);
  run(['inbox', 'add', 'keeper', 'keeper note',
    '--origin', 'keeper', '--store', s]);
  const r = run(['inbox', 'render', '--store', s, '--status', st]);
  assert.equal(r.code, 0, r.err);
  const text = fs.readFileSync(st, 'utf8');
  assert.ok(text.indexOf('keeper note') < text.indexOf('agent note'),
    'keeper-origin pinned in the rendered region');
});

test('done on a keeper-origin item records the origin line', () => {
  const dir = tmp();
  const s = store(dir);
  run(['inbox', 'add', 'keeper', 'keeper thought',
    '--origin', 'keeper', '--store', s]);
  const r = run(['inbox', 'done', 'IN-001', '--note', 'keeper said drop',
    '--store', s]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /keeper-origin/);
  const text = fs.readFileSync(s, 'utf8');
  assert.match(text, /state: done/);
});

test('agent-origin items keep the plain done output', () => {
  const dir = tmp();
  const s = store(dir);
  run(['inbox', 'add', 'keeper', 'agent note', '--store', s]);
  const r = run(['inbox', 'done', 'IN-001', '--store', s]);
  assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.out, /keeper-origin/);
});
```

- [x] Step: implement the ordering + done-line in `bin/bee.js` (inboxList group split; render group split; done origin line).
- [x] Step: run `node --test tests/bee-inbox-keeper-class.test.mjs` — all pass.
- [x] Step: run `node --test tests/bee-render.test.mjs tests/bee-inbox.test.mjs` — no regressions (region/list shape changes are covered by the new assertions; update stale expectations in those files ONLY where the split headers changed the shape, minimum-change edits).
- [x] Commit: `pin keeper-origin items in inbox views`

## Task 2: capture gains --origin

**Files:** modify `bin/bee.js` (cmdCapture flags + origin pass-through; CAPTURE_USAGE line); create `tests/bee-capture-origin.test.mjs`
**Depends on:** nothing
**Provides:** `bee capture "<thought>" --origin keeper` — the KS design's mid-session write path.

Behavior spec: `cmdCapture` gains `origin: { type: 'string' }` in its flags; the value must be single-line and lowercase-alphanumeric-dash — the single-line check reuses the inbox-add field shape; the pattern check is new validation (error: `bee capture: --origin must be single-line, lowercase letters, digits, dashes`); default stays `capture`; the item's `origin` field carries the flag value. CAPTURE_USAGE gains `bee capture "<thought>" [--origin <origin>]` plus a line: `--origin <origin>  provenance stamped on the item (keeper for keeper thoughts)`.

Pinned tests — `tests/bee-capture-origin.test.mjs` (verbatim):

```javascript path=tests/bee-capture-origin.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../bin/bee.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-capture-origin-'));
}

test('capture default origin stays capture', () => {
  const dir = tmp();
  const s = path.join(dir, 'inbox.toon');
  const r = run(['capture', 'a thought', '--store', s]);
  assert.equal(r.code, 0, r.err);
  assert.match(fs.readFileSync(s, 'utf8'), /origin: capture/);
});

test('capture --origin keeper stamps the class', () => {
  const dir = tmp();
  const s = path.join(dir, 'inbox.toon');
  const r = run(['capture', 'keeper aside', '--origin', 'keeper',
    '--store', s]);
  assert.equal(r.code, 0, r.err);
  assert.match(fs.readFileSync(s, 'utf8'), /origin: keeper/);
});

test('capture rejects multi-line origin', () => {
  const dir = tmp();
  const s = path.join(dir, 'inbox.toon');
  const r = run(['capture', 'x', '--origin', 'two\nlines', '--store', s]);
  assert.equal(r.code, 1);
  assert.match(r.err, /single-line/);
});
```

- [x] Step: implement the flag + validation + usage line.
- [x] Step: run `node --test tests/bee-capture-origin.test.mjs` — all pass.
- [x] Commit: `add --origin to bee capture`

## Task 3: keeper-inbox review line in the phase-start checkpoint

**Files:** modify `roles/project-orchestrator.md`
**Depends on:** nothing
**Provides:** the kickoff half of the keeper-notes check (KS design; the session-start half is the landed read-side line).

Insert one bullet into the phase-start checkpoint's bullet list, immediately after the line ending "…ruled up front." (inside the first standing-checkpoint bullet):

```markdown path=roles/project-orchestrator.md
  Includes the keeper-inbox review: run `bee inbox list --for
  keeper` at kickoff and surface every keeper-origin item as
  pending direction — keeper thoughts are never left unparked in
  the queue across a phase boundary.
```

- [x] Step: make the edit above — mid-line, inside the first standing-checkpoint bullet: insert after the sentence ending "…each with alternatives and a recommendation, ruled up front." and before "Includes a named", keeping the bullet's continuation-line indentation.
- [x] Step: run `grep -q "keeper-inbox review" roles/project-orchestrator.md` — exit 0.
- [x] Commit: `add keeper-inbox review to phase-start checkpoint`

## Task 4: bee report becomes the tracker (fresh report, ADR-008 amendment)

**Files:** modify `bin/bee.js` (cmdReport replaced); modify `.hivemind/decisions/008-keeper-oversight-model.md` (amendment); create `tests/bee-report-tracker.test.mjs`; modify `tests/bee-render.test.mjs` (report-zone tests removed)
**Depends on:** task-1 (keeper-origin pinning feeds the NEEDS THE KEEPER section)
**Provides:** `bee report` = the per-repo tracker render; `keeper-report.md` = local render file (untracked state rides task-7); ADR-008 amended.

Behavior spec (`bin/bee.js` — cmdReport replaced wholesale; the zone machinery (splitZones, mergeNeeds, freshHeader, inboxKeeperAsks) is deleted with it):

- `bee report` renders four sections, everything derived from stores, and writes the tracker to `<root>/.hivemind/keeper-report.md` (per-repo resolution + refusal + pre-write announce all ride the existing IN-010 machinery) and prints the same text to stdout:
  - `## In flight` — the phase list's in-progress row (id + description first line); when none: `none`. Under it, that phase's plan task states if the row links a plan (reuse the `bee task show` ledger/checkbox parsing; when no plan: `no plan linked`).
  - `## Done since` — logbook entries (machine header `date:` field) newer than the last walk stamp (task-5's config field; absent stamp = all entries, capped at the 20 newest, `… and N more` beyond); each line `entry-name · role · date · verdict`.
  - `## Needs the keeper` — inbox items addressed `keeper`, keeper-origin pinned first (task-1 ordering), ages shown — the rendered region view's line shape.
  - `## Next` — the first `planned` phase row (id + description first line) + open parked items whose item or context names a phase (`P<n>` / `phase <n>`); none: `none`.
- `--check` prints without writing. `--status`/`--report`/`--store` flags: `--report` keeps its override (explicit path, guard-free); `--status` and `--store` are removed (the tracker derives everything itself — no source overrides) and their USE now errors with the usage text.
- Header: `# Keeper tracker — <repo name>` + `**Generated:** <stamp> by bee report · **Source:** the stores (inbox, phases, logbook, park)`.

ADR-008 amendment — append to `.hivemind/decisions/008-keeper-oversight-model.md` (verbatim, PP's addendum):

```markdown path=.hivemind/decisions/008-keeper-oversight-model.md

## Amendment (2027-01-01, P9)

> Amendment (2027-01-01, P9): the interim keeper-report clause is
> superseded — the keeper-facing report is a per-repo derived
> render (the KS tracker), regenerated from the stores, local and
> untracked; no hand-maintained zones; keeper-owned content lives
> as inbox items with origin=keeper (pinned, never aged, resolved
> only by the keeper in conversation). The oversight model itself
> is unchanged: authority-not-attention, digests over files,
> silence-accepts, explicit-yes list, sampling over read-all.
```

`tests/bee-render.test.mjs`: delete the tests exercising the zoned report (zone merge, keeper-asks derivation, fresh-vs-merge header, `bee report` flag surface); keep every inbox-render region test. The tracker tests below are the replacement coverage.

Pinned tests — `tests/bee-report-tracker.test.mjs` (verbatim):

```javascript path=tests/bee-report-tracker.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BEE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bee.js');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-tracker-'));
}

function consumerRepo() {
  const dir = tmp();
  spawnSync('git', ['init'], { cwd: dir });
  fs.mkdirSync(path.join(dir, '.hivemind'));
  return dir;
}

function bee(cwd, args) {
  return spawnSync('node', [BEE, ...args], { cwd, encoding: 'utf8' });
}

test('tracker renders the four sections from the stores', () => {
  const dir = consumerRepo();
  const s = path.join(dir, '.hivemind', 'inbox.toon');
  bee(dir, ['inbox', 'add', 'keeper', 'agent ask']);
  bee(dir, ['inbox', 'add', 'keeper', 'keeper thought',
    '--origin', 'keeper']);
  const r = bee(dir, ['report']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /## In flight/);
  assert.match(r.stdout, /## Done since/);
  assert.match(r.stdout, /## Needs the keeper/);
  assert.match(r.stdout, /## Next/);
  assert.match(r.stdout, /none/, 'empty sections render none');
  assert.ok(r.stdout.indexOf('keeper thought') <
    r.stdout.indexOf('agent ask'), 'keeper-origin pinned');
  const file = path.join(dir, '.hivemind', 'keeper-report.md');
  assert.ok(fs.existsSync(file), 'tracker file written');
  assert.match(fs.readFileSync(file, 'utf8'), /## Needs the keeper/);
  assert.match(r.stdout, /bee: writing .*keeper-report\.md/,
    'write target announced');
});

test('tracker shows the in-progress phase row and next', () => {
  const dir = consumerRepo();
  const phases = path.join(dir, '.hivemind', 'phases');
  fs.mkdirSync(phases);
  fs.writeFileSync(path.join(phases, 'proj.md'),
    '| id | description | status | designs | plan | owner | escalations |\n' +
    '|---|---|---|---|---|---|---|\n' +
    '| P1 | first build | in-progress | — | — | — | — |\n' +
    '| P2 | second build | planned | — | — | — | — |\n');
  const r = bee(dir, ['report']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /P1 · first build/);
  assert.match(r.stdout, /P2 · second build/);
});

test('--check prints without writing; removed flags error', () => {
  const dir = consumerRepo();
  const r = bee(dir, ['report', '--check']);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /bee: writing/);
  assert.ok(!fs.existsSync(path.join(dir, '.hivemind',
    'keeper-report.md')), 'nothing written under --check');
  const bad = bee(dir, ['report', '--status', 'x.md']);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /usage:/);
});
```

- [ ] Step: implement the tracker (cmdReport replacement + zone-machinery deletion).
- [ ] Step: append the ADR-008 amendment (verbatim above).
- [ ] Step: prune `tests/bee-render.test.mjs` (report-zone tests out, render tests stay).
- [ ] Step: run `node --test tests/bee-report-tracker.test.mjs tests/bee-render.test.mjs` — all pass.
- [ ] Commit: `replace zoned report with the store-derived tracker`

Task notes (review r1, recorded): Done-since reads TASK-TIER logbook
entries only (LOGBOOK_TASK_RE — the same scope as the `bee logbook`
index); phase-review/plan-review/decisions entries are out of scope.
Also recorded: the 20-entry cap applies with OR without a walk stamp
(list-safety; the `… and N more` marker always shows what was cut).

## Task 5: bee report review — the walk

**Files:** modify `bin/bee.js` (new `report review` subcommand + config read/write); create `tests/bee-report-review.test.mjs`
**Depends on:** task-4 (walks the tracker's keeper section; regen rides the tracker)
**Provides:** `bee report review` (digest + walk stamp + --stale); the walk-stamp state file `.hivemind/report-walk.toon` (`walk: <iso>`, local + untracked — read/written only by `bee report` / `bee report review`).

Behavior spec:

- `bee report review` (no flags): emits the walk digest to stdout — every inbox item addressed `keeper` (keeper-origin pinned first), each line `IN-<id> · <age> · <text>`; under each item, indented cross-reference lines: parking ids (`PL-*` found in the item text) with the parked item's state; commit-hash refs; `resolution candidate: <why>` when evidence exists — a referenced `PL-*` is resolved in the park store, or the text names `P<n>`/a phase whose row is `done`. After emitting, updates the walk stamp (`walk: <iso>` in `<root>/.hivemind/report-walk.toon` — a one-line local TOON, gitignored by task-7 so walks never dirty the tracked tree; create the file if absent; announce the write), then prints `regen: run bee report — Done since now counts from this walk`.
- `--stale [<days>]`: flag-only (default 30, `--stale-days <n>` calibrates); items older than the threshold gain ` · STALE (<n>d)` — flags only, nothing dropped.
- Resolution is never performed by the command: no state changes to inbox items. The digest ends with the reminder line: `resolutions run through the store commands (bee inbox done --note, bee park resolve) — the keeper's word, recorded.`

Pinned tests — `tests/bee-report-review.test.mjs` (verbatim):

```javascript path=tests/bee-report-review.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BEE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bee.js');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-review-'));
}

function consumerRepo() {
  const dir = tmp();
  spawnSync('git', ['init'], { cwd: dir });
  fs.mkdirSync(path.join(dir, '.hivemind'));
  return dir;
}

function bee(cwd, args) {
  return spawnSync('node', [BEE, ...args], { cwd, encoding: 'utf8' });
}

test('review digests keeper items, marks candidates, stamps the walk', () => {
  const dir = consumerRepo();
  bee(dir, ['park', 'add', 'deferred thing', '--unpark-when',
    'later', '--store', path.join(dir, '.hivemind', 'memory',
      'parking-lot.toon')]);
  const parkId = 'PL-001';
  bee(dir, ['inbox', 'add', 'keeper',
    `revisit ${parkId} when quiet`]);
  const r = bee(dir, ['report', 'review']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /IN-001 · \d+d? · revisit PL-001 when quiet/);
  assert.match(r.stdout, /PL-001 · parked/);
  assert.match(r.stdout, /resolutions run through the store commands/);
  const cfg = path.join(dir, '.hivemind', 'report-walk.toon');
  assert.match(fs.readFileSync(cfg, 'utf8'), /walk: /,
    'walk stamp written');
  assert.match(r.stdout, /bee: writing .*report-walk\.toon/);
});

test('review flags stale items without dropping them', () => {
  const dir = consumerRepo();
  const s = path.join(dir, '.hivemind', 'inbox.toon');
  const r0 = bee(dir, ['inbox', 'add', 'keeper', 'old ask']);
  assert.equal(r0.status, 0, r0.stderr);
  // backdate the item's opened stamp
  const text = fs.readFileSync(s, 'utf8')
    .replace(/opened: [^\n]+/, 'opened: 2026-11-01T00:00:00+11:00');
  fs.writeFileSync(s, text);
  const r = bee(dir, ['report', 'review']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /STALE/);
  assert.match(fs.readFileSync(s, 'utf8'), /state: open/,
    'item untouched — flags only');
});

test('candidate detection: resolved park + done phase', () => {
  const dir = consumerRepo();
  const park = path.join(dir, '.hivemind', 'memory', 'parking-lot.toon');
  bee(dir, ['park', 'add', 'settled thing', '--store', park]);
  bee(dir, ['park', 'resolve', 'PL-001', '--how', 'done', '--store', park]);
  bee(dir, ['inbox', 'add', 'keeper', 'PL-001 follow-up']);
  const phases = path.join(dir, '.hivemind', 'phases');
  fs.mkdirSync(phases);
  fs.writeFileSync(path.join(phases, 'proj.md'),
    '| id | description | status | designs | plan | owner | escalations |\n' +
    '|---|---|---|---|---|---|---|\n' +
    '| P2 | landed build | done | — | — | — | — |\n');
  bee(dir, ['inbox', 'add', 'keeper', 'P2 follow-up']);
  const r = bee(dir, ['report', 'review']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /resolution candidate: PL-001 resolved/);
  assert.match(r.stdout, /resolution candidate: P2 done/);
});
```

- [x] Step: implement `report review` + the config stamp field (read-modify-write; announce).
- [x] Step: run `node --test tests/bee-report-review.test.mjs` — all pass.
- [x] Commit: `add bee report review walk with stamp and stale flags`

## Task 6: status becomes a derived view — single writer, law follows

**Files:** modify `bin/bee.js` (`bee inbox render` becomes status.md's single writer — full-file regen); modify `AGENTS.md`; modify `roles/keeper-secretary.md`, `roles/power-planner.md`, `roles/project-orchestrator.md`; create `tests/bee-status-view.test.mjs`
**Depends on:** nothing (parallel with task-4 in wave 2)
**Provides:** status.md = CLI-written only (hand edits self-revert at next render), content = the rendered inbox queue region + a two-line pointer block; the hand-maintained prose half is gone (its live messages are inbox items — IN-003's migration, executed in task-7's sweep).

Behavior spec (`bin/bee.js`):

- `bee inbox render` regenerates the WHOLE status file: the header (`# Status — <repo name> · derived view (bee inbox render is the single writer; hand edits revert)`), the `## Awaiting keeper` rendered region (existing region machinery + task-1 pinning), and a closing pointer block:
  ```
  ## Pointers

  - Phases: `bee phase list` · in-flight detail in the tracker (`bee report`)
  - Design state: `bee design status`
  ```
  Any content outside the region (hand-written prose) is REPLACED by the regen — the file is derived, not merged. `--check` prints the would-be file without writing (existing flag shape). The write rides the announce machinery.
- The `--status` flag keeps its explicit-path override (guard-free).

Law edits — status prose dies everywhere (verbatim blocks; the substance is PP's addendum #2 — "No structured fields remain for agent free text anywhere"):

`AGENTS.md` — TWO edits. First, segment surgery inside the `.hivemind/` layout bullet (byte-exact anchor, bullet-tail segments): find `· \`status.md\` (cross-role surface; the awaiting-keeper` … `queue renders from \`inbox.toon\` via \`bee inbox render\`) ·` … `\`keeper-report.md\` (keeper's zoned digest, ADR-008).` — the two tail segments with their continuation-line wrapping — and replace them with `· \`status.md\` (derived view — \`bee inbox render\` is its single writer) · \`keeper-report.md\` (the tracker — per-repo derived render, local and untracked; ADR-008 as amended).` (same wrapping: `status.md`'s segment runs two lines, `keeper-report.md`'s closes the bullet).

Second, add this top-level bullet immediately after the layout bullet:

```markdown path=AGENTS.md
- `status.md` and `keeper-report.md` are derived views, never
  hand-edited: `bee inbox render` single-writes status (the
  awaiting-keeper queue rendered from `inbox.toon` plus pointers);
  `bee report` renders the tracker from the stores. Cross-role
  messages are inbox items, never status prose; roles read the
  queue at session start via `bee inbox list --for <role>`.
```

`roles/power-planner.md` — replace the `**Surface freshness:** one status note per thread…` bullet with:

```markdown path=roles/power-planner.md
- **Surface freshness:** the inbox is the cross-role channel —
  one item per thread, state tracked by the store; status.md is a
  derived view `bee inbox render` writes, never hand-edited.
  Relays and cross-role notes carry an as-of commit stamp so
  staleness is detectable.
```

`roles/keeper-secretary.md` — the `Explain and research` bullet's `check status updates` becomes `read the status view` (word-level edit, same line otherwise).

`roles/project-orchestrator.md` — replace the `**Surface freshness:**` bullet (anchor: the bullet beginning `- **Surface freshness:** one status note per thread, updated in place` and ending `…carry an as-of commit stamp.`) with the bullet: `- **Surface freshness:** the inbox is the cross-role channel — one item per thread, state tracked by the store; status.md is a derived view `bee inbox render` writes, never hand-edited; relays and cross-role notes carry an as-of commit stamp.` (byte-exact replacement of that one bullet; the commit-stamp clause is retained).

Pinned tests — `tests/bee-status-view.test.mjs` (verbatim):

```javascript path=tests/bee-status-view.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BEE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bee.js');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-status-view-'));
}

function consumerRepo() {
  const dir = tmp();
  spawnSync('git', ['init'], { cwd: dir });
  fs.mkdirSync(path.join(dir, '.hivemind'));
  return dir;
}

function bee(cwd, args) {
  return spawnSync('node', [BEE, ...args], { cwd, encoding: 'utf8' });
}

test('render regenerates the whole file — hand edits revert', () => {
  const dir = consumerRepo();
  const st = path.join(dir, '.hivemind', 'status.md');
  fs.writeFileSync(st, '# hand-written\n\n## Awaiting keeper\n\n- old\n');
  bee(dir, ['inbox', 'add', 'keeper', 'live ask']);
  const r = bee(dir, ['inbox', 'render']);
  assert.equal(r.status, 0, r.stderr);
  const text = fs.readFileSync(st, 'utf8');
  assert.doesNotMatch(text, /hand-written/, 'hand prose replaced');
  assert.match(text, /derived view/);
  assert.match(text, /## Awaiting keeper/);
  assert.match(text, /live ask/);
  assert.match(text, /## Pointers/);
  assert.match(r.stdout, /bee: writing .*status\.md/);
});

test('render carries the keeper-origin pinning into the queue', () => {
  const dir = consumerRepo();
  bee(dir, ['inbox', 'add', 'keeper', 'agent ask']);
  bee(dir, ['inbox', 'add', 'keeper', 'keeper note',
    '--origin', 'keeper']);
  const r = bee(dir, ['inbox', 'render']);
  assert.equal(r.status, 0, r.stderr);
  const text = fs.readFileSync(
    path.join(dir, '.hivemind', 'status.md'), 'utf8');
  assert.ok(text.indexOf('keeper note') < text.indexOf('agent ask'));
});

test('--check prints, writes nothing', () => {
  const dir = consumerRepo();
  const st = path.join(dir, '.hivemind', 'status.md');
  fs.writeFileSync(st, '# original\n');
  const r = bee(dir, ['inbox', 'render', '--check']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Awaiting keeper/);
  assert.equal(fs.readFileSync(st, 'utf8'), '# original\n');
});
```

- [x] Step: implement the full-file regen (single writer).
- [x] Step: land the four law edits (verbatim above; the AGENTS.md bullet replaces the old status-surface bullet wholesale).
- [x] Step: update `tests/bee-render.test.mjs` render-region tests to the regen shape (the region tests that asserted merge-with-prose behavior flip to replacement assertions — same intent, new contract).
- [x] Step: run `node --test tests/bee-status-view.test.mjs tests/bee-render.test.mjs` — all pass.
- [x] Commit: `status becomes derived view with single writer`

## Task 7: commit-record sweep — untrack the derived and the fluid (IN-005 rides)

**Files:** modify `.gitignore`; modify `scripts/structure.map`
**Depends on:** task-4 (tracker replaces report before its file untracks), task-6 (single writer before status untracks)
**Provides:** the tracked set matches the revised commit-record map; the checks contract updated in the same change (IN-005's rule); the live status prose migrated to inbox items (IN-003's clause).

Behavior spec:

- Migrate first: read the pre-sweep `status.md` prose (the hand-maintained half). Every still-live message becomes an inbox item addressed by its `[XX]` prefix (`po`/`pp`) — the historical notes (closed phases, fixed defects, already-absorbed rulings) stay in the local file and git history, no items filed. Disposition list lands in the task's logbook entry: block → item-id or historical.
- Untrack (gitignore + `git rm --cached`): `.hivemind/keeper-report.md`, `.hivemind/status.md`, `.hivemind/report-walk.toon` (task-5's walk stamp — local state, never tracked), `.hivemind/suggestions/` (incl. `planned/`), `.pi/handoff-*.md`, `.hivemind/memory/memory.toon`, `.hivemind/designs/` (local-fluid; snapshots return tracked via task-8's `git add -f` at pickup — gitignore does not block force-added tracking).
- `scripts/structure.map` sync (IN-005): drop `.hivemind/status.md` and `.hivemind/keeper-report.md` from the `hivemind:` pattern line; drop the `.pi/handoff-<role>.md` pattern line and its `pi:` root entry if nothing tracked remains under `.pi/`; drop `.hivemind/suggestions/planned/<file>` and remove `suggestions` from the class comment; `designs` STAYS in the class pattern (snapshot commits are tracked); `memory` stays (parking-lot.toon remains tracked).

`.gitignore` (verbatim — full file):

```text path=.gitignore
.hivemind/sessions/
.hivemind/keeper-report.md
.hivemind/status.md
.hivemind/report-walk.toon
.hivemind/suggestions/
.hivemind/memory/memory.toon
.hivemind/designs/
.pi/handoff-*.md
```

- [x] Step: file the live-message inbox items (migration), record dispositions.
- [x] Step: write the `.gitignore` above; `git rm --cached` each now-ignored tracked path.
- [x] Step: sync `scripts/structure.map` (spec above); run `bash scripts/structure-check.sh .` — 0 findings.
- [x] Step: run `git check-ignore .hivemind/keeper-report.md .hivemind/status.md .hivemind/memory/memory.toon .hivemind/report-walk.toon` — all ignored.
- [x] Step: run the full suite — no test depends on those paths being tracked (grep tests for `keeper-report`/`status.md` tracked-assumptions first; minimums: ≥ 0 hits outside the cwd-store tests' tmp fixtures).
- [x] Commit: `untrack derived views and fluid stores per commit-record map`

## Task 8: design pick-up gains the snapshot commit

**Files:** modify `scripts/design.sh` (pick-up commits the snapshot); modify `bin/bee.js` (wrapper passes through); create `tests/bee-design-pickup-snapshot.test.mjs`
**Depends on:** task-7 (the local-fluid world the snapshot commits into)
**Provides:** `bee design pick-up <doc> --phase <n>` force-adds and commits the doc's snapshot, then stamps the machine block with the SNAPSHOT's hash — the pin and drift-detection base (revised map).

Behavior spec (`scripts/design.sh`): in `cmd_pick_up`, a two-commit flow when the doc is untracked or has uncommitted changes — (1) snapshot commit: `git add -f <doc>` + `git commit -m "design pick-up: <doc> (snapshot) @ P<n>"` (the doc's PRE-STAMP content; its sha is the pin); (2) stamp: the machine block gets `status: picked-up`, phase, `hash: <snapshot-sha>`; (3) stamp commit: stage the stamped doc (`git add <doc>` — tracked since the snapshot, gitignore no longer applies) and `git commit -m "design pick-up: <doc> (stamp) @ P<n>"` — tree clean after. When the doc was already committed AND clean, no snapshot commit: `hash:` pins the last commit that touched the doc (the existing current-hash behavior), and the stamp change still commits. `--check` validates and reports without committing. The `bee design` wrapper needs no flag changes (it already runs the script); the usage text of both gains the one-liner: `pick-up snapshots: the doc is force-added and committed at pick-up (local-fluid between pick-ups).`

Pinned tests — `tests/bee-design-pickup-snapshot.test.mjs` (verbatim; chdir idiom per the house `bee-design.test.mjs` seam — the design command resolves root from cwd):

```javascript path=tests/bee-design-pickup-snapshot.test.mjs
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
```

- [x] Step: implement the snapshot commit in `design.sh`'s pick-up (empty-commit guard).
- [x] Step: run `node --test tests/bee-design-pickup-snapshot.test.mjs` — all pass.
- [x] Step: run `node --test tests/bee-design.test.mjs` — existing design tests still pass (adjust only fixtures that assumed pick-up never commits).
- [x] Commit: `design pick-up snapshots and commits the doc`

## Task 9: phase close commits its mechanical tail (IN-007 fix)

**Files:** modify `bin/bee.js` (phaseClose); create `tests/bee-phase-close-commit.test.mjs`
**Depends on:** task-7 (close commits against the swept tracking world), task-8 (stamp mechanics settled)
**Provides:** `bee phase close <n>` commits the row flip + tracked stamp writes BEFORE the push — the close is complete when it exits 0; the operator's "commit the row" step is gone.

Behavior spec (`bin/bee.js` — phaseClose step 2 tail): after `phaseRowFlip` writes the phase file (and design.sh stamps any docs), add the phase file + any TRACKED files the tail wrote (`git add <phases-file>` + `git ls-files` check per stamped doc — untracked, local-fluid docs are not added), then `git commit -m "P<n> row: done, designs stamped at close"`. Only then step 6 pushes — the push carries the flip. Idempotence: a re-run after a completed close hits the "already done — no-op" row path and skips the commit (nothing staged → skip the commit with `git diff --cached --quiet` guard). The closing `next:` line becomes `next: bee phase list shows what remains` in all cases.

Pinned tests — `tests/bee-phase-close-commit.test.mjs` (verbatim; `--root` pins each close to the fixture repo — phaseClose resolves root from cwd, which under `node --test` is the real repo):

```javascript path=tests/bee-phase-close-commit.test.mjs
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
```

- [x] Step: implement the tail commit (staged-guard, pre-push ordering).
- [x] Step: run `node --test tests/bee-phase-close-commit.test.mjs tests/bee-phase.test.mjs` — all pass.
- [x] Commit: `phase close commits row flip and stamps before push`

## Phase exit

- `node --test tests/*.test.mjs` green (the suite count moves as tests replace the zoned-report coverage — the count is not the contract).
- `bash scripts/structure-check.sh .` — 0 findings against the swept map.
- The stores' self-description holds: `bee report` renders the tracker per-repo; `bee report review` walks + stamps; `bee inbox render` single-writes status; `bee design pick-up` snapshots; `bee phase close` commits its tail.
- Keeper reviews: the decision inventory at close (the loop's phase-end checkpoint, one card per judgment call).
