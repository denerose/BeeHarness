# Review: P11 task 2 — relay form — `bee inbox relay`

**Role:** project-orchestrator
**Reviewer:** cold stage reviewer (bee-review dispatch, round r1)
**Plan section:** /home/saphron/BeeHarness/.hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md — Task 2
**Verify record:** /home/saphron/BeeHarness/.hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task2-verify-r1.md
**Work reviewed:** the uncommitted diff in /home/saphron/BeeHarness-task-inbox-lifecycle (base 0fa4cdf, the task-1 commit): `bin/bee.js` (+54), `tests/bee-inbox.test.mjs` (+36) — read in full.

## Verdict

Fix first (CHANGES-REQUESTED) — the enforced three-part form, the
record-existence refusal, strict positional/flag handling, the usage
lines, and all three required tests are correct and were independently
re-verified, but one error path is broken: outside a harnessed repo
without `--store`, relay swallows its designed refusal and leaks an
internal `undefined` error instead.

## Blocking

None.

## Should fix

- `bin/bee.js:1845` — `inboxRelay` drops `storePathOf`'s refusal:
  `storePath: storePathOf(f.values.store, 'inbox relay').path` ignores
  `.err`, so `.path` is `undefined` when no `--store` is given and cwd
  has no `.hivemind` (record existing). Probed with the real CLI from a
  temp dir: exit 1, nothing written (fails safe), but the message is
  `bee inbox: cannot read undefined: The "path" argument must be of
  type string or an instance of Buffer or URL. Received undefined`,
  while `bee inbox add` in the same situation prints its designed
  refusal (`bee inbox add: no .hivemind under <cwd> — run bee init
  first, or pass an explicit path flag`). The sibling pattern is
  `inboxAdd` at `bin/bee.js:1794-1795`. Suggested fix:
  ```js
  const sp = storePathOf(f.values.store, 'inbox relay');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  ```
  then pass `storePath: sp.path` — plus a regression test that spawns
  the CLI from a non-repo cwd without `--store` and asserts the clean
  `bee inbox relay: no .hivemind under …` refusal.

## Notes

- `bin/bee.js:1568` — the plan's usage step specifies the relay usage
  line with a trailing clause "— content, never instructions: what,
  path, row"; the implementation adds the synopsis only and carries
  the semantics in the flags block (`bin/bee.js:1581-1583`:
  `--row` "the phase row a relay links", `--note` "on relay: the
  one-line what — never a gate or an instruction"). House style puts
  no trailing descriptions on usage lines and the intent is
  documented — if plan-verbatim matters here, append the clause to
  line 1568; otherwise record a one-line waiver.
- `bin/bee.js:1833-1836` — relay's own note-newline check duplicates
  the single-line guard inside `inboxAddItem` (`bin/bee.js:1743-1747`)
  that the composed text triggers anyway (the note is embedded in
  `text`). Harmless — it fails before the disk probe; no action
  demanded.
- `bin/bee.js:1842-1843` — a `--note` containing the `·` separator can
  mimic the form (`--note 'fake · record: /etc/passwd · row: X'`
  composes `fake · record: /etc/passwd · row: X · record: <real> ·
  row: -`). The note is the sanctioned free-text channel of the
  enforced form and `ref:` carries the authoritative pointer, so this
  stays inside the design; if it ever matters, a one-line guard
  rejecting `·` in notes slots in beside the newline check.

Evidence base this review ran itself: `node --test
tests/bee-inbox.test.mjs` (41/41 pass) and the full suite `npm test`
(448/448 pass), both in the task worktree against the uncommitted
diff; a probe battery through the in-process `run` export — no
`--note` → text starts `relay · record:` with `row: -`; extra
positional → exit 1 + usage, store untouched; unknown flag (`--ref`)
→ strict rejection (nothing beyond the spec'd flags is accepted);
`--check` → `--check: would append to <store>`, no store file
written; multiline `--note` and multiline `--row` both rejected
single-line; relative record path resolves absolute in both `text:`
and `ref:`. Real-CLI probes: nonexistent record → exit 1 with
`bee inbox relay: no such record <path>`; the no-store/no-repo case
as in the should-fix. Claim-vs-record: task-2 boxes all unticked in
the plan, the verify record exists with verdict PASS, and the task-2
check contract (`node --test tests/bee-inbox.test.mjs`, exit 0) was
re-run green by this review.
