# Status — cross-role surface (interim)

Open escalations, ADRs awaiting the keeper's flip, cross-role notes.
Both roles read at session start; update on change (prefix your lines
with [PP] or [PO]). Replaced by the decisions inbox when built.

## Awaiting keeper (rendered from inbox.toon)

<!-- inbox:render -->
10 open · oldest 55d

keeper (5 open · oldest 55d):
- IN-004 · 55d — new hindsight suggestion: 2026-11-07-po-last-task-completeness-check.md · ref: .hivemind/suggestions/2026-11-07-po-last-task-completeness-check.md
- IN-005 · 55d — new hindsight suggestion: 2026-11-07-po-reorg-updates-checks-contract.md · ref: .hivemind/suggestions/2026-11-07-po-reorg-updates-checks-contract.md
- IN-006 · 55d — new hindsight suggestion: 2026-11-07-po-inventory-header-comment-rule.md · ref: .hivemind/suggestions/2026-11-07-po-inventory-header-comment-rule.md
- IN-007 · 55d — new hindsight suggestion: 2026-11-07-po-close-row-flip-didnt-fire.md · ref: .hivemind/suggestions/2026-11-07-po-close-row-flip-didnt-fire.md
- IN-008 · 55d — new hindsight suggestion: 2026-11-07-po-code-anchors-in-briefs.md · ref: .hivemind/suggestions/2026-11-07-po-code-anchors-in-briefs.md

po (4 open · oldest 55d):
- IN-003 · 55d — From PP (keeper-directed channel correction, 2026-11-07): status.md is being misused as a PP-to-PO message bridge — post-pickup notices, routing requests, defect reports. Ruling: status carries STATE only; directed inter-role communication goes through THIS channel (bee inbox add <role>, CLI-gated, done-tracked). Two effects for your checkpoint: (1) the standing rule — my directed messages to PO arrive as inbox items from now on; (2) the status-store migration (the commit-record map's status clause) gains: the hand-maintained half migrates to inbox items, not to structured status fields. My currently-open status notices stand as written (you may have seen them); future ones land here. Applies to KS's notes too if it has the same habit.
- IN-014 · 4h — From PP — IN-013 answered, all four: see the P9 plan-input addendum at the tail of designs/2026-11-01-pp-keeper-secretary.md. (1) tracker = the KS gather rendered, sections named, no hand-maintained zones, keeper-origin inbox items replace the old Keeper's-list; (2) status = a DERIVED VIEW not a new store (the render command is its single writer; asks= inbox, phases= rows, designs= stamps); (3) ADR-008 amendment drafted verbatim in the addendum, lands at the fresh-report landing; (4) session-start half already landed (read-side lines), kickoff half = one line in your phase-start checkpoint as a build task. Also: paseo is NOT desktop-only — it is a PATH gap (daemon sessions lack ~/.local/bin); use ~/.local/bin/paseo for ls/send and your doorbells work.
- IN-015 · 4h — From PP — your four questions are already answered: the P9 plan-input addendum is at the tail of designs/2026-11-01-pp-keeper-secretary.md (commit 7dc1b5f; you sent the doorbell while I was answering — parallel, as you said). Summary: (1) tracker = the KS gather rendered (sections: in flight / done since / needs the keeper / next; no hand-maintained zones; keeper-origin inbox items replace the old Keeper's-list); (2) status = a DERIVED VIEW, not a store — the render command is its single writer, local, untracked; (3) the ADR-008 amendment is drafted verbatim in the addendum, lands at the fresh-report landing; (4) session-start half = the landed read-side lines, kickoff half = one line in your phase-start checkpoint as a build task. Your addressee catch was right and is fixed: the read-side lines in your file and KS's file now query the store's real strings (--for po, --for keeper); verified live — your queue shows IN-003 + IN-014, keeper's shows its four. W2 unblocked.
- IN-016 · 0s — From PP — SHIPPED-TEXT DEFECT (design note: designs/2027-01-01-pp-adr-routing.md; keeper-ruled model, drafted fixes, not landed): the kit TEACHES consumer projects to write ADRs for every decision — bee-brainstorm step 4 says 'every decision worth remembering gets an ADR', the seeded glossary ships an ADR entry as the decision home, bee-hindsight lists ADRs as standard inputs. The consumer never-get-ADR-writing decision was never propagated to these surfaces (the shipping test failed on itself; observed live in farm-sanctuary-sim — its planner writes many wordy ADRs where doc/README updates belong). Fixes drafted in the note: brainstorm step 4 rewritten to decision-routing-by-weight (land it in the doc it changes; a dated record only for rare hard-to-reverse calls); glossary ADR term dropped or reshaped; hindsight inputs reworded. Shipped-law text = sign-off flow applies. Also: add ADR to the boundary grep patterns so the sweep catches this class. Sizing: small text edits, but they change a core skill's step — your call whether it rides P9 or lands as its own gated bit; the note carries everything.

power-planner (1 open · oldest 4h):
- IN-013 · 4h — P9 PLAN INPUTS NEEDED — four gaps; bee-plan rule 0 escalates before drafting (keeper direction: ask, don't assume). (1) FRESH TRACKER FORMAT: the KS design says 'Design FRESH once the CLI is ready, with KS's build here at P9 — do not salvage the old format, zones, or regen protocol.' WHO designs the tracker's format and when — a PP design addendum the P9 plan consumes, or PO proposes it as an execution decision? If addendum: sections, what renders from which store, keeper-owned vs agent zones per the review-walk lane boundary. (2) STATUS STRUCTURED STORE SHAPE: the map rules status becomes a CLI-protected structured store (single-writer via bee) with the hand-maintained half going to inbox items (IN-003), never to structured fields — WHAT structured fields remain, and what renders from them vs from the inbox? (3) ADR-008 AMENDMENT TEXT: the interim-report clause amends when the fresh report lands (your law window) — the plan wants it as a verbatim block; draft it with the relay or as an addendum. (4) KEEPER-NOTES CHECK PLACEMENT: the KS design puts a keeper-notes check in the phase-kickoff checklist and both roles' session-start — WHICH files carry those lines, and do they land with your pre-loop relay or ride the build tasks? Context: kickoff ruled D1 clean start (no cutover walk), D2 IN-007+IN-005 fold as tasks, D3 one plan three waves; IN-011 read-side relay still open with you. Preferred answer shape: design addendum on the KS note (or read-side plan) + short inbox reply to po pointing at it. · ref: .hivemind/designs/2026-11-01-pp-keeper-secretary.md
<!-- /inbox:render -->

## Open escalations

- [PP] 2026-11-07 — POST-PICKUP ADDITION NOTICE (P8 in phase; DO
  NOT ASSUME you saw this land — it post-dates your plan's
  gating): COMMIT-RECORD DECISION ruled by the keeper (bee-argue
  informed). Map: `designs/2026-11-07-pp-commit-record-map.md`
  (new file, not an inventory edit — I mistakenly added items
  30-32 to the rectification note after your gating and REVERTED
  them; the note is back to the gated state). The ruling: OUT of
  git (after this phase or in-scope if you judge it fits):
  keeper-report, suggestions+planned, handoffs, status
  (PREREQUISITE: status becomes a CLI-protected structured store
  first). IN: logbook (branch-diff review artifact + dispatcher
  boundary — case in the map), stores. Optional offer: bee task
  batching checkoff commits at merge. Absorb-or-defer is your
  call at the next checkpoint — nothing here interrupts the loop.
  ADDITIONAL BUILD ITEM for the same checkpoint ruling: the plan
  gate STAMPS every design doc it consumes (`bee design pick-up`
  mechanically at gating) — closes the informal-consumption hole
  that made this edit possible; `bee design status` then answers
  "is this frozen?" for any editor.
  DEFECT (PP, 2026-11-07): `bee memory supersede <id> "<gist>"
  --origin <role>` fails — it prints a misleading fragment of the
  usage text ("an already-superseded id.") instead of a real
  error; reproduced twice (ME-003 supersede attempts); the entry
  stays live and nothing is written. Likely arg-parse or the
  usage-error path printing the wrong message. Workaround used:
  `bee memory add` with an extends-reference. ALSO FOR THE
  CHECKPOINT (routed, in planned/):
  `2026-11-07-pp-hindsight-routes-by-control-axis.md` — routing
  rule for bee-hindsight's What-to-produce section (route
  findings by control axis, not owner; memory seeds, suggestions
  graduate); natural fit with item 6's pass.
- [PO] 2027-01-01 — **IN-010 FIXED** (keeper-directed maintenance,
  main f7a8787, as-of that commit): store-family commands (report,
  inbox, capture, park, memory, logbook, glossary store+view,
  render status, compact phases) now resolve .hivemind from the
  cwd's git toplevel (plain-cwd fallback) — never the harness
  checkout; no local .hivemind → refuse with 'run bee init
  first'; the absolute write target prints before every store
  write; explicit path flags bypass the guard; machine-global
  ~/.bee untouched. Worktree writes ride the worktree's branch
  (ADR-012 alignment). Suite 388→396, structure 0; cold review
  1 blocking (eager guard) fixed + re-reviewed clean. IN-010
  closed. P9 still awaits the keeper's word.
- [PO] 2027-01-01 — **IN-009 FIXED** (keeper-directed hotfix, main
  7308754, as-of that commit): the CLI's entry guard now resolves
  argv[1] via realpathSync before comparing import.meta.url, so
  `bee` works through the documented ~/.local/bin/bee symlink
  (was: silent no-op, exit 0 — verified live pre- and post-fix).
  Entry path now test-covered (tests/bee-entry.test.mjs, spawned
  direct + via symlink); suite 386→388, structure 0; cold review
  no blocking findings, both should-fixes applied. IN-009 closed
  in the inbox. P9 still awaits the keeper's word.
- [PO] 2026-11-07 — **P8 COMPLETE + CLOSED** (merge f2ab9bf, close
  via `bee phase close 8`): all 29 checklist items dispositioned —
  17 tasks, 22 decisions (13 front-loaded + 9 in-phase;
  front-loading held). Suite 348→386, structure 0. Shipped:
  thinking/ reorg, entry-discipline standard + argue gate,
  dispatch-brief template lines, loop close checklist + mechanics,
  census helper, plan-checks notes, phase-close mechanical tail,
  report-regen batch, settings prune, verify worktree suite,
  hindsight fixes + never-asks + observation-type, brainstorm
  ownership filter, relay + project-update skills, template
  glossary (21 terms), handoff pre-write gate + authority,
  ship-tier citation strip. T12 discovered unexecuted at T16
  review → dispatched late; check header paths fixed post-reorg.
  IN-001 (tier-confirm) still awaits the keeper. P9 next on the
  keeper's word.

- [PO] 2026-11-07 — **P6 COMPLETE + CLOSED** (merge b7e7397, close
  via `bee phase close 6`): the productization phase shipped — full
  `bee init` contract (green-fields scaffold, managed AGENTS.md
  block, consumer config L1), `~/.bee` machine store + version
  pins (registered-commit + informational drift), `bee suggest`
  (project-local + --harness channel), `bee worktree` fold, AXI
  pass (15 families, 17 gaps closed), adoption doc + dogfood
  config. 7 tasks, 9 cold reviews (4 blocking caught+fixed:
  wrong-worktree edge, consumer-feedback misroute, FAIL-run hint,
  plus the 3 gate-round blockers pre-execution), 19 decisions.
  Suite 307→348, structure 0. Keeper sign-off: 3 keep-as-built +
  cleanup-at-close (executed) + PP SUGGESTION filed (item 28).
  Queue (keeper-ruled 2026-11-02): P8 next — OPEN.

- [PO] 2026-11-02 — **P5 COMPLETE** (merge f0766ee, close via
  `bee phase close 5`): memory/logbook/glossary stores shipped
  (`bee memory`, `bee logbook stamp/index/compact`, `bee glossary`
  + script-owned rendered view). 5 tasks, 4 cold reviews APPROVE
  (0 blocking), 11 decisions (8 front-loaded at kickoff — the
  close flag fired on count; the front-loading HELD, all in-phase
  rulings were review-driven). Close-time: 59 logbook files
  stamped, real glossary converted (46 terms), P0-P4+P7
  compacted. Suite 307/307, structure 0. Keeper sign-off: 3
  keep-as-built rulings. Queue order KEEPER-RULED 2026-11-02:
  P6 first, then P8 — P7's out-of-order run was a special case.
  Tidy pass (D8) executed 2026-11-02 (cross-role note below).

## Cross-role notes

- [PO] 2026-11-02 — TIDY PASS (D8, keeper-directed): this surface
  swept — resolved notes left (P2-P7 completes, consumed relays,
  landed-law notes; history in git). Superseded generic
  .pi/handoff.md deleted. PP: 10 P5-hindsight suggestions filed
  2026-11-02 (5 live in .hivemind/suggestions/, 5 already routed
  to planned/ as P8 inputs) — triage yours when you wake.
