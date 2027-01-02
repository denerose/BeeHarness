// AXI compliance battery for `bee inbox` + `bee capture` (P4 Task 1).
// All runs go through a temp-dir --store — never the live
// .hivemind/inbox.toon.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../bin/bee.js';

const STORE_HEADER =
  '# inbox — items waiting on someone (agent store; views render from here)';

function tmpStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-inbox-'));
  return path.join(dir, 'inbox.toon');
}

function add(p, addressee, text, ...extra) {
  const r = run(['inbox', 'add', addressee, text,
    '--store', p, ...extra]);
  assert.equal(r.code, 0, 'fixture add failed: ' + r.err);
  return r;
}

// AXI 8 — content first: bare `bee inbox` lists live data, not help.
test('bare inbox = list (content first)', () => {
  const p = tmpStore();
  add(p, 'keeper', 'rule the inbox aging design');
  const r = run(['inbox', '--store', p]);
  assert.equal(r.code, 0);
  assert.ok(r.out.includes('IN-001'));
  assert.ok(r.out.includes('rule the inbox aging design'));
  assert.ok(!r.out.includes('usage:'));
});

// AXI 5 — definitive empty state (absent store and empty store).
test('empty store → 0 items', () => {
  const p = tmpStore(); // never created — absent store
  const r = run(['inbox', 'list', '--store', p]);
  assert.equal(r.code, 0);
  assert.ok(r.out.startsWith('0 items'));
  assert.ok(r.out.includes('bee inbox add')); // next-step suggestion
});

// AXI 6 — fail loud on unknown flags, exit 1 + usage.
test('unknown flag → exit 1 + usage', () => {
  const p = tmpStore();
  const r = run(['inbox', 'list', '--bogus', '--store', p]);
  assert.equal(r.code, 1);
  assert.match(r.err, /--bogus/);
  assert.match(r.err, /usage:/);
});

test('unknown subcommand → exit 1 + usage', () => {
  const r = run(['inbox', 'bogus']);
  assert.equal(r.code, 1);
  assert.match(r.err, /unknown subcommand 'bogus'/);
  assert.match(r.err, /usage:/);
});

// AXI 6 — --check never writes: store stays absent after a check-add.
test('--check add writes nothing (store absent after)', () => {
  const p = tmpStore();
  const r = run(['inbox', 'add', 'keeper', 'hi', '--check',
    '--store', p]);
  assert.equal(r.code, 0);
  assert.match(r.out, /would append/);
  assert.equal(fs.existsSync(p), false);
});

test('--check done writes nothing', () => {
  const p = tmpStore();
  add(p, 'keeper', 'hi');
  const before = fs.readFileSync(p, 'utf8');
  const r = run(['inbox', 'done', 'IN-001', '--check', '--store', p]);
  assert.equal(r.code, 0);
  assert.match(r.out, /would mark IN-001 done/);
  assert.equal(fs.readFileSync(p, 'utf8'), before);
});

// Store contract (verbatim, reused by later tasks): header line,
// field order, blank line between items, zero-padded monotonic ids,
// ISO timestamps with offset.
test('store format matches the contract', () => {
  const p = tmpStore();
  add(p, 'keeper', 'rule the inbox aging design',
    '--origin', 'po', '--ref', 'docs/AXI.md');
  add(p, 'po', 'second ask');
  const text = fs.readFileSync(p, 'utf8');
  const first = [
    STORE_HEADER,
    'id: IN-001',
    'addressee: keeper',
    'origin: po',
    'ref: docs/AXI.md',
    'text: rule the inbox aging design',
    'state: open',
    /^opened: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
    'taken: -',
    'done: -',
    '',
    'id: IN-002',
    'addressee: po',
    'origin: bee',
    'ref: -',
    'text: second ask',
    'state: open',
    /^opened: /,
    'taken: -',
    'done: -',
    '',
  ];
  const lines = text.split('\n');
  assert.equal(lines.length, first.length);
  first.forEach((want, i) => {
    if (want instanceof RegExp) assert.match(lines[i], want);
    else assert.equal(lines[i], want);
  });
});

test('origin defaults to bee; --origin overrides', () => {
  const p = tmpStore();
  add(p, 'keeper', 'a');
  add(p, 'keeper', 'b', '--origin', 'task-orc');
  const text = fs.readFileSync(p, 'utf8');
  assert.match(text, /origin: bee\n/);
  assert.match(text, /origin: task-orc\n/);
});

// AXI 4 — pre-computed aggregate header.
test('list header aggregate: <n> open · oldest <age>', () => {
  const p = tmpStore();
  add(p, 'keeper', 'one');
  add(p, 'po', 'two');
  const r = run(['inbox', 'list', '--store', p]);
  assert.match(r.out, /^2 open · oldest \d+[smhd]\n/);
});

// AXI 3 — truncation with size hint; --full is the escape hatch.
test('default list truncates long text; --full does not', () => {
  const p = tmpStore();
  const long = 'x'.repeat(100);
  add(p, 'keeper', long);
  const def = run(['inbox', 'list', '--store', p]);
  assert.ok(def.out.includes('… (+40 chars)'));
  assert.ok(!def.out.includes('x'.repeat(61)));
  const full = run(['inbox', 'list', '--full', '--store', p]);
  assert.ok(full.out.includes(long));
  // --full carries the extra fields the default omits
  assert.match(full.out, /origin: bee · ref: - · opened: \d{4}-/);
});

// Idempotent done: second call is a true no-op (proved by a
// read-only store dir — any write attempt would fail the run).
test('done is idempotent (no-op + note, exit 0)', () => {
  const p = tmpStore();
  add(p, 'keeper', 'first');
  add(p, 'keeper', 'second');
  const r1 = run(['inbox', 'done', 'IN-001', '--note', 'shipped',
    '--store', p]);
  assert.equal(r1.code, 0);
  assert.match(r1.out, /IN-001 done/);
  const text = fs.readFileSync(p, 'utf8');
  assert.match(text, /state: done\n/);
  assert.match(text, /note: shipped\n/);

  const dir = path.dirname(p);
  fs.chmodSync(dir, 0o555); // any write attempt now throws
  try {
    const r2 = run(['inbox', 'done', 'IN-001', '--store', p]);
    assert.equal(r2.code, 0);
    assert.match(r2.out, /IN-001 already done/);
  } finally {
    fs.chmodSync(dir, 0o755);
  }
  assert.equal(fs.readFileSync(p, 'utf8'), text);
});

test('done item leaves the list; header count drops', () => {
  const p = tmpStore();
  add(p, 'keeper', 'one');
  add(p, 'keeper', 'two');
  run(['inbox', 'done', 'IN-001', '--store', p]);
  const r = run(['inbox', 'list', '--store', p]);
  assert.ok(!r.out.includes('IN-001'));
  assert.match(r.out, /^1 open · oldest \d+[smhd]\n/);
});

// Regression (review r1 SF1): a newline in --note corrupts the store.
test('done --note rejects embedded newlines (store stays parseable)', () => {
  const p = tmpStore();
  add(p, 'keeper', 'one');
  const before = fs.readFileSync(p, 'utf8');
  const r = run(['inbox', 'done', 'IN-001', '--note', 'a\nb', '--store', p]);
  assert.equal(r.code, 1);
  assert.match(r.err, /single-line/);
  assert.equal(fs.readFileSync(p, 'utf8'), before); // unchanged
  const r2 = run(['inbox', 'list', '--store', p]); // still parseable
  assert.equal(r2.code, 0);
});

// Structured errors with self-correction (agent-facing output).
test('show unknown id → exit 1 + self-correction', () => {
  const p = tmpStore();
  const r = run(['inbox', 'show', 'IN-999', '--store', p]);
  assert.equal(r.code, 1);
  assert.match(r.err, /no item IN-999 — bee inbox list/);
});

test('done unknown id → exit 1 + self-correction', () => {
  const p = tmpStore();
  const r = run(['inbox', 'done', 'IN-999', '--store', p]);
  assert.equal(r.code, 1);
  assert.match(r.err, /no item IN-999 — bee inbox list/);
});

test('show --full carries origin/ref/timestamps; default is lean', () => {
  const p = tmpStore();
  add(p, 'keeper', 'the ask', '--origin', 'po', '--ref', 'docs/x.md');
  const def = run(['inbox', 'show', 'IN-001', '--store', p]);
  assert.ok(def.out.includes('text: the ask'));
  assert.ok(!def.out.includes('origin:'));
  const full = run(['inbox', 'show', 'IN-001', '--full', '--store', p]);
  assert.ok(full.out.includes('origin: po'));
  assert.ok(full.out.includes('ref: docs/x.md'));
  assert.match(full.out, /opened: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  assert.ok(full.out.includes('taken: -'));
  assert.ok(full.out.includes('done: -'));
});

test('add requires <addressee> <text>', () => {
  const p = tmpStore();
  const r = run(['inbox', 'add', 'only-one', '--store', p]);
  assert.equal(r.code, 1);
  assert.match(r.err, /expected <addressee> <text>/);
  assert.match(r.err, /usage:/);
});

// capture = sugar for add keeper <thought> --origin capture.
test('capture lands as IN-item with origin capture', () => {
  const p = tmpStore();
  const r = run(['capture', 'quick thought', '--store', p]);
  assert.equal(r.code, 0);
  assert.match(r.out, /IN-001 captured · keeper/);
  const text = fs.readFileSync(p, 'utf8');
  assert.match(text, /addressee: keeper\n/);
  assert.match(text, /origin: capture\n/);
  assert.match(text, /text: quick thought\n/);
});

test('capture --check writes nothing', () => {
  const p = tmpStore();
  const r = run(['capture', 'x', '--check', '--store', p]);
  assert.equal(r.code, 0);
  assert.equal(fs.existsSync(p), false);
});

// list --for is a pure read (IN-028): claiming is bee inbox take.
test('list --for is a pure read — store byte-identical', () => {
  const p = tmpStore();
  add(p, 'keeper', 'for keeper');
  add(p, 'po', 'for po');
  const before = fs.readFileSync(p, 'utf8');
  const r = run(['inbox', 'list', '--for', 'keeper', '--store', p]);
  assert.equal(r.code, 0);
  assert.ok(r.out.includes('IN-001'));
  assert.ok(!r.out.includes('IN-002'));
  assert.ok(!r.out.includes('marked taken'));
  assert.equal(fs.readFileSync(p, 'utf8'), before);
});

test('take claims an open item: state taken + date stamped', () => {
  const p = tmpStore();
  add(p, 'keeper', 'one');
  const r = run(['inbox', 'take', 'IN-001', '--store', p]);
  assert.equal(r.code, 0);
  const block = fs.readFileSync(p, 'utf8').split('\n\n')[0];
  assert.match(block, /state: taken\n/);
  assert.match(block, /taken: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}\n/);
  const r2 = run(['inbox', 'take', 'IN-001', '--store', p]);
  assert.equal(r2.code, 1);
  assert.match(r2.err, /already taken/);
});

test('take on done → nonzero', () => {
  const p = tmpStore();
  add(p, 'keeper', 'one');
  run(['inbox', 'done', 'IN-001', '--note', 'x', '--store', p]);
  const r = run(['inbox', 'take', 'IN-001', '--store', p]);
  assert.equal(r.code, 1);
  assert.match(r.err, /is done/);
});

test('edit updates an open unread item\'s text', () => {
  const p = tmpStore();
  add(p, 'keeper', 'old text');
  const r = run(['inbox', 'edit', 'IN-001', '--text', 'new text',
    '--store', p]);
  assert.equal(r.code, 0);
  assert.match(fs.readFileSync(p, 'utf8'), /text: new text\n/);
});

test('edit after take → nonzero', () => {
  const p = tmpStore();
  add(p, 'keeper', 'one');
  run(['inbox', 'take', 'IN-001', '--store', p]);
  const r = run(['inbox', 'edit', 'IN-001', '--text', 'x', '--store', p]);
  assert.equal(r.code, 1);
  assert.match(r.err, /is taken/);
});

test('edit on done → nonzero', () => {
  const p = tmpStore();
  add(p, 'keeper', 'one');
  run(['inbox', 'done', 'IN-001', '--note', 'x', '--store', p]);
  const r = run(['inbox', 'edit', 'IN-001', '--text', 'x', '--store', p]);
  assert.equal(r.code, 1);
  assert.match(r.err, /closed items do not edit/);
});

test('list --for with no matches → 0 items + self-correction', () => {
  const p = tmpStore();
  add(p, 'po', 'one');
  const r = run(['inbox', 'list', '--for', 'keeper', '--store', p]);
  assert.equal(r.code, 0);
  assert.match(r.out, /^0 items — bee inbox list/);
});

// Ages render from ISO opened timestamps; offsets parse (both Z and
// numeric-offset forms).
test('age renders from opened (3d)', () => {
  const p = tmpStore();
  const opened = new Date(Date.now() - 3 * 24 * 3600 * 1000)
    .toISOString();
  fs.writeFileSync(p,
    `${STORE_HEADER}
id: IN-001
addressee: keeper
origin: bee
ref: -
text: aged ask
state: open
opened: ${opened}
taken: -
done: -
`);
  const r = run(['inbox', 'list', '--store', p]);
  assert.equal(r.code, 0);
  assert.ok(r.out.includes('· 3d · aged ask'), r.out);
  assert.match(r.out, /oldest 3d/);
});

test('numeric-offset timestamps parse (show renders verbatim)', () => {
  const p = tmpStore();
  fs.writeFileSync(p,
    `${STORE_HEADER}
id: IN-001
addressee: keeper
origin: po
ref: -
text: offset ask
state: open
opened: 2026-11-01T12:00:00+11:00
taken: -
done: -
`);
  const r = run(['inbox', 'show', 'IN-001', '--full', '--store', p]);
  assert.equal(r.code, 0);
  assert.ok(r.out.includes('opened: 2026-11-01T12:00:00+11:00'));
});

test('round-trip: future/unknown fields survive a rewrite', () => {
  const p = tmpStore();
  fs.writeFileSync(p,
    `${STORE_HEADER}
id: IN-001
addressee: keeper
origin: bee
ref: -
text: seeded
state: open
opened: 2026-11-01T10:00:00+11:00
escalation: later-phase-field
taken: -
done: -
`);
  const r = run(['inbox', 'done', 'IN-001', '--store', p]);
  assert.equal(r.code, 0);
  const text = fs.readFileSync(p, 'utf8');
  assert.match(text, /escalation: later-phase-field\n/); // not deleted
  assert.match(text, /state: done\n/);
});

// ---- AXI pass (P6 task 6): mutation hints + capture help ----

test('done output carries the next step (AXI 9)', () => {
  const p = tmpStore();
  add(p, 'keeper', 'ship the aging rule');
  const r = run(['inbox', 'done', 'IN-001', '--store', p]);
  assert.equal(r.code, 0);
  assert.match(r.out, /IN-001 done — bee inbox render refreshes the status view/);
  // idempotent second call is a no-op note, not a mutation
  const again = run(['inbox', 'done', 'IN-001', '--store', p]);
  assert.equal(again.code, 0);
  assert.equal(again.out, 'IN-001 already done\n');
});

test('render output carries the next step (AXI 9)', () => {
  const p = tmpStore();
  add(p, 'keeper', 'ship the aging rule');
  const dir = path.dirname(p);
  const status = path.join(dir, 'status.md');
  fs.writeFileSync(status, '# Status\n\n## Awaiting keeper\n\n(none)\n');
  const r = run(['inbox', 'render', '--store', p, '--status', status]);
  assert.equal(r.code, 0);
  assert.match(r.out,
    /bee inbox render: .+ — .+\nnext: bee report renders the keeper digest\n$/);
});

test('capture help prints usage, records nothing (AXI 10)', () => {
  const p = tmpStore();
  const r = run(['capture', 'help', '--store', p]);
  assert.equal(r.code, 0);
  assert.match(r.out, /usage: bee capture/);
  assert.ok(!fs.existsSync(p));
});

// ---- P8 item 24c pins (check-then-apply, D12) ----
// add/done must refresh the status render region in the SAME
// invocation: the view in the file matches a fresh render (ages
// computed at render time), never the frozen pre-mutation render.

const RENDER_OPEN = '<!-- inbox:render -->';
const RENDER_CLOSE = '<!-- /inbox:render -->';

const daysAgoIso = (n) =>
  new Date(Date.now() - n * 24 * 3600 * 1000).toISOString();

function seedAgedStore(p, items) {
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

function fixtureStatus(dir) {
  const st = path.join(dir, 'status.md');
  fs.writeFileSync(st, '# Status\n\n## Awaiting keeper\n\n(none)\n');
  return st;
}

test('add refreshes the status render region in the same invocation (item 24c)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-inbox-'));
  const p = path.join(dir, 'inbox.toon');
  const st = fixtureStatus(dir);
  seedAgedStore(p, [{ text: 'aged ask', opened: daysAgoIso(5) }]);
  const rr = run(['inbox', 'render', '--store', p, '--status', st]);
  assert.equal(rr.code, 0, rr.err);
  assert.match(fs.readFileSync(st, 'utf8'), /1 open · oldest 5d/);
  const r = run(['inbox', 'add', 'keeper', 'fresh ask', '--store', p,
    '--status', st]);
  assert.equal(r.code, 0, r.err);
  const after = fs.readFileSync(st, 'utf8');
  // the region matches a fresh render: new item present, ages live
  assert.match(after, /2 open · oldest 5d/);
  assert.match(after, /- IN-002 · \d+[smhd] — fresh ask/);
  assert.match(after, /^# Status — .+ · derived view \(/m); // derived shape
});

test('done refreshes the status render region in the same invocation (item 24c)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-inbox-'));
  const p = path.join(dir, 'inbox.toon');
  const st = fixtureStatus(dir);
  seedAgedStore(p, [{ text: 'aged ask', opened: daysAgoIso(5) }]);
  const rr = run(['inbox', 'render', '--store', p, '--status', st]);
  assert.equal(rr.code, 0, rr.err);
  assert.match(fs.readFileSync(st, 'utf8'), /1 open · oldest 5d/);
  const r = run(['inbox', 'done', 'IN-001', '--store', p, '--status', st]);
  assert.equal(r.code, 0, r.err);
  const after = fs.readFileSync(st, 'utf8');
  // the view recomputed: the item is gone, not frozen in the region
  assert.match(after, /0 open/);
  assert.ok(!after.includes('aged ask'));
  assert.match(after, /^# Status — .+ · derived view \(/m); // derived shape
});

// The same refresh seam covers capture and the park mutations
// (region re-rendered from the inbox store in the same invocation).
test('capture refreshes the status render region (item 24c)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-inbox-'));
  const p = path.join(dir, 'inbox.toon');
  const st = fixtureStatus(dir);
  seedAgedStore(p, [{ text: 'aged ask', opened: daysAgoIso(5) }]);
  run(['inbox', 'render', '--store', p, '--status', st]);
  const r = run(['capture', 'a captured thought', '--store', p,
    '--status', st]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /status view refreshed:/);
  assert.match(fs.readFileSync(st, 'utf8'),
    /- IN-002 · \d+[smhd] — a captured thought/);
});

test('park add/resolve refresh the status render region (item 24c)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-inbox-'));
  const hive = path.join(dir, '.hivemind');
  const st = path.join(hive, 'status.md');
  fs.mkdirSync(path.join(hive, 'memory'), { recursive: true });
  fs.writeFileSync(st, '# Status\n\n## Awaiting keeper\n\n(none)\n');
  const inbox = path.join(hive, 'inbox.toon');
  seedAgedStore(inbox, [{ text: 'aged ask', opened: daysAgoIso(5) }]);
  const park = path.join(hive, 'memory', 'parking-lot.toon');
  run(['inbox', 'render', '--store', inbox, '--status', st]);
  // park add: --status names the region; the refresh renders from
  // the sibling inbox store, never the park store
  const ra = run(['park', 'add', 'a deferred choice', '--store', park,
    '--status', st]);
  assert.equal(ra.code, 0, ra.err);
  assert.match(ra.out, /status view refreshed:/);
  assert.match(fs.readFileSync(st, 'utf8'), /- IN-001 · 5d — aged ask/);
  const rb = run(['park', 'resolve', 'PL-001', '--store', park,
    '--status', st]);
  assert.equal(rb.code, 0, rb.err);
  assert.match(rb.out, /status view refreshed:/);
});

// Refresh failures are informational — the mutation stands.
test('unbalanced region: add mutates, notes on stderr, exit 0 (item 24c)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-inbox-'));
  const p = path.join(dir, 'inbox.toon');
  const st = path.join(dir, 'status.md');
  fs.writeFileSync(st,
    `# S\n\n## Awaiting keeper\n\n${RENDER_OPEN}\n- orphan\n`);
  seedAgedStore(p, [{ text: 'ask one', opened: daysAgoIso(1) }]);
  const before = fs.readFileSync(st, 'utf8');
  const r = run(['inbox', 'add', 'keeper', 'second ask', '--store', p,
    '--status', st]);
  assert.equal(r.code, 0); // never nonzero on refresh failure
  assert.match(r.err, /status view not refreshed/);
  assert.match(r.out, /IN-002 added/); // the mutation stands
  assert.equal(fs.readFileSync(st, 'utf8'), before); // untouched
});

test('no status file: add notes on stderr, exit 0 (item 24c)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-inbox-'));
  const p = path.join(dir, 'inbox.toon'); // sibling status.md absent
  const r = run(['inbox', 'add', 'keeper', 'bare ask', '--store', p]);
  assert.equal(r.code, 0);
  assert.match(r.out, /IN-001 added/);
  assert.match(r.err, /status view not refreshed/);
  assert.ok(fs.readFileSync(p, 'utf8').includes('bare ask'));
});

// ---- relay: the enforced form (boundary design §6b) ----
test('relay composes the exact three-part form', () => {
  const p = tmpStore();
  const rec = path.join(path.dirname(p), 'record.md');
  fs.writeFileSync(rec, 'content');
  const r = run(['inbox', 'relay', 'po', rec, '--row', 'P11',
    '--note', 'design addendum landed', '--store', p]);
  assert.equal(r.code, 0, r.err);
  const block = fs.readFileSync(p, 'utf8').split('\n\n')[0];
  assert.match(block,
    /text: design addendum landed · record: .*record\.md · row: P11\n/);
  assert.match(block, /ref: .*record\.md\n/);
});

test('relay to a nonexistent record → nonzero', () => {
  const p = tmpStore();
  const r = run(['inbox', 'relay', 'po', '/no/such/record.md',
    '--store', p]);
  assert.equal(r.code, 1);
  assert.match(r.err, /no such record/);
});

test('relay item is claimable and closable by the resolver', () => {
  const p = tmpStore();
  const rec = path.join(path.dirname(p), 'record.md');
  fs.writeFileSync(rec, 'content');
  run(['inbox', 'relay', 'pp', rec, '--row', 'P11', '--store', p]);
  assert.match(run(['inbox', 'list', '--for', 'pp', '--store', p]).out,
    /IN-001/);
  run(['inbox', 'take', 'IN-001', '--store', p]);
  const r = run(['inbox', 'done', 'IN-001',
    '--note', 'resolved by the record', '--store', p]);
  assert.equal(r.code, 0, r.err);
  assert.match(fs.readFileSync(p, 'utf8'), /state: done\n/);
});

test('relay outside a repo without --store → clean refusal', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-inbox-'));
  const rec = path.join(d, 'record.md');
  fs.writeFileSync(rec, 'x');
  process.chdir(d); // no .hivemind anywhere above this cwd
  const r = run(['inbox', 'relay', 'po', rec]);
  assert.equal(r.code, 1);
  assert.match(r.err, /no \.hivemind under/);
  assert.ok(!r.err.includes('undefined'));
});
