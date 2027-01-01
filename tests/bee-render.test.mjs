// `bee inbox render` — the status file is a DERIVED VIEW the
// command single-writes (whole-file regen: header +
// awaiting-keeper region + pointers; hand prose reverts). All
// paths point at temp dirs; the live .hivemind surfaces are
// never touched. (The zoned-report half of this file moved out
// with the zones, P9 task 4 — the tracker's coverage lives in
// tests/bee-report-tracker.test.mjs.)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../bin/bee.js';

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

// ---------- migration driver (fixture) ----------
// Drives the dispatcher's migration half against fixtures: queue
// bullets → store adds (RESOLVED skipped, re-run deduped) →
// render. Proves the shipped commands support the migration.

test('migration driver (fixture): bullets → adds → render', () => {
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
});
