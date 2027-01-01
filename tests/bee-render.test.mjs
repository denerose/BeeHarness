// Task 2 (code half) + P9 task 6: `bee inbox render` — the status
// file is a DERIVED VIEW the command single-writes (whole-file
// regen: header + awaiting-keeper region + pointers; hand prose
// reverts) — and `bee report` sourcing *Needs the keeper* from the
// inbox store (status-bullet parsing as the fallback). All paths
// point at temp dirs; the live .hivemind surfaces are never
// touched. The live migration (real adds against the real store,
// live render + regen) is the dispatcher's half.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../bin/bee.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.join(TESTS_DIR, 'fixtures');

const STORE_HEADER =
  '# inbox — items waiting on someone (agent store; views render from here)';

const RENDER_OPEN = '<!-- inbox:render -->';
const RENDER_CLOSE = '<!-- /inbox:render -->';

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-render-'));
}

const daysAgoIso = (n) =>
  new Date(Date.now() - n * 24 * 3600 * 1000).toISOString();

function seedStore(p, items) {
  const blocks = items.map((it, i) => [
    `id: IN-${String(i + 1).padStart(3, '0')}`,
    `addressee: ${it.addressee ?? 'keeper'}`,
    `origin: ${it.origin ?? 'bee'}`,
    `ref: ${it.ref ?? '-'}`,
    `text: ${it.text}`,
    `state: ${it.state ?? 'open'}`,
    `opened: ${it.opened}`,
    'taken: -',
    'done: -',
  ].join('\n'));
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `${STORE_HEADER}\n${blocks.join('\n\n')}\n`);
}

const HAND_STATUS = `# Status — fixture

Intro prose that must survive every render unchanged.

## Awaiting keeper (explicit-yes queue, per ADR-008)

- [PP] first hand ask: ratify the widget design at
  \`.hivemind/suggestions/widget.md\`.
- [PO] second hand ask, no citation.
- [PP] stale ask: RESOLVED by keeper earlier.

## Open escalations

- [PP] escalation bullet — outside the queue; must survive.

## Cross-role notes

- [PO] note line; also outside.
`;

function writeHandStatus(dir, name = 'status.md') {
  const p = path.join(dir, name);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, HAND_STATUS);
  return p;
}

function regionOf(fileText) {
  const a = fileText.indexOf(RENDER_OPEN);
  const b = fileText.indexOf(RENDER_CLOSE);
  return a === -1 || b === -1
    ? null
    : fileText.slice(a, b + RENDER_CLOSE.length);
}

// ---------- render ----------

test('render: whole file regenerated — hand prose replaced', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir);
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [
    { text: 'rule the inbox aging design', opened: daysAgoIso(5),
      origin: 'po' },
    { text: 'second ask', opened: daysAgoIso(3),
      ref: 'suggestions/widget.md' },
  ]);
  const r = run(['inbox', 'render', '--store', store, '--status', st]);
  assert.equal(r.code, 0, r.err);
  const after = fs.readFileSync(st, 'utf8');
  // derived shape: header + region + pointers, and nothing else
  assert.match(after, /^# Status — .+ · derived view \(bee inbox render is the single writer; hand edits revert\)$/m);
  assert.ok(after.endsWith('## Pointers\n\n' +
    '- Phases: `bee phase list` · in-flight detail in the tracker ' +
    '(`bee report`)\n' +
    '- Design state: `bee design status`\n'));
  // hand prose replaced — the file is derived, not merged
  assert.ok(!after.includes('Intro prose'));
  assert.ok(!after.includes('explicit-yes queue'));
  assert.ok(!after.includes('second hand ask'));
  assert.ok(!after.includes('## Open escalations'));
  assert.ok(!after.includes('## Cross-role notes'));
  // the view itself
  const reg = regionOf(after);
  assert.ok(reg !== null);
  assert.match(reg, /2 open · oldest 5d/);
  assert.match(reg, /keeper \(2 open · oldest 5d\):/);
  assert.match(reg, /- IN-001 · 5d — rule the inbox aging design/);
  assert.match(reg, /- IN-002 · 3d — second ask · ref: suggestions\/widget\.md/);
});

test('render: idempotent — render twice = identical file', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir);
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [
    { text: 'ask one', opened: daysAgoIso(5) },
    { addressee: 'po', text: 'ask two', opened: daysAgoIso(2) },
  ]);
  run(['inbox', 'render', '--store', store, '--status', st]);
  const first = fs.readFileSync(st, 'utf8');
  run(['inbox', 'render', '--store', store, '--status', st]);
  const second = fs.readFileSync(st, 'utf8');
  assert.equal(second, first); // diff shown: none
});

test('render: hand edits outside the region revert (single writer)', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir);
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [{ text: 'ask one', opened: daysAgoIso(5) }]);
  run(['inbox', 'render', '--store', store, '--status', st]);
  const first = fs.readFileSync(st, 'utf8');
  // a hand edit lands outside the region; the store is unchanged
  const edited = first.replace('## Pointers',
    '- [PP] a concurrent edit.\n\n## Pointers');
  fs.writeFileSync(st, edited);
  const r = run(['inbox', 'render', '--store', store, '--status', st]);
  assert.equal(r.code, 0, r.err);
  const third = fs.readFileSync(st, 'utf8');
  assert.ok(!third.includes('a concurrent edit.')); // edit reverted
  // the file is a pure function of the store — render is idempotent
  assert.equal(third, first);
});

test('render: --check writes nothing, previews the whole file', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir);
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [{ text: 'ask one', opened: daysAgoIso(5) }]);
  const before = fs.readFileSync(st, 'utf8');
  const r = run(['inbox', 'render', '--check', '--store', store,
    '--status', st]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /--check: would render into/);
  assert.ok(r.out.includes('ask one'));
  assert.ok(r.out.includes(RENDER_OPEN));
  assert.ok(r.out.includes('derived view')); // the would-be file, whole
  assert.ok(r.out.includes('## Pointers'));
  assert.equal(fs.readFileSync(st, 'utf8'), before); // untouched
});

test('render: empty store → definitive 0 open region', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir);
  const store = path.join(dir, 'inbox.toon'); // never seeded
  const r = run(['inbox', 'render', '--store', store, '--status', st]);
  assert.equal(r.code, 0, r.err);
  const reg = regionOf(fs.readFileSync(st, 'utf8'));
  assert.ok(reg !== null);
  assert.match(reg, /0 open/);
});

test('render: done items leave the view; taken stay', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir);
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [
    { text: 'open ask', opened: daysAgoIso(5) },
    { text: 'taken ask', opened: daysAgoIso(4), state: 'taken' },
    { text: 'done ask', opened: daysAgoIso(3), state: 'done' },
  ]);
  run(['inbox', 'render', '--store', store, '--status', st]);
  const reg = regionOf(fs.readFileSync(st, 'utf8'));
  assert.match(reg, /2 open · oldest 5d/);
  assert.ok(reg.includes('taken ask'));
  assert.ok(!reg.includes('done ask'));
});

test('render: addressee groups alphabetical, items oldest first', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir);
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [
    { text: 'newer keeper ask', opened: daysAgoIso(2) },
    { addressee: 'po', text: 'po ask', opened: daysAgoIso(4) },
    { text: 'older keeper ask', opened: daysAgoIso(5) },
  ]);
  run(['inbox', 'render', '--store', store, '--status', st]);
  const reg = regionOf(fs.readFileSync(st, 'utf8'));
  const keeperIdx = reg.indexOf('keeper (');
  const poIdx = reg.indexOf('po (');
  const olderIdx = reg.indexOf('- IN-003 · 5d — older keeper ask');
  const newerIdx = reg.indexOf('- IN-001 · 2d — newer keeper ask');
  for (const i of [keeperIdx, poIdx, olderIdx, newerIdx]) {
    assert.ok(i !== -1, 'missing expected line in: ' + reg);
  }
  assert.ok(keeperIdx < poIdx); // alphabetical groups
  assert.ok(olderIdx < newerIdx); // oldest first within a group
});

test('render: mangled markers in the old file → regenerated away', () => {
  const dir = tmpDir();
  const st = path.join(dir, 'status.md');
  fs.writeFileSync(st,
    `# S\n\n## Awaiting keeper\n\n${RENDER_OPEN}\n- orphan\n`);
  const r = run(['inbox', 'render', '--store', path.join(dir, 's.toon'),
    '--status', st]);
  assert.equal(r.code, 0, r.err);
  const after = fs.readFileSync(st, 'utf8');
  // the regen writes exactly one balanced marker pair
  assert.equal(after.split(RENDER_OPEN).length - 1, 1);
  assert.equal(after.split(RENDER_CLOSE).length - 1, 1);
  assert.ok(after.indexOf(RENDER_OPEN) < after.indexOf(RENDER_CLOSE));
  assert.ok(!after.includes('- orphan')); // hand-mangled line reverted
  assert.match(after, /derived view/);
});

test('render: unknown flag → exit 1 + usage', () => {
  const r = run(['inbox', 'render', '--bogus']);
  assert.equal(r.code, 1);
  assert.match(r.err, /--bogus/);
  assert.match(r.err, /usage:/);
});

test('render: unknown argument → exit 1 + usage', () => {
  const r = run(['inbox', 'render', 'stray']);
  assert.equal(r.code, 1);
  assert.match(r.err, /unexpected argument 'stray'/);
  assert.match(r.err, /usage:/);
});

// ---------- report derivation ----------

test('report: derives from the store — oldest first, ids, absolute ref', () => {
  const dir = tmpDir();
  fs.mkdirSync(path.join(dir, '.hivemind', 'suggestions'),
    { recursive: true });
  fs.writeFileSync(path.join(dir, '.hivemind', 'suggestions', 'widget.md'),
    '# w\n');
  const st = writeHandStatus(dir, '.hivemind/status.md');
  const store = path.join(dir, '.hivemind', 'inbox.toon');
  seedStore(store, [
    { text: 'younger ask about the widget', opened: daysAgoIso(3),
      origin: 'po', ref: '.hivemind/suggestions/widget.md' },
    { text: 'older ask, review the frobnicator', opened: daysAgoIso(5),
      origin: 'status' },
  ]);
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  fs.copyFileSync(path.join(FIX, 'report.md'), rp);
  const r = run(['report', '--status', st, '--report', rp,
    '--store', store]);
  assert.equal(r.code, 0, r.err);
  const after = fs.readFileSync(rp, 'utf8');
  const zone = after.split('## Needs the keeper')[1].split('##')[0];
  const older = zone.indexOf('older ask, review the frobnicator');
  const younger = zone.indexOf('younger ask about the widget');
  assert.ok(older !== -1 && younger !== -1 && older < younger);
  assert.ok(zone.includes('[status]'));
  assert.ok(zone.includes('[po]'));
  assert.ok(zone.includes('IN-002')); // id traceability
  assert.ok(zone.includes(
    path.join(dir, '.hivemind', 'suggestions', 'widget.md'))); // absolute
  assert.match(after, /\*\*Source:\*\* `\.hivemind\/inbox\.toon`/);
  // while the store carries keeper asks, status bullets are NOT derived
  assert.ok(!zone.includes('first hand ask'));
  // merge-regen semantics intact
  assert.ok(zone.includes('Untraceable ask kept'));
  const kl = after.split("## Keeper's list")[1].split('##')[0];
  assert.ok(kl.includes('Pick a name for the second hive.'));
});

test('report: store absent → falls back to status bullets', () => {
  const dir = tmpDir();
  fs.mkdirSync(path.join(dir, '.hivemind', 'designs'), { recursive: true });
  fs.copyFileSync(path.join(FIX, 'status.md'),
    path.join(dir, '.hivemind', 'status.md'));
  fs.writeFileSync(path.join(dir, '.hivemind', 'designs', 'widget.md'),
    '# widget\n');
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  fs.copyFileSync(path.join(FIX, 'report.md'), rp);
  const r = run(['report', '--status',
    path.join(dir, '.hivemind', 'status.md'), '--report', rp]);
  assert.equal(r.code, 0, r.err);
  const after = fs.readFileSync(rp, 'utf8');
  assert.ok(after.includes('sample ask two'));
  assert.ok(!after.includes('stale ask')); // RESOLVED skip holds
  assert.match(after, /\*\*Source:\*\* `\.hivemind\/status\.md`/);
});

test('report: store exists with no open keeper items → derives empty from store (review r1 fix)', () => {
  const dir = tmpDir();
  fs.mkdirSync(path.join(dir, '.hivemind', 'designs'), { recursive: true });
  fs.copyFileSync(path.join(FIX, 'status.md'),
    path.join(dir, '.hivemind', 'status.md'));
  fs.writeFileSync(path.join(dir, '.hivemind', 'designs', 'widget.md'),
    '# widget\n');
  const store = path.join(dir, '.hivemind', 'inbox.toon');
  seedStore(store, [{ addressee: 'po', text: 'not for the keeper',
    opened: daysAgoIso(2) }]);
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  fs.copyFileSync(path.join(FIX, 'report.md'), rp);
  const r = run(['report', '--status',
    path.join(dir, '.hivemind', 'status.md'), '--report', rp,
    '--store', store]);
  assert.equal(r.code, 0, r.err);
  const after = fs.readFileSync(rp, 'utf8');
  // store exists → it is the source of truth: bullets not parsed,
  // the po item never reaches Needs the keeper (r1 blocking probe)
  assert.ok(!after.includes('sample ask two'));
  assert.ok(!after.includes('not for the keeper'));
  assert.match(after, /\*\*Source:\*\* `\.hivemind\/inbox\.toon`/);
});

test('report: drained keeper queue + rendered region → no leak (review r1 blocking regression)', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir, '.hivemind/status.md');
  const store = path.join(dir, '.hivemind', 'inbox.toon');
  // post-migration shape: only a po item open; keeper asks all done
  seedStore(store, [
    { addressee: 'po', text: 'po task: triage the gimbal mount',
      opened: daysAgoIso(4) },
    { text: 'done keeper ask', opened: daysAgoIso(6), state: 'done' },
  ]);
  run(['inbox', 'render', '--store', store, '--status', st]);
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  fs.copyFileSync(path.join(FIX, 'report.md'), rp);
  const r = run(['report', '--status', st, '--report', rp, '--store', store]);
  assert.equal(r.code, 0, r.err);
  const zone = fs.readFileSync(rp, 'utf8')
    .split('## Needs the keeper')[1].split('##')[0];
  assert.ok(!zone.includes('gimbal'));
  assert.ok(!zone.includes('IN-001'));
});

test('render: item text embedding a render marker → refuse (review r1 should-fix)', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir);
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [{ text: 'tricky ask', opened: daysAgoIso(1) }]);
  // simulate a store item whose text carries the close marker
  fs.writeFileSync(store, fs.readFileSync(store, 'utf8')
    .replace('text: tricky ask', 'text: tricky ask <!-- /inbox:render --> embedded'));
  const r = run(['inbox', 'render', '--store', store, '--status', st]);
  assert.equal(r.code, 1);
  assert.match(r.err, /contains a render marker/);
  assert.match(r.err, /hand-fix the store/);
});

test('report: malformed store → structured error, nothing written', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir, '.hivemind/status.md');
  const store = path.join(dir, '.hivemind', 'inbox.toon');
  fs.mkdirSync(path.dirname(store), { recursive: true });
  fs.writeFileSync(store, 'not a field line\n');
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  fs.copyFileSync(path.join(FIX, 'report.md'), rp);
  const before = fs.readFileSync(rp, 'utf8');
  const r = run(['report', '--status', st, '--report', rp,
    '--store', store]);
  assert.equal(r.code, 1);
  assert.match(r.err, /bee report: cannot parse/);
  assert.match(r.err, /hand-fix/);
  assert.equal(fs.readFileSync(rp, 'utf8'), before);
});

test('report: store ask matching an old zone ask merges, not duplicates', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir, '.hivemind/status.md');
  const store = path.join(dir, '.hivemind', 'inbox.toon');
  seedStore(store, [{ text: 'review the frobnicator design',
    opened: daysAgoIso(4), origin: 'status' }]);
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  fs.writeFileSync(rp, `# Keeper report (fixture)

**Generated:** 2026-10-24 by hand · **Source:** \`.hivemind/status.md\`

Protocol line.

## Keeper's list

- keep me.

## Needs the keeper

1. [PO] 2026-10-20 — review the frobnicator design.

## Changed since last report

- change.

## Worth a sample

- sample.
`);
  const r = run(['report', '--status', st, '--report', rp,
    '--store', store]);
  assert.equal(r.code, 0, r.err);
  const zone = fs.readFileSync(rp, 'utf8')
    .split('## Needs the keeper')[1].split('##')[0];
  const hits = (zone.match(/frobnicator/g) || []).length;
  assert.equal(hits, 1); // old zone line matched the store ask, dropped
});

// ---------- P8 item 24 pins (check-then-apply, D12) ----------

// 24a: two asks differing only in tail wrappers — the store-derived
// `[PO] <date> — confirm X (IN-001 · /abs/ref)` and an old-zone
// `confirm X · ref: .hivemind/status.md` — are ONE ask; the merge
// must never carry both.
test('report: tail-wrapper variants of one ask never duplicate (item 24a)', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir, '.hivemind/status.md');
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [
    { text: 'confirm the staging gate', opened: daysAgoIso(2),
      origin: 'po', ref: '.hivemind/status.md' },
  ]);
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  fs.mkdirSync(path.dirname(rp), { recursive: true });
  fs.writeFileSync(rp, `# Keeper report (fixture)

**Generated:** 2026-11-01 by hand · **Source:** \`.hivemind/status.md\`

Protocol line.

## Keeper's list

- keep me.

## Needs the keeper

1. confirm the staging gate · ref: .hivemind/status.md

## Changed since last report

- change.

## Worth a sample

- sample.
`);
  const r = run(['report', '--status', st, '--report', rp,
    '--store', store]);
  assert.equal(r.code, 0, r.err);
  const zone = fs.readFileSync(rp, 'utf8')
    .split('## Needs the keeper')[1].split('##')[0];
  const hits = (zone.match(/confirm the staging gate/g) || []).length;
  assert.equal(hits, 1); // same ask, one line — not one per wrapper style
});

// 24b: a status whose Awaiting-keeper section carries fenced render
// regions — fence markers and the region's view lines never join a
// derived ask (queueBullets fallback, store absent).
const FENCED_STATUS = `# Status — fixture

Intro prose.

## Awaiting keeper (rendered from inbox.toon)

- [PP] hand ask, no wrapper

${RENDER_OPEN}
1 open · oldest 5d

keeper (1 open · oldest 5d):
- IN-001 · 5d — store ask rendered earlier
${RENDER_CLOSE}

## Open escalations

- none
`;

test('report fallback: fenced render regions never leak into ask text (item 24b)', () => {
  const dir = tmpDir();
  const st = path.join(dir, 'status.md');
  fs.writeFileSync(st, FENCED_STATUS);
  const rp = path.join(dir, 'keeper-report.md');
  fs.copyFileSync(path.join(FIX, 'report.md'), rp);
  const r = run(['report', '--status', st, '--report', rp]); // store absent
  assert.equal(r.code, 0, r.err);
  const zone = fs.readFileSync(rp, 'utf8')
    .split('## Needs the keeper')[1].split('##')[0];
  // no fence text anywhere in the asks
  assert.ok(!zone.includes('inbox:render'));
  assert.ok(!zone.includes('1 open · oldest'));
  assert.ok(!zone.includes('keeper (1 open'));
  // the hand ask arrives intact — no view line glued onto it
  assert.match(zone, /\d+\. \[PP\] hand ask, no wrapper$/m);
  // the region's bullets ARE asks in the fallback derivation
  assert.ok(zone.includes('IN-001 · 5d — store ask rendered earlier'));
});

// 24d: with the store present the header's Source line names the
// store — fresh and merge-regen forms both end with the true value.
test('report: Source line stamps the store path, fresh and regen (item 24d)', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir, '.hivemind/status.md');
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [{ text: 'an open ask', opened: daysAgoIso(1) }]);
  const rp = path.join(dir, 'keeper-report.md');
  // fresh: no prior report → the FRESH header carries the store source
  const r1 = run(['report', '--status', st, '--report', rp,
    '--store', store]);
  assert.equal(r1.code, 0, r1.err);
  assert.match(fs.readFileSync(rp, 'utf8'),
    /\*\*Source:\*\* `\.hivemind\/inbox\.toon`/);
  // merge regen: an old header claiming status.md must end with the
  // true source after the replace
  fs.writeFileSync(rp, fs.readFileSync(rp, 'utf8').replace(
    /\*\*Generated:\*\*.*$/m,
    '**Generated:** 2026-11-01 by hand · **Source:** `.hivemind/status.md`'));
  const r2 = run(['report', '--status', st, '--report', rp,
    '--store', store]);
  assert.equal(r2.code, 0, r2.err);
  const header = fs.readFileSync(rp, 'utf8').split('## ')[0];
  assert.match(header, /\*\*Source:\*\* `\.hivemind\/inbox\.toon`/);
  assert.ok(!header.includes('`.hivemind/status.md`'));
});

// ---------- migration driver (fixture) ----------
// Drives the dispatcher's live half end-to-end against fixtures:
// queue bullets → store adds (RESOLVED skipped, re-run deduped) →
// render → report derivation. Proves the shipped commands support
// the migration before it runs against the live surfaces.

test('migration driver (fixture): bullets → adds → render → report', () => {
  const dir = tmpDir();
  fs.mkdirSync(path.join(dir, '.hivemind', 'suggestions'),
    { recursive: true });
  fs.writeFileSync(path.join(dir, '.hivemind', 'suggestions', 'widget.md'),
    '# w\n');
  const st = writeHandStatus(dir, '.hivemind/status.md');
  const store = path.join(dir, '.hivemind', 'inbox.toon');

  // mechanical extraction, mirroring the plan's migration rule
  const extractQueue = (text) => {
    const bullets = [];
    let inQueue = false;
    let cur = null;
    for (const line of text.split('\n')) {
      if (line.startsWith('## ')) {
        if (cur !== null) { bullets.push(cur); cur = null; }
        inQueue = line.slice(3).startsWith('Awaiting keeper');
        continue;
      }
      if (!inQueue) continue;
      if (line.startsWith('- ')) {
        if (cur !== null) bullets.push(cur);
        cur = line.slice(2);
      } else if (cur !== null && line.trim() !== '') {
        cur += ' ' + line.trim(); // wrapped continuation
      }
    }
    if (cur !== null) bullets.push(cur);
    return bullets.filter((b) => !/\bRESOLVED\b/.test(b));
  };
  const norm = (s) => s.replace(/[*_`]/g, '').replace(/\s+/g, ' ')
    .trim().replace(/[.:;]+$/, '').toLowerCase();

  const migrate = () => {
    let added = 0;
    const existing = new Set();
    if (fs.existsSync(store)) {
      for (const m of fs.readFileSync(store, 'utf8')
        .matchAll(/^text: (.*)$/gm)) {
        existing.add(norm(m[1]));
      }
    }
    for (const b of extractQueue(fs.readFileSync(st, 'utf8'))) {
      if (existing.has(norm(b))) continue; // dedupe: re-run adds nothing
      const cited = /`([^`]*suggestions\/[^`]*)`/.exec(b);
      const r = run(['inbox', 'add', 'keeper', b, '--origin', 'status',
        ...(cited ? ['--ref', cited[1]] : []), '--store', store]);
      assert.equal(r.code, 0, 'driver add failed: ' + r.err);
      added++;
    }
    return added;
  };

  assert.equal(migrate(), 2); // both non-RESOLVED bullets landed
  const storeAfterFirst = fs.readFileSync(store, 'utf8');
  assert.match(storeAfterFirst, /origin: status\n/);
  assert.match(storeAfterFirst, /ref: \.hivemind\/suggestions\/widget\.md\n/);
  assert.ok(!storeAfterFirst.includes('stale ask')); // RESOLVED skipped
  assert.equal(migrate(), 0); // idempotent re-run
  assert.equal(fs.readFileSync(store, 'utf8'), storeAfterFirst);

  // render replaces the hand-written file with the derived view
  const rr = run(['inbox', 'render', '--store', store, '--status', st]);
  assert.equal(rr.code, 0, rr.err);
  const statusAfter = fs.readFileSync(st, 'utf8');
  assert.ok(statusAfter.includes(
    '## Awaiting keeper (rendered from inbox.toon)'));
  const reg = regionOf(statusAfter);
  assert.ok(reg.includes('first hand ask: ratify the widget design'));
  assert.ok(reg.includes('second hand ask, no citation'));
  assert.ok(!statusAfter.includes('explicit-yes queue'));
  // derived view: hand prose outside the region is replaced too
  assert.ok(!statusAfter.includes('Open escalations'));
  assert.ok(!statusAfter.includes('escalation bullet'));
  assert.ok(statusAfter.includes('## Pointers'));

  // report derives every migrated ask from the store
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  fs.copyFileSync(path.join(FIX, 'report.md'), rp);
  const rep = run(['report', '--status', st, '--report', rp,
    '--store', store]);
  assert.equal(rep.code, 0, rep.err);
  const zone = fs.readFileSync(rp, 'utf8')
    .split('## Needs the keeper')[1].split('##')[0];
  assert.ok(zone.includes('first hand ask: ratify the widget design'));
  assert.ok(zone.includes('second hand ask, no citation'));
  assert.ok(!zone.includes('stale ask'));
  assert.ok(zone.includes('IN-001'));
});

// Review r1 fix pins (task 3 fix round):
// P1 — a group header inside a multi-addressee render region never
// glues onto the preceding bullet's ask text.
test('fallback: multi-group region headers never join ask text (r1 P1)', () => {
  const dir = tmpDir();
  const st = path.join(dir, 'status.md');
  fs.writeFileSync(st, `# Status — fixture
## Awaiting keeper (rendered from inbox.toon)
<!-- inbox:render -->
2 open · oldest 5d
keeper (1 open · oldest 5d):
- IN-001 · 5d — keeper ask one · ref: designs/w.md
po (1 open · oldest 2d):
- IN-002 · 2d — po ask two
<!-- /inbox:render -->
## Open escalations
- none
`);
  const rp = path.join(dir, 'keeper-report.md');
  fs.copyFileSync(path.join(FIX, 'report.md'), rp);
  const r = run(['report', '--status', st, '--report', rp]);
  assert.equal(r.code, 0, r.err);
  const zone = fs.readFileSync(rp, 'utf8')
    .split('## Needs the keeper')[1].split('##')[0];
  // region bullets derive cleanly — headers never glue onto them
  assert.ok(!zone.includes('keeper ask one po ('));
  assert.ok(!zone.includes('(1 open · oldest'));
  assert.match(zone, /IN-001 · 5d — keeper ask one/);
  assert.match(zone, /IN-002 · 2d — po ask two/);
});

// P2 — distinct asks sharing a pre-dash prefix stay distinct: the
// old-zone ask is NOT dropped when a different derived ask shares
// its prefix before an em-dash.
test('report: distinct asks sharing a pre-dash prefix never dedupe (r1 P2)', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir, '.hivemind/status.md');
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [
    { text: 'revisit the auth split — gate on the perf numbers first',
      opened: daysAgoIso(2), origin: 'po' },
  ]);
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  const base = fs.readFileSync(path.join(FIX, 'report.md'), 'utf8');
  fs.writeFileSync(rp, base.replace('## Needs the keeper\n',
    '## Needs the keeper\n' +
    '1. revisit the auth split — option C blocked upstream\n'));
  const r = run(['report', '--status', st, '--report', rp,
    '--store', store]);
  assert.equal(r.code, 0, r.err);
  const zone = fs.readFileSync(rp, 'utf8')
    .split('## Needs the keeper')[1].split('##')[0];
  assert.ok(zone.includes('option C blocked upstream')); // kept — distinct ask
});

// P3 — the render-view old-zone shape (`IN-003 · 5d — text · ref:`)
// dedupes against the store-derived ask of the same text.
test('report: render-view old-zone lines dedupe against store asks (r1 P3)', () => {
  const dir = tmpDir();
  const st = writeHandStatus(dir, '.hivemind/status.md');
  const store = path.join(dir, 'inbox.toon');
  seedStore(store, [
    { text: 'confirm the widget staging gate', opened: daysAgoIso(5),
      origin: 'po', ref: '.hivemind/status.md' },
  ]);
  const rp = path.join(dir, '.hivemind', 'keeper-report.md');
  fs.copyFileSync(path.join(FIX, 'report.md'), rp);
  fs.appendFileSync(rp,
    '\n1. IN-001 · 5d — confirm the widget staging gate · ref: ' +
    path.join(dir, '.hivemind', 'status.md') + '\n');
  const r = run(['report', '--status', st, '--report', rp,
    '--store', store]);
  assert.equal(r.code, 0, r.err);
  const zone = fs.readFileSync(rp, 'utf8')
    .split('## Needs the keeper')[1].split('##')[0];
  const hits =
    (zone.match(/confirm the widget staging gate/g) || []).length;
  assert.equal(hits, 1);
});
