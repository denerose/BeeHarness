# Review: P12 Task 8 — Full acceptance battery and dogfood preparation

**Role:** project-orchestrator
**Reviewer:** cold stage reviewer, bee-review r1 dispatch (fresh context)
**Plan section:** .hivemind/plans/2027-01-01-po-p12-central-tooling-update.md — Task 8 (body boxes at lines 235–240)
**Verify record:** .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task8-verify-r1.md (read before review; verdict PASS, task-8, checks-run 1)
**Scope:** `git diff 5bc6294..2003159` — tests/bee-update-integration.test.mjs only (+94/−0; the implementer's scope was boxes 1–3 + 6; boxes 4–5 are the phase-close-tail live dogfood per D10 and were correctly not run from this worktree). Tasks 1–7 code read as merged context, not review scope.

## First check: claim vs record — PASS

- The implementation commit exists on task/12-acceptance-battery with a
  `Role: project-orchestrator` trailer (2003159 `complete central update
  acceptance coverage`, 2027-01-02 16:37:27 +1100) and touches exactly the
  one contract file, +94 lines, no deletions — verified with
  `git show --stat 2003159`.
- Task-8 machine state (`implemented` 16:38:07, `verified` 16:38:13) is
  backed by that commit and the on-disk verify record (untracked, riding the
  task branch per logbook versioning). The verify entry records task-8,
  PASS, checks-run 1 — matching the plan header's task-8 check contract
  (`node --test tests/*.test.mjs && scripts/structure-check.sh .`). State is
  not ahead of evidence; body boxes are 0/6 checked, matching this plan's
  established pattern (tasks 1–7 tick at the gates commit on the done move).
- Tasks 1–7: every checked box set has its verify and review records in the
  logbook. IN-004 reconciliation re-run by this reviewer:
  `bee task show` → `8 tasks · 7 done`, task-8 the only open one — the
  implementer's box-2 claim holds. (The `bee task show` output itself is not
  captured in the verify record — house style here is machine-header-only
  entries, as in task-4/task-7 — so the reconciliation rests on this
  review's independent re-run.)

## Verdict

**Approve** — the one-file diff adds exactly the one missing acceptance
coverage (bullet 6) with honest temp-only fixtures and honest assertions;
the other nine bullets are genuinely covered by existing tests (dispatcher's
minimum sample 1, 3, 6, 9, 10 verified deep, plus 2, 4, 5, 7, 8 verified
substantially); full suite and structure check re-run green; boxes 4–5
untouched with no live-dogfood or live-surface writes anywhere in the diff.

## Blocking

None.

## Should fix

None.

## Notes

- `.hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task8-verify-r1.md` (machine header, no body) — the box-1 cross-check's outcome (which test proves which acceptance bullet) is not durably recorded anywhere; the only in-repo trace is the `Acceptance bullet 6` comment in the new test (tests/bee-update-integration.test.mjs:474). Suggested fix: none for this round; when the phase-close decision evidence is assembled (box 5 / phase exit), include the ten-bullet→test map — this report's Evidence section is a starting point — so the keeper's decision-inventory review (including D3's loosening) reads evidence instead of re-deriving it.
- Forward process seam at the done move, not a defect in this diff: `bin/bee.js:6562–6575` (taskMove's rewrite loop) ticks every `- [ ]` in a task section on a `done` move, so moving task-8 → done — which the phase exit requires before the merge — will tick boxes 4–5 (plan lines 238–239, the post-merge live dogfood) before that work runs. The plan's own phase-exit sequencing (all-done → merge → dogfood → close) accepts this; the loop should simply make sure the dogfood evidence lands in the phase-close decision evidence (as box 5 instructs) before `bee phase close 12`, so the ticked boxes have their record by close time.

## Evidence (re-verified by this review)

**Box 3 / check contract, re-run independently:**

- `node --test tests/*.test.mjs` → `ℹ tests 476 · ℹ pass 476 · ℹ fail 0 · ℹ cancelled 0`
- `scripts/structure-check.sh .` → `0 findings`, exit 0

**Bullet→test cross-check sample** (design §10, bullet 5 read as amended by
keeper D3; dispatcher minimum was bullets 1, 3, 6, 9, 10 — all below opened
and read, not just named):

- **Bullet 1** (new consumer: project state, no central copies) —
  tests/bee-init.test.mjs:19 `green-fields: creates git + full scaffold,
  copy-free`: asserts phases/inbox/glossary/status/config/gitignore/docs
  created AND explicit absence of `roles/`, `roles/README.md`, and both
  generic `TEMPLATE.md` copies; phase list equals the central template
  verbatim. Holds.
- **Bullet 2** (list/show/path resolve central, project, override) —
  tests/bee-role.test.mjs:110 (project-specific line/show/path),
  :130 (explicit override wins for that name only, others stay central),
  :153 (unlisted leftover never shadows central); plus the new integration
  test proves override and central resolution end-to-end from a consumer
  cwd. Holds.
- **Bullet 3** (local remote updates harness; new CLI refreshes without a
  second pull) — tests/bee-update.test.mjs:195: real fast-forward pull from
  the local bare remote, exactly one stage-A line and one marker occurrence
  (no recursive pull/re-exec), the updated code's marker with no stale
  marker, consumer applied commit advanced, consumer tree byte-identical,
  settings registered against the updated harness. Holds.
- **Bullet 4** (dirty/detached harness refuses before any write) —
  tests/bee-update.test.mjs:401 (dirty tracked, both modes), :421
  (untracked counts as dirty), :438 (detached HEAD), :454 (linked
  worktree), :478 (no upstream): each refuses with nonzero exit, no
  `stage A` in stdout, and hashState (harness incl. `.git`/index, consumer,
  settings, machine) byte-identical before/after. Holds.
- **Bullet 5** (current and historical copies migrate; edits/unmatched/
  missing history untouched → review-required) —
  tests/bee-update-integration.test.mjs:228 (current role+template removed,
  deletions unstaged, consumer rev-list and consumer-remote HEAD unchanged
  — no commit, no push), :290 (historical blob with deliberately
  non-init commit message `hand-vendored role for offline work` — content
  equality alone suffices, exactly the D3 amendment), :314 (deleting
  commits skipped, D16), :345 (unmatched → review-required, bytes and
  machine tree byte-identical, unapplied marker retained), :391 (mixed:
  safe removal applies, unmatched stays, advance blocked), :567 (shallow).
  Holds.
- **Bullet 6** (explicit overrides remain active and untouched on later
  updates) — the added test, tests/bee-update-integration.test.mjs:473–566,
  reviewed line by line (see below). Holds.
- **Bullet 7** (all-registry and single-repo selection, missing path,
  independent failures) — bee-update-integration.test.mjs:980 (all-registry
  scope), :771 (missing → entry retained), :1045 (a failed consumer stops
  alone — corrupt-fences consumer retained at `commit -` while the clean
  one migrates and advances), :791 (`--repo` selection: only the selected
  consumer changes, b/c trees byte-identical, only its entry advances;
  unregistered `--repo` refuses with zero writes); names verified, 1045/791
  read in full. Holds.
- **Bullet 8** (writes confined to selected consumer, settings, registry;
  harness changes only via the ff pull) — bee-update-integration.test.mjs
  :791 (containment, above), :228 (harness HEAD advanced only to the
  pulled h2); tests/bee-update.test.mjs:491 (failed non-ff pull: refs,
  index, FETCH_HEAD, settings, registry, consumer byte-for-byte unchanged).
  Holds.
- **Bullet 9** (`--check` writes nothing; exact classifications when
  current; defers post-pull plan) — tests/bee-update.test.mjs:256 (equal:
  `consumer inspection: exact`, full hashState zero-writes), :315 (behind:
  `would-pull` + `post-pull plan: deferred`, pre-pull rows honestly
  labeled), :343 (unfetched remote tip: unknown ancestry + deferred, zero
  writes); bee-update-integration.test.mjs:854 (would-update with
  harness/consumer/settings/machine trees byte-identical, then write
  applies exactly what check described). Holds.
- **Bullet 10** (applied commit changes only after success) —
  bee-update-integration.test.mjs:345 (review-required: no advance,
  machine tree byte-identical), :391 (mixed: advance blocked despite a
  safe removal), :612 (blocked-dirty: zero consumer writes, no advance),
  :1045 (failure stops alone, good consumer advances), :228 and the new
  test (advance on success: h1→h2, then h2→h3). Holds.

**The added test, line by line (tests/bee-update-integration.test.mjs:473–566):**

- Fixture honesty: all state under `os.tmpdir()` (seed/bare/harness/
  consumers/settings/machine); `beeUpdate` always spawns the fixture
  harness's `bin/bee.js` with `--settings`/`--machine` pointing at temp
  paths; the consumer's override commit message is deliberately
  provenance-free (D3/D11); `grep` for live paths
  (`home/saphron`, `farm-sanctuary`, `.pi`, `.bee`) in the file: no hits;
  `clean(fx)` in `finally`.
- Assertion honesty: byte-`deepEqual` on both override files after each of
  two updates; the second update is a REAL later central version (seed
  advanced to h3, pushed) proven by the stage-A line and
  `git rev-parse HEAD == h3`; registry advances asserted via exact entry
  prefixes h1→h2→h3; "stay active" proven by spawning `role show
  keeper-secretary` from the consumer cwd (stdout exactly the local bytes),
  `role list` naming it `· override` with the consumer path, and `role show
  task-orc` returning the harness's central bytes. The first update
  (harness already at h2) is the already-current advance path — the test
  comment says so honestly.
- No weakened assertions: the diff is purely additive (+94, 0 deletions);
  nothing else in the suite changed.

**Scope discipline (boxes 4–5 untouched):**

- `git diff 5bc6294..2003159 --stat` → one file,
  tests/bee-update-integration.test.mjs, +94/−0.
- `git status --porcelain --untracked-files=all` before and after this
  review's commands: only the loop's own plan-state edit (`M` plan machine
  header) and the untracked task-8 verify record — both predate this review
  and were left untouched (nothing stashed, restored, or committed). No live
  dogfood was run, no /home/saphron/farm-sanctuary-sim access, no live
  settings/registry writes: every command this review ran is read-only
  (`node --test` against temp fixtures, `structure-check.sh` walks
  `git ls-files`, `bee task show` reads and prints only — verified against
  its source at bin/bee.js:6419).

**Relayed claims, independently verified:** commit 2003159 exists with
exactly the one test file and the Role trailer; the verify entry exists and
records task-8 PASS; the full suite re-run green (476/476) and structure
check clean (0 findings) — all confirmed above.
