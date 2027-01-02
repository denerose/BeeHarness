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
   last harness version successfully applied to it) and the
   harness-suggestions channel. Only the machine-side commands
   touch it — `bee init` registering, `bee update` advancing the
   applied commit after a successful run, `bee suggest --harness`
   filing; nothing else writes there.
3. **The harness checkout is shared code, not state.** A command
   run from your repo never writes the harness checkout — its own
   `.hivemind/` is the harness project's state, not yours.

Inside a git worktree, stores resolve from the worktree's root —
work there rides that branch.

## Prerequisites

- Node 20+ and git on PATH (the repo's declared floor —
  `package.json` engines).
- A checkout of this harness repo somewhere on the machine, on
  branch `main` with its upstream configured — `bee update`
  fast-forwards that checkout, so it must be the main checkout and
  the tree must be clean (untracked files count as dirty).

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
copies land in your repo. A repo not yet in the registry that
already carries copies of central roles or templates (adopted
before they resolved centrally) registers as unapplied —
`commit -` in the registry; an already-registered one keeps its
old applied commit and init reports `bee update required` —
either way `bee update` reaches it. Init never deletes or
advances a consumer's applied commit.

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

## Update

`bee update [--check] [--repo <path>]` — pull the harness, then
re-apply its tooling to every registered repo. Two stages:

1. **Stage A — pull the harness.** Guards first: the main
   checkout of branch `main`, an upstream configured, a clean
   tree (untracked files included). Linked worktrees and detached
   HEAD refuse before any write. Then a single
   `git pull --ff-only`; a failed pull stops before stage B.
2. **Stage B — re-apply.** The updated `bin/bee.js` re-executes
   once and applies the tooling to the registered repos: the
   settings registration refresh, the safe consumer migrations
   (removing legacy central copies whose content matches current
   or historical central files, refreshing the managed
   `AGENTS.md` block), and the applied-commit advance in the
   machine registry.

- `--check` is strictly read-only: no writes to files, index,
  settings, registry, consumers, or git refs. The upstream is
  compared through a read-only `git ls-remote` — never a fetch.
- `--repo <path>` selects one registered repo (default: every
  machine-registry entry). The path resolves to its main
  worktree; an unregistered path is an error, never an empty
  success.
- Each selected repo is classified once, and the summary counts
  first: **current** (already at the applied version) ·
  **updated** (write mode applied its changes) · **would-update**
  (`--check`: the changes write mode would apply) ·
  **review-required** (a legacy copy matches no central content —
  it stays byte-untouched until its owner chooses remove or
  explicit override) · **blocked-dirty** (the repo's tree is
  dirty with pending changes — update writes nothing; the owner
  commits or stashes their own work, update never does) ·
  **missing** (registered path gone) · **failed** (inspection or
  write error).
- The registry's `commit` is the last harness version
  successfully applied to that repo: `bee init` never advances
  it; `bee update` advances it only after the consumer's run
  completes cleanly. `commit -` is the unapplied marker.
- Update never commits or pushes a consumer repo, and never
  claims a running agent reloaded anything — agents load the new
  tooling at their own next start.

Feedback: `bee suggest "<text>"` files to the project's own inbox;
`bee suggest "<text>" --harness` files harness feedback under
`~/.bee/suggestions/<repo>/` — triaged harness-side, never
automatic.
