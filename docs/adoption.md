# Adopting BeeHarness

BeeHarness is referenced in place — no packaging, no bootstrap script.
A consuming repo symlinks the `bee` CLI, registers the skills path,
and runs `bee init`.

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
2. **`~/.bee/` is machine state**: the repo registry, version pins,
   prerequisites, and the harness-suggestions channel. Only the
   machine-side commands touch it — `bee init` registering,
   `bee suggest --harness` filing; nothing else writes there.
3. **The harness checkout is shared code, not state.** A command
   run from your repo never writes the harness checkout — its own
   `.hivemind/` is the harness project's state, not yours.

Inside a git worktree, stores resolve from the worktree's root —
work there rides that branch.

## Prerequisites

- Node 20+ and git on PATH (the repo's declared floor —
  `package.json` engines).
- A checkout of this harness repo somewhere on the machine (update =
  `git pull` in it).

## Adopt a repo

1. Symlink the CLI onto PATH:
   `ln -s <harness-repo>/bin/bee.js ~/.local/bin/bee` (the file is
   executable and self-shebang'd).
2. Register + scaffold, from the consuming repo's root:
   `bee init` — it registers the harness skills path in
   `~/.pi/agent/settings.json`, records the repo in the machine store
   (`~/.bee/registry.toon`) with the harness commit it runs from, and
   scaffolds what's missing: `.hivemind/` (phase list from the
   template, empty inbox + glossary stores, status surface, config with
   automation level + keeper gates), `docs/` (or `docs/research/` if
   `docs/` exists), `roles/`, and a marker-fenced managed section in
   `AGENTS.md` (pointer-only; everything outside the fences is the
   project's own).
3. `bee init --check` reports registration, drift, and scaffold state
   without writing anything.

Update: `git pull` in the harness repo, then re-run `bee init` — it
re-registers (the drift line shows the old commit until you do) and
regenerates the managed block idempotently. Machine state (registry,
per-project harness feedback) lives under `~/.bee/`.

Feedback: `bee suggest "<text>"` files to the project's own inbox;
`bee suggest "<text>" --harness` files harness feedback under
`~/.bee/suggestions/<repo>/` — triaged harness-side, never automatic.

First run inside a worktree is refused with the instruction to return
to the main worktree — branch there, then re-run.
