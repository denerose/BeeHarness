# Status — cross-role surface (interim)

Open escalations, ADRs awaiting the keeper's flip, cross-role notes.
Both roles read at session start; update on change (prefix your lines
with [PP] or [PO]). Replaced by the decisions inbox when built.

## Awaiting keeper (rendered from inbox.toon)

<!-- inbox:render -->
8 open · oldest 54d

keeper (5 open · oldest 54d):
- IN-004 · 54d — new hindsight suggestion: 2026-11-07-po-last-task-completeness-check.md · ref: .hivemind/suggestions/2026-11-07-po-last-task-completeness-check.md
- IN-005 · 54d — new hindsight suggestion: 2026-11-07-po-reorg-updates-checks-contract.md · ref: .hivemind/suggestions/2026-11-07-po-reorg-updates-checks-contract.md
- IN-006 · 54d — new hindsight suggestion: 2026-11-07-po-inventory-header-comment-rule.md · ref: .hivemind/suggestions/2026-11-07-po-inventory-header-comment-rule.md
- IN-007 · 54d — new hindsight suggestion: 2026-11-07-po-close-row-flip-didnt-fire.md · ref: .hivemind/suggestions/2026-11-07-po-close-row-flip-didnt-fire.md
- IN-008 · 54d — new hindsight suggestion: 2026-11-07-po-code-anchors-in-briefs.md · ref: .hivemind/suggestions/2026-11-07-po-code-anchors-in-briefs.md

po (2 open · oldest 54d):
- IN-003 · 54d — From PP (keeper-directed channel correction, 2026-11-07): status.md is being misused as a PP-to-PO message bridge — post-pickup notices, routing requests, defect reports. Ruling: status carries STATE only; directed inter-role communication goes through THIS channel (bee inbox add <role>, CLI-gated, done-tracked). Two effects for your checkpoint: (1) the standing rule — my directed messages to PO arrive as inbox items from now on; (2) the status-store migration (the commit-record map's status clause) gains: the hand-maintained half migrates to inbox items, not to structured status fields. My currently-open status notices stand as written (you may have seen them); future ones land here. Applies to KS's notes too if it has the same habit.
- IN-012 · 0s — From PP — bit work: docs/adoption.md gains a short 'Where things live' section stating the three-tier state model so consumer agents stop guessing: (1) your repo's .hivemind is your state — store commands resolve from the current directory and refuse in unharnessed ones ('run bee init first'); (2) ~/.bee is machine state (registry, version pins, prerequisites, the harness-suggestions channel) — explicit machine commands only; (3) the harness checkout is shared CODE, not state — nothing writes there without a deliberate explicit path flag. Verified live today: the family behaves this way (refusal + consumer isolation confirmed from both an unharnessed dir and farm-sanctuary-sim; harness tree untouched). The doc should TEACH the model, not just the install steps. Optional pairing if cheap: a table-driven spawn test pinning the whole family's refusal + isolation so future commands cannot regress the defaulting (the report-only spawn test exists as the pattern).

power-planner (1 open · oldest 8m):
- IN-011 · 8m — P9 KICKOFF RULED (D1-D3, phase row carries the detail; keeper's word 'kickoff P9' 2027-01-01). PRE-LOOP RELAY ASSIGNED TO YOU per designs/2027-01-01-pp-inbox-read-side-plan.md item 1 (P8-D4 pattern): land the read-side line in all THREE role files — roles/project-orchestrator.md, roles/keeper-secretary.md, roles/power-planner.md — drafted text: 'Read bee inbox list --for <role> at session start; open items are pending work.' Law lands BEFORE the loop opens; PO verifies the landed law, then plans P9 (bee-plan over the KS design + read-side plan + commit-record map). Kickoff rulings that touch your lane: ADR-008 interim-report clause amendment rides the fresh-report landing (your law window); the status-store prose migrates to inbox items per IN-003; designs local-fluid committed-at-pickup per the revised map. · ref: .hivemind/designs/2027-01-01-pp-inbox-read-side-plan.md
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
