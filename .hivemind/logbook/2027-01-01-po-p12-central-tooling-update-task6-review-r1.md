# Review: P12 Task 6 — hydrate local-fluid files into task worktrees

**Role:** project-orchestrator (stage reviewer, cold dispatch)
**Reviewer:** bee-review r1, workspace `/home/saphron/BeeHarness-task-local-fluid` @ 2652e3a (diff `fc3139f..2652e3a`)
**Plan section:** `.hivemind/plans/2027-01-01-po-p12-central-tooling-update.md` — Task 6, with D17 (glob hydration) in the header decisions block
**Verify record:** `.hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task6-verify-r1.md` (PASS, checks-run 1)

## Verdict

**APPROVE** — the implementation does what Task 6's boxes and D17 mean, not just say: every behavior contract traced in code and pinned by tests, both callers of `syncLocalFluid` fit, and every plan-letter requirement verified against the changed lines; all findings are note-tier.

## Claim vs record (first check)

- No task box is ticked anywhere in the plan (grep `- [x]`: zero hits) — no checked box lacks its record.
- Ledger lines in the plan machine header record task-6 `implemented` then `verified`; the verify record exists behind them (verdict PASS, checks-run 1, header-only — the same shape as the P9 PASS records, e.g. `…p9-keeper-secretary-task9-verify-r2.md`). State is not ahead of its evidence; unticked boxes await this review. Consistent, not a mismatch.
- Relayed claims verified independently: commit 2652e3a ("hydrate local fluid files into worktrees") is HEAD of `task/12-local-fluid`; the diff touches exactly the three scoped files.
- Check contract re-run by this reviewer: `node --test tests/bee-worktree.test.mjs tests/bee-phase.test.mjs` — **49/49 pass**; full suite `node --test tests/*.test.mjs` — **403/403 pass**; `scripts/structure-check.sh .` — 0 findings.

## Intent judgment (what the plan meant)

Traced against `bin/bee.js:5680–5733` (`syncLocalFluid`), `:6421–6438` (`worktreeCreate` hydration), and the test diffs:

- **Return contract** — `{copied, skipped}` relative-path lists (5732), void-compatible with the phase-suite caller (`:5760` calls it as a statement; grep confirms no other callers).
- **D17 / dir-glob** — plain `dir/*` lines (regex `:5700` excludes any other glob metacharacter) enumerate untracked ignored files with the plan's exact pinned command `git ls-files --others --ignored --exclude-standard -- <dir>` (`:5702–5704`), copying enumerated relative paths only. Negation lines never become paths (`:5698`). Tracked-skip: `git ls-tree -r` tracked set (`:5685–5687`) checked per file in `copyFile` (`:5689`) and per entry in the directory `cpSync` filter (`:5724–5727`) — never overwrites the destination's tracked design template.
- **Call wiring** — after a successful `git worktree add` (`:6423`): common-dir main repo root (`worktreeRepoRoot` = `dirname(git-common-dir)`), the newly created task branch, the new worktree. Root-disk sourcing is pinned by the split-case test: `local-note.md` exists only on the root's disk while create runs from the phase worktree `pw`, and it still hydrates. Branch `.gitignore` supplies the pattern list (`git show branch:.gitignore`, `:5683`).
- **stdout/stderr contract** — stdout is the worktree path alone (`:6435–6436`, pinned `assert.equal(r.out, wt + '\n')`); copied and deliberately skipped lists ride stderr before the existing cd hint (`:6426–6432`, ordering pinned). Copy failure stays best-effort and never deletes the created worktree (try/catch `:6424–6425`, no removal code in the path; pinned by the chmod test — worktree survives).
- **Test coverage** — every named case is present: plain file + plain directory source-disk-only; `dir/*` contents copied (nested `fluid/sub/two.md`); the P12 split case with `git ls-files --error-unmatch` tracked-status and clean porcelain; negation, unrelated glob, absent path; suite-gate best-effort pinned in `tests/bee-phase.test.mjs` (both new tests, gate never FAIL on glob/absent/unreadable); extra worktrees cleaned. Commit message matches the plan's line.
- **Empirical external-reality probe** (this reviewer, /tmp scratch, cleaned up): `git ls-files --others --ignored --exclude-standard` enumerates individual files even when the source root ignores the whole directory (old-style `.hivemind/designs/`) and respects negations under `dir/*` rules — so hydration works in the real P12 main-checkout configuration, not just the test fixtures.

No intent/letter conflict found — nothing to escalate.

## Blocking

None.

## Should fix

None.

## Notes

1. `tests/bee-worktree.test.mjs:215` — `escRe` helper is dead code (defined, never used; all new assertions use literal regexes). Suggested fix: delete the line.
2. `bin/bee.js:5685–5687` — if `git ls-tree` fails, `tracked` silently degrades to an empty set and hydration proceeds without the never-overwrite-tracked guarantee, unreported. Implausible for a just-materialized branch and best-effort by design; if ever hardened, treat ls-tree failure as skip-and-report.
3. `bin/bee.js:5722–5727` — the plain-directory `cpSync` filter drops tracked files silently (not added to `skipped`, unlike `copyFile`'s tracked-skip at `:5689–5690`). Unreachable under the repo's current and planned `.gitignore` (plain-dir lines cover directories with no tracked content; the tracked template rides the `dir/*` path, which does report).
4. `bin/bee.js:5702–5704` — the enumeration honors the source root's on-disk ignore rules (`--exclude-standard` with `cwd: root`) while the pattern list comes from the branch's `.gitignore`; a root/branch rule divergence can silently miss hydration, or hydrate a path the branch doesn't ignore (untracked dirt). Inherent to the plan's pinned command, and empirically benign for P12's actual configuration (probe above) — observation for future maintainers, no action demanded.
5. `bin/bee.js:5705–5708` — a `dir/*` line whose source directory is absent on the root disk yields an empty enumeration with no skip report, unlike absent plain paths (`:5713–5716`). Minor reporting asymmetry; the plan's pinned "absent path" test covers only the plain-path form.
