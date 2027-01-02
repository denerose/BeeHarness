# Adopting BeeHarness

BeeHarness is referenced in place — no packaging, no bootstrap script.
A consuming repo symlinks the `bee` CLI, registers the skills path,
and runs `bee init`. Roles and templates live in the harness and are
read through the CLI; nothing central is copied into the consumer.

## Where things live

Three tiers, and only three:

1. **Your repo's `.hivemind/` is your state.** The store commands
   (`report`, `inbox`, `capture`, `park`, `memory`, `logbook`,
   `glossary`) resolve it from the directory you run them in: run
   them from your repo, they read and write your repo. From a
   directory with no `.hivemind/`, they refuse with `run bee init
   first` — never a silent fallback to somewhere else. Explicit
   path flags (`--store`, `--status`, `--report`, …) point
   elsewhere deliberately and bypass that refusal.
2. **`~/.bee/` is machine state**: the repo registry
   (`registry.toon` — one line per harnessed repo, carrying the
   harness HEAD its `bee init` registered it with) and the
   harness-suggestions channel. Only the machine-side commands
   touch it — `bee init` registering, `bee suggest --harness`
   filing; nothing else writes there.
3. **The harness checkout is shared code, not state.** A command
   run from your repo never writes the harness checkout — its own
   `.hivemind/` is the harness project's state, not yours.

Inside a git worktree, stores resolve from the worktree's root —
work there rides that branch.

## Prerequisites

- Node 20+ and git on PATH (the repo's declared floor —
  `package.json` engines).
- A checkout of this harness repo somewhere on the machine. The
  CLI runs that checkout as-is — it never pulls it; the checkout's
  keeper syncs it with git.

## Adopt a repo

1. Symlink the CLI onto PATH:
   `ln -s <harness-repo>/bin/bee.js ~/.local/bin/bee` (the file is
   executable and self-shebang'd).
2. Register + scaffold, from the consuming repo's root:
   `bee init` — it registers the harness skills path in
   `~/.pi/agent/settings.json`, records the repo in the machine
   registry (`~/.bee/registry.toon`) with the harness commit it
   runs from, and scaffolds what's missing: `.hivemind/` (phase
   list for this project from the resolved template, empty inbox +
   glossary stores, status surface, config with automation level +
   keeper gates), `docs/` (or `docs/research/` if `docs/`
   exists), and a marker-fenced managed section in `AGENTS.md`
   (pointer-only; everything outside the fences is the project's
   own).
3. `bee init --check` reports registration, drift, and scaffold
   state without writing anything.

Init is copy-free: no role files and no generic `TEMPLATE.md`
copies land in your repo. A repo that already carries copies of
central roles or templates (adopted before they resolved
centrally) has them removed by init when their bytes match the
current or any historical central version of the same path;
anything else stays byte-untouched and is reported
`review-required` with the choice — remove it, or declare it an
explicit override in `.hivemind/config.toon`. A repo with nothing
to remove reports nothing. Init never runs git writes on a
consumer and never advances a registered consumer's commit.

First run inside a worktree is refused with the instruction to
return to the main worktree — branch there, then re-run.

## Central roles and templates

- **Roles live in the harness repo's `roles/`**, not in yours.
  `bee role list` lists them (name, source path, kind);
  `bee role show <name>` writes one role's Markdown to stdout;
  `bee role path <name>` prints its path. Central lookup works
  from any directory — no repo needed.
- A consumer repo may keep **project-specific roles** of its own
  in its `roles/`; they list and resolve alongside the central
  ones.
- An **explicit override** wins over the central file — configured
  in `.hivemind/config.toon`:
  `role-overrides :: <name> [ · <name> …]`. The named role then
  resolves to your repo's own `roles/<name>.md`. Overrides are
  deliberate and listed; an unlisted leftover copy never shadows
  the central file.
- **Templates** (design, phases) resolve the same way: the
  central `.hivemind/designs/TEMPLATE.md` and
  `.hivemind/phases/TEMPLATE.md` by default, your same-path copy
  only when configured —
  `template-overrides :: design [ · phases]`. `bee design new
  "<title>"` creates a design doc from the resolved template;
  `bee init` scaffolds the phase list from it.

## Sync

`bee init` is the only command that puts a consumer in step with
the harness checkout it runs from. The CLI never pulls the
harness — the checkout's keeper syncs it with git, then re-runs
`bee init` from the consuming repo to re-apply the tooling. No
git writes ever happen on the consumer: content comparison is
the safety, not git state, and nothing is committed, stashed, or
pushed.

A sync run does what any init run does, plus legacy-copy removal:

- registers/refreshes the harness skills path in the pi settings;
- removes legacy central copies (see above), one `removed <path>`
  line per file;
- reports unresolved copies, one `review-required <path>` line
  each — remove it, or declare it an explicit override in
  `.hivemind/config.toon`;
- refreshes the managed `AGENTS.md` block and reports its state
  (would create/append/update, or current);
- records the repo in the machine registry with the harness HEAD
  the run executed from — a registered consumer's commit is never
  advanced by a later init; drift (harness moved since this repo's
  registration) is reported informationally. Old registries may
  carry `commit -` entries (a legacy marker retired tooling wrote);
  init reports them as unapplied and never rewrites them — remove
  the entry to re-register the repo at the current HEAD.

`--check` is a pure report: it prints the same result lines
(`would remove <path>` instead of `removed <path>`) and writes
nothing — files, settings, registry, git refs, none of it.

Exit rules: write mode exits nonzero on `review-required` or a
failed write; `--check` reports the same states and exits zero
(informational states never drive the check's exit). Structured
failures — an unreadable config, a failed inspection or removal —
exit nonzero in both modes. Sync never commits or pushes a
consumer repo, and never claims a running agent reloaded
anything — agents load the new tooling at their own next start.

Feedback: `bee suggest "<text>"` files to the project's own inbox;
`bee suggest "<text>" --harness` files harness feedback under
`~/.bee/suggestions/<repo>/` — triaged harness-side, never
automatic.

## Levels

Every repo carries an automation dial in `.hivemind/config.toon` —
`level :: L0|L1|L2` plus the keeper gate list, scaffolded by init
once (`level :: L1` is the safe default). Read it with `bee level`
(a pure read — there is no write command; the keeper edits the
config by hand):

- **L0 — hands-on** (this harness's own posture): keeper gates
  direction; relays are keeper-passed; decisions are cards.
- **L1 — assisted** (safe default for new projects): inside a
  ratified design, the orchestrator's forks reach the planner as
  relay items — `bee inbox relay <addressee> <record-path>
  [--row <phase>]` (one line, the record's path, the row —
  content, never instructions) plus `bee ping <role> <inbox-id>`
  to nudge the standing peer session. The keeper is the appeals
  court plus the gate list, not the switchboard.
- **L2 — autonomous**: L1 plus digests to the keeper instead of
  appeals. The judge slot is named, not built.

The irreducible keeper gates (every level): SOUL/identity changes;
irreversible acts (deletion, publishing, spending); direction
changes beyond the ratified design; anything the repo's config
names. Level changes are keeper-only — never agent-triggered.
At L1/L2 the keeper keeps the role tabs open: `bee ping` needs a
running Paseo session, and role wake lines live in each role
file's Continuity section (`paseo run` of a wake line is the L2
spawn path, not L1's).
