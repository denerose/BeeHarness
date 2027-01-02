# Bee update — design note

<!-- machine
status: implemented
phase: 12
hash: 807a0bc
merge: b1f5071
-->

**Date:** 2027-01-01
**Status (prose mirror):** live — central ownership and central role
access approved by the keeper 2027-01-01. The update, migration, and
safety sections below are the full draft for keeper review.

## The problem

BeeHarness skills and the `bee` executable are referenced directly
from the harness checkout, but `bee init` copies role definitions and
generic templates into each consuming repo. Re-running `bee init`
leaves those copies untouched. A harness update therefore updates the
shared skills and executable while consumers can retain old role and
template behavior.

The live consumer demonstrates the split: its role files are tracked
copies, and some differ from central because central changed after the
copies were made. There is no command that updates the shared tooling
and reconciles every consumer's local tooling afterward. Earlier
decisions also deferred explicit migration of old consumer role
copies to this work.

The registry's current version pin has a second problem: re-running
`bee init` records the current harness commit even when old local
copies remain. The pin therefore proves registration time, not that
the repo's tooling is current.

## The design

### 1. Ownership model — approved

**Centrally managed, referenced in place:** the `bee` executable,
skills, role definitions, generic artifact templates, and guidance.
Consumers use the versions in the harness checkout. Routine copies of
these files are legacy behavior to migrate, not the update contract.

**Project-owned:** the project's records and state, documents,
configuration, and deliberate project-specific roles or overrides.
`bee update` never overwrites these to make a repo match central.

**Machine-owned:** the repo registry, harness version records, and Pi
skill registration under the existing machine locations. The update
command refreshes these deterministically.

**Locally rendered, centrally controlled:** the fenced BeeHarness
section in a consumer's `AGENTS.md`. The command replaces only the
managed region; all other bytes belong to the project.

### 2. Central role and template access — approved direction

Add three read-only role commands:

- `bee role list` — list central and project-specific roles, their
  source, and any explicit override.
- `bee role show <name>` — write the selected role's Markdown to
  stdout.
- `bee role path <name>` — write its absolute path for tools that
  need to read the file or inspect its git history.

Role resolution is explicit:

1. A central role name resolves centrally unless the project's config
   names a local override for that role.
2. A name with no central definition may resolve to a project-specific
   file in the consumer's `roles/` directory.
3. An unknown name fails and lists the available names.

A leftover copy of a central role is not automatically an override.
This prevents an old copy from silently shadowing the central role
after migration. Central lookup works from any directory; local roles
and overrides resolve from the caller's current repo, including a
worktree, never from the harness repo's own project config.

Commands that consume generic templates read the central template by
default. A project may deliberately override the design or phase
template through the same explicit config mechanism. The seeded phase
list, design documents, and other artifacts made from a template
remain project-owned; changing a template never rewrites them.

The managed `AGENTS.md` block and the session guidance point agents to
`bee role list` and `bee role show <name>`. No absolute symlinks or
machine-specific central paths are written into tracked consumer
files.

### 3. `bee update` command

```text
bee update [--check] [--repo <path>]
           [--settings <path>] [--machine <dir>]
```

With no `--repo`, the command processes every repo in the machine
registry. `--repo <path>` restricts the run to one registered consumer;
the path must resolve to its main worktree. `--settings` and
`--machine` are the existing test and alternate-machine seams.

The command has two stages.

**Stage A — update central tooling:**

1. Resolve the harness checkout from the running executable, not from
   the caller's current directory.
2. Require the main harness checkout, the `main` branch, and a
   configured upstream. Refuse a linked worktree or detached HEAD.
3. Require a clean harness worktree. Never stash, discard, force, or
   rewrite the keeper's changes.
4. Run `git pull --ff-only`. A failed pull stops the command before
   any consumer or registry write.
5. Re-execute the updated `bee` executable for stage B so consumer
   migrations and renderers come from the new code, not the old
   process. An internal one-shot guard prevents another pull.

**Stage B — update machine and consumer tooling:**

1. Refresh the central skills registration in Pi settings and prune
   dead skill-path entries using the existing registration rules.
2. Read the selected repos from the registry. Continue across
   independent consumer failures so one repo does not hide the state
   of the others.
3. For each consumer, inspect legacy copies, pending deterministic
   migrations, and the managed `AGENTS.md` region.
4. Apply all safe changes described below. Do not initialize missing
   project state during update; `bee init` owns initial scaffolding.
5. Only after a consumer completes without unresolved files, set its
   registry commit to the new harness HEAD. That commit means
   **last harness version successfully applied to this repo**.
6. Print one result per repo and a final summary. Any blocked,
   missing, failed, or review-required repo makes the command exit
   nonzero.

The harness repo itself is a registry entry but not a consumer: it
receives no managed block, local templates, or migration of its own
role definitions.

`--check` performs no filesystem, git-ref, settings, registry, or
consumer writes. It reports whether the harness worktree can update
and whether the configured upstream names a different commit. A
read-only remote query is allowed; fetch is not.

When upstream equals the current harness HEAD, the current CLI can
give the exact consumer classifications. When upstream differs, check
reports `would-pull` and any consumer problems it can already see, but
it also states that the post-pull consumer plan is deferred: old code
cannot know what migrations an unpulled new CLI will introduce. It
must not pretend that a pre-pull inspection is a complete plan for the
new version. Pending updates alone do not fail a check; known unsafe
or unresolvable changes do.

### 4. One-time migration of central copies

Migration covers every consumer file whose path and name correspond
to a central role or generic template, plus the legacy copied
`roles/README.md` support file. Project-specific role names and
explicitly configured overrides are not candidates.

For each remaining candidate:

- **Identical to the current central file:** remove the consumer copy.
- **Identical to a historical version on the harness `main` history,
  with clean provenance in the consumer:** remove it only when the
  consumer's git history shows that `bee init` added the file and no
  later commit changed its content. The two facts together distinguish
  an untouched stale copy from a deliberate later edit, without
  trusting the old applied-version record.
- **Anything else:** leave the file untouched and mark the repo
  `review-required`. This includes no content match, later consumer
  edits, missing consumer history, or any other ambiguous provenance.
  Report the path and the required choice: remove it to use central,
  or record it as an explicit local override.

A shallow harness clone may not contain enough central history to
recognize an old copy. Missing or ambiguous provenance produces
`review-required`, never a guess.

Removing a recognized central copy does not remove project content:
the same definition remains available from the harness checkout. The
consumer's git history also retains tracked copies. The command does
not commit or push the deletion.

New repos initialized after this change never receive central role or
generic-template copies. `bee init` creates project state and local
configuration only. On an existing repo, `bee init` may report that
`bee update` is required, but it does not perform the legacy deletion
or silently classify overrides.

### 5. Explicit local overrides

The consumer's `.hivemind/config.toon` uses two optional fields:
`role-overrides :: <name> [ · <name> …]` and
`template-overrides :: design [ · phases]`. An override is valid only
when its local file exists and its name is listed explicitly.
`bee role list`, role resolution, template resolution, and update
reports all expose the override so central management does not hide
local behavior.

An unlisted, unrecognized legacy copy causes `review-required`; it
does not become active merely by existing. Once the keeper chooses an
override and records it, that repo can be current at the new applied
version while retaining the project-owned file. Later updates leave
the override untouched and report it.

The initial command need not provide a separate override-editing
interface. The update report names the config decision; the keeper or
an authorized agent makes that project-local choice.

### 6. Future deterministic migrations

The command has an ordered migration registry for future changes to
local tooling or store formats. Each migration:

- declares the harness version that introduced it;
- detects whether it applies instead of trusting the old version pin
  alone, because pre-change pins are unreliable;
- is idempotent and has a read-only `--check` result;
- preserves project-owned values and reports any ambiguity;
- has focused tests using a spawned CLI from a consuming repo.

Central-only edits normally need no migration. The common update is a
pull, registration refresh, managed-region check, and version update.

### 7. Safety and partial failure

- Harness pull failure: no consumer or registry changes.
- Dirty consumer with no pending consumer changes: report its state;
  dirt alone is not a failure.
- Dirty consumer with pending writes: make no consumer changes and
  report `blocked-dirty`. Do not stash or clean it.
- Corrupt managed-block fences: make no changes to that `AGENTS.md`
  and report the existing fix-by-hand error.
- Missing registered path: report `missing`, retain the registry
  entry, and continue other repos. A missing path may be temporarily
  unavailable; update does not silently unregister it.
- Unexpected write failure: stop that consumer, name any paths already
  changed, leave its applied version unchanged, and continue others.
- Registry writes merge one consumer's result into a fresh read of the
  store; a long all-repo update never rewrites entries from a stale
  snapshot or silently drops a concurrent registration.
- No consumer commits, pushes, stashes, rebases, forced checkouts, or
  automatic conflict resolution.

The update guarantees files and registration on disk. It cannot make
an already-running agent forget skill or role text it loaded earlier,
and its report does not claim otherwise.

### 8. Reporting and exit status

Each selected repo receives exactly one final classification:

- `current` — no changes needed; explicit overrides are named.
- `updated` — all required changes completed.
- `would-update` — `--check` found safe pending changes.
- `review-required` — a possible local override needs a keeper choice.
- `blocked-dirty` — pending writes require a clean consumer worktree.
- `missing` — the registered path cannot be inspected.
- `failed` — a named operation failed; any partial writes are listed.

Every line includes the repo path and, where available, its applied
and central commits. Review and failure lines include the affected
paths. The summary gives counts by classification. Write-mode success
means all selected repos are `current` or `updated`; check success
means no known blockers. Neither means only that `git pull` succeeded
or that an unpulled version's migrations are already known.

### 9. Existing surfaces that must change

The working-model change requires an assumption sweep, not only the
new command:

- `bee init`: stop copying central roles and generic templates; use
  the applied-version meaning for new registrations and avoid marking
  an old consumer current before its migration completes.
- Registry format and help text: define the commit as last successfully
  applied, not the version present at an arbitrary re-registration.
- Managed `AGENTS.md` block: add role discovery and `bee update`
  pointers.
- `docs/adoption.md`: describe central roles/templates and replace the
  manual pull-plus-init update instructions with `bee update`.
- `docs/guidance/how-to-be-a-bee.md`: resolve roles through `bee role`.
- Handoff and role-pickup guidance: use `bee role show` or
  `bee role path` rather than assuming a consumer-local role copy.
- Seeded glossary role text: name the role command rather than a
  copied `roles/` location.
- Role and template resolution: honor only explicit local overrides.
- Tests and structure expectations: new repos contain no central
  copies; old fixtures exercise the one-time migration.

### 10. Acceptance behavior

The design is complete only when tests demonstrate all of these:

- A new consumer receives project state but no central role or
  generic-template copies.
- Role list/show/path resolve central, project-specific, and explicit
  override files correctly.
- A local git remote can update the harness, after which the new CLI
  performs consumer refresh without a second pull.
- Dirty or detached harness states refuse before any write.
- Current central copies and historical copies with clean consumer
  provenance migrate; later local edits, unmatched files, and missing
  history stay untouched and produce `review-required`.
- Explicit overrides remain active and untouched on later updates.
- All-registry and single-repo selection work, including a missing
  registered path and independent consumer failures.
- Consumer writes never occur outside the selected consumer, Pi
  settings, and the machine registry; the harness checkout changes
  only through the requested fast-forward pull.
- `--check` writes nothing, gives exact consumer classifications when
  central is already current, and explicitly defers the post-pull plan
  when a different upstream version prevents complete knowledge.
- A consumer's applied commit changes only after its update succeeds.

## Out of scope

- Package-manager distribution or a background update service.
- Automatic commits or pushes in consuming repos.
- Automatic resolution of unrecognized local modifications.
- Rewriting project documents, designs, plans, or other artifacts made
  from old templates.
- Reloading skill or role text inside already-running agent contexts.

## Determinism split

The command owns git inspection and update, registration, version
comparison, content and consumer-provenance checks against central
history, ordered migrations, managed-region rendering, and per-repo
reports.
Judgment is required only for an unrecognized local customization or a
migration that changes project-owned meaning. Those cases stop the
relevant file or repo for keeper direction rather than guessing.

## Open questions

None in this draft. Default all-registry scope, content-and-provenance
copy recognition, explicit overrides, dirty-tree behavior, and nonzero
partial-failure status are recommendations written as one coherent
contract for keeper review, not separate decisions already ruled.

## Feeds

A future implementation phase and plan; `bee init`; the machine
registry; `bee role`; the adoption and session documentation; the
managed `AGENTS.md` block; migration of the deferred ADR-routing role
copies; CLI and migration tests.

## Addendum (2027-01-02, keeper rulings — pending rectification)

`bee update` is retired. `bee init` is the only command that puts a
consumer in step with the harness it runs from; the CLI never pulls the
harness — the keeper syncs it with git. Sections 3, 6, 7 and 8 describe a
command that no longer exists. What replaces them:

1. **No pull, no re-exec, no harness clean-worktree guard.** The CLI runs
   the harness checkout it is in. Stage A and the one-shot guard are gone.
2. **No consumer dirty check.** This work does no git on the consumer: it
   removes files that byte-match central and rewrites the fenced managed
   region; content comparison is the safety, not git state.
   `blocked-dirty` is gone as a classification. Nothing is committed,
   stashed, or pushed.
3. **`bee init` removes legacy copies.** A consumer file whose path and
   name match a central role or generic template, plus the copied
   `roles/README.md`, is removed when its bytes match the current central
   file or any version of it on central `main` history (D3). Anything
   else stays and is reported `review-required` with the two choices
   (remove it, or declare it an explicit override). Runs on every
   `bee init`; a repo with nothing to remove reports nothing.
4. **`--check` stays a pure report** — never blocked by a precondition
   that only matters for writes.
5. **The registry commit** is the harness HEAD `bee init` ran with; init
   already writes it.
6. **Per-repo result lines** (init): `removed <path>` per legacy copy,
   `review-required <path>` per unresolved one, managed-block state,
   registry line. Exit nonzero only on `review-required` or a failed
   write.
7. **Not this design's:** `bee` absent from PATH for non-login
   (Paseo-launched) shells. `bee init` detects it and names the fix; the
   machine's launch environment owns the entry. On the P13 row, item 8.

The dogfood record's defects 1–4 and questions a–d each concern a part
that no longer exists.
