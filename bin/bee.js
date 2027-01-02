#!/usr/bin/env node
// bee — BeeHarness CLI. `bee report`, `bee init`, `bee update`,
// `bee capture`, `bee suggest`, `bee park`, `bee memory`, `bee design`,
// `bee role`, `bee verify`, `bee logbook`, `bee glossary`, `bee task`, `bee guidance`,
// `bee phase`, `bee worktree`.
// Specs: ADR-008 + its P9 amendment (keeper oversight; the
// report is the derived tracker), ADR-005 amendment
// (plugin registration), ADR-014 + docs/AXI.md (agent-first CLI),
// ADR-016 (design state machine — delegated to scripts/design.sh).
// Node >=20, stdlib only.

import { parseArgs } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const VERSION = '0.1.0';
const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..');

function atomicWrite(file, data) {
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

// ---- per-repo store root (IN-010 ruling) ----
// Store-family commands default their stores to the CURRENT
// directory's repo (git toplevel; plain cwd outside a repo) — never
// to the harness checkout this CLI file lives in. No .hivemind
// there → refuse: 'run bee init first'; never a silent wrong-repo
// fallback. Explicit path flags bypass the guard (the caller chose
// the target).
function perRepoRoot(cmd) {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'],
    { cwd: process.cwd(), encoding: 'utf8' });
  const root = r.status === 0 ? r.stdout.trim() : process.cwd();
  if (!fs.existsSync(path.join(root, '.hivemind'))) {
    return { err: `bee ${cmd}: no .hivemind under ${root} — ` +
      'run bee init first, or pass an explicit path flag\n' };
  }
  return { root };
}

// Default store path under the per-repo root: {path} or the
// refusal {err}. Only for defaulting call sites — explicit flags
// resolve as given, guard-free.
function defaultStorePath(cmd, ...rel) {
  const r = perRepoRoot(cmd);
  if (r.err) return { err: r.err };
  return { path: path.join(r.root, '.hivemind', ...rel) };
}

// True only when this module runs as a real CLI (the entry guard
// matched); in-process imports (tests) stay silent.
let CLI_MODE = false;

// IN-010: the absolute write target prints BEFORE any store write,
// so a wrong-repo write is visible the moment it happens — never
// only in the after-the-fact summary.
function announceWrite(target) {
  if (CLI_MODE) process.stdout.write(`bee: writing ${target}\n`);
}

// P9 task 5 — report review emits its digest as it goes: the
// walk stamp's write (announced) must FOLLOW the emitted digest,
// and the regen reminder must print after the stamp — ordering a
// returned `out` blob cannot express. In-process imports stay
// silent, matching announceWrite's gate.
function emitNow(text) {
  if (CLI_MODE) process.stdout.write(text);
}

const USAGE = `bee ${VERSION} — BeeHarness CLI

usage:
  bee report [--check] [--report <path>]
             | review [--stale [<days>]] [--stale-days <n>]
  bee init   [--check] [--settings <path>] [--machine <dir>] [--repo <dir>]
  bee update [--check] [--repo <path>] [--settings <path>] [--machine <dir>]
  bee inbox  [list [--for <addressee>] [--full]]
             | add <addressee> <text> [--origin <role>] [--ref <path>]
             | show <id> [--full] | done <id> [--note <how>]
             | render [--status <path>]
  bee park   [list [--full]]
             | add "<item>" [--context <text>] [--unpark-when <text>]
               [--origin <role>]
             | show <id> [--full] | resolve <id> [--how <text>]
             | migrate <md>
  bee memory [list [--type lesson|fact] [--full]]
             | add "<gist>" --type lesson|fact [--ref <path>] [--origin <role>]
             | show <id> [--full]
             | supersede <id> "<gist>" --type lesson|fact [--ref <path>] [--origin <role>]
  bee design [status [--full]]
             | new "<title>" [--check]
             | pick-up <doc> --phase <n> [--check]
             | implement <doc> --phase <n> --merge <hash> [--check]
  bee role   [list] | show <name> | path <name>
  bee capture "<thought>"
  bee suggest "<text>" [--harness] [--origin <role>] [--ref <path>]
              [--store <path>] [--machine <dir>]
  bee logbook [index [--logbook <dir>]]
             | stamp [--logbook <dir>]
             | compact <phase> [--logbook <dir>]
  bee glossary [<term>] [--markdown]
               | add <term> "<gist>" [--see <path>]
               | convert <md>
  bee verify --plan <path> [--task <n>] [--base <ref>] [--record] [--check]
  bee task   show <plan-path> [--full]
             | move <plan-path> <task-n> <state>
               [--origin <role>] [--record <path>] [--check]
  bee guidance [list [--full]] | show <topic>
  bee phase  [list [--full]]
             | inventory <phase-id> --decisions <file> [--origin <role>]
             | close <phase-id> [--check]
  bee worktree create <phase>-<slug>
             | merge <slug>
             | abandon <slug>
  bee help | version

  --check   never write; report what would happen

roles and templates resolve from the harness in place — no
central copies land in a consuming repo; bee update pulls the
harness and re-applies its tooling to the registered repos.

per-subcommand reference: bee inbox help
`;

export function run(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === undefined || cmd === 'help') {
    return { code: 0, out: USAGE, err: '' };
  }
  if (cmd === 'version' || cmd === '--version') {
    return { code: 0, out: VERSION + '\n', err: '' };
  }
  if (cmd === 'init') {
    return cmdInit(rest);
  }
  if (cmd === 'update') {
    return cmdUpdate(rest);
  }
  if (cmd === 'report') {
    return cmdReport(rest);
  }
  if (cmd === 'inbox') {
    return cmdInbox(rest);
  }
  if (cmd === 'park') {
    return cmdPark(rest);
  }
  if (cmd === 'memory') {
    return cmdMemory(rest);
  }
  if (cmd === 'design') {
    return cmdDesign(rest);
  }
  if (cmd === 'role') {
    return cmdRole(rest);
  }
  if (cmd === 'capture') {
    return cmdCapture(rest);
  }
  if (cmd === 'suggest') {
    return cmdSuggest(rest);
  }
  if (cmd === 'logbook') {
    return cmdLogbook(rest);
  }
  if (cmd === 'glossary') {
    return cmdGlossary(rest);
  }
  if (cmd === 'verify') {
    return cmdVerify(rest);
  }
  if (cmd === 'task') {
    return cmdTask(rest);
  }
  if (cmd === 'guidance') {
    return cmdGuidance(rest);
  }
  if (cmd === 'phase') {
    return cmdPhase(rest);
  }
  if (cmd === 'worktree') {
    return cmdWorktree(rest);
  }
  return { code: 1, out: '', err: `bee: unknown command '${cmd}'\n\n` + USAGE };
}

function flags(rest, spec, allowPositionals) {
  try {
    return parseArgs({ args: rest, options: spec, strict: true,
      allowPositionals: !!allowPositionals });
  } catch (e) {
    return { error: e };
  }
}

function expandTilde(p) {
  return p.startsWith('~/') || p === '~'
    ? path.join(os.homedir(), p.slice(1))
    : p;
}

function tildeForm(p) {
  const h = os.homedir();
  return p === h || p.startsWith(h + path.sep)
    ? '~' + p.slice(h.length)
    : p;
}

// ---- machine store (P6, task 1; P12 task 2 semantics) ----------
// One registry per machine dir (default ~/.bee), keyed by absolute
// repo path. `commit` is the LAST HARNESS VERSION SUCCESSFULLY
// APPLIED to that repo: a plain `bee init` never advances a
// consumer's applied commit — `bee update` does, after its
// migrations succeed. `commit -` is the explicit unapplied marker:
// the repo is registered so update can reach it, but no version
// has been applied yet (legacy central copies awaiting migration).
// Drift (applied commit vs REPO_ROOT head) is informational on
// every init run — exit code unchanged; --check reports only.

const MACHINE_REGISTRY_HEADER =
  '# bee machine registry — one line per harnessed repo\n' +
  '# repo :: <absolute path> :: commit <last harness version ' +
  'successfully applied> :: <ISO date>\n' +
  '# commit - :: unapplied — registered for bee update, not yet ' +
  'migrated\n';

function machineDirOf(v) {
  return v ? path.resolve(v) : path.join(os.homedir(), '.bee');
}

function machineRegistryPath(dir) {
  return path.join(dir, 'registry.toon');
}

// Read: `#` lines ignored; absent/empty file = zero entries (the
// file is created on first write only). Well-formed entry lines are
// `<repo> :: commit <sha> :: <date>`; anything else drops on the
// next write.
function readMachineRegistry(dir) {
  let text;
  try {
    text = fs.readFileSync(machineRegistryPath(dir), 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
  const entries = [];
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(' :: ');
    if (parts.length < 3 || !parts[1].startsWith('commit ')) continue;
    entries.push({
      repo: parts[0],
      commit: parts[1].slice('commit '.length),
      date: parts[2],
    });
  }
  return entries;
}

function writeMachineRegistry(dir, entries) {
  fs.mkdirSync(dir, { recursive: true });
  const body = entries
    .map((e) => `${e.repo} :: commit ${e.commit} :: ${e.date}`)
    .join('\n');
  atomicWrite(machineRegistryPath(dir),
    MACHINE_REGISTRY_HEADER + body + (body ? '\n' : ''));
}

// Fresh-read, single-entry registry mutation (P12 task 5): the
// update run's per-repo applied-commit advance. It re-reads
// registry.toon immediately before merging ONE repo result and
// writing — never an all-run snapshot carried into later writes —
// so concurrent unrelated registrations (another init, another
// update) survive. Entry order is preserved by the in-place
// merge; a genuinely absent entry appends rather than silently
// unregistering anything. Idempotent on the applied commit: an
// entry already at `commit` writes nothing (byte-stable re-runs).
// Read/write failures propagate to the caller as exceptions.
export function updateMachineRegistryEntry(dir, repo, commit, date) {
  const entries = readMachineRegistry(dir);
  const i = entries.findIndex((e) => e.repo === repo);
  if (i !== -1 && entries[i].commit === commit) {
    return { changed: false, entries };
  }
  const next = i === -1
    ? [...entries, { repo, commit, date }]
    : entries.map((e, j) => (j === i ? { repo, commit, date } : e));
  writeMachineRegistry(dir, next);
  return { changed: true, entries: next };
}

function shortSha(sha) {
  return sha.slice(0, 7);
}

// Runs after the skills-registration step in both modes. Write
// mode (P12 task 2): a genuinely new copy-free registration
// records the running harness HEAD; a legacy consumer (central
// copies present, per task 1's enumerator) registers `commit -`
// so update can reach it; an existing applied commit is NEVER
// advanced by init — drift says "run bee update", and update
// advances it after its migrations succeed. The harness repo's
// own entry is the exception: not a consumer, no legacy
// migration, so it may advance. Init never deletes or
// classifies anything — it only reports. Drift never changes the
// exit code; only a structured failure (harness commit unread,
// bad consumer config) does. Keyed by the resolved consumer repo
// root (task 2's --repo seam; cwd default).
function machineStoreReport(machineFlag, check, consumer) {
  const dir = machineDirOf(machineFlag);
  const headR = spawnSync('git', ['rev-parse', 'HEAD'],
    { cwd: REPO_ROOT, encoding: 'utf8' });
  if (headR.status !== 0) {
    return {
      code: 1,
      out: '',
      err: `bee init: cannot read harness commit in ${REPO_ROOT}: ` +
        `${(headR.stderr || '').trim()}\n`,
    };
  }
  const head = headR.stdout.trim();
  const repo = consumer.root;
  // Legacy detection, consumers only: the harness repo holds the
  // central files themselves — never a migration candidate.
  let legacyPaths = [];
  if (!consumer.harness) {
    const legacy = legacyCentralCopyPaths(repo);
    if (legacy.err) {
      return { code: 1, out: '', err: 'bee init: ' + legacy.err };
    }
    legacyPaths = legacy.paths;
  }
  const hasLegacy = legacyPaths.length > 0;
  const entries = readMachineRegistry(dir);
  const prior = entries.find((e) => e.repo === repo);
  let out = '';
  if (prior !== undefined) {
    // The unapplied marker is its own state — never "in sync",
    // never "DRIFTED": update must reach it, not a re-registration.
    out += prior.commit === '-'
      ? `bee init: harness - · head ${shortSha(head)} · ` +
        `unapplied — bee update required\n`
      : prior.commit === head
        ? `bee init: harness ${shortSha(prior.commit)} · head ` +
          `${shortSha(head)} · in sync\n`
        : `bee init: harness ${shortSha(prior.commit)} · head ` +
          `${shortSha(head)} · DRIFTED — run bee update\n`;
  }
  if (hasLegacy) {
    out += `bee init: legacy central copies (${legacyPaths.length}) ` +
      `— bee update required\n`;
  }
  if (!check) {
    if (prior === undefined) {
      const entry = hasLegacy
        ? { repo, commit: '-', date: new Date().toISOString() }
        : { repo, commit: head, date: new Date().toISOString() };
      writeMachineRegistry(dir, [...entries, entry]);
      out += `bee init: machine registry: ${machineRegistryPath(dir)} ` +
        `— registered ${repo} @ ` +
        `${hasLegacy ? '- (unapplied)' : shortSha(head)}\n`;
      if (!hasLegacy) {
        // A fresh registration is in sync by construction — say so,
        // so drift reporting doesn't wait for the second run.
        out += `bee init: harness ${shortSha(head)} · head ` +
          `${shortSha(head)} · in sync\n`;
      }
    } else if (consumer.harness) {
      // Harness exception: its entry may advance on init.
      const entry = { repo, commit: head, date: new Date().toISOString() };
      const next = [...entries];
      next[next.findIndex((e) => e.repo === repo)] = entry;
      writeMachineRegistry(dir, next);
      out += `bee init: machine registry: ${machineRegistryPath(dir)} ` +
        `— registered ${repo} @ ${shortSha(head)}\n`;
    }
    // A registered consumer's entry is left untouched: only
    // `bee update` advances (or un-marks) an applied commit.
  } else if (prior === undefined) {
    out += `bee init: machine store: not registered ` +
      `(run without --check to add ${repo})\n`;
  }
  return { code: 0, out, err: '' };
}

// ---- consumer repo resolution + scaffold (P6, task 2) ---------------
// `bee init` consumers are OTHER repos (--repo is the test seam;
// default cwd). Root resolution is common-dir aware (PL-PO-002):
// the repo root is the git-common-dir's dirname; a consumer dir not
// under that root sits in a linked worktree — refuse (respect the
// branch, not the worktree), exit 0, write nothing. No git at all →
// green-fields: git init happens in the scaffold step, no first
// commit (decision 8). Any checkout of the harness itself (same
// common dir as REPO_ROOT) takes the harness-skip path (decision 2).

function gitCommonDirOf(cwd) {
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute',
    '--git-common-dir'], { cwd, encoding: 'utf8' });
  if (r.error) {
    return { err: `bee init: cannot run git in ${cwd}: ` +
      `${r.error.message}\n` };
  }
  if (r.status !== 0) {
    return { notRepo: true };
  }
  return { commonDir: r.stdout.trim() };
}

function consumerRepoRoot(repoFlag) {
  const dir = repoFlag ? path.resolve(repoFlag) : process.cwd();
  const consumer = gitCommonDirOf(dir);
  if (consumer.err) {
    return { dir, err: consumer.err };
  }
  if (consumer.notRepo) {
    return { dir, root: dir, greenFields: true };
  }
  const root = path.dirname(consumer.commonDir);
  const harness = gitCommonDirOf(REPO_ROOT);
  if (harness.err) {
    return { dir, root, err: harness.err };
  }
  if (!harness.notRepo && harness.commonDir === consumer.commonDir) {
    return { dir, root, harness: true };
  }
  if (dir !== root && !dir.startsWith(root + path.sep)) {
    return {
      dir, root,
      refuse: `bee init: running inside a worktree — return to the ` +
        `main worktree (${root}) and branch there, then re-run\n`,
    };
  }
  return { dir, root };
}

// Consumer-default config (decision 3: safe default L1; this repo's
// own L0 lives in .hivemind/config.toon, written by hand in task 7).
const CONSUMER_CONFIG_DEFAULT =
  '# bee config — automation level + keeper gates; ' +
  'level changes are keeper-only\n' +
  'level :: L1\n' +
  'gates :: SOUL/identity · irreversible acts · direction beyond ' +
  'the design · config-named items\n';

const CONSUMER_STATUS_SEED =
  '# Status — cross-role surface\n' +
  '\n' +
  'Open escalations, cross-role notes. Roles read at session start;\n' +
  'prefix your lines with a role tag.\n';

const HIVEMIND_CLASS_DIRS = ['phases', 'designs', 'plans', 'decisions',
  'logbook', 'memory', 'suggestions', 'sessions'];

// ---- managed AGENTS.md block (P6, task 3) ---------------------------
// Marker-fenced, scripted-only (marker-surgery seam law): bytes
// outside the fences are the project's own and are never rewritten.
// A fence without its proper pair fails loud — never a guess.

const MANAGED_START = '<!-- bee:managed:start -->';
const MANAGED_END = '<!-- bee:managed:end -->';
const MANAGED_BLOCK = [
  MANAGED_START,
  '<!-- BeeHarness managed section — regenerated by `bee init` ' +
    'and `bee update`; everything outside these fences is the ' +
    'project\'s own. -->',
  '- This project runs BeeHarness. Vocabulary: ' +
    '`bee glossary <term>` · `bee glossary` lists all.',
  '- Guidance: `bee guidance list` for topics, ' +
    '`bee guidance show <topic>` to read one.',
  '- Roles: `bee role list` to list them, `bee role show <name>` ' +
    'to read one — they live in the harness, not in this repo.',
  '- Updates: `bee update` applies the current harness tooling ' +
    'to this repo.',
  MANAGED_END,
].join('\n');

// Returns { code, out, err, wrote }: `out` is one report line (no
// trailing newline; `err` carries one). `check` reports the state
// without writing; `wrote` feeds the scaffold's next-step line.
// Fence detection is line-exact (trimmed equality): prose quoting
// a fence mid-line is prose, not a fence.
function ensureManagedBlock(repoRoot, check) {
  const agPath = path.join(repoRoot, 'AGENTS.md');
  let text;
  try {
    text = fs.readFileSync(agPath, 'utf8');
  } catch (e) {
    if (e.code !== 'ENOENT') {
      // Unexpected read failure (e.g. AGENTS.md is a directory) —
      // structured error per house convention, never a raw stack
      // (review r1 should-fix).
      return {
        code: 1, out: '', wrote: false,
        err: `bee init: cannot read ${agPath}: ${e.message}\n`,
      };
    }
    // No AGENTS.md: one-line header + blank line + the block.
    if (!check) {
      atomicWrite(agPath,
        `# AGENTS.md — ${path.basename(repoRoot)}\n\n` +
        MANAGED_BLOCK + '\n');
    }
    return {
      code: 0, wrote: !check, err: '',
      out: check ? 'managed block: would create AGENTS.md'
        : 'managed block: created AGENTS.md',
    };
  }

  const lines = text.split('\n');
  const starts = lines.filter((l) => l.trim() === MANAGED_START).length;
  const ends = lines.filter((l) => l.trim() === MANAGED_END).length;
  if (starts === 0 && ends === 0) {
    // Existing file, no fences: append blank line + the block.
    if (!check) {
      const base = text.endsWith('\n') || text === '' ? text : text + '\n';
      atomicWrite(agPath, base + '\n' + MANAGED_BLOCK + '\n');
    }
    return {
      code: 0, wrote: !check, err: '',
      out: check ? 'managed block: would append'
        : 'managed block: appended',
    };
  }

  // Anything but exactly one start before exactly one end is
  // corrupt — structured error, nothing written.
  const s = lines.findIndex((l) => l.trim() === MANAGED_START);
  const e = lines.findIndex((l) => l.trim() === MANAGED_END);
  if (!(starts === 1 && ends === 1 && s < e)) {
    const n = starts + ends;
    const found = n === 1 ? 'one fence' : `${n} fences`;
    return {
      code: 1, out: '', wrote: false,
      err: `bee init: corrupt managed block in ${agPath} — found ` +
        `${found}, expected a start/end pair; fix by hand\n`,
    };
  }

  // Fences present: replace ONLY the between-fences lines, and
  // only when they differ from canonical (idempotent regen).
  const inner = MANAGED_BLOCK.split('\n').slice(1, -1);
  if (lines.slice(s + 1, e).join('\n') === inner.join('\n')) {
    return { code: 0, wrote: false, err: '',
      out: 'managed block: current' };
  }
  if (!check) {
    atomicWrite(agPath,
      [...lines.slice(0, s + 1), ...inner, ...lines.slice(e)]
        .join('\n'));
  }
  return {
    code: 0, wrote: !check, err: '',
    out: check ? 'managed block: would update'
      : 'managed block: updated',
  };
}

// Check-and-do scaffold for the consumer repo. One line per item —
// exists:/scaffolded (write mode), exists:/would scaffold (--check,
// which writes nothing). The harness-repo skip replaces every
// per-item line (decision 2; registry + drift already ran above).
// Copy-free since P12 task 2: no central role files and no generic
// TEMPLATE.md copies land in the consumer — roles and templates
// resolve centrally (task 1); only THIS project's phase list is
// created, from the resolved phase template.
function scaffoldReport(consumer, check) {
  if (consumer.harness) {
    return { code: 0,
      out: 'bee init: harness repo — scaffolding + managed block ' +
        'skipped\n' +
        (check ? '' : 'bee init: next — bee init --check reports ' +
          'registration + drift\n'),
      err: '' };
  }
  // Resolve the phase-list source through task 1's shared template
  // resolution (central by default; the consumer's explicit
  // same-path override when configured). A missing source or a bad
  // consumer config fails loud before any item write, never
  // half-scaffolded.
  const phaseTpl = resolveTemplate('phases', consumer.root);
  if (phaseTpl.err) {
    return { code: 1, out: '', err: 'bee init: ' + phaseTpl.err };
  }
  if (!fs.existsSync(phaseTpl.path)) {
    return { code: 1, out: '',
      err: `bee init: phase template missing: ${phaseTpl.path}\n` };
  }

  const repoRoot = consumer.root;
  const lines = [];
  let touched = false;
  const step = (rel, present, write) => {
    if (present) {
      lines.push(`exists: ${rel}`);
      return;
    }
    if (check) {
      lines.push(`would scaffold ${rel}`);
      return;
    }
    write();
    touched = true;
    lines.push(`scaffolded ${rel}`);
  };

  // Green-fields: git init, no first commit (decision 8) — the
  // next-step line below suggests it.
  if (consumer.greenFields) {
    if (check) {
      lines.push(`bee init: would create git repository at ${repoRoot}`);
    } else {
      const r = spawnSync('git', ['init'],
        { cwd: repoRoot, encoding: 'utf8' });
      if (r.error) {
        return { code: 1, out: '',
          err: `bee init: cannot run git in ${repoRoot}: ` +
            `${r.error.message}\n` };
      }
      if (r.status !== 0) {
        return { code: 1, out: '',
          err: `bee init: git init failed in ${repoRoot}: ` +
            `${(r.stderr || '').trim()}\n` };
      }
      touched = true;
      lines.push(`bee init: created git repository at ${repoRoot}`);
    }
  }

  // 1. docs/ + docs/research/ (references-home): an existing docs/
  //    keeps its shape and gains research/; a missing one ships with
  //    a .gitkeep (an empty dir alone does not survive git).
  const docsDir = path.join(repoRoot, 'docs');
  if (fs.existsSync(docsDir)) {
    const research = path.join(docsDir, 'research');
    step('docs/research', fs.existsSync(research), () => {
      fs.mkdirSync(research, { recursive: true });
    });
  } else {
    step('docs', false, () => {
      fs.mkdirSync(docsDir, { recursive: true });
      atomicWrite(path.join(docsDir, '.gitkeep'), '');
    });
  }

  // 2. .hivemind class dirs.
  for (const d of HIVEMIND_CLASS_DIRS) {
    const dir = path.join(repoRoot, '.hivemind', d);
    step(`.hivemind/${d}`, fs.existsSync(dir), () => {
      fs.mkdirSync(dir, { recursive: true });
    });
  }

  // 3. Phase list for THIS project: the resolved phase template
  //    verbatim (central by default; the consumer's explicit
  //    override when configured). No generic TEMPLATE.md copies —
  //    templates resolve centrally (task 1).
  const project = path.basename(repoRoot);
  step(`.hivemind/phases/${project}.md`,
    fs.existsSync(path.join(repoRoot, '.hivemind', 'phases',
      `${project}.md`)),
    () => fs.copyFileSync(phaseTpl.path,
      path.join(repoRoot, '.hivemind', 'phases', `${project}.md`)));

  // 4–7. Born-at-init stores + surfaces. The store seeds use the
  // same canonical headers the CLI's own writers emit, so a seed
  // header is never replaced at the first add (review r1 J4).
  step('.hivemind/inbox.toon',
    fs.existsSync(path.join(repoRoot, '.hivemind', 'inbox.toon')),
    () => atomicWrite(path.join(repoRoot, '.hivemind', 'inbox.toon'),
      INBOX_HEADER + '\n'));
  step('.hivemind/glossary.toon',
    fs.existsSync(path.join(repoRoot, '.hivemind', 'glossary.toon')),
    () => atomicWrite(path.join(repoRoot, '.hivemind', 'glossary.toon'),
      TEMPLATE_GLOSSARY_SEED));
  step('.hivemind/status.md',
    fs.existsSync(path.join(repoRoot, '.hivemind', 'status.md')),
    () => atomicWrite(path.join(repoRoot, '.hivemind', 'status.md'),
      CONSUMER_STATUS_SEED));
  step('.hivemind/config.toon',
    fs.existsSync(path.join(repoRoot, '.hivemind', 'config.toon')),
    () => atomicWrite(path.join(repoRoot, '.hivemind', 'config.toon'),
      CONSUMER_CONFIG_DEFAULT));

  // 8. .gitignore carries the sessions line (create or append).
  const gitignore = path.join(repoRoot, '.gitignore');
  const SESSIONS_LINE = '.hivemind/sessions/';
  const hasSessionsLine = () => {
    try {
      return fs.readFileSync(gitignore, 'utf8').split('\n')
        .includes(SESSIONS_LINE);
    } catch (e) {
      if (e.code === 'ENOENT') return false;
      throw e;
    }
  };
  step('.gitignore', hasSessionsLine(), () => {
    if (fs.existsSync(gitignore)) {
      const text = fs.readFileSync(gitignore, 'utf8');
      fs.appendFileSync(gitignore,
        (text.endsWith('\n') || text === '' ? '' : '\n') +
        SESSIONS_LINE + '\n');
    } else {
      atomicWrite(gitignore, SESSIONS_LINE + '\n');
    }
  });

  // Managed block (task 3): init's final scaffold step — after
  // item 8, before the next-step line; the harness-skip path
  // above already returned, so the block never runs for the
  // harness repo. Corrupt fences fail loud (write nothing).
  const block = ensureManagedBlock(repoRoot, check);
  if (block.code === 1) {
    return {
      code: 1,
      out: lines.map((l) => l + '\n').join(''),
      err: block.err,
    };
  }
  lines.push(block.out);
  if (block.wrote) touched = true;

  if (touched) {
    lines.push('bee init: next — commit the scaffold ' +
      '(git add -A && git commit -m "bee init")');
  } else if (!check) {
    // AXI P9: every write-mode run ends with one next-step line —
    // the machine store registered even when nothing scaffolded.
    lines.push('bee init: next — bee init --check reports ' +
      'registration + drift');
  }
  return { code: 0, out: lines.map((l) => l + '\n').join(''), err: '' };
}

const INIT_USAGE = `bee init — register + scaffold a repo onto the harness

usage: bee init [--check] [--settings <path>] [--machine <dir>]
                [--repo <dir>]

  Registers the harness skills path in the pi settings, records
  the repo in the machine store (registry.toon) with the last
  harness version successfully applied (\`commit -\` = unapplied,
  awaiting bee update), and scaffolds what's missing: .hivemind/
  class dirs + this project's phase list + born-at-init stores,
  and the managed AGENTS.md block (pointer-only; bytes outside
  the fences are the project's own). No central role or template
  copies — roles and templates resolve from the harness at use.
  Idempotent; --check reports without writing. Refused inside a
  linked worktree — return to the main worktree.

flags:
  --check           never write; report registration, drift, scaffold
  --settings <path> pi settings file
                    (default ~/.pi/agent/settings.json)
  --machine <dir>   machine store dir (default ~/.bee)
  --repo <dir>      consumer repo (test seam; default cwd)
`;

function initUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + INIT_USAGE };
}

// ---- shared settings refresh (P12 task 2, D9) ----------------------
// The one read/prune/register path for the pi settings skills
// array — `bee init` runs it on every invocation, and `bee update`
// calls the same helper before consumer iteration. Returns
// { code, out, err, changed, fatal }: `changed` is true whenever
// the settings on disk do not already reflect the desired state
// — a write happened (write mode) or one is pending (--check);
// `fatal` marks an unusable settings store (unreadable, not an
// object, skills not an array) so callers stop before any other
// writes. Live/dead entry behavior, tilde rendering, parse
// failures, and init's check-mode exit semantics are preserved
// from the original cmdInit logic.
function refreshSkillsRegistration(settingsPath, check) {
  const skillsDir = path.join(REPO_ROOT, 'skills');
  let settings;
  try {
    settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') {
      settings = {};
    } else {
      return {
        code: 1, out: '', changed: false, fatal: true,
        err: `bee init: cannot parse ${settingsPath}: ${e.message}\n`,
      };
    }
  }
  if (typeof settings !== 'object' || settings === null ||
      Array.isArray(settings)) {
    return { code: 1, out: '', changed: false, fatal: true,
      err: `bee init: ${settingsPath} is not a settings object\n` };
  }
  if (settings.skills !== undefined && !Array.isArray(settings.skills)) {
    return { code: 1, out: '', changed: false, fatal: true,
      err: `bee init: 'skills' in ${settingsPath} is not an array\n` };
  }

  const entries = settings.skills ?? [];
  const target = path.resolve(skillsDir);
  // D6 self-healing prune: an entry whose resolved path no longer
  // exists drops on every run, in both the hit and miss paths.
  // --check names the dead entries without writing; write mode
  // rewrites settings without them. Informational only — the
  // prune never changes the exit code (drift-line semantics, D3).
  // Non-string entries have no resolved path — they pass through.
  const live = [];
  const dead = [];
  for (const e of entries) {
    if (typeof e === 'string' &&
        !fs.existsSync(path.resolve(expandTilde(e)))) {
      dead.push(e);
    } else {
      live.push(e);
    }
  }
  const pruneNote = dead.length === 0 ? '' : check
    ? `bee init: would prune: ${dead.join(', ')}\n`
    : `bee init: pruned ${dead.length} dead ` +
      `entry(ies): ${dead.join(', ')}\n`;

  const hit = live.find(
    (e) => typeof e === 'string' &&
      path.resolve(expandTilde(e)) === target);

  if (hit !== undefined) {
    if (dead.length > 0 && !check) {
      settings.skills = live;
      fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
      atomicWrite(settingsPath, JSON.stringify(settings, null, 2) + '\n');
    }
    return {
      code: 0,
      out: `bee init: already registered: ${hit} (${settingsPath})\n` +
        pruneNote,
      err: '', changed: dead.length > 0, fatal: false,
    };
  }
  if (check) {
    return {
      code: 1,
      out: pruneNote,
      err: `bee init: NOT registered (${tildeForm(skillsDir)}) ` +
        `— run without --check to add it (${settingsPath})\n`,
      changed: true, fatal: false,
    };
  }
  settings.skills = [...live, tildeForm(skillsDir)];
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  atomicWrite(settingsPath, JSON.stringify(settings, null, 2) + '\n');
  return {
    code: 0,
    out: `bee init: registered ${tildeForm(skillsDir)} in ` +
      `${settingsPath}\n` + pruneNote,
    err: '', changed: true, fatal: false,
  };
}

function cmdInit(rest) {
  if (rest[0] === 'help') {
    return { code: 0, out: INIT_USAGE, err: '' };
  }
  const f = flags(rest, {
    check: { type: 'boolean' },
    settings: { type: 'string' },
    machine: { type: 'string' },
    repo: { type: 'string' },
  });
  if (f.error) {
    return initUsageErr(f.error);
  }
  // Consumer repo resolution precedes every writing step: a linked
  // worktree refuses (exit 0, nothing written — PL-PO-002).
  const consumer = consumerRepoRoot(f.values.repo);
  if (consumer.err) {
    return { code: 1, out: '', err: consumer.err };
  }
  if (consumer.refuse) {
    return { code: 0, out: consumer.refuse, err: '' };
  }
  const settingsPath = f.values.settings
    ? path.resolve(f.values.settings)
    : path.join(os.homedir(), '.pi', 'agent', 'settings.json');

  // Shared settings refresh (P12 task 2, D9): the read/prune/
  // register path init and update both call. A fatal settings
  // error stops init before the machine store or scaffold — no
  // writes past a broken store.
  const reg = refreshSkillsRegistration(settingsPath,
    !!f.values.check);
  if (reg.fatal) {
    return { code: reg.code, out: reg.out, err: reg.err };
  }

  // Machine store runs after the skills step in both modes; drift
  // never changes the exit code (D3).
  const machine = machineStoreReport(f.values.machine,
    !!f.values.check, consumer);

  // Scaffold (or the harness-repo skip) runs last in both modes;
  // --check reports without writing. The managed block is the
  // final scaffold item.
  const scaffold = scaffoldReport(consumer, !!f.values.check);
  return {
    code: [reg, machine, scaffold].some((r) => r.code === 1) ? 1 : 0,
    out: reg.out + machine.out + scaffold.out,
    err: reg.err + machine.err + scaffold.err,
  };
}

// ---- update (P12 task 3 — stage A + strict check; task 4 ----
// adds the consumer classification/migration engine) ----------
// Two stages. Stage A fast-forwards the harness repo itself; on
// success the UPDATED bin/bee.js is re-executed exactly once (a
// private one-shot environment guard) as stage B, which applies
// the harness tooling to the registered consumers: read-only
// classification per consumer, then — write mode only — the safe
// migrations (legacy central-copy removal and the managed-block
// refresh), with no consumer commits or pushes. Settings refresh,
// applied-commit advance, and the final summaries are the
// orchestration task's. The harness resolves from REPO_ROOT,
// never process.cwd(): only the checkout holding this very
// bin/bee.js is updated, and only from its main worktree on
// branch main with a configured upstream and a clean tree
// (untracked files included — untracked counts as dirty). Linked
// worktrees and detached HEAD refuse BEFORE any settings,
// registry, consumer, or ref write. `--check` is strictly
// read-only: every inspection git call runs with
// GIT_OPTIONAL_LOCKS=0 and `git status` takes --no-optional-locks
// so even the index stat-cache refresh cannot write; the upstream
// is compared through read-only `git ls-remote` (D12 — never
// fetch). Pending updates alone never fail; known-unsafe or
// unresolvable states do.

// One-shot re-exec guard: stage A sets this ONLY in the spawned
// stage-B child's environment, never in its own; the child sees
// it, consumes it (deletes it from its env so nothing downstream
// can inherit it), and runs stage B directly. Stage A never runs
// from the guarded path, so pulls never recurse. Private to the
// update machinery — never a documented user surface.
const BEE_UPDATE_STAGE_B_ENV = 'BEE_UPDATE_STAGE_B';

// Build marker riding stage B's line: an outside observer can
// tell which harness build executed stage B (acceptance fixtures
// bump it in their own copies to prove updated-code runs).
const UPDATE_STAGE_B_MARKER = 'stage-b-1';

const UPDATE_DEFERRED_LINE =
  'bee update: post-pull plan: deferred — knowable only after a ' +
  'real pull (--check never fetches)\n';

const UPDATE_USAGE = `bee update — pull the harness, then re-apply its tooling

usage: bee update [--check] [--repo <path>]
                [--settings <path>] [--machine <dir>]

  Two stages. Stage A updates the harness repo itself: guards
  (main checkout of branch main, configured upstream, clean
  worktree including untracked files — linked worktrees and
  detached HEAD refuse before any write), then a single
  'git pull --ff-only'. A failed pull stops before stage B. On
  success the updated bin/bee.js is re-executed once (a one-shot
  guarded child) as stage B, which applies the harness tooling
  to the registered consumer repos: settings refresh, consumer
  migration, applied-commit advance. No consumer commits or
  pushes, ever.

  --check           strictly read-only: no writes to files,
                   index, settings, registry, consumers, or git
                   refs; inspection runs with opportunistic git
                   locks disabled, and HEAD is compared with the
                   upstream through read-only 'git ls-remote' —
                   never fetch. Reports equal · ahead (unpushed
                   count) · behind (would-pull, plan deferred) ·
                   diverged (refused, ff-only preview) · unknown
                   ancestry (deferred). Consumer rows and exit
                   status come from the inspection: current and
                   would-update succeed; review-required,
                   blocked-dirty, missing, and failed exit nonzero.
  --repo <path>     one registered repo (default: every
                   machine-registry entry). The path resolves to
                   its main worktree; linked-worktree selections
                   are refused and an unregistered path is a
                   structured error — never an empty success.
  --settings <path> pi settings file
                    (default ~/.pi/agent/settings.json)
  --machine <dir>   machine store dir (default ~/.bee)

  Exit status: write mode succeeds only when every selected
  entry is current or updated; check mode succeeds for current
  and would-update. The summary counts every selected repo and
  one next-step line names the blockers or the --check
  re-verify. Nothing ever claims running agents reloaded the
  new tooling — they load it at their own next start.`;

function updateUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: `bee update: ${msg}\n\n` + UPDATE_USAGE };
}

// Read-only git in the harness repo: opportunistic locks are off
// so inspection cannot so much as refresh the index stat-cache.
function harnessGit(args) {
  return spawnSync('git', args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
}

// Stage-A guards, shared by both modes (they never write):
// toplevel must equal REPO_ROOT, the checkout must be the MAIN
// worktree (linked worktrees refuse), HEAD must be branch main
// (detached HEAD refuses) with a configured upstream, and the
// tree must be clean including untracked files. Every refusal is
// a structured error landing before any settings, registry,
// consumer, or ref write.
function updateHarnessGuards() {
  const top = harnessGit(['rev-parse', '--show-toplevel']);
  if (top.status !== 0) {
    return { err: `bee update: ${REPO_ROOT} is not a git repository — ` +
      'cannot update\n' };
  }
  if (top.stdout.trim() !== REPO_ROOT) {
    return { err: 'bee update: harness root mismatch — bin/bee.js ' +
      `resolves to ${REPO_ROOT} but sits inside git toplevel ` +
      `${top.stdout.trim()}; bee update runs only on the harness's ` +
      'own checkout\n' };
  }
  const gitDir = harnessGit(['rev-parse', '--path-format=absolute',
    '--git-dir']);
  const commonDir = harnessGit(['rev-parse', '--path-format=absolute',
    '--git-common-dir']);
  if (gitDir.status !== 0 || commonDir.status !== 0) {
    return { err: 'bee update: cannot resolve the git dirs of ' +
      `${REPO_ROOT}: ${firstOutputLine(gitDir.status !== 0 ? gitDir : commonDir)}\n` };
  }
  if (gitDir.stdout.trim() !== commonDir.stdout.trim()) {
    return { err: 'bee update: linked worktree — run bee update from ' +
      `the main checkout (${path.dirname(commonDir.stdout.trim())})\n` };
  }
  const branchR = harnessGit(['symbolic-ref', '--quiet', '--short',
    'HEAD']);
  if (branchR.status !== 0) {
    return { err: 'bee update: detached HEAD — check out main first ' +
      '(git switch main), then re-run\n' };
  }
  const branch = branchR.stdout.trim();
  if (branch !== 'main') {
    return { err: `bee update: current branch is '${branch}' — bee ` +
      'update runs only on main (git switch main), then re-run\n' };
  }
  const remote = harnessGit(['config', '--get', 'branch.main.remote']);
  const merge = harnessGit(['config', '--get', 'branch.main.merge']);
  if (remote.status !== 0 || remote.stdout.trim() === '' ||
      merge.status !== 0 || merge.stdout.trim() === '') {
    return { err: "bee update: no upstream configured for branch " +
      "'main' — set one (git push -u <remote> main), then re-run\n" };
  }
  const upstream = {
    remote: remote.stdout.trim(),
    mergeRef: merge.stdout.trim(),
    name: `${remote.stdout.trim()}/${merge.stdout.trim()
      .replace(/^refs\/heads\//, '')}`,
  };
  const statusR = harnessGit(['--no-optional-locks', 'status',
    '--porcelain', '--untracked-files=all']);
  if (statusR.status !== 0) {
    return { err: 'bee update: cannot inspect the worktree of ' +
      `${REPO_ROOT}: ${firstOutputLine(statusR)}\n` };
  }
  const dirty = statusR.stdout.split('\n').filter((l) => l !== '');
  if (dirty.length > 0) {
    const shown = dirty.slice(0, 3).map((l) => '  ' + l).join('\n');
    const more = dirty.length > 3
      ? `\n  … and ${dirty.length - 3} more` : '';
    return { err: `bee update: worktree not clean (${dirty.length} ` +
      'changed/untracked path(s), untracked included) — commit or ' +
      `stash, then re-run\n${shown}${more}\n` };
  }
  const headR = harnessGit(['rev-parse', 'HEAD']);
  if (headR.status !== 0) {
    return { err: `bee update: cannot read HEAD in ${REPO_ROOT}: ` +
      `${firstOutputLine(headR)}\n` };
  }
  return { head: headR.stdout.trim(), upstream };
}

// Read-only upstream query (D12: never fetch). Returns the remote
// tip sha, or a structured error naming the upstream and the
// failed read-only query.
function updateRemoteTip(upstream) {
  const r = harnessGit(['ls-remote', upstream.remote, upstream.mergeRef]);
  if (r.status !== 0) {
    return { err: `bee update: cannot query upstream ${upstream.name} — ` +
      `read-only 'git ls-remote ${upstream.remote} ` +
      `${upstream.mergeRef}' failed: ${firstOutputLine(r)}\n` };
  }
  const line = r.stdout.split('\n')
    .find((l) => l.endsWith('\t' + upstream.mergeRef));
  if (line === undefined) {
    return { err: `bee update: upstream ${upstream.name} is gone — ` +
      `${upstream.mergeRef} no longer exists on ${upstream.remote}\n` };
  }
  return { sha: line.split('\t')[0] };
}

// HEAD vs remote tip. Ancestry needs the remote sha to exist
// LOCALLY (check never fetches — D12): an unavailable sha is
// 'unknown', never a guess.
function updateClassify(head, remoteSha) {
  if (remoteSha === head) return { rel: 'equal' };
  if (harnessGit(['cat-file', '-e', `${remoteSha}^{commit}`]).status !== 0) {
    return { rel: 'unknown' };
  }
  if (harnessGit(['merge-base', '--is-ancestor', remoteSha, head])
      .status === 0) {
    const count = harnessGit(['rev-list', '--count',
      `${remoteSha}..${head}`]);
    return { rel: 'ahead',
      unpushed: count.status === 0 ? Number(count.stdout.trim()) : 0 };
  }
  if (harnessGit(['merge-base', '--is-ancestor', head, remoteSha])
      .status === 0) {
    return { rel: 'behind' };
  }
  return { rel: 'diverged' };
}

// `--check`: read-only classification of the upstream
// relationship. Pending updates alone never fail (equal, ahead,
// behind, unknown all defer their exit to the consumer rows —
// or exit 0 for unknown, where nothing is knowable); known-unsafe
// or unresolvable states do (diverged, unreachable remote — plus
// every guard refusal, which ran before this). Equal and ahead
// can classify consumers exactly with the CURRENT code (task 4);
// behind (task 5) prints the would-pull + deferred wording and
// then ALSO defers its exit to the consumer rows — pre-pull
// classifications under the current code, blockers included:
// a review-required or missing consumer fails regardless of the
// pull. Unknown keeps the deferred plan only: no local sha, no
// ancestry, nothing safe to conclude (D15).
function updateCheckMode(head, upstream, machineFlag, repoFlag,
  settingsFlag) {
  let out = 'bee update: --check — read-only inspection ' +
    '(git ls-remote, never fetch)\n' +
    `bee update: harness ${REPO_ROOT} · branch main · upstream ` +
    `${upstream.name} · head ${shortSha(head)}\n`;
  const tip = updateRemoteTip(upstream);
  if (tip.err) return { code: 1, out, err: tip.err };
  const cls = updateClassify(head, tip.sha);
  if (cls.rel === 'diverged') {
    return {
      code: 1, out,
      err: `bee update: refusing — local main and ${upstream.name} ` +
        `diverged (head ${shortSha(head)} · upstream ${shortSha(tip.sha)})\n` +
        `bee update: ff-only preview: 'git pull --ff-only' would not ` +
        `fast-forward — reconcile main with ${upstream.name} by hand ` +
        '(rebase or merge), then re-run\n',
    };
  }
  if (cls.rel === 'equal') {
    out += `bee update: equal — head ${shortSha(head)} == ` +
      `${upstream.name} (harness current)\n`;
  } else if (cls.rel === 'ahead') {
    out += `bee update: ahead — head ${shortSha(head)} is ` +
      `${cls.unpushed} unpushed commit(s) beyond ${upstream.name}\n`;
  } else if (cls.rel === 'behind') {
    out += `bee update: behind — would-pull (fast-forward ` +
      `${shortSha(head)} → ${shortSha(tip.sha)} from ${upstream.name})\n` +
      UPDATE_DEFERRED_LINE;
  } else {
    out += `bee update: unknown ancestry — remote tip ` +
      `${shortSha(tip.sha)} is not present locally, so it cannot be ` +
      `compared with head ${shortSha(head)}\n` + UPDATE_DEFERRED_LINE;
    return { code: 0, out, err: '' };
  }
  // Equal or ahead: the current CLI IS the post-pull CLI, so the
  // consumer classifications are exact — read-only, never writes.
  // Behind: the rows are the current code's pre-pull read — the
  // exit defers to them either way (task 5's exit table).
  const rows = updateConsumers(head, machineFlag, repoFlag,
    settingsFlag, 'check');
  const how = cls.rel === 'behind' ? 'pre-pull (current code)'
    : 'exact';
  out += `bee update: consumer inspection: ${how} — ${rows.count} ` +
    `consumer(s) at head ${shortSha(head)}\n` + rows.out;
  return { code: rows.code, out, err: rows.err };
}

// ---- consumer classification + migration (P12 task 4) ----------
// The engine both surfaces share: classify first (read-only),
// then — write mode only — apply the safe changes. Classification
// happens before any write so --check and write mode cannot
// diverge: check reports `would-update` for exactly the changes
// write mode would apply. One final classification per inspected
// consumer, per report row: `current`, `updated`, `would-update`,
// `review-required`, `blocked-dirty`, `missing`, `failed` — with
// repo path, applied and central commits, and affected paths for
// review/failure.

// Read-only git in a CONSUMER repo: opportunistic locks off so
// inspection cannot so much as refresh the consumer's index.
function consumerGit(repoRoot, args) {
  return spawnSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
}

// Consumer dirtiness (task 4 contract): ANY output from
// `git --no-optional-locks status --porcelain
// --untracked-files=all` — untracked-only counts as dirty.
// Returns { dirty, lines } or { err }.
function consumerDirtyState(repoRoot) {
  const r = consumerGit(repoRoot, ['--no-optional-locks', 'status',
    '--porcelain', '--untracked-files=all']);
  if (r.error) {
    return { err: `bee update: cannot run git in ${repoRoot}: ` +
      `${r.error.message}\n` };
  }
  if (r.status !== 0) {
    return { err: `bee update: cannot inspect the worktree of ` +
      `${repoRoot}: ${firstOutputLine(r)}\n` };
  }
  const lines = r.stdout.split('\n').filter((l) => l !== '');
  return { dirty: lines.length > 0, lines };
}

// Content matcher for one legacy candidate — D3 as amended by D11
// (current OR historical central-content equality suffices for
// removal; no consumer-provenance condition) and D16 (blob-hash
// comparison; commits where the path is absent are skipped, never
// a mismatch; NO `--follow` — pre-rename copies review in P12;
// shallow central history is named as the review cause rather
// than calling the copy unmatched):
//   1. `git hash-object --no-filters <consumer-file>` vs the
//      current central blob (`HEAD:<central-relative-path>`);
//   2. unequal → walk `git log --full-history --format=%H main
//      -- <central-relative-path>` and compare each commit's
//      `git rev-parse <sha>:<path>` blob;
//   3. equality anywhere = safe removal; no match = review, with
//      the cause distinguishing shallow history from unmatched.
function matchCentralContent(repoRoot, consumerFile, centralRel) {
  const h = consumerGit(repoRoot,
    ['hash-object', '--no-filters', consumerFile]);
  if (h.error || h.status !== 0) {
    return { err: `bee update: cannot hash ${consumerFile}: ` +
      `${h.error ? h.error.message : firstOutputLine(h)}\n` };
  }
  const blob = h.stdout.trim();
  const cur = harnessGit(['rev-parse', `HEAD:${centralRel}`]);
  if (cur.status === 0 && cur.stdout.trim() === blob) {
    return { match: 'current' };
  }
  const log = harnessGit(['log', '--full-history', '--format=%H',
    'main', '--', centralRel]);
  if (log.status !== 0) {
    return { err: `bee update: cannot read central history for ` +
      `${centralRel} in ${REPO_ROOT}: ${firstOutputLine(log)}\n` };
  }
  for (const line of log.stdout.split('\n')) {
    const sha = line.trim();
    if (sha === '') continue;
    // A deleting commit shows in --full-history with the path
    // absent from its tree — rev-parse fails and the commit is
    // skipped, never treated as a mismatch.
    const b = harnessGit(['rev-parse', `${sha}:${centralRel}`]);
    if (b.status !== 0) continue;
    if (b.stdout.trim() === blob) {
      return { match: 'historical', at: sha };
    }
  }
  const shallow = harnessGit(['rev-parse', '--is-shallow-repository']);
  if (shallow.status === 0 && shallow.stdout.trim() === 'true') {
    return { match: null, cause: 'shallow central history' };
  }
  return { match: null, cause: 'no central content match' };
}

// Managed-block state for update, from task 2's shared renderer.
// Only an EXISTING AGENTS.md is refreshed — bee init owns creating
// the file, and update never initializes missing project state.
// Corrupt fences surface the renderer's existing fix-by-hand
// error: the consumer classifies `failed` and nothing is written.
function managedBlockClass(repoRoot) {
  const agPath = path.join(repoRoot, 'AGENTS.md');
  if (!fs.existsSync(agPath)) return { state: 'absent' };
  const r = ensureManagedBlock(repoRoot, true);
  if (r.code === 1) return { err: r.err };
  if (r.out === 'managed block: current') return { state: 'current' };
  if (r.out === 'managed block: would append') {
    return { state: 'would-append' };
  }
  if (r.out === 'managed block: would update') {
    return { state: 'would-update' };
  }
  return { err: `bee update: unexpected managed-block report for ` +
    `${agPath}: ${r.out}\n` };
}

// The ordered migration registry. Each entry declares the version
// that introduced it, an applicability detector that inspects
// ACTUAL FILES (never the old applied commit — pre-change pins
// are unreliable), a read-only classifier, and an idempotent
// applier. Central-only edits (the executable, skills, central
// role content) stay migration-free: consumers reference them in
// place. Future migrations for local tooling or store formats
// append here, in order.
const MIGRATIONS = [
  {
    id: 'legacy-central-copies',
    version: 'P12',
    applies(repoRoot) {
      const legacy = legacyCentralCopyPaths(repoRoot);
      if (legacy.err) return { err: legacy.err };
      return { applies: legacy.paths.length > 0 };
    },
    // Every non-overridden candidate: current or historical
    // central content → removal; anything else → review (the file
    // stays byte-untouched, the keeper chooses remove vs override).
    classify(repoRoot) {
      const legacy = legacyCentralCopyPaths(repoRoot);
      if (legacy.err) return { err: legacy.err };
      const removals = [];
      const review = [];
      for (const file of legacy.paths) {
        const rel = path.relative(repoRoot, file);
        const m = matchCentralContent(repoRoot, file, rel);
        if (m.err) return { err: m.err };
        if (m.match) {
          removals.push({ rel, match: m.match, at: m.at });
        } else {
          review.push({ rel, cause: m.cause });
        }
      }
      return { removals, review };
    },
    apply(repoRoot, cls) {
      const wrote = [];
      for (const r of cls.removals) {
        try {
          fs.rmSync(path.join(repoRoot, r.rel));
        } catch (e) {
          return { wrote, err: `bee update: cannot remove ` +
            `${path.join(repoRoot, r.rel)}: ${e.message}\n` };
        }
        wrote.push(r.rel);
      }
      return { wrote };
    },
  },
  {
    id: 'managed-block-refresh',
    version: 'P12',
    applies(repoRoot) {
      return { applies: fs.existsSync(path.join(repoRoot, 'AGENTS.md')) };
    },
    classify(repoRoot) {
      const c = managedBlockClass(repoRoot);
      if (c.err) return { err: c.err };
      return { block: c.state };
    },
    apply(repoRoot, cls) {
      if (cls.block !== 'would-append' && cls.block !== 'would-update') {
        return { wrote: [] };
      }
      // Defense-in-depth: this entry only ever classifies an
      // EXISTING AGENTS.md; re-check so a mid-run disappearance
      // can never turn a refresh into a creation.
      if (!fs.existsSync(path.join(repoRoot, 'AGENTS.md'))) {
        return { wrote: [] };
      }
      const r = ensureManagedBlock(repoRoot, false);
      if (r.code === 1) return { wrote: [], err: r.err };
      return { wrote: ['AGENTS.md'], blockOut: r.out };
    },
  },
];

// Inspect ONE consumer, read-only: every applicable migration's
// classifier, the consumer's dirtiness, and the report-only facts
// (explicit overrides and project-specific roles — byte-untouched
// either way, named in the report). Missing .hivemind state is
// never initialized: an absent config simply has no overrides.
function inspectConsumer(repoRoot) {
  if (!fs.existsSync(repoRoot)) {
    return { repo: repoRoot, missing: true };
  }
  const migrations = [];
  for (const m of MIGRATIONS) {
    const a = m.applies(repoRoot);
    if (a.err) return { repo: repoRoot, err: a.err };
    if (!a.applies) continue;
    const c = m.classify(repoRoot);
    if (c.err) return { repo: repoRoot, err: c.err };
    migrations.push({ id: m.id, version: m.version, ...c });
  }
  const dirty = consumerDirtyState(repoRoot);
  if (dirty.err) return { repo: repoRoot, err: dirty.err };
  const cfg = readConsumerOverrides(repoRoot);
  if (cfg.err) return { repo: repoRoot, err: cfg.err };
  const central = centralRoleNames();
  const overrides = cfg.roleOverrides.map((name) => `roles/${name}.md`);
  for (const kind of cfg.templateOverrides) {
    overrides.push(templateRel(kind));
  }
  const projectRoles = consumerRoleNames(repoRoot)
    .filter((n) => !central.includes(n))
    .map((n) => `roles/${n}.md`);
  return { repo: repoRoot, migrations, dirty: dirty.dirty,
    dirtyCount: dirty.lines.length, overrides, projectRoles };
}

function consumerMigration(insp, id) {
  return insp.migrations === undefined
    ? undefined : insp.migrations.find((m) => m.id === id);
}

// Pending = safe removals or a managed-block refresh waiting.
function consumerPending(insp) {
  const legacy = consumerMigration(insp, 'legacy-central-copies');
  const block = consumerMigration(insp, 'managed-block-refresh');
  return (legacy !== undefined && legacy.removals.length > 0) ||
    (block !== undefined && (block.block === 'would-append' ||
      block.block === 'would-update'));
}

// Exactly ONE final classification per inspected consumer.
// Precedence: missing > failed > review-required > blocked-dirty >
// pending > current — the review choice blocks the consumer's
// completion regardless of its transient dirt (dirt still reports
// as a detail line); 'pending' resolves by mode: would-update in
// --check, updated after a successful write-mode application.
function consumerClassification(insp) {
  if (insp.missing) return 'missing';
  if (insp.err) return 'failed';
  const legacy = consumerMigration(insp, 'legacy-central-copies');
  if (legacy !== undefined && legacy.review.length > 0) {
    return 'review-required';
  }
  if (insp.dirty && consumerPending(insp)) return 'blocked-dirty';
  return consumerPending(insp) ? 'pending' : 'current';
}

// Apply a consumer's safe changes in registry order (idempotent).
// Runs when the consumer is inspectable and not blocked-dirty —
// including review-required consumers: their SAFE removals and
// block refresh still apply (the review choice concerns only the
// unmatched files, which stay byte-untouched); classification and
// the applied-commit advance stay with the review outcome.
function migrateConsumer(repoRoot, insp) {
  const wrote = [];
  let blockOut = null;
  for (const m of MIGRATIONS) {
    const cls = consumerMigration(insp, m.id);
    if (cls === undefined) continue;
    const r = m.apply(repoRoot, cls);
    wrote.push(...r.wrote);
    if (r.blockOut !== undefined) blockOut = r.blockOut;
    if (r.err) return { wrote, blockOut, err: r.err };
  }
  return { wrote, blockOut };
}

function firstLineOf(text) {
  const l = text.split('\n').find((s) => s.trim() !== '');
  return l === undefined ? '' : l.trim();
}

// The per-consumer report block: one row line (repo ·
// classification · applied · central) plus indented detail lines —
// removals (removed in write mode, would remove otherwise),
// review paths with cause and choice, the managed-block refresh,
// explicit overrides, project roles, the failure error, and
// dirtiness. `applied` is the write-mode migrateConsumer result
// (null in check mode or when nothing ran).
function consumerReport(entry, insp, cls, mode, applied, head) {
  const headShort = head !== null && head !== undefined
    ? shortSha(head) : 'unknown';
  const appliedShort = entry.commit === '-'
    ? '-' : shortSha(entry.commit);
  const lines = [`${entry.repo} — ${cls} · applied ${appliedShort} · ` +
    `central ${headShort}`];
  const detail = (text) => lines.push('  ' + text);
  if (insp.missing) {
    detail('registered path absent — entry retained, never ' +
      'auto-unregistered');
    return lines;
  }
  // The inspection itself failed (unreadable config, corrupt
  // fences, git error): the failure is the fact — its error names
  // the affected path; nothing else was inspected.
  if (insp.err) {
    detail('error: ' + firstLineOf(insp.err));
    return lines;
  }
  const legacy = consumerMigration(insp, 'legacy-central-copies');
  const block = consumerMigration(insp, 'managed-block-refresh');
  const wroteSet = new Set(applied === null ? [] : applied.wrote);
  if (legacy !== undefined) {
    for (const r of legacy.removals) {
      const why = r.match === 'current'
        ? 'central content match: current'
        : `central content match: historical ${shortSha(r.at)}`;
      const done = mode === 'write' && wroteSet.has(r.rel);
      detail(`${done ? 'removed' : 'would remove'} ${r.rel} (${why})`);
    }
    for (const r of legacy.review) {
      detail(`review ${r.rel} — ${r.cause} · remove it or record an ` +
        'explicit override');
    }
  }
  if (block !== undefined && (block.block === 'would-append' ||
      block.block === 'would-update')) {
    if (mode === 'write' && wroteSet.has('AGENTS.md') &&
        applied.blockOut !== null) {
      detail(applied.blockOut);
    } else {
      detail(`managed block: would ` +
        `${block.block.slice('would-'.length)}`);
    }
  }
  for (const rel of insp.overrides) {
    detail(`override ${rel} — explicit config, untouched`);
  }
  for (const rel of insp.projectRoles) {
    detail(`project role ${rel} — project-specific, untouched`);
  }
  if (insp.dirty) {
    detail(`worktree dirty (${insp.dirtyCount} path(s), ` +
      'untracked included)');
  }
  // A write-mode application failure: partial writes are listed
  // above as 'removed'; the error itself goes here and to stderr.
  if (applied !== null && applied.err) {
    detail('error: ' + firstLineOf(applied.err));
  }
  return lines;
}

// The harness's own registry entry is never a consumer: its
// "central copies" ARE the central files, and migrating them
// would delete the harness's own tooling. The exact-string match
// is the fast path; the git-common-dir comparison (the
// consumerRepoRoot convention) catches differently-spelled or
// symlinked entries — and linked worktrees — that still resolve
// to this very repository (review r1 fix: never trust spelling
// alone with the self-migration branch).
function updateHarnessCommonDir() {
  const h = gitCommonDirOf(REPO_ROOT);
  return h.commonDir !== undefined ? h.commonDir : null;
}

function updateIsHarnessEntry(repo, harnessCommon) {
  if (repo === REPO_ROOT) return true;
  if (harnessCommon === null) return false;
  const c = gitCommonDirOf(repo);
  return c.commonDir !== undefined && c.commonDir === harnessCommon;
}

// `--repo` selection (P12 task 5): resolve the named path to its
// MAIN worktree root, reject a linked-worktree selection with the
// main path named, and require an exact registry entry. Read-only
// — a rejection never touches any repo, setting, or entry. A path
// that is not a git repo falls back to itself (the exact-entry
// requirement still applies); a path inside a repo resolves to
// that repo's root, matching how registration keys entries.
function updateResolveRepoSelection(repoFlag) {
  const dir = path.resolve(repoFlag);
  const run = (args) => spawnSync('git', args,
    { cwd: dir, encoding: 'utf8' });
  const gd = run(['rev-parse', '--path-format=absolute', '--git-dir']);
  const cd = run(['rev-parse', '--path-format=absolute',
    '--git-common-dir']);
  if (gd.error || cd.error) {
    const e = gd.error || cd.error;
    return { err: `bee update: --repo ${repoFlag}: cannot run git in ` +
      `${dir}: ${e.message}\n` };
  }
  if (gd.status !== 0 || cd.status !== 0) {
    return { root: dir };
  }
  const commonDir = cd.stdout.trim();
  const root = path.dirname(commonDir);
  // git-dir ≠ common-dir: a linked worktree checkout. The
  // outside-the-main-root path test catches worktrees the
  // git-dir compare misses (paths inside the main root that are
  // still separate checkouts).
  if (gd.stdout.trim() !== commonDir ||
      (dir !== root && !dir.startsWith(root + path.sep))) {
    return {
      refuse: `bee update: --repo ${repoFlag}: linked worktree — select ` +
        `the main checkout (${root}) instead\n`,
    };
  }
  return { root };
}

// Re-prefix the shared settings helper's report lines (their
// wording is init-pinned) onto the update surface, one line each.
function updateSettingsLines(text) {
  return text.split('\n')
    .filter((l) => l !== '')
    .map((l) => `bee update: ${l.replace(/^bee init: /, '')}\n`)
    .join('');
}

// Drive the full stage-B orchestration (P12 task 5): settings
// refresh FIRST (task 2's shared helper — write mode registers,
// check mode reports read-only, a fatal broken store stops
// everything), then the harness registry entry's own
// classification — current when its applied commit is already
// HEAD, updated after write mode advances it; NEVER consumer
// migration or a managed block (the task-4 skip stands, only the
// reported state is new) — then the consumer loop (task 4's
// engine) with the per-repo applied-commit advance on success
// only, then a counts-first summary and one next-step line.
// Exit table: write succeeds only when every selected entry is
// current or updated; check succeeds for current and
// would-update; review-required, blocked-dirty, missing, and
// failed are blockers nonzero in BOTH modes. Registry mutations
// go through the fresh-read helper — never an all-run snapshot —
// and a missing path is never unregistered. Nothing here commits
// or pushes a consumer, and no line ever claims a running agent
// reloaded anything.
function updateConsumers(head, machineFlag, repoFlag, settingsFlag,
  mode) {
  const dir = machineDirOf(machineFlag);
  let entries;
  try {
    entries = readMachineRegistry(dir);
  } catch (e) {
    return { code: 1, count: 0, out: '',
      err: `bee update: cannot read ${machineRegistryPath(dir)}: ` +
        `${e.message}\n` };
  }
  // Selection first (read-only): a rejected --repo never reaches
  // the settings refresh or any consumer — nothing is touched.
  let selected = entries;
  if (repoFlag !== undefined) {
    const sel = updateResolveRepoSelection(repoFlag);
    if (sel.err) return { code: 1, count: 0, out: '', err: sel.err };
    if (sel.refuse) return { code: 1, count: 0, out: '', err: sel.refuse };
    selected = entries.filter((e) => e.repo === sel.root);
    if (selected.length === 0) {
      return { code: 1, count: 0, out: '',
        err: `bee update: --repo ${repoFlag}: no machine-registry ` +
          `entry for ${sel.root} in ${machineRegistryPath(dir)}\n` };
    }
  }
  // Settings refresh BEFORE consumer iteration. Fatal (broken
  // store) stops everything — no writes past it. Check mode
  // reports read-only: its non-fatal NOT-registered note lands on
  // stderr without driving the consumer-driven exit status.
  const settingsPath = settingsFlag
    ? path.resolve(settingsFlag)
    : path.join(os.homedir(), '.pi', 'agent', 'settings.json');
  const reg = refreshSkillsRegistration(settingsPath, mode === 'check');
  if (reg.fatal) {
    return { code: 1, count: 0, out: '', err: updateSettingsLines(reg.err) };
  }
  let out = updateSettingsLines(reg.out);
  let err = updateSettingsLines(reg.err);
  if (selected.length === 0) {
    out += 'bee update: 0 registered repos · nothing to update\n';
    return { code: 0, count: 0, out, err };
  }
  // The harness repo is a registry entry but NOT a consumer: no
  // migration, no managed block — only its own classification
  // and (write mode) its applied-commit advance.
  const harnessCommon = updateHarnessCommonDir();
  const consumers = selected.filter(
    (e) => !updateIsHarnessEntry(e.repo, harnessCommon));
  const harnessEntries = selected.filter(
    (e) => updateIsHarnessEntry(e.repo, harnessCommon));
  const counts = new Map();
  const tally = (cls) => counts.set(cls, (counts.get(cls) ?? 0) + 1);
  const advanceEntry = (entry) => {
    try {
      updateMachineRegistryEntry(dir, entry.repo, head,
        new Date().toISOString());
      return null;
    } catch (e) {
      return `bee update: cannot update the registry entry for ` +
        `${entry.repo} in ${machineRegistryPath(dir)}: ${e.message}\n`;
    }
  };
  for (const entry of harnessEntries) {
    const appliedShort = entry.commit === '-'
      ? '-' : shortSha(entry.commit);
    let cls;
    if (entry.commit === head) {
      cls = 'current';
    } else if (mode === 'write') {
      cls = 'updated';
      const advErr = advanceEntry(entry);
      if (advErr !== null) {
        cls = 'failed';
        err += advErr;
      }
    } else {
      cls = 'would-update';
    }
    tally(cls);
    out += `bee update: ${entry.repo} — ${cls} · applied ` +
      `${appliedShort} · central ${shortSha(head)}\n` +
      'bee update:   harness checkout — no consumer migration or ' +
      'managed block\n';
  }
  for (const entry of consumers) {
    const insp = inspectConsumer(entry.repo);
    let cls = consumerClassification(insp);
    let applied = null;
    // Write mode applies the safe changes unless the consumer is
    // uninspectable or blocked-dirty (dirty + pending → NO
    // consumer writes). Check mode never writes.
    if (mode === 'write' && !insp.missing && !insp.err &&
        !(insp.dirty && consumerPending(insp))) {
      applied = migrateConsumer(entry.repo, insp);
      if (applied.err) {
        cls = 'failed';
      } else if (cls === 'pending') {
        cls = 'updated';
      }
    } else if (mode === 'check' && cls === 'pending') {
      cls = 'would-update';
    }
    // The applied-commit advance: ONLY after the consumer's run
    // completes cleanly (current, or updated after its changes) —
    // review-required, blocked-dirty, missing, and failed leave
    // the applied commit exactly where it was. An unexpected
    // write failure already stopped this consumer (cls failed,
    // partial writes named in its row) and the loop continues.
    if (mode === 'write' && (cls === 'current' || cls === 'updated') &&
        entry.commit !== head) {
      const advErr = advanceEntry(entry);
      if (advErr !== null) {
        cls = 'failed';
        err += advErr;
      }
    }
    tally(cls);
    if (insp.err) err += insp.err;
    if (applied !== null && applied.err) err += applied.err;
    out += consumerReport(entry, insp, cls, mode, applied, head)
      .map((l) => `bee update: ${l}\n`).join('');
  }
  // Counts-first summary, then exactly one next-step line.
  const ORDER = ['current', 'updated', 'would-update',
    'review-required', 'blocked-dirty', 'missing', 'failed'];
  const BLOCKERS = ['review-required', 'blocked-dirty', 'missing',
    'failed'];
  const parts = ORDER
    .filter((c) => (counts.get(c) ?? 0) > 0)
    .map((c) => `${counts.get(c)} ${c}`);
  out += `bee update: ${selected.length} selected repo(s) — ` +
    `${parts.join(' · ')}\n`;
  const blockerList = BLOCKERS
    .filter((c) => (counts.get(c) ?? 0) > 0);
  if (blockerList.length > 0) {
    const bparts = blockerList.map((c) => `${counts.get(c)} ${c}`);
    out += `bee update: next — ${bparts.join(' · ')} — resolve the ` +
      'named paths, then re-run\n';
  } else if (mode === 'check' && (counts.get('would-update') ?? 0) > 0) {
    out += `bee update: next — run bee update without --check to ` +
      `apply ${counts.get('would-update')} pending update(s)\n`;
  } else {
    out += `bee update: next — re-verify any time with ` +
      'bee update --check\n';
  }
  return {
    code: blockerList.length > 0 ? 1 : 0,
    count: consumers.length,
    out, err,
  };
}

// Stage B — the internal post-pull entry point (write mode):
// refresh the settings, classify every selected entry with the
// UPDATED code (the harness entry's own state included), apply
// the safe consumer migrations, advance applied commits on
// success, and summarize. It runs exactly once — only as the
// guarded child of a successful stage A. Nothing here commits or
// pushes a consumer.
function updateStageB(machineFlag, repoFlag, settingsFlag) {
  const headR = harnessGit(['rev-parse', 'HEAD']);
  if (headR.status !== 0) {
    return { code: 1, out: '',
      err: `bee update: cannot read HEAD in ${REPO_ROOT}: ` +
        `${firstOutputLine(headR)}\n` };
  }
  const head = headR.stdout.trim();
  const rows = updateConsumers(head, machineFlag, repoFlag,
    settingsFlag, 'write');
  return {
    code: rows.code,
    out: `bee update: stage B — applying harness tooling at ` +
      `${shortSha(head)} (marker ${UPDATE_STAGE_B_MARKER})\n` + rows.out,
    err: rows.err,
  };
}

// Write mode, stage A: the single harness write — git pull
// --ff-only. A failed pull stops before stage B (nothing else has
// run; settings, registry, consumers, and refs are untouched). On
// success the UPDATED bin/bee.js is re-executed with the original
// update flags plus the one-shot guard; the child's stdout/stderr
// and exit status are forwarded verbatim.
function updateStageA(rest, upstream) {
  let out = `bee update: stage A — git pull --ff-only ` +
    `(${upstream.name} → main)\n`;
  let err = '';
  const pull = spawnSync('git', ['pull', '--ff-only'],
    { cwd: REPO_ROOT, encoding: 'utf8' });
  out += pull.stdout ?? '';
  err += pull.stderr ?? '';
  if (pull.status !== 0) {
    err += 'bee update: stage A failed — stopped before stage B\n';
    return { code: 1, out, err };
  }
  out += 'bee update: stage A complete — re-executing the updated ' +
    `${path.join(REPO_ROOT, 'bin', 'bee.js')} once for stage B\n`;
  const child = spawnSync(process.execPath,
    [path.join(REPO_ROOT, 'bin', 'bee.js'), 'update', ...rest],
    { cwd: process.cwd(), encoding: 'utf8',
      env: { ...process.env, [BEE_UPDATE_STAGE_B_ENV]: '1' } });
  if (child.error) {
    return { code: 1, out,
      err: 'bee update: cannot re-execute the updated bee.js: ' +
        `${child.error.message}\n` };
  }
  out += child.stdout ?? '';
  err += child.stderr ?? '';
  return { code: child.status ?? 1, out, err };
}

function cmdUpdate(rest) {
  if (rest[0] === 'help') {
    return { code: 0, out: UPDATE_USAGE, err: '' };
  }
  const f = flags(rest, {
    check: { type: 'boolean' },
    repo: { type: 'string' },
    settings: { type: 'string' },
    machine: { type: 'string' },
  });
  if (f.error) {
    return updateUsageErr(f.error);
  }
  // --repo may be validated now (its full orchestration is a
  // later task's): at minimum it must name an existing directory.
  if (f.values.repo !== undefined) {
    const p = path.resolve(f.values.repo);
    let stat = null;
    try { stat = fs.statSync(p); } catch { /* absent or worse */ }
    if (stat === null || !stat.isDirectory()) {
      return { code: 1, out: '',
        err: `bee update: --repo ${f.values.repo}: not a directory (${p})\n` };
    }
  }
  // The one-shot re-exec lands here: a guarded invocation skips
  // stage A entirely (no guards, no pull, no re-exec) and calls
  // stage B exactly once; the guard is consumed so nothing the
  // child spawns can inherit it. No pull can ever run from here.
  // A guarded child is never a check run (check mode returns
  // before stage A ever spawns one), so --check here means a
  // stray or forged guard: refuse — --check stays strictly
  // read-only on every path (D2).
  if (process.env[BEE_UPDATE_STAGE_B_ENV] === '1') {
    delete process.env[BEE_UPDATE_STAGE_B_ENV];
    if (f.values.check) {
      return { code: 1, out: '',
        err: 'bee update: refusing — internal stage-B guard set ' +
          `on a --check invocation; unset ${BEE_UPDATE_STAGE_B_ENV}\n` };
    }
    return updateStageB(f.values.machine, f.values.repo,
      f.values.settings);
  }
  // Guards first, both modes: every refusal lands before any
  // settings, registry, consumer, or ref write.
  const guards = updateHarnessGuards();
  if (guards.err) {
    return { code: 1, out: '', err: guards.err };
  }
  if (f.values.check) {
    return updateCheckMode(guards.head, guards.upstream,
      f.values.machine, f.values.repo, f.values.settings);
  }
  return updateStageA(rest, guards.upstream);
}

// ---- report (P9 task 4 — the keeper tracker, derived from
// the stores: inbox, phases, logbook, park. ADR-008 amendment.
// The zoned report is gone; the file is a local render,
// regenerated whole on every run) ----

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' +
    p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

function queueBullets(statusText) {
  const lines = statusText.split('\n');
  const bullets = [];
  let inQueue = false;
  let cur = null;
  for (const line of lines) {
    if (line.startsWith('## ')) {
      if (cur !== null) { bullets.push(cur); cur = null; }
      inQueue = line.slice(3).startsWith('Awaiting keeper');
      continue;
    }
    if (!inQueue) continue;
    // Render fences close any open bullet: the region's view lines
    // (headers, counts) never join an ask (P8 item 24b). Runs before
    // the generic marker skip — a fence must close, not just skip.
    const t = line.trim();
    if (t.startsWith(RENDER_OPEN.slice(0, -4)) ||
        t.startsWith(RENDER_CLOSE.slice(0, -4))) {
      if (cur !== null) { bullets.push(cur); cur = null; }
      continue;
    }
    if (/^<!--.*-->$/.test(t)) continue; // markers, not asks
    // view group headers (`name (N open · oldest X):`) close the
    // open bullet too — in multi-addressee regions a header follows
    // a bullet and must never glue onto it (review r1 P1)
    if (/^\S[^(:]*\s\(\d+ open · oldest \S+\):$/.test(t)) {
      if (cur !== null) { bullets.push(cur); cur = null; }
      continue;
    }
    if (line.startsWith('- ')) {
      if (cur !== null) bullets.push(cur);
      cur = line.slice(2);
    } else if (cur !== null && line.trim() !== '') {
      cur += ' ' + line.trim();
    }
  }
  if (cur !== null) bullets.push(cur);
  return bullets
    .filter((b) => !/^- *$/.test(b))
    .filter((b) => !/\bRESOLVED\b/.test(b)); // history, not an ask
}

const REPORT_USAGE = `bee report — the keeper tracker, derived from the stores

usage: bee report [--check] [--report <path>]
       bee report review [--stale [<days>]] [--stale-days <n>]

  Renders the tracker from the stores (inbox, phases, logbook,
  park) and writes it to <root>/.hivemind/keeper-report.md,
  printing the same text to stdout. --status and --store were
  removed with the zones (P9 task 4): the tracker derives
  everything itself — no source overrides.

  In flight          the phase list's in-progress row + that
                     phase's plan task states (bee task show
                     parsing); no plan linked → said so
  Done since         logbook entries newer than the last walk
                     stamp (.hivemind/report-walk.toon, written by
                     'bee report review'; absent stamp = all
                     entries, capped at the 20 newest)
  Needs the keeper  inbox items addressed keeper, keeper-origin
                     pinned first, ages shown
  Next               the first planned phase row + open parked
                     items naming a phase (P<n> / phase <n>)

  review walks the keeper section: every inbox item addressed
  keeper (keeper-origin pinned first) as IN-<id> · <age> · <text>
  with indented cross-references under each — parking ids with
  their state, commit refs — plus resolution candidates where
  evidence exists (a referenced PL-* is resolved in the park
  store, or a named P<n>/phase row is done). Items older than
  the stale threshold gain ' · STALE (<n>d)' — flags only,
  nothing dropped; the threshold defaults to 30 days, --stale
  [<days>] / --stale-days <n> calibrate it. After the digest the
  walk stamp is written (.hivemind/report-walk.toon) so Done
  since counts from this walk. Resolutions are never performed
  here — they run through the store commands, on the keeper's
  word.

flags:
  --check           never write; print the tracker
  --report <path>   report file (default .hivemind/keeper-report.md)
  --stale [<days>]  review: stale threshold in days (default 30)
  --stale-days <n>  review: the stale threshold, named form
`;

function reportUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + REPORT_USAGE };
}

// P9 task 4 — the tracker's section builders. Everything
// derives from stores under the repo root; a broken store fails
// loud (exit 1 naming it), a missing one reads as empty.

// Phase rows across the phase lists (byte-sorted files,
// TEMPLATE.md never a board — the scan rule phaseRowFind
// applies), file-then-line order. Rows follow the 7-column
// template (>=9 cells after the split); anything else is not a
// row. A missing or unreadable phases dir reads as no rows.
function phaseRowsCollect(root) {
  const dir = path.join(root, '.hivemind', 'phases');
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch (e) {
    return []; // no board — phase-derived sections render none
  }
  const rows = [];
  for (const name of names.filter((x) => x !== 'TEMPLATE.md').sort()) {
    let text;
    try {
      text = fs.readFileSync(path.join(dir, name), 'utf8');
    } catch (e) { continue; } // unreadable — not a board candidate
    for (const line of text.split('\n')) {
      if (!/^\| P\d+ \|/.test(line)) continue;
      const cells = line.split('|').map((c) => c.trim());
      if (cells.length < 9) continue;
      rows.push({
        id: cells[1],
        desc: cells[2],
        status: cells[3],
        plans: [...cells[5].matchAll(/\.hivemind\/plans\/[^\s`|]+/g)]
          .map((m) => m[0]),
      });
    }
  }
  return rows;
}

// A plan's task states — the same ledger/checkbox parsing
// `bee task show` runs. Returns { lines } or { err }; a broken
// plan degrades to note lines under the phase row, never a
// failed render.
function planTaskLines(planPath) {
  const r = readPlanFor('report', planPath);
  if (r.err) return { err: r.err };
  const ledger = parseTaskLedger(r.lines, r.range, r.planPath);
  if (ledger.err) return { err: ledger.err };
  if (r.header.checks.length === 0) {
    return { err: `bee report: ${r.planPath} declares no checks: ` +
      'block — no task states to show\n' };
  }
  const lines = [];
  for (const ch of r.header.checks) {
    const section = taskSectionRange(r.lines, ch.n);
    const stats = section
      ? taskCheckboxStats(r.lines, section) : { total: 0, checked: 0 };
    const entries = ledger.byTask.get(ch.n) ?? [];
    const state = taskCurrentState(entries, stats);
    const rawTitle = section
      ? (/^## Task \d+: ?(.*)$/.exec(r.lines[section.start])?.[1] ?? '')
        .trim()
      : 'no task section in body';
    lines.push(`${ch.id} · ${state} · ${stats.checked}/${stats.total}` +
      ` steps · ${truncText(rawTitle, 48)}`);
  }
  return { lines };
}

// ## In flight — the in-progress row plus its plan's task
// states (indented under the row; `no plan linked` without
// one).
function trackerInFlight(root) {
  const row = phaseRowsCollect(root)
    .find((r) => r.status === 'in-progress');
  if (!row) return 'none';
  const lines = [`${row.id} · ${row.desc}`];
  const pushPlan = (planRel, indent) => {
    const t = planTaskLines(path.resolve(root, planRel));
    if (t.err) {
      lines.push(...t.err.replace(/\n+$/, '').split('\n')
        .map((l) => indent + l));
    } else {
      lines.push(...t.lines.map((l) => indent + l));
    }
  };
  if (row.plans.length === 0) {
    lines.push('  no plan linked');
  } else if (row.plans.length === 1) {
    pushPlan(row.plans[0], '  ');
  } else {
    for (const p of row.plans) {
      lines.push('  ' + p);
      pushPlan(p, '    ');
    }
  }
  return lines.join('\n');
}

// ## Done since — task-tier logbook entries (the index's scope)
// newer than the last walk stamp. The stamp is `bee report
// review`'s write (P9 task 5) — read-only here; an absent or
// undatable stamp counts every entry. Capped at the 20 newest,
// `… and N more` beyond.
function trackerDoneSince(root) {
  const wr = readToonStore(
    path.join(root, '.hivemind', 'report-walk.toon'), 'bee report');
  if (wr.err) return { err: wr.err };
  let stampMs = null;
  const walk = wr.items[0] && wr.items[0].walk;
  if (walk !== undefined) {
    const t = Date.parse(walk);
    if (!Number.isNaN(t)) stampMs = t;
  }
  const dir = path.join(root, '.hivemind', 'logbook');
  let names;
  try {
    names = fs.readdirSync(dir).sort();
  } catch (e) {
    return { text: 'none' }; // no logbook — nothing done yet
  }
  const entries = [];
  for (const name of names) {
    if (!LOGBOOK_TASK_RE.test(name)) continue;
    let fields = {};
    try {
      const b = entryBlockOf(
        fs.readFileSync(path.join(dir, name), 'utf8'));
      if (b) fields = b.fields;
    } catch (e) { /* unreadable — every field renders '-' */ }
    const t = Date.parse(fields.date ?? '');
    entries.push({ name, role: fields.role ?? '-',
      date: fields.date ?? '-', verdict: fields.verdict ?? '-',
      t: Number.isNaN(t) ? null : t });
  }
  const hits = stampMs === null ? entries
    : entries.filter((e) => e.t !== null && e.t > stampMs);
  hits.sort((a, b) => {
    const ka = a.t ?? -Infinity, kb = b.t ?? -Infinity;
    if (ka !== kb) return kb - ka; // newest first, undated last
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  });
  if (hits.length === 0) return { text: 'none' };
  const CAP = 20;
  const lines = hits.slice(0, CAP)
    .map((e) => `${e.name} · ${e.role} · ${e.date} · ${e.verdict}`);
  if (hits.length > CAP) lines.push(`… and ${hits.length - CAP} more`);
  return { text: lines.join('\n') };
}

// ## Needs the keeper — open items addressed keeper, in the
// rendered region view's line shape verbatim (ages, origin
// pinning, refs) so the tracker and the status region always
// agree.
function trackerNeedsKeeper(inboxPath) {
  const r = readInbox(inboxPath);
  if (r.err) return { err: r.err };
  const open = r.items.filter(
    (it) => it.addressee === 'keeper' && it.state !== 'done');
  if (open.length === 0) return { text: 'none' };
  return { text: inboxRenderView(open) };
}

// ## Next — the first planned row plus open parked items whose
// item or context names a phase (P<n> / phase <n>).
function trackerNext(root) {
  const lines = [];
  const planned = phaseRowsCollect(root)
    .find((r) => r.status === 'planned');
  if (planned) lines.push(`${planned.id} · ${planned.desc}`);
  const pr = readToonStore(
    path.join(root, '.hivemind', 'memory', 'parking-lot.toon'),
    'bee report');
  if (pr.err) return { err: pr.err };
  for (const it of pr.items) {
    if (parkIsResolved(it)) continue;
    const names = `${it.item ?? ''} ${it.context ?? ''}`;
    if (!/(?:\bP\d+\b|\bphase\s+\d+\b)/i.test(names)) continue;
    const unpark = it['unpark-when'] && it['unpark-when'] !== '-'
      ? ` · unpark: ${it['unpark-when']}` : '';
    lines.push(`${it.id} · ${ageOf(it.opened)} · ${it.item ?? '-'}${unpark}`);
  }
  if (lines.length === 0) return { text: 'none' };
  return { text: lines.join('\n') };
}

// ---- report review (P9 task 5 — the walk) --------------------------
// Walks the tracker's keeper section and prints a digest: every
// inbox item addressed keeper (keeper-origin pinned first, ages
// in days), indented cross-references under each (parked ids
// with their state, commit refs), resolution candidates where
// evidence exists. Then stamps .hivemind/report-walk.toon so the
// tracker's Done-since counts from this walk. Resolutions are
// NEVER performed here — the digest closes on the reminder, and
// the store commands run them on the keeper's word.

const REVIEW_REMINDER =
  'resolutions run through the store commands ' +
  '(bee inbox done --note, bee park resolve) — ' +
  "the keeper's word, recorded.";

const WALK_HEADER =
  '# report walk stamp — the last bee report review run; ' +
  'bee report reads it for Done since';

const PARK_ID_RE = /\bPL-(?:[A-Z]+-)?\d+/g;
const COMMIT_RE = /\b[0-9a-f]{7,40}\b/g;
const PHASE_RE = /\b(?:p(\d+)|phase\s+(\d+))\b/gi;

// Age in whole days (the walk's granularity); null when the
// opened stamp is undatable.
function ageInDays(iso) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((Date.now() - t) / 86400000));
}

// Cross-reference and candidate lines under one digest item,
// text order within each class, ids deduped. Unknown PL ids
// still show (a reference the store cannot back is itself a
// finding); phase candidates fire only on a `done` row.
function reviewRefLines(text, parkItems, phaseRows) {
  const lines = [];
  const seenPark = new Set();
  for (const m of text.matchAll(PARK_ID_RE)) {
    const pid = m[0];
    if (seenPark.has(pid)) continue;
    seenPark.add(pid);
    const hit = parkItems.find((p) => p.id === pid);
    const state = !hit ? 'unknown'
      : parkIsResolved(hit) ? 'resolved' : 'parked';
    lines.push(`  ${pid} · ${state}`);
    if (hit && parkIsResolved(hit)) {
      lines.push(`  resolution candidate: ${pid} resolved`);
    }
  }
  const seenCommit = new Set();
  for (const m of text.matchAll(COMMIT_RE)) {
    if (seenCommit.has(m[0])) continue;
    seenCommit.add(m[0]);
    lines.push(`  ${m[0]} · commit`);
  }
  const seenPhase = new Set();
  for (const m of text.matchAll(PHASE_RE)) {
    const pid = 'P' + (m[1] ?? m[2]);
    if (seenPhase.has(pid)) continue;
    seenPhase.add(pid);
    const row = phaseRows.find((r) => r.id === pid);
    if (row && row.status === 'done') {
      lines.push(`  resolution candidate: ${pid} done`);
    }
  }
  return lines;
}

function reportReview(args) {
  // --stale [<days>] carries an optional value — parseArgs has no
  // such shape, so the scan is manual; --stale-days <n> is the
  // named calibration. Stale flagging itself is always on (the
  // walk's job); the flags only set the threshold, default 30.
  // Anything left after the scan is unknown to review and errors
  // through the strict flags() check.
  let staleDays = 30;
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--stale') {
      const nxt = args[i + 1];
      if (nxt !== undefined && /^\d+$/.test(nxt)) {
        staleDays = Number(nxt);
        i++;
      }
    } else if (a === '--stale-days') {
      const nxt = args[i + 1];
      if (nxt === undefined || !/^\d+$/.test(nxt)) {
        return reportUsageErr(
          'bee report review: --stale-days needs a number');
      }
      staleDays = Number(nxt);
      i++;
    } else {
      rest.push(a);
    }
  }
  const f = flags(rest, {});
  if (f.error) return reportUsageErr(f.error);
  const pr = perRepoRoot('report review');
  if (pr.err) return { code: 1, out: '', err: pr.err };
  const root = pr.root;
  const ir = readInbox(path.join(root, '.hivemind', 'inbox.toon'));
  if (ir.err) {
    return { code: 1, out: '',
      err: 'bee report review: ' +
        ir.err.replace(/^bee inbox: /, '') };
  }
  const kr = readToonStore(
    path.join(root, '.hivemind', 'memory', 'parking-lot.toon'),
    'bee report review');
  if (kr.err) return { code: 1, out: '', err: kr.err };
  const phaseRows = phaseRowsCollect(root);

  const items = ir.items.filter(
    (it) => it.addressee === 'keeper' && it.state !== 'done');
  const age = (it) => Date.parse(it.opened) || 0;
  const ordered = [
    ...items.filter((it) => originOf(it) === 'keeper')
      .sort((a, b) => age(a) - age(b)),
    ...items.filter((it) => originOf(it) !== 'keeper')
      .sort((a, b) => age(a) - age(b)),
  ];

  const blocks = ordered.map((it) => {
    const days = ageInDays(it.opened);
    let line =
      `${it.id} · ${days === null ? '?' : days + 'd'} · ${it.text}`;
    if (days !== null && days > staleDays) {
      line += ` · STALE (${days}d)`;
    }
    return [line, ...reviewRefLines(it.text ?? '', kr.items, phaseRows)]
      .join('\n');
  });
  let digest = `# Review walk — ${path.basename(root)}\n\n`;
  digest += blocks.length > 0 ? blocks.join('\n\n') + '\n\n'
    : 'none addressed keeper\n\n';
  digest += REVIEW_REMINDER + '\n';
  // Emit FIRST — the stamp write follows the emitted digest, the
  // regen reminder prints after the stamp (the plan's order).
  emitNow(digest);

  const walkPath = path.join(root, '.hivemind', 'report-walk.toon');
  const wr = readToonStore(walkPath, 'bee report review');
  if (wr.err) return { code: 1, out: '', err: wr.err };
  const walkItem = wr.items[0] ?? {};
  walkItem.walk = isoStampLocal();
  announceWrite(walkPath);
  try {
    atomicWrite(walkPath,
      renderToonStore([walkItem], ['walk'], WALK_HEADER));
  } catch (e) {
    return { code: 1, out: '',
      err: `bee report review: cannot write ${walkPath}: ` +
        `${e.message}\n` };
  }
  return { code: 0,
    out: 'regen: run bee report — Done since now counts from ' +
      'this walk\n',
    err: '' };
}

function cmdReport(rest) {
  if (rest[0] === 'help') {
    return { code: 0, out: REPORT_USAGE, err: '' };
  }
  // P9 task 5 — the walk rides the tracker's command, dispatched
  // before flag parsing (a bare subcommand word is not a flag).
  if (rest[0] === 'review') {
    return reportReview(rest.slice(1));
  }
  const f = flags(rest, {
    check: { type: 'boolean' },
    report: { type: 'string' },
  });
  if (f.error) {
    return reportUsageErr(f.error);
  }
  let reportPath;
  let root;
  if (f.values.report) {
    // Explicit target, guard-free (IN-010 ruling b); the stores
    // still resolve to the current repo.
    reportPath = path.resolve(f.values.report);
    const r = spawnSync('git', ['rev-parse', '--show-toplevel'],
      { cwd: process.cwd(), encoding: 'utf8' });
    root = r.status === 0 ? r.stdout.trim() : process.cwd();
  } else {
    // Defaulting only — an explicit --report bypasses the guard.
    const pr = perRepoRoot('report');
    if (pr.err) {
      return { code: 1, out: '', err: pr.err };
    }
    root = pr.root;
    reportPath = path.join(root, '.hivemind', 'keeper-report.md');
  }
  const needs = trackerNeedsKeeper(
    path.join(root, '.hivemind', 'inbox.toon'));
  if (needs.err) {
    return { code: 1, out: '',
      err: 'bee report: ' + needs.err.replace(/^bee inbox: /, '') };
  }
  const done = trackerDoneSince(root);
  if (done.err) return { code: 1, out: '', err: done.err };
  const next = trackerNext(root);
  if (next.err) return { code: 1, out: '', err: next.err };

  const out =
    `# Keeper tracker — ${path.basename(root)}\n\n` +
    `**Generated:** ${stamp()} by bee report · ` +
    '**Source:** the stores (inbox, phases, logbook, park)\n\n' +
    `## In flight\n\n${trackerInFlight(root)}\n\n` +
    `## Done since\n\n${done.text}\n\n` +
    `## Needs the keeper\n\n${needs.text}\n\n` +
    `## Next\n\n${next.text}\n`;
  if (f.values.check) {
    return { code: 0, out, err: '' };
  }
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  announceWrite(reportPath);
  atomicWrite(reportPath, out);
  return { code: 0, out, err: '' };
}

// ---- inbox (P4 — .hivemind/inbox.toon, agent-primary TOON store) ----

const INBOX_HEADER =
  '# inbox — items waiting on someone (agent store; views render from here)';

const INBOX_FIELDS = ['id', 'addressee', 'origin', 'ref', 'text', 'state',
  'opened', 'taken', 'done', 'note'];

const INBOX_USAGE = `bee inbox — items waiting on someone (a queue, not a document)

usage:
  bee inbox list [--for <addressee>] [--full] [--check]
  bee inbox add <addressee> <text> [--origin <role>] [--ref <path>] [--check]
  bee inbox show <id> [--full]
  bee inbox done <id> [--note <how>] [--check]
  bee inbox render [--status <path>] [--check]
  bee capture "<thought>" [--check]

flags:
  --for <addressee>  filter by addressee; a --for read marks matching
                     open items taken (no claim command this phase)
  --origin <role>    provenance on add (default: bee; capture: capture)
  --ref <path>       optional pointer riding the item (default: -)
  --note <how>       how it was resolved (recorded on done)
  --status <path>    status file the render writes (derived view;
                     render default .hivemind/status.md; add/done/
                     capture accept it to refresh the view in the
                     same run — else the store-derived default)
  --full             all fields, no truncation
  --check            never write; report what would happen
  --store <path>     internal: store path (default .hivemind/inbox.toon)

store: TOON — one item per block, blank line between; ids IN-NNN
(monotonic, never reused); state open → taken → done; list counts
not-done items as open; ages from ISO opened timestamps.

render: regenerates the WHOLE status file — the derived-view
header, the "Awaiting keeper" region (open items grouped by
addressee, oldest first, with ages; full text, fenced by
<!-- inbox:render --> markers), and the pointers block. Hand
edits revert at the next render; single writer, no merging.
`;

const CAPTURE_USAGE = `bee capture "<thought>" — quick thought into the keeper's inbox
(routing stays conversational; this only records the thought)

usage: bee capture "<thought>" [--origin <origin>] [--check] [--store <path>] [--status <path>]
  --origin <origin>  provenance stamped on the item (keeper for keeper thoughts)
`;

function inboxUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + INBOX_USAGE };
}

function storePathOf(p, cmd) {
  if (p) return { path: path.resolve(p) };
  return defaultStorePath(cmd, 'inbox.toon');
}

function isoStampLocal() {
  const d = new Date();
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const a = Math.abs(off);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
    '-' + String(d.getDate()).padStart(2, '0') + 'T' +
    String(d.getHours()).padStart(2, '0') + ':' +
    String(d.getMinutes()).padStart(2, '0') + ':' +
    String(d.getSeconds()).padStart(2, '0') + sign +
    String(Math.floor(a / 60)).padStart(2, '0') + ':' +
    String(a % 60).padStart(2, '0');
}

function readToonStore(storePath, cmd) {
  let text;
  try {
    text = fs.readFileSync(storePath, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return { items: [] };
    return { err: `${cmd}: cannot read ${storePath}: ${e.message}\n` };
  }
  const items = [];
  let cur = null;
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('#')) continue; // header/comment lines
    if (line.trim() === '') {
      if (cur !== null) { items.push(cur); cur = null; }
      continue;
    }
    const at = line.indexOf(': ');
    if (at < 0) {
      return { err: `${cmd}: cannot parse ${storePath}: ` +
        `line ${i + 1} is not a field — hand-fix the store, then retry\n` };
    }
    cur = cur ?? {};
    cur[line.slice(0, at)] = line.slice(at + 2);
  }
  if (cur !== null) items.push(cur);
  return { items };
}

function readInbox(storePath) {
  return readToonStore(storePath, 'bee inbox');
}

function renderToonStore(items, fields, header) {
  const blocks = items.map((it) => {
    const known = Object.keys(it).filter((k) => fields.includes(k));
    const extra = Object.keys(it).filter((k) => !fields.includes(k));
    return [...known, ...extra].map((k) => `${k}: ${it[k]}`).join('\n');
  });
  return header + '\n' + blocks.join('\n\n') + '\n';
}

function renderInboxStore(items) {
  return renderToonStore(items, INBOX_FIELDS, INBOX_HEADER);
}

function writeStore(cmd, storePath, items, fields, header) {
  try {
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    announceWrite(storePath);
    atomicWrite(storePath, renderToonStore(items, fields, header));
    return null;
  } catch (e) {
    return `${cmd}: cannot write ${storePath}: ${e.message}\n`;
  }
}

function writeInbox(storePath, items) {
  return writeStore('bee inbox', storePath, items, INBOX_FIELDS,
    INBOX_HEADER);
}

function nextInboxId(items) {
  let max = 0;
  for (const it of items) {
    const m = /^IN-(\d+)$/.exec(it.id || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return 'IN-' + String(max + 1).padStart(3, '0');
}

function ageOf(iso) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '?';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return s + 's';
  const m = Math.floor(s / 60);
  if (m < 60) return m + 'm';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h';
  return Math.floor(h / 24) + 'd';
}

function truncText(s, cols = 60) {
  return s.length <= cols ? s
    : s.slice(0, cols) + `… (+${s.length - cols} chars)`;
}

function cmdInbox(rest) {
  const [sub] = rest;
  if (sub === undefined || sub === 'list' || sub.startsWith('--')) {
    return inboxList(sub === 'list' ? rest.slice(1) : rest);
  }
  if (sub === 'add') return inboxAdd(rest.slice(1));
  if (sub === 'show') return inboxShow(rest.slice(1));
  if (sub === 'done') return inboxDone(rest.slice(1));
  if (sub === 'render') return inboxRender(rest.slice(1));
  if (sub === 'help') return { code: 0, out: INBOX_USAGE, err: '' };
  return { code: 1, out: '',
    err: `bee inbox: unknown subcommand '${sub}'\n\n` + INBOX_USAGE };
}

function inboxAddItem({ storePath, addressee, text, origin, ref, check,
  verb, statusFlag }) {
  for (const v of [addressee, text, origin, ref]) {
    if (v !== undefined && v.includes('\n')) {
      return { code: 1, out: '',
        err: 'bee inbox: field values must be single-line\n' };
    }
  }
  const r = readInbox(storePath);
  if (r.err) return { code: 1, out: '', err: r.err };
  const id = nextInboxId(r.items);
  const item = {
    id,
    addressee,
    origin: origin || 'bee',
    ref: ref || '-',
    text,
    state: 'open',
    opened: isoStampLocal(),
    taken: '-',
    done: '-',
  };
  if (check) {
    return { code: 0, out: `--check: would append to ${storePath}\n` +
      renderInboxStore([item]).replace(INBOX_HEADER + '\n', ''), err: '' };
  }
  const w = writeInbox(storePath, [...r.items, item]);
  if (w) return { code: 1, out: '', err: w };
  return withRegionRefresh(storePath,
    statusFlag ? path.resolve(statusFlag) : derivedStatusPath(storePath),
    { code: 0,
      out: `${id} ${verb} · ${addressee} — bee inbox show ${id}\n`,
      err: '' });
}

function inboxAdd(args) {
  const f = flags(args, {
    origin: { type: 'string' },
    ref: { type: 'string' },
    check: { type: 'boolean' },
    store: { type: 'string' },
    status: { type: 'string' },
  }, true);
  if (f.error) return inboxUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 2) {
    return inboxUsageErr('bee inbox add: expected <addressee> <text>');
  }
  const [addressee, text] = pos;
  if (addressee === '' || text === '') {
    return inboxUsageErr(
      'bee inbox add: <addressee> and <text> must not be empty');
  }
  const sp = storePathOf(f.values.store, 'inbox add');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  return inboxAddItem({
    storePath: sp.path,
    addressee,
    text,
    origin: f.values.origin,
    ref: f.values.ref,
    check: f.values.check,
    verb: 'added',
    statusFlag: f.values.status,
  });
}

// P9 task 1 — the origin class split: keeper-origin items (the
// keeper's own thoughts) pin above agent-origin items in every
// view; age order holds within each class. The list and the
// render region share these helpers so both views split the
// same way.
function originOf(it) {
  return it.origin === 'keeper' ? 'keeper' : 'other';
}

function oldestOf(list) {
  const age = (it) => Date.parse(it.opened) || 0;
  return list.reduce((a, b) => age(a) <= age(b) ? a : b);
}

// Addressee groups (alphabetical), each split into keeper-origin
// and agent-origin blocks — keeper first, each age-sorted. Split
// headers appear only when a group mixes origin classes.
function inboxGroupBlocks(open) {
  const age = (it) => Date.parse(it.opened) || 0;
  const groups = new Map();
  for (const it of open) {
    if (!groups.has(it.addressee)) groups.set(it.addressee, []);
    groups.get(it.addressee).push(it);
  }
  const names = [...groups.keys()].sort((a, b) =>
    a.toLowerCase() < b.toLowerCase() ? -1 :
      a.toLowerCase() > b.toLowerCase() ? 1 : 0);
  return names.map((name) => {
    const g = groups.get(name);
    const keeper = g.filter((it) => originOf(it) === 'keeper')
      .sort((x, y) => age(x) - age(y));
    const other = g.filter((it) => originOf(it) !== 'keeper')
      .sort((x, y) => age(x) - age(y));
    return { name, items: g, keeper, other,
      mixed: keeper.length > 0 && other.length > 0 };
  });
}

// A group's renderable blocks: [classLabel, items] pairs — the
// label names the origin class for a split block and is null for
// a pure group (no split to show).
function originBlocksOf(grp) {
  if (!grp.mixed) {
    return [[null, grp.keeper.length > 0 ? grp.keeper : grp.other]];
  }
  return [['keeper', grp.keeper], ['other', grp.other]];
}

function inboxList(args) {
  const f = flags(args, {
    for: { type: 'string' },
    full: { type: 'boolean' },
    check: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return inboxUsageErr(f.error);
  if (f.positionals.length > 0) {
    return inboxUsageErr(
      `bee inbox list: unexpected argument '${f.positionals[0]}'`);
  }
  const sp = storePathOf(f.values.store, 'inbox list');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const r = readInbox(sp.path);
  if (r.err) return { code: 1, out: '', err: r.err };
  const items = r.items;
  const isFor = f.values.for !== undefined;
  const toStamp = isFor
    ? items.filter((it) => it.state === 'open' &&
        it.addressee === f.values.for)
    : [];
  const view = items.filter((it) => it.state !== 'done' &&
    (!isFor || it.addressee === f.values.for));
  if (view.length === 0) {
    const hint = isFor && items.some((it) => it.state !== 'done')
      ? '0 items — bee inbox list\n'
      : '0 items\nadd one: bee inbox add <addressee> "<text>"\n';
    return { code: 0, out: hint, err: '' };
  }
  const oldest = view.reduce((a, b) =>
    Date.parse(a.opened) <= Date.parse(b.opened) ? a : b);
  let out = `${view.length} open · oldest ${ageOf(oldest.opened)}\n`;
  if (toStamp.length > 0) {
    out += (f.values.check ? '--check: would mark taken: '
      : 'marked taken: ') + toStamp.map((i) => i.id).join(', ') + '\n';
  }
  for (const grp of inboxGroupBlocks(view)) {
    out += `\n${grp.name} (${grp.items.length} open · oldest ` +
      `${ageOf(oldestOf(grp.items).opened)}):\n`;
    for (const [cls, block] of originBlocksOf(grp)) {
      if (cls !== null) {
        out += `\n${cls} (${block.length} open · oldest ` +
          `${ageOf(oldestOf(block).opened)}):\n`;
      }
      for (const it of block) {
        if (f.values.full) {
          out += `${it.id} · ${it.addressee} · ${it.state} · ` +
            `${ageOf(it.opened)} · ${it.text}\n` +
            `  origin: ${it.origin} · ref: ${it.ref} · ` +
            `opened: ${it.opened} · taken: ${it.taken} · done: ${it.done}` +
            (it.note !== undefined ? ` · note: ${it.note}` : '') + '\n';
        } else {
          out += `${it.id} · ${it.addressee} · ${ageOf(it.opened)} · ` +
            `${truncText(it.text)}\n`;
        }
      }
    }
  }
  if (toStamp.length > 0 && !f.values.check) {
    for (const it of toStamp) {
      it.state = 'taken';
      it.taken = isoStampLocal();
    }
    const w = writeInbox(sp.path, items);
    if (w) return { code: 1, out: '', err: w };
  }
  return { code: 0, out, err: '' };
}

function inboxShow(args) {
  const f = flags(args, {
    full: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return inboxUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return inboxUsageErr('bee inbox show: expected <id>');
  }
  const sp = storePathOf(f.values.store, 'inbox show');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const r = readInbox(sp.path);
  if (r.err) return { code: 1, out: '', err: r.err };
  const it = r.items.find((i) => i.id === pos[0]);
  if (!it) {
    return { code: 1, out: '',
      err: `bee inbox: no item ${pos[0]} — bee inbox list\n` };
  }
  let out = `${it.id} · ${it.addressee} · ${it.state} · ${ageOf(it.opened)}\n` +
    `text: ${it.text}\n`;
  if (f.values.full) {
    out += `origin: ${it.origin}\nref: ${it.ref}\n` +
      `opened: ${it.opened}\ntaken: ${it.taken}\ndone: ${it.done}\n`;
    if (it.note !== undefined) out += `note: ${it.note}\n`;
  }
  return { code: 0, out, err: '' };
}

function inboxDone(args) {
  const f = flags(args, {
    note: { type: 'string' },
    check: { type: 'boolean' },
    store: { type: 'string' },
    status: { type: 'string' },
  }, true);
  if (f.error) return inboxUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return inboxUsageErr('bee inbox done: expected <id>');
  }
  const sp = storePathOf(f.values.store, 'inbox done');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const storePath = sp.path;
  const r = readInbox(storePath);
  if (r.err) return { code: 1, out: '', err: r.err };
  const it = r.items.find((i) => i.id === pos[0]);
  if (!it) {
    return { code: 1, out: '',
      err: `bee inbox: no item ${pos[0]} — bee inbox list\n` };
  }
  if (it.state === 'done') {
    return { code: 0, out: `${it.id} already done\n`, err: '' };
  }
  it.state = 'done';
  it.done = isoStampLocal();
  if (f.values.note !== undefined) {
    if (f.values.note.includes('\n')) {
      return { code: 1, out: '',
        err: 'bee inbox: field values must be single-line\n' };
    }
    it.note = f.values.note;
  }
  if (f.values.check) {
    return { code: 0, out: `--check: would mark ${it.id} done` +
      (f.values.note !== undefined ? ` (note: ${f.values.note})` : '') +
      '\n', err: '' };
  }
  const w = writeInbox(storePath, r.items);
  if (w) return { code: 1, out: '', err: w };
  // P9 task 1 — resolving a keeper-origin item carries its origin
  // in the output: the audit trail the report review-walk reads.
  const originLine = it.origin === 'keeper'
    ? `${it.id} is keeper-origin — resolved by the keeper's word ` +
      `(recorded via --note)\n`
    : '';
  return withRegionRefresh(storePath,
    f.values.status ? path.resolve(f.values.status)
      : derivedStatusPath(storePath),
    { code: 0, out: originLine + `${it.id} done — bee inbox render ` +
      `refreshes the status view\n`, err: '' });
}

// ---- render (P9 task 6 — status.md is a derived view; bee inbox
// render is its single writer: the whole file regenerates) ----

const RENDER_OPEN = '<!-- inbox:render -->';
const RENDER_CLOSE = '<!-- /inbox:render -->';
const RENDER_HEADING = '## Awaiting keeper (rendered from inbox.toon)';

function inboxRenderView(items) {
  const open = items.filter((it) => it.state !== 'done');
  if (open.length === 0) return '0 open';
  let out = `${open.length} open · oldest ${ageOf(oldestOf(open).opened)}`;
  for (const grp of inboxGroupBlocks(open)) {
    out += `\n\n${grp.name} (${grp.items.length} open · oldest ` +
      `${ageOf(oldestOf(grp.items).opened)}):`;
    for (const [cls, block] of originBlocksOf(grp)) {
      if (cls !== null) {
        out += `\n${cls} (${block.length} open · oldest ` +
          `${ageOf(oldestOf(block).opened)}):`;
      }
      for (const it of block) {
        const ref = it.ref && it.ref !== '-' ? ` · ref: ${it.ref}` : '';
        out += `\n- ${it.id} · ${ageOf(it.opened)} — ${it.text}${ref}`;
      }
    }
  }
  return out;
}

// The repo name the derived header carries: the directory holding
// the .hivemind the status file lives in (the repo root); the
// status file's own directory otherwise (explicit --status paths).
function statusRepoName(statusPath) {
  const dir = path.dirname(statusPath);
  return path.basename(dir) === '.hivemind'
    ? path.basename(path.dirname(dir))
    : path.basename(dir);
}

// The WHOLE derived status file: the derived-view header, the
// awaiting-keeper region (the view fenced by the render markers,
// under the rendered heading), and the closing pointers block.
// This is everything the file contains — a render regenerates it
// wholesale; hand-written prose never survives one.
function deriveStatusFile(view, repoName) {
  return `# Status — ${repoName} · derived view (bee inbox render is ` +
    `the single writer; hand edits revert)\n\n` +
    `${RENDER_HEADING}\n\n${RENDER_OPEN}\n${view}\n${RENDER_CLOSE}\n\n` +
    `## Pointers\n\n` +
    `- Phases: \`bee phase list\` · in-flight detail in the tracker ` +
    `(\`bee report\`)\n` +
    `- Design state: \`bee design status\`\n`;
}

function inboxRender(args) {
  const f = flags(args, {
    check: { type: 'boolean' },
    store: { type: 'string' },
    status: { type: 'string' },
  }, true);
  if (f.error) return inboxUsageErr(f.error);
  if (f.positionals.length > 0) {
    return inboxUsageErr(
      `bee inbox render: unexpected argument '${f.positionals[0]}'`);
  }
  const sp = storePathOf(f.values.store, 'inbox render');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const storePath = sp.path;
  let statusPath;
  if (f.values.status) {
    statusPath = path.resolve(f.values.status);
  } else {
    // Defaulting only — an explicit --status bypasses the guard.
    const statusDefault = defaultStorePath('inbox render', 'status.md');
    if (statusDefault.err) {
      return { code: 1, out: '', err: statusDefault.err };
    }
    statusPath = statusDefault.path;
  }
  const r = readInbox(storePath);
  if (r.err) return { code: 1, out: '', err: r.err };
  const view = inboxRenderView(r.items);
  // review r1 fix: item text embedding a render marker would break
  // region isolation on the next render — refuse, hand-fix line.
  if (view.includes(RENDER_OPEN) || view.includes(RENDER_CLOSE)) {
    return { code: 1, out: '',
      err: 'bee inbox render: an item text contains a render marker — ' +
        'hand-fix the store (remove <!-- inbox:render --> from item text), then re-run\n' };
  }
  // P9 task 6 — the file is derived: the WHOLE file regenerates
  // (header + region + pointers). Hand-written prose is replaced,
  // never merged — the old file is not even read.
  const text = deriveStatusFile(view, statusRepoName(statusPath));
  if (f.values.check) {
    return { code: 0, out: `--check: would render into ${statusPath} ` +
      `(whole file, derived view)\n${text}`, err: '' };
  }
  try {
    fs.mkdirSync(path.dirname(statusPath), { recursive: true });
    announceWrite(statusPath);
    atomicWrite(statusPath, text);
  } catch (e) {
    return { code: 1, out: '',
      err: `bee inbox render: cannot write ${statusPath}: ${e.message}\n` };
  }
  return { code: 0,
    out: `bee inbox render: status view regenerated — ${statusPath}\n` +
      `next: bee report renders the keeper digest\n`, err: '' };
}

// ---- post-mutation status refresh (P8 item 24c, P9 task 6) ----
// After a successful store mutation (inbox add/done, capture, park
// add/resolve), regenerate the status view in the SAME invocation
// so the view's membership and ages always match a fresh render —
// never the frozen pre-mutation one. Any failure to refresh is an
// informational stderr note: the mutation stands, exit stays 0.

// The status surface derived from a store path: the .hivemind dir
// when the store lives under one (works for both inbox.toon and
// memory/parking-lot.toon layouts); the store's own dir otherwise.
function derivedStatusPath(storePath) {
  const marker = path.sep + '.hivemind' + path.sep;
  const at = storePath.indexOf(marker);
  const dir = at !== -1
    ? storePath.slice(0, at + 1) + '.hivemind'
    : path.dirname(storePath);
  return path.join(dir, 'status.md');
}

// inboxStorePath is the INBOX store the view renders from (never
// the park store — park refreshes the inbox-owned region).
// Best-effort by design: only a file already carrying a balanced
// marker pair (i.e. already in derived shape) is regenerated; a
// hand-edited, region-less, or marker-mangled file is left for
// `bee inbox render` — the single writer — with a note saying so.
function refreshStatusRegion(inboxStorePath, statusPath) {
  let text;
  try {
    text = fs.readFileSync(statusPath, 'utf8');
  } catch (e) {
    return { err: `status view not refreshed: cannot read ${statusPath} ` +
      `(${e.message}) — run bee inbox render when a status file exists\n` };
  }
  const hasOpen = text.includes(RENDER_OPEN);
  const hasClose = text.includes(RENDER_CLOSE);
  if (!hasOpen && !hasClose) {
    return { err: `status view not refreshed: no render region in ` +
      `${statusPath} — bee inbox render creates one\n` };
  }
  if (hasOpen !== hasClose) {
    return { err: `status view not refreshed: unbalanced render markers ` +
      `in ${statusPath} — hand-fix the <!-- inbox:render --> pair, ` +
      `then re-run\n` };
  }
  if (!fs.existsSync(inboxStorePath)) {
    return { err: `status view not refreshed: no inbox store at ` +
      `${inboxStorePath} — nothing to render from\n` };
  }
  const r = readInbox(inboxStorePath);
  if (r.err) {
    return { err: `status view not refreshed: ` +
      r.err.replace(/^bee inbox: /, '') };
  }
  const view = inboxRenderView(r.items);
  if (view.includes(RENDER_OPEN) || view.includes(RENDER_CLOSE)) {
    return { err: 'status view not refreshed: an item text contains a ' +
      'render marker — hand-fix the store, then bee inbox render\n' };
  }
  try {
    announceWrite(statusPath);
    atomicWrite(statusPath,
      deriveStatusFile(view, statusRepoName(statusPath)));
  } catch (e) {
    return { err: `status view not refreshed: cannot write ${statusPath}: ` +
      `${e.message}\n` };
  }
  return { ok: `status view refreshed: ${statusPath}\n` };
}

// Shared mutation-epilogue: refresh the status view at statusPath
// (rendered from inboxStorePath) and fold the note into the command
// result without failing it.
function withRegionRefresh(inboxStorePath, statusPath, base) {
  const rf = refreshStatusRegion(inboxStorePath, statusPath);
  return {
    code: base.code,
    out: base.out + (rf.ok || ''),
    err: (base.err || '') + (rf.err || ''),
  };
}

// Park variant: the status path derives from the PARK store, but
// the region renders from the inbox store that owns it — the
// sibling inbox.toon of the status file.
function parkWithRegionRefresh(parkStorePath, statusFlag, base) {
  const statusPath = statusFlag ? path.resolve(statusFlag)
    : derivedStatusPath(parkStorePath);
  return withRegionRefresh(
    path.join(path.dirname(statusPath), 'inbox.toon'), statusPath, base);
}

function cmdCapture(rest) {
  if (rest[0] === 'help') {
    return { code: 0, out: CAPTURE_USAGE, err: '' };
  }
  const f = flags(rest, {
    origin: { type: 'string' },
    check: { type: 'boolean' },
    store: { type: 'string' },
    status: { type: 'string' },
  }, true);
  if (f.error) {
    const msg = f.error.message ? f.error.message
      : String(f.error).replace(/^Error: /, '');
    return { code: 1, out: '', err: msg + '\n\n' + CAPTURE_USAGE };
  }
  const pos = f.positionals;
  if (pos.length !== 1 || pos[0] === '') {
    return { code: 1, out: '',
      err: 'bee capture: expected "<thought>"\n\n' + CAPTURE_USAGE };
  }
  // --origin stamps the item's provenance: single-line
  // (the inbox-add field shape), lowercase letters, digits, dashes.
  const origin = f.values.origin ?? 'capture';
  if (origin.includes('\n') || !/^[a-z0-9-]+$/.test(origin)) {
    return { code: 1, out: '',
      err: 'bee capture: --origin must be single-line, lowercase ' +
        'letters, digits, dashes\n\n' + CAPTURE_USAGE };
  }
  const sp = storePathOf(f.values.store, 'capture');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  return inboxAddItem({
    storePath: sp.path,
    addressee: 'keeper',
    text: pos[0],
    origin,
    check: f.values.check,
    verb: 'captured',
    statusFlag: f.values.status,
  });
}

// ---- suggest (P6 Task 4 — feedback channel: project inbox by
// default, harness machine store via --harness) -----------------------

const SUGGEST_USAGE = `bee suggest "<text>" — feedback to the project inbox, or the harness

usage: bee suggest "<text>" [--harness] [--origin <role>] [--ref <path>]
                      [--store <path>] [--machine <dir>]

  default adds to the project inbox (addressee keeper; origin from
  --origin, else agent); --harness files a numbered TOON document
  under the machine store's suggestions/ — triage happens harness-side

  A suggestion may be a problem with no proposed solution
  (observation-type); it routes as a design input.
`;

function suggestUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + SUGGEST_USAGE };
}

// Kebab slug of the first six words: lowercase, each
// non-alphanumeric run collapses to a single '-'; an empty result
// falls back to 'item'.
function suggestSlug(text) {
  const slug = text.trim().split(/\s+/).slice(0, 6).join(' ')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'item';
}

// The LOCAL default store is PROJECT-LOCAL: the repo root of the
// current directory (git common-dir aware — review r1 blocking:
// storePathOf resolves from the git TOPLEVEL, so worktree-rooted;
// suggestions deliberately route to the main checkout via the
// common dir instead). Falls back to cwd when not in a git repo.
function suggestStorePath(p) {
  if (p) return path.resolve(p);
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute',
    '--git-common-dir'], { cwd: process.cwd(), encoding: 'utf8' });
  const root = r.status === 0
    ? path.dirname(r.stdout.trim())
    : process.cwd();
  return path.join(root, '.hivemind', 'inbox.toon');
}

// NNNN = highest 4-digit prefix in the folder + 1; an absent folder
// starts at 0001.
function nextSuggestNumber(folder) {
  let names = [];
  try {
    names = fs.readdirSync(folder);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  let max = 0;
  for (const n of names) {
    const m = /^(\d{4})-/.exec(n);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return String(max + 1).padStart(4, '0');
}

// The text value rides the 'text :: ' field, wrapped at 72 cols;
// continuation lines indent to the value column so multi-line
// values stay unambiguous in the document.
function wrapText72(text) {
  const indent = '        '; // 'text :: '.length
  const out = [];
  for (const srcLine of String(text).split('\n')) {
    const words = srcLine.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      continue;
    }
    let line = '';
    for (const w of words) {
      const cand = line ? line + ' ' + w : w;
      if (line && cand.length > 72 - indent.length) {
        out.push(line);
        line = w;
      } else {
        line = cand;
      }
    }
    if (line) out.push(line);
  }
  return out.map((l, i) => i === 0 ? 'text :: ' + l
    : l ? indent + l : l).join('\n');
}

// --harness: one TOON document per suggestion under
// <machine>/suggestions/<repo-name>/, carrying provenance (repo,
// role, date, harness commit — the pin the suggestion speaks to).
function suggestHarness(text, values) {
  const machine = machineDirOf(values.machine);
  const repo = path.basename(process.cwd());
  const headR = spawnSync('git', ['rev-parse', 'HEAD'],
    { cwd: REPO_ROOT, encoding: 'utf8' });
  if (headR.status !== 0) {
    return { code: 1, out: '',
      err: `bee suggest: cannot read harness commit in ${REPO_ROOT}: ` +
        `${(headR.stderr || '').trim()}\n` };
  }
  const folder = path.join(machine, 'suggestions', repo);
  const num = nextSuggestNumber(folder);
  const file = path.join(folder, `${num}-${suggestSlug(text)}.toon`);
  const doc =
    `# harness feedback — ${repo}\n` +
    `repo :: ${repo}\n` +
    `role :: ${values.origin || 'agent'}\n` +
    `date :: ${new Date().toISOString()}\n` +
    `harness :: ${shortSha(headR.stdout.trim())}\n` +
    wrapText72(text) + '\n';
  try {
    fs.mkdirSync(folder, { recursive: true });
    atomicWrite(file, doc);
  } catch (e) {
    return { code: 1, out: '',
      err: `bee suggest: cannot write ${file}: ${e.message}\n` };
  }
  return { code: 0,
    out: `bee suggest: filed ${file} (#${num}) · triage happens ` +
      `harness-side\n`, err: '' };
}

function cmdSuggest(rest) {
  if (rest[0] === 'help') {
    return { code: 0, out: SUGGEST_USAGE, err: '' };
  }
  const f = flags(rest, {
    harness: { type: 'boolean' },
    origin: { type: 'string' },
    ref: { type: 'string' },
    store: { type: 'string' },
    machine: { type: 'string' },
  }, true);
  if (f.error) return suggestUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1 || pos[0].trim() === '') {
    return { code: 1, out: '',
      err: 'bee suggest: expected "<text>"\n\n' + SUGGEST_USAGE };
  }
  const text = pos[0];
  if (f.values.harness) return suggestHarness(text, f.values);
  const store = suggestStorePath(f.values.store);
  const r = inboxAddItem({
    storePath: store,
    addressee: 'keeper',
    text,
    origin: f.values.origin || 'agent',
    ref: f.values.ref,
    verb: 'suggested',
  });
  // When the project-local store differs from `bee inbox`'s default
  // (the cwd repo's store), the follow-up hint must name the store
  // — otherwise `bee inbox show IN-001` reads the wrong store
  // (review r2 should-fix).
  const dflt = storePathOf(undefined, 'suggest');
  if (r.code === 0 && (dflt.err || dflt.path !== store)) {
    r.out = r.out.replace(/bee inbox show (IN-\d+)/,
      `bee inbox show $1 --store ${store}`);
  }
  return r;
}

// ---- park (P4 Task 3 — .hivemind/memory/parking-lot.toon) ----

const PARK_HEADER =
  '# parking lot — deferred decisions (agent store; views render from here)';

const PARK_FIELDS = ['id', 'item', 'context', 'unpark-when', 'origin',
  'opened', 'resolved', 'how'];

const PARK_USAGE = `bee park — deferred decisions (a store, not a document)

usage:
  bee park list [--full]
  bee park add "<item>" [--context <text>] [--unpark-when <text>] [--origin <role>] [--check]
  bee park show <id> [--full]
  bee park resolve <id> [--how <text>] [--check]
  bee park migrate <md> [--check]

flags:
  --context <text>     background + open questions (ride verbatim,
                       never pre-answered)
  --unpark-when <text> the unpark condition (default: -)
  --origin <role>      provenance; picks the id series from role
                       initials (power-planner → PL-PP-NNN;
                       default bee → PL-NNN)
  --how <text>         how it was resolved (recorded on resolve)
  --full               all fields, no truncation
  --check              never write; report what would happen
  --store <path>       internal: store path
                       (default .hivemind/memory/parking-lot.toon)

store: TOON — one item per block, blank line between; ids
PL-<role>-NNN (origin bee = bare PL-NNN), monotonic per series,
never reused; resolved items carry resolved: <date> and how:;
state is derived (resolved ≠ -); list counts unresolved items as
parked; ages from ISO opened timestamps (migrated items carry
opened: - → age ?).

law: resolve is keeper-gated (AGENTS.md; GLOSSARY: parking lot) —
any agent may propose parking or resolving; only the keeper's
word resolves. Run resolve only on that word.

migrate: one-shot conversion of the markdown lot at <md> into the
store — parses every PL-* entry (parked AND resolved; nothing
leaves the views); ids key the store, and when an id appears in
both sections the RESOLVED entry wins, its how line noting
'superseded stale parked duplicate'. Replaces <md> with a pointer
stub; history stays in git. Refuses when <md> holds no PL-*
entries (already migrated?).
`;

function parkUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + PARK_USAGE };
}

function parkStorePathOf(p, cmd) {
  if (p) return { path: path.resolve(p) };
  return defaultStorePath(cmd, 'memory', 'parking-lot.toon');
}

function parkIsResolved(it) {
  return it.resolved !== undefined && it.resolved !== '-';
}

function parkOldestAge(view) {
  let min = null;
  for (const it of view) {
    const t = Date.parse(it.opened || '');
    if (!Number.isNaN(t)) min = min === null ? t : Math.min(min, t);
  }
  return min === null ? '?'
    : ageOf(new Date(min).toISOString());
}

// ADR-007 role-initials convention: a hyphenated role name maps
// to the first letter of each word (power-planner → PP,
// project-orchestrator → PO); short codes pass through (pp → PP).
// Shared id-seam helper: park PL-<tag>-NNN and memory ME-<tag>-NNN.
function originTag(origin) {
  if (origin.includes('-')) {
    return origin.split('-').map((w) => w[0] || '').join('').toUpperCase();
  }
  return origin.toUpperCase();
}

function nextParkId(items, origin) {
  if (origin === 'bee') {
    let max = 0;
    for (const it of items) {
      const m = /^PL-(\d+)$/.exec(it.id || '');
      if (m) max = Math.max(max, Number(m[1]));
    }
    return 'PL-' + String(max + 1).padStart(3, '0');
  }
  const tag = originTag(origin);
  const re = new RegExp('^PL-' + tag + '-(\\d+)$', 'i');
  let max = 0;
  for (const it of items) {
    const m = re.exec(it.id || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return 'PL-' + tag + '-' + String(max + 1).padStart(3, '0');
}

function cmdPark(rest) {
  const [sub] = rest;
  if (sub === undefined || sub === 'list' || sub.startsWith('--')) {
    return parkList(sub === 'list' ? rest.slice(1) : rest);
  }
  if (sub === 'add') return parkAdd(rest.slice(1));
  if (sub === 'show') return parkShow(rest.slice(1));
  if (sub === 'resolve') return parkResolve(rest.slice(1));
  if (sub === 'migrate') return parkMigrate(rest.slice(1));
  if (sub === 'help') return { code: 0, out: PARK_USAGE, err: '' };
  return { code: 1, out: '',
    err: `bee park: unknown subcommand '${sub}'\n\n` + PARK_USAGE };
}

function parkAdd(args) {
  const f = flags(args, {
    context: { type: 'string' },
    'unpark-when': { type: 'string' },
    origin: { type: 'string' },
    check: { type: 'boolean' },
    store: { type: 'string' },
    status: { type: 'string' },
  }, true);
  if (f.error) return parkUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1 || pos[0] === '') {
    return parkUsageErr('bee park add: expected "<item>"');
  }
  const item = pos[0];
  const origin = f.values.origin || 'bee';
  if (!/^[a-z][a-z0-9-]*$/i.test(origin)) {
    return parkUsageErr(
      `bee park add: --origin '${origin}' must be letters/digits/hyphens`);
  }
  for (const v of [item, f.values.context, f.values['unpark-when'],
    f.values.origin]) {
    if (v !== undefined && v.includes('\n')) {
      return { code: 1, out: '',
        err: 'bee park: field values must be single-line\n' };
    }
  }
  const sp = parkStorePathOf(f.values.store, 'park add');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const storePath = sp.path;
  const r = readToonStore(storePath, 'bee park');
  if (r.err) return { code: 1, out: '', err: r.err };
  const id = nextParkId(r.items, origin.toLowerCase());
  const entry = {
    id,
    item,
    context: f.values.context || '-',
    'unpark-when': f.values['unpark-when'] || '-',
    origin: origin.toLowerCase(),
    opened: isoStampLocal(),
    resolved: '-',
  };
  if (f.values.check) {
    return { code: 0, out: `--check: would append to ${storePath}\n` +
      renderToonStore([entry], PARK_FIELDS, PARK_HEADER)
        .replace(PARK_HEADER + '\n', ''), err: '' };
  }
  const w = writeStore('bee park', storePath, [...r.items, entry],
    PARK_FIELDS, PARK_HEADER);
  if (w) return { code: 1, out: '', err: w };
  return parkWithRegionRefresh(storePath, f.values.status,
    { code: 0,
      out: `${id} parked · ${truncText(item)} — bee park show ${id}\n`,
      err: '' });
}

function parkList(args) {
  const f = flags(args, {
    full: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return parkUsageErr(f.error);
  if (f.positionals.length > 0) {
    return parkUsageErr(
      `bee park list: unexpected argument '${f.positionals[0]}'`);
  }
  const sp = parkStorePathOf(f.values.store, 'park list');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const r = readToonStore(sp.path, 'bee park');
  if (r.err) return { code: 1, out: '', err: r.err };
  const view = r.items.filter((it) => !parkIsResolved(it));
  if (view.length === 0) {
    return { code: 0, out: '0 parked\n' +
      'add one: bee park add "<item>"\n', err: '' };
  }
  let out = `${view.length} parked · oldest ${parkOldestAge(view)}\n`;
  for (const it of view) {
    if (f.values.full) {
      out += `${it.id} · parked · ${ageOf(it.opened)} · ${it.item}\n` +
        `  context: ${it.context}\n` +
        `  unpark-when: ${it['unpark-when']} · origin: ${it.origin}\n` +
        `  opened: ${it.opened} · resolved: ${it.resolved}\n`;
    } else {
      out += `${it.id} · ${truncText(it.item)} · ${ageOf(it.opened)} · ` +
        `unpark: ${truncText(it['unpark-when'], 40)}\n`;
    }
  }
  return { code: 0, out, err: '' };
}

function parkShow(args) {
  const f = flags(args, {
    full: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return parkUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return parkUsageErr('bee park show: expected <id>');
  }
  const sp = parkStorePathOf(f.values.store, 'park show');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const r = readToonStore(sp.path, 'bee park');
  if (r.err) return { code: 1, out: '', err: r.err };
  const it = r.items.find((i) => i.id === pos[0]);
  if (!it) {
    return { code: 1, out: '',
      err: `bee park: no item ${pos[0]} — bee park list\n` };
  }
  const state = parkIsResolved(it) ? 'resolved' : 'parked';
  let out = `${it.id} · ${state} · ${ageOf(it.opened)}\n` +
    `item: ${it.item}\ncontext: ${it.context}\n` +
    `unpark-when: ${it['unpark-when']}\n`;
  if (f.values.full) {
    out += `origin: ${it.origin}\nopened: ${it.opened}\n` +
      `resolved: ${it.resolved}\n`;
    if (it.how !== undefined) out += `how: ${it.how}\n`;
  }
  return { code: 0, out, err: '' };
}

function parkResolve(args) {
  const f = flags(args, {
    how: { type: 'string' },
    check: { type: 'boolean' },
    store: { type: 'string' },
    status: { type: 'string' },
  }, true);
  if (f.error) return parkUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return parkUsageErr('bee park resolve: expected <id>');
  }
  const sp = parkStorePathOf(f.values.store, 'park resolve');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const storePath = sp.path;
  const r = readToonStore(storePath, 'bee park');
  if (r.err) return { code: 1, out: '', err: r.err };
  const it = r.items.find((i) => i.id === pos[0]);
  if (!it) {
    return { code: 1, out: '',
      err: `bee park: no item ${pos[0]} — bee park list\n` };
  }
  if (parkIsResolved(it)) {
    return { code: 0, out: `${it.id} already resolved\n`, err: '' };
  }
  if (f.values.how !== undefined && f.values.how.includes('\n')) {
    return { code: 1, out: '',
      err: 'bee park: field values must be single-line\n' };
  }
  it.resolved = isoStampLocal();
  if (f.values.how !== undefined) it.how = f.values.how;
  if (f.values.check) {
    return { code: 0, out: `--check: would resolve ${it.id}` +
      (f.values.how !== undefined ? ` (how: ${f.values.how})` : '') +
      '\n', err: '' };
  }
  const w = writeStore('bee park', storePath, r.items,
    PARK_FIELDS, PARK_HEADER);
  if (w) return { code: 1, out: '', err: w };
  return parkWithRegionRefresh(storePath, f.values.status,
    { code: 0,
      out: `${it.id} resolved — bee park list\n`, err: '' });
}

// migrate: the named one-shot executor converting the markdown
// lot into the store. The md file's own shape (from the legacy
// .hivemind/memory/parking-lot.md):
//   ## Parked / ## Resolved sections; one bullet per entry —
//   - **PL-<id> — title** — body…  with hard-wrapped
//   continuation lines; resolved bodies start 'resolved <date>…'.
function joinWrapped(lines) {
  // Hard-wrap join: a line ending in '-' joins WITHOUT the space
  // (mid-token wraps like '2026-11-/01', 'worktree-/scoped');
  // everything else joins with a single space.
  let out = lines[0].trim();
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i].trim();
    out = out.endsWith('-') ? out + l : out + ' ' + l;
  }
  return out;
}

function parseLotEntry(lines, section) {
  if (section !== 'parked' && section !== 'resolved') {
    return { err: `entry '${truncText(lines[0], 50)}' is outside a ` +
      `Parked/Resolved section — hand-fix the markdown, then re-run\n` };
  }
  const joined = joinWrapped(lines);
  const m = /^- \*\*(PL-(?:([A-Z]+)-)?(\d+)) — (.+?)\*\*(?: — (.*))?$/.exec(joined);
  if (!m) {
    return { err: `cannot parse entry '${truncText(joined, 60)}' — ` +
      `expected '- **PL-… — title** — body'; hand-fix, then re-run\n` };
  }
  const id = m[1];
  const origin = m[2] ? m[2].toLowerCase() : 'bee';
  const item = m[4];
  const body = m[5] ?? '';
  if (section === 'resolved') {
    const rm = /^resolved (\d{4}-\d{2}-\d{2})\s*[,:]?\s*(.*)$/.exec(body);
    if (!rm) {
      return { err: `cannot parse resolution for ${id} — expected ` +
        `'— resolved <date> …' after the title; hand-fix, then re-run\n` };
    }
    const e = { id, item, context: '-', 'unpark-when': '-',
      origin, opened: '-', resolved: rm[1] };
    if (rm[2] !== '') e.how = rm[2];
    return e;
  }
  // Parked: split a trailing ' — unpark …' clause when present.
  let context = body;
  let unpark = '-';
  const at = body.lastIndexOf(' — unpark ');
  if (at !== -1) {
    context = body.slice(0, at);
    unpark = body.slice(at + ' — unpark '.length);
  }
  return { id, item, context: context || '-', 'unpark-when': unpark,
    origin, opened: '-', resolved: '-' };
}

function parseMarkdownLot(text) {
  const parked = [];
  const resolved = [];
  let section = null;
  let cur = null;
  let curSec = null;
  let err = null;
  const flush = () => {
    if (cur === null) return;
    const e = parseLotEntry(cur, curSec);
    if (e.err) {
      if (err === null) err = e.err;
    } else {
      (curSec === 'resolved' ? resolved : parked).push(e);
    }
    cur = null;
    curSec = null;
  };
  for (const line of text.split('\n')) {
    if (/^## /.test(line)) {
      flush();
      const h = line.slice(3).trim().toLowerCase();
      section = h === 'parked' ? 'parked'
        : h === 'resolved' ? 'resolved' : null;
      continue;
    }
    if (/^- \*\*PL-/.test(line)) {
      flush();
      cur = [line];
      curSec = section;
      continue;
    }
    if (cur !== null) {
      if (line.trim() === '') { flush(); continue; }
      cur.push(line);
    }
  }
  flush();
  if (err) return { err };
  return { parked, resolved };
}

function parkStub(storePath, mdPath) {
  // Repo-relative when the target sits inside the repo; absolute
  // otherwise (temp fixtures, external lots).
  const rel = (p) => {
    const r = path.relative(REPO_ROOT, p);
    return r.startsWith('..') ? p : r;
  };
  return '# Parking lot — moved to the script-owned store\n\n' +
    `- Store: \`${rel(storePath)}\` — view with \`bee park list\` ` +
    '(--full for every field).\n' +
    '- Resolve is keeper-only (AGENTS.md); any agent may propose ' +
    'parking or resolving.\n' +
    `- History of the markdown lot: \`git log -- ${rel(mdPath)}\`.\n`;
}

function parkMigrate(args) {
  const f = flags(args, {
    check: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return parkUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return parkUsageErr('bee park migrate: expected <md>');
  }
  const mdPath = path.resolve(pos[0]);
  const sp = parkStorePathOf(f.values.store, 'park migrate');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const storePath = sp.path;
  let text;
  try {
    text = fs.readFileSync(mdPath, 'utf8');
  } catch (e) {
    return { code: 1, out: '',
      err: `bee park migrate: cannot read ${mdPath}: ${e.message}\n` };
  }
  const parsed = parseMarkdownLot(text);
  if (parsed.err) {
    return { code: 1, out: '', err: 'bee park migrate: ' + parsed.err };
  }
  const total = parsed.parked.length + parsed.resolved.length;
  if (total === 0) {
    return { code: 1, out: '',
      err: `bee park migrate: no PL-* entries found in ${mdPath} — ` +
        `already migrated? history: git log -- ${mdPath}\n` };
  }
  // Id-keyed store; an id in BOTH sections → the RESOLVED entry
  // wins, and its how line records the superseded parked copy.
  const order = [];
  const byId = new Map();
  for (const e of parsed.parked) {
    if (!byId.has(e.id)) order.push(e.id);
    byId.set(e.id, e);
  }
  const collisions = [];
  for (const e of parsed.resolved) {
    if (byId.has(e.id)) collisions.push(e.id);
    else order.push(e.id);
    byId.set(e.id, e);
  }
  for (const id of collisions) {
    const e = byId.get(id);
    e.how = e.how
      ? e.how + ' · superseded stale parked duplicate'
      : 'superseded stale parked duplicate';
  }
  const items = order.map((id) => byId.get(id));
  const summary = `${items.length} items · ${parsed.parked.length} ` +
    `parked · ${parsed.resolved.length} resolved` +
    (collisions.length > 0
      ? ` · ${collisions.length} id collisions (resolved wins): ` +
        collisions.join(', ')
      : '');
  if (f.values.check) {
    return { code: 0, out:
      `--check: would write ${storePath} (${summary})\n` +
      `--check: would replace ${mdPath} with the pointer stub:\n` +
      parkStub(storePath, mdPath), err: '' };
  }
  const w = writeStore('bee park', storePath, items,
    PARK_FIELDS, PARK_HEADER);
  if (w) return { code: 1, out: '', err: w };
  try {
    announceWrite(mdPath);
    atomicWrite(mdPath, parkStub(storePath, mdPath));
  } catch (e) {
    return { code: 1, out: '',
      err: `bee park migrate: cannot write ${mdPath}: ${e.message}\n` };
  }
  return { code: 0, out: `bee park migrate: ${summary}\n` +
    `store: ${storePath}\n${mdPath} → pointer stub — bee park list to view\n`,
    err: '' };
}

// ---- memory (P5 Task 1 — .hivemind/memory/memory.toon) ----
// Line-based TOON (unlike park/inbox blocks): one entry per line,
// ' :: ' separated. Supersede, never delete — a retired entry
// names its successor; git holds history, reads stay cheap.

const MEMORY_HEADER =
  '# memory — durable lessons and facts (agent store; supersede, never delete)';

const MEMORY_USAGE = `bee memory — durable lessons and facts (a store, not a document)

usage:
  bee memory list [--type lesson|fact] [--full]
  bee memory add "<gist>" --type lesson|fact [--ref <path>] [--origin <role>] [--check]
  bee memory show <id> [--full]
  bee memory supersede <id> "<gist>" --type lesson|fact [--ref <path>] [--origin <role>] [--check]

flags:
  --type lesson|fact  entry type — ALWAYS explicit (D3): a lesson is
                       agent-learned, a fact is project knowledge
  --ref <path>        source pointer riding provenance (default: -)
  --origin <role>     provenance; picks the id series from role
                       initials (power-planner → ME-PP-NNN;
                       default bee → ME-NNN)
  --full              all fields, no truncation; list includes
                       superseded entries
  --check             never write; report what would happen
  --store <path>      internal: store path
                       (default .hivemind/memory/memory.toon)

store: TOON — one entry per line, ' :: ' separated:
id :: type :: gist :: provenance :: state. Ids ME-<role>-NNN
(origin bee = bare ME-NNN), monotonic per series, never reused;
provenance origin · date · ref stamped by the CLI; state live or
superseded:<id> — list shows live only, --full shows all.

supersede: role-gated (D1) — any origin may run it; the CLI
stamps provenance and that is the audit trail. The successor
mints in the calling role's series (--origin); the old entry's
state rewrites to superseded:<new-id> in place. Never supersedes
an already-superseded id.`;

function memoryUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + MEMORY_USAGE };
}

function memoryStorePathOf(p, cmd) {
  if (p) return { path: path.resolve(p) };
  return defaultStorePath(cmd, 'memory', 'memory.toon');
}

// Provenance dates are day-granular (YYYY-MM-DD), not ISO stamps.
function todayLocal() {
  return isoStampLocal().slice(0, 10);
}

function readMemoryStore(storePath) {
  let text;
  try {
    text = fs.readFileSync(storePath, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return { items: [] };
    return { err: `bee memory: cannot read ${storePath}: ${e.message}\n` };
  }
  const items = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('#') || line.trim() === '') continue;
    const parts = line.split(' :: ');
    if (parts.length !== 5 || !parts[0].startsWith('ME-')) {
      return { err: `bee memory: cannot parse ${storePath}: ` +
        `line ${i + 1} is not an entry — hand-fix the store, then retry\n` };
    }
    items.push({ id: parts[0], type: parts[1], gist: parts[2],
      provenance: parts[3], state: parts[4] });
  }
  return { items };
}

function memoryEntryLine(e) {
  return [e.id, e.type, e.gist, e.provenance, e.state].join(' :: ');
}

function renderMemoryStore(items) {
  return MEMORY_HEADER + '\n' +
    items.map(memoryEntryLine).join('\n') + '\n';
}

function writeMemoryStore(storePath, items) {
  try {
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    announceWrite(storePath);
    atomicWrite(storePath, renderMemoryStore(items));
    return null;
  } catch (e) {
    return `bee memory: cannot write ${storePath}: ${e.message}\n`;
  }
}

function nextMemoryId(items, origin) {
  if (origin === 'bee') {
    let max = 0;
    for (const it of items) {
      const m = /^ME-(\d+)$/.exec(it.id || '');
      if (m) max = Math.max(max, Number(m[1]));
    }
    return 'ME-' + String(max + 1).padStart(3, '0');
  }
  const tag = originTag(origin);
  const re = new RegExp('^ME-' + tag + '-(\\d+)$', 'i');
  let max = 0;
  for (const it of items) {
    const m = re.exec(it.id || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return 'ME-' + tag + '-' + String(max + 1).padStart(3, '0');
}

function memoryAbsentErr(id, storePath, exists) {
  return `bee memory: no entry ${id} — store ${storePath}` +
    (exists ? '' : ' (absent)') + ' — bee memory list\n';
}

// Shared arg validation for add/supersede (both mint an entry).
function memoryMintErrs(type, gist, ref, origin) {
  if (type === undefined) {
    return `bee memory: --type is required (lesson|fact) — ` +
      'explicit, always (D3)';
  }
  if (type !== 'lesson' && type !== 'fact') {
    return `bee memory: --type '${type}' must be lesson or fact`;
  }
  if (!/^[a-z][a-z0-9-]*$/i.test(origin)) {
    return `bee memory: --origin '${origin}' must be letters/digits/hyphens`;
  }
  for (const v of [gist, ref]) {
    if (v !== undefined &&
      (v.includes('\n') || v.includes(' :: '))) {
      return `bee memory: field values must be single-line ` +
        `and must not contain ' :: '`;
    }
  }
  return null;
}

function cmdMemory(rest) {
  const [sub] = rest;
  if (sub === undefined || sub === 'list' || sub.startsWith('--')) {
    return memoryList(sub === 'list' ? rest.slice(1) : rest);
  }
  if (sub === 'add') return memoryAdd(rest.slice(1));
  if (sub === 'show') return memoryShow(rest.slice(1));
  if (sub === 'supersede') return memorySupersede(rest.slice(1));
  if (sub === 'help') return { code: 0, out: MEMORY_USAGE, err: '' };
  return { code: 1, out: '',
    err: `bee memory: unknown subcommand '${sub}'\n\n` + MEMORY_USAGE };
}

function memoryAdd(args) {
  const f = flags(args, {
    type: { type: 'string' },
    ref: { type: 'string' },
    origin: { type: 'string' },
    check: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return memoryUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1 || pos[0] === '') {
    return memoryUsageErr('bee memory add: expected "<gist>"');
  }
  const origin = f.values.origin || 'bee';
  const err = memoryMintErrs(f.values.type, pos[0], f.values.ref, origin);
  if (err) return memoryUsageErr(err);
  const sp = memoryStorePathOf(f.values.store, 'memory add');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const storePath = sp.path;
  const r = readMemoryStore(storePath);
  if (r.err) return { code: 1, out: '', err: r.err };
  const id = nextMemoryId(r.items, origin.toLowerCase());
  const entry = {
    id,
    type: f.values.type,
    gist: pos[0],
    provenance: `${origin} · ${todayLocal()} · ` +
      (f.values.ref || '-'),
    state: 'live',
  };
  if (f.values.check) {
    return { code: 0, out: `--check: would append to ${storePath}\n` +
      memoryEntryLine(entry) + '\n', err: '' };
  }
  const w = writeMemoryStore(storePath, [...r.items, entry]);
  if (w) return { code: 1, out: '', err: w };
  return { code: 0,
    out: `${id} added · ${truncText(pos[0])} — bee memory show ${id}\n`,
    err: '' };
}

function memoryList(args) {
  const f = flags(args, {
    type: { type: 'string' },
    full: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return memoryUsageErr(f.error);
  if (f.positionals.length > 0) {
    return memoryUsageErr(
      `bee memory list: unexpected argument '${f.positionals[0]}'`);
  }
  if (f.values.type !== undefined &&
    f.values.type !== 'lesson' && f.values.type !== 'fact') {
    return memoryUsageErr(
      `bee memory list: --type '${f.values.type}' must be lesson or fact`);
  }
  const sp = memoryStorePathOf(f.values.store, 'memory list');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const r = readMemoryStore(sp.path);
  if (r.err) return { code: 1, out: '', err: r.err };
  const all = f.values.type === undefined ? r.items
    : r.items.filter((e) => e.type === f.values.type);
  const live = all.filter((e) => e.state === 'live');
  if (f.values.full) {
    if (all.length === 0) {
      return { code: 0, out: '0 entries\n' +
        'add one: bee memory add "<gist>" --type lesson|fact\n', err: '' };
    }
    let out = `${all.length} entries · ${live.length} live · ` +
      `${all.length - live.length} superseded\n`;
    for (const e of all) {
      out += `${e.id} · ${e.type} · ${e.state}\n` +
        `  gist: ${e.gist}\n  provenance: ${e.provenance}\n`;
    }
    return { code: 0, out, err: '' };
  }
  if (live.length === 0) {
    return { code: 0, out: '0 entries\n' +
      'add one: bee memory add "<gist>" --type lesson|fact\n', err: '' };
  }
  let out = `${live.length} live entries\n`;
  for (const e of live) {
    out += `${e.id} · ${e.type} · ${truncText(e.gist)}\n`;
  }
  return { code: 0, out, err: '' };
}

function memoryShow(args) {
  const f = flags(args, {
    full: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return memoryUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return memoryUsageErr('bee memory show: expected <id>');
  }
  const sp = memoryStorePathOf(f.values.store, 'memory show');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const storePath = sp.path;
  const r = readMemoryStore(storePath);
  if (r.err) return { code: 1, out: '', err: r.err };
  const e = r.items.find((i) => i.id === pos[0]);
  if (!e) {
    return { code: 1, out: '',
      err: memoryAbsentErr(pos[0], storePath,
        fs.existsSync(storePath)) };
  }
  let out = `${e.id} · ${e.type} · ${e.state}\ngist: ${e.gist}\n`;
  if (f.values.full) out += `provenance: ${e.provenance}\n`;
  return { code: 0, out, err: '' };
}

function memorySupersede(args) {
  const f = flags(args, {
    type: { type: 'string' },
    ref: { type: 'string' },
    origin: { type: 'string' },
    check: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return memoryUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 2 || pos[1] === '') {
    return memoryUsageErr('bee memory supersede: expected <id> "<gist>"');
  }
  const [oldId, gist] = pos;
  const origin = f.values.origin || 'bee';
  const err = memoryMintErrs(f.values.type, gist, f.values.ref, origin);
  if (err) return memoryUsageErr(err);
  const sp = memoryStorePathOf(f.values.store, 'memory supersede');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const storePath = sp.path;
  const r = readMemoryStore(storePath);
  if (r.err) return { code: 1, out: '', err: r.err };
  const old = r.items.find((i) => i.id === oldId);
  if (!old) {
    return { code: 1, out: '',
      err: memoryAbsentErr(oldId, storePath, fs.existsSync(storePath)) };
  }
  if (old.state !== 'live') {
    const succ = /^superseded:(.+)$/.exec(old.state);
    const why = succ
      ? `bee memory: ${oldId} is already superseded ` +
        `(state: ${old.state}) — supersede ${succ[1]} instead\n`
      : `bee memory: ${oldId} is not live (state: ${old.state})\n`;
    return { code: 1, out: '', err: why };
  }
  const newId = nextMemoryId(r.items, origin.toLowerCase());
  const entry = {
    id: newId,
    type: f.values.type,
    gist,
    provenance: `${origin} · ${todayLocal()} · ` +
      (f.values.ref || '-'),
    state: 'live',
  };
  const items = r.items.map((e) =>
    e.id === oldId ? { ...e, state: `superseded:${newId}` } : e);
  items.push(entry); // successor appends; the old line rewrites in place
  if (f.values.check) {
    return { code: 0, out: `--check: would append to ${storePath}\n` +
      memoryEntryLine(entry) + '\n' +
      `--check: would mark ${oldId} superseded:${newId} ` +
      '(state rewrite in place)\n', err: '' };
  }
  const w = writeMemoryStore(storePath, items);
  if (w) return { code: 1, out: '', err: w };
  return { code: 0,
    out: `${newId} added · supersedes ${oldId} — bee memory show ${newId}\n`,
    err: '' };
}

// ---- central roles + templates (P12 task 1) ----------------------
// Roles and the two generic templates are central: they live in
// the harness repo (REPO_ROOT) and consumers keep no copies. A
// consumer opts into a local override explicitly through
// .hivemind/config.toon (role-overrides / template-overrides
// lines); an unlisted leftover copy NEVER shadows central. One
// shared resolution path serves `bee role`, `bee design new`, and
// the init/update stages that follow — never a second copy of
// the rule.

// The repo a command runs against: cwd's git toplevel, or null
// outside any repo (central-only resolution there). Never the
// harness checkout by default.
function callerRepoRoot() {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'],
    { cwd: process.cwd(), encoding: 'utf8' });
  if (r.error || r.status !== 0) return null;
  const t = r.stdout.trim();
  return t === '' ? null : t;
}

// Central role names: *.md in REPO_ROOT/roles minus README.md
// (the README documents the directory; it stays a legacy
// migration candidate only, never a role).
function centralRoleNames() {
  try {
    return fs.readdirSync(path.join(REPO_ROOT, 'roles'))
      .filter((n) => n.endsWith('.md') && n !== 'README.md')
      .map((n) => n.slice(0, -3)).sort();
  } catch {
    return []; // absent/empty central roles dir → no central roles
  }
}

function centralRolePath(name) {
  return path.join(REPO_ROOT, 'roles', `${name}.md`);
}

// Consumer-side role names, same README exclusion.
function consumerRoleNames(repoRoot) {
  if (!repoRoot) return [];
  try {
    return fs.readdirSync(path.join(repoRoot, 'roles'))
      .filter((n) => n.endsWith('.md') && n !== 'README.md')
      .map((n) => n.slice(0, -3)).sort();
  } catch {
    return [];
  }
}

function consumerRolePath(repoRoot, name) {
  return path.join(repoRoot, 'roles', `${name}.md`);
}

// A role-name rejection reason, or null when the name is
// syntactically fine (it may still be unknown).
function roleNameRejected(name) {
  if (name === '') return 'the name is empty';
  if (name.includes('/') || name.includes('\\')) {
    return `'${name}' carries a path separator`;
  }
  if (name === '.' || name === '..') {
    return `'${name}' is not a role name`;
  }
  return null;
}

function availableRolesLine(repoRoot) {
  const central = centralRoleNames();
  const parts = [`available central roles: ${central.join(', ') || '(none)'}`];
  if (repoRoot) {
    const project = consumerRoleNames(repoRoot)
      .filter((n) => !central.includes(n));
    parts.push(`project roles: ${project.join(', ') || '(none)'}`);
  }
  return parts.join('; ');
}

// The two generic templates and their repo-relative paths.
const TEMPLATE_KINDS = { design: 'designs', phases: 'phases' };

function templateRel(kind) {
  return `.hivemind/${TEMPLATE_KINDS[kind]}/TEMPLATE.md`;
}

function centralTemplatePath(kind) {
  return path.join(REPO_ROOT, '.hivemind', TEMPLATE_KINDS[kind],
    'TEMPLATE.md');
}

function consumerTemplatePath(repoRoot, kind) {
  return path.join(repoRoot, '.hivemind', TEMPLATE_KINDS[kind],
    'TEMPLATE.md');
}

// .hivemind/config.toon reader. Preserves the original fields
// (level, gates — returned verbatim) and recognizes the P12
// override lines:
//   role-overrides :: <name> [ · <name> …]
//   template-overrides :: design [ · phases]
// Unknown or malformed override entries fail with a
// path-specific error rather than being ignored. Returns
// { level, gates, roleOverrides, templateOverrides } or { err }.
function readConsumerOverrides(repoRoot) {
  const empty = { level: undefined, gates: undefined,
    roleOverrides: [], templateOverrides: [] };
  if (!repoRoot) return empty;
  const cfgPath = path.join(repoRoot, '.hivemind', 'config.toon');
  let text;
  try {
    text = fs.readFileSync(cfgPath, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return empty;
    return { err: `${cfgPath}: cannot read: ${e.message}\n` };
  }
  const bad = (msg) => ({ err: `${cfgPath}: ${msg}\n` });
  const fields = {};
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '' || line.startsWith('#')) continue;
    const m = /^([A-Za-z-]+)\s*::\s*(.*)$/.exec(line);
    if (!m) {
      return bad(`line ${i + 1} is not a 'key :: value' field — ` +
        'hand-fix the config, then retry');
    }
    if (fields[m[1]] !== undefined) {
      return bad(`duplicate key '${m[1]}' — merge the lines into one`);
    }
    fields[m[1]] = m[2].trim();
  }
  const roleOverrides = [];
  const templateOverrides = [];
  for (const [key, into] of [['role-overrides', roleOverrides],
    ['template-overrides', templateOverrides]]) {
    const val = fields[key];
    if (val === undefined) continue;
    const entries = val.split('·').map((s) => s.trim())
      .filter((s) => s !== '');
    if (entries.length === 0) {
      return bad(`'${key} :: ${val}' lists no entries`);
    }
    for (const entry of entries) {
      if (into.includes(entry)) {
        return bad(`'${key}' lists '${entry}' twice`);
      }
      into.push(entry);
    }
  }
  // Entry validation — fail loud, never ignore: a role override
  // must be a real role (central or project) with a local file to
  // override with; a template override must name one of the two
  // kinds and have the local same-path template.
  const central = centralRoleNames();
  const project = consumerRoleNames(repoRoot)
    .filter((n) => !central.includes(n));
  for (const name of roleOverrides) {
    const rejected = roleNameRejected(name);
    if (rejected) return bad(`role-overrides entry ${rejected}`);
    if (!central.includes(name) && !project.includes(name)) {
      return bad(`unknown role override '${name}' — ` +
        `${availableRolesLine(repoRoot)}`);
    }
    if (!fs.existsSync(consumerRolePath(repoRoot, name))) {
      return bad(`role override '${name}' has no local ` +
        `roles/${name}.md to override with`);
    }
  }
  for (const kind of templateOverrides) {
    if (TEMPLATE_KINDS[kind] === undefined) {
      return bad(`unknown template override '${kind}' — expected ` +
        'design or phases');
    }
    if (!fs.existsSync(consumerTemplatePath(repoRoot, kind))) {
      return bad(`template override '${kind}' has no local ` +
        `${templateRel(kind)} to override with`);
    }
  }
  return { level: fields.level, gates: fields.gates,
    roleOverrides, templateOverrides };
}

// Central-first role resolution (the one shared path): a central
// name resolves centrally unless the caller repo's config
// explicitly overrides it (then the local copy wins); a
// noncentral name may resolve to the caller repo's own
// roles/<name>.md; an unlisted leftover copy never shadows
// central. Returns { path, kind } (kind: central | project |
// override) or { err }.
function resolveRole(name, repoRoot) {
  const rejected = roleNameRejected(name);
  if (rejected) return { err: `invalid role name ${rejected}\n` };
  let overrides = [];
  if (repoRoot) {
    const cfg = readConsumerOverrides(repoRoot);
    if (cfg.err) return { err: cfg.err };
    overrides = cfg.roleOverrides;
  }
  if (centralRoleNames().includes(name)) {
    if (repoRoot && overrides.includes(name)) {
      const local = consumerRolePath(repoRoot, name);
      if (fs.existsSync(local)) return { path: local, kind: 'override' };
    }
    return { path: centralRolePath(name), kind: 'central' };
  }
  if (repoRoot && name !== 'README') {
    const local = consumerRolePath(repoRoot, name);
    if (fs.existsSync(local)) return { path: local, kind: 'project' };
  }
  return { err: `unknown role '${name}' — ${availableRolesLine(repoRoot)}\n` };
}

// Shared template resolution for 'design' and 'phases': the
// central .hivemind/<dir>/TEMPLATE.md by default; the consumer's
// same-path copy only when its config explicitly overrides that
// kind. Returns { path, kind } (central | override) or { err }.
function resolveTemplate(kind, repoRoot) {
  if (TEMPLATE_KINDS[kind] === undefined) {
    return { err: `unknown template kind '${kind}'\n` };
  }
  if (repoRoot) {
    const cfg = readConsumerOverrides(repoRoot);
    if (cfg.err) return { err: cfg.err };
    if (cfg.templateOverrides.includes(kind)) {
      return { path: consumerTemplatePath(repoRoot, kind),
        kind: 'override' };
    }
  }
  return { path: centralTemplatePath(kind), kind: 'central' };
}

// Shared legacy-candidate enumerator (feeds the migration stages
// in later tasks): consumer paths holding copies of central
// files — central roles/*.md (README.md included as the legacy
// doc) plus the two generic template paths, each only when it
// exists in the consumer. Explicitly overridden paths are
// excluded (their local copies are deliberate); project-specific
// role names never had a central counterpart, so they are
// excluded by construction. Returns { paths } (absolute, sorted)
// or { err } when the config is unreadable/invalid.
export function legacyCentralCopyPaths(repoRoot) {
  if (!repoRoot) return { paths: [] };
  const cfg = readConsumerOverrides(repoRoot);
  if (cfg.err) return { err: cfg.err };
  let centralFiles;
  try {
    centralFiles = fs.readdirSync(path.join(REPO_ROOT, 'roles'))
      .filter((n) => n.endsWith('.md'));
  } catch {
    centralFiles = [];
  }
  const paths = [];
  for (const file of centralFiles) {
    if (file !== 'README.md' &&
        cfg.roleOverrides.includes(file.slice(0, -3))) continue;
    const local = path.join(repoRoot, 'roles', file);
    if (fs.existsSync(local)) paths.push(local);
  }
  for (const kind of Object.keys(TEMPLATE_KINDS)) {
    if (cfg.templateOverrides.includes(kind)) continue;
    const local = consumerTemplatePath(repoRoot, kind);
    if (fs.existsSync(local)) paths.push(local);
  }
  return { paths: paths.sort() };
}

const ROLE_USAGE = `bee role — role law, resolved from the central harness

usage:
  bee role [list] | show <name> | path <name>

commands:
  list             (default) count line first, then one line per
                   role: <name> · <absolute path> · central |
                   project | override
  show <name>      write the selected role's Markdown to stdout
  path <name>      write the selected role's absolute path

roles live centrally in the harness repo's roles/ (README.md is
not a role); a consumer repo may keep project-specific roles of
its own and may override a central one explicitly through
.hivemind/config.toon:

  role-overrides :: <name> [ · <name> …]

an unlisted leftover consumer copy never shadows the central
file. central lookup works from any directory — no repo needed.
`;

function roleUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: `bee role: ${msg}\n\n` + ROLE_USAGE };
}

function cmdRole(rest) {
  const [sub] = rest;
  if (sub === 'help') return { code: 0, out: ROLE_USAGE, err: '' };
  if (sub === undefined || sub === 'list' || sub.startsWith('--')) {
    return roleList(sub === 'list' ? rest.slice(1) : rest);
  }
  if (sub === 'show' || sub === 'path') {
    return roleShowOrPath(sub, rest.slice(1));
  }
  return { code: 1, out: '',
    err: `bee role: unknown subcommand '${sub}'\n\n` + ROLE_USAGE };
}

function roleList(args) {
  const f = flags(args, {}, true);
  if (f.error) return roleUsageErr(f.error);
  if (f.positionals.length > 0) {
    return roleUsageErr(new Error(
      `unexpected argument '${f.positionals[0]}'`));
  }
  const repoRoot = callerRepoRoot();
  // Validate the consumer config up front (a malformed config
  // fails even when the list itself would be empty); each line
  // then resolves through the one shared path.
  const cfg = readConsumerOverrides(repoRoot);
  if (cfg.err) return { code: 1, out: '', err: 'bee role: ' + cfg.err };
  const names = new Set(centralRoleNames());
  for (const n of consumerRoleNames(repoRoot)) names.add(n);
  const lines = [];
  for (const name of [...names].sort()) {
    const r = resolveRole(name, repoRoot);
    if (r.err) return { code: 1, out: '', err: 'bee role: ' + r.err };
    lines.push(`${name} · ${r.path} · ${r.kind}`);
  }
  let out = `${lines.length} roles\n`;
  if (lines.length > 0) out += lines.map((l) => l + '\n').join('');
  return { code: 0, out, err: '' };
}

function roleShowOrPath(sub, args) {
  const f = flags(args, {}, true);
  if (f.error) return roleUsageErr(f.error);
  if (f.positionals.length !== 1 || f.positionals[0] === '') {
    return roleUsageErr(new Error(`${sub} expects exactly one <name>`));
  }
  const name = f.positionals[0];
  const r = resolveRole(name, callerRepoRoot());
  if (r.err) return { code: 1, out: '', err: 'bee role: ' + r.err };
  if (sub === 'path') {
    return { code: 0, out: r.path + '\n', err: '' };
  }
  let text;
  try {
    text = fs.readFileSync(r.path, 'utf8');
  } catch (e) {
    return { code: 1, out: '',
      err: `bee role: cannot read ${r.path}: ${e.message}\n` };
  }
  return { code: 0, out: text, err: '' };
}

// ---- design (P4 Task 4 — CLI surface over scripts/design.sh) ----
// The script is the mechanical core (determinism split): pick-up /
// implement / status exec it and pass its TOON output through; the
// machine block stays script-only territory (ADR-016). `new` is CLI
// work (file creation from the template, never a block edit).

const DESIGN_USAGE = `bee design — design docs (live → picked-up → implemented)

usage:
  bee design [status [--full]]
  bee design new "<title>" [--check]
  bee design pick-up <doc> --phase <n> [--check]
  bee design implement <doc> --phase <n> --merge <hash> [--check]

commands:
  status [--full]   every doc: name · state · phase; flags drift
                    (content changed after pick-up); --full adds
                    hash + merge. Bare 'bee design' = status.
  new "<title>"     create designs/YYYY-MM-DD-<slug>.md from
                    the resolved TEMPLATE (central, or the repo's
                    explicit override) with title + date filled
                    (machine block starts live); refuses to
                    overwrite an existing doc
  pick-up …         snapshot-commit the doc (force-add), then
                    stamp picked-up + phase + frozen hash; only live
  implement …       stamp implemented + merge hash; only picked-up

pick-up snapshots: the doc is force-added and committed at pick-up (local-fluid between pick-ups).

flags:
  --check           mutations (new/pick-up/implement): never write;
                    report what would happen
  --full            status: add hash + merge

transitions + drift live in scripts/design.sh (the core); this CLI
adds nothing on top of them. env BEE_DESIGN_DIR overrides the
designs directory for every subcommand (test seam, shared with the
script); the template for 'new' resolves centrally from the
harness's .hivemind/designs/TEMPLATE.md — or the repo's explicit
override (config.toon: template-overrides :: design).
`;

function designUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + DESIGN_USAGE };
}

function designDirOf() {
  if (process.env.BEE_DESIGN_DIR) {
    return path.resolve(process.env.BEE_DESIGN_DIR.replace(/\/$/, ''));
  }
  // Match the delegated core (scripts/design.sh repo_root): the
  // designs dir follows the CWD's git toplevel, not bee.js's repo
  // (review r1 SF2 — the family must agree wherever it runs).
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'],
    { encoding: 'utf8' });
  if (r.status !== 0) {
    return { err: 'bee design: no git repository at ' + process.cwd() +
      ' — run inside a repo (or set BEE_DESIGN_DIR)\n' };
  }
  return path.join(r.stdout.trim(), '.hivemind', 'designs');
}

function designShown(p) {
  const rel = path.relative(REPO_ROOT, p);
  return rel.startsWith('..') ? p : rel;
}

function runDesignScript(args, opts = {}) {
  // opts.cwd runs the script in another checkout (bee phase close
  // stamps designs in the closed repo); opts.prog renames it in
  // messages. No opts — behavior unchanged.
  const prog = opts.prog || 'bee design';
  const script = path.join(REPO_ROOT, 'scripts', 'design.sh');
  if (!fs.existsSync(script)) {
    return { code: 1, out: '',
      err: `${prog}: missing ${script} — check the checkout\n` };
  }
  const r = spawnSync('bash', [script, ...args], {
    encoding: 'utf8',
    cwd: opts.cwd,
    env: { ...process.env, BEE_DESIGN_PROG: prog },
  });
  if (r.error) {
    return { code: 1, out: '',
      err: `${prog}: cannot run ${script}: ${r.error.message}\n` };
  }
  return { code: r.status ?? 1, out: r.stdout ?? '', err: r.stderr ?? '' };
}

function cmdDesign(rest) {
  const [sub] = rest;
  if (sub === undefined || sub === 'status' || sub.startsWith('--')) {
    return designStatus(sub === 'status' ? rest.slice(1) : rest);
  }
  if (sub === 'new') return designNew(rest.slice(1));
  if (sub === 'pick-up') {
    return designDelegate('pick-up', rest.slice(1),
      { phase: { type: 'string' }, check: { type: 'boolean' } });
  }
  if (sub === 'implement') {
    return designDelegate('implement', rest.slice(1),
      { phase: { type: 'string' }, merge: { type: 'string' },
        check: { type: 'boolean' } });
  }
  if (sub === 'help') return { code: 0, out: DESIGN_USAGE, err: '' };
  return { code: 1, out: '',
    err: `bee design: unknown subcommand '${sub}'\n\n` + DESIGN_USAGE };
}

function designStatus(args) {
  const f = flags(args, { full: { type: 'boolean' } }, true);
  if (f.error) return designUsageErr(f.error);
  if (f.positionals.length > 0) {
    return designUsageErr(
      `bee design status: unexpected argument '${f.positionals[0]}'`);
  }
  return runDesignScript(
    f.values.full ? ['status', '--full'] : ['status']);
}

function designDelegate(sub, args, spec) {
  const f = flags(args, spec, true);
  if (f.error) return designUsageErr(f.error);
  if (f.positionals.length !== 1) {
    return designUsageErr(`bee design ${sub}: expected <doc>`);
  }
  const out = [];
  if (f.values.phase !== undefined) out.push('--phase', f.values.phase);
  if (f.values.merge !== undefined) out.push('--merge', f.values.merge);
  if (f.values.check) out.push('--check');
  return runDesignScript([sub, ...f.positionals, ...out]);
}

function designSlug(title) {
  return title.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
}

function localDateStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' +
    p(d.getDate());
}

function designNew(args) {
  const f = flags(args, { check: { type: 'boolean' } }, true);
  if (f.error) return designUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1 || pos[0] === '') {
    return designUsageErr('bee design new: expected "<title>"');
  }
  const title = pos[0];
  if (title.includes('\n')) {
    return { code: 1, out: '',
      err: 'bee design: field values must be single-line\n' };
  }
  const slug = designSlug(title);
  if (slug === '') {
    return { code: 1, out: '',
      err: `bee design new: title '${title}' yields an empty slug — ` +
        'give it letters or digits\n' };
  }
  // P12 task 1 — shared template resolution: central by default,
  // explicit consumer override when configured. BEE_DESIGN_DIR
  // still redirects only the OUTPUT directory; the repo context
  // follows cwd's git toplevel, exactly like designDirOf.
  const rt = resolveTemplate('design', callerRepoRoot());
  if (rt.err) {
    return { code: 1, out: '', err: 'bee design: ' + rt.err };
  }
  const template = rt.path;
  let text;
  try {
    text = fs.readFileSync(template, 'utf8');
  } catch (e) {
    return { code: 1, out: '',
      err: `bee design new: cannot read template ${template}: ` +
        `${e.message}\n` };
  }
  const date = localDateStamp();
  if (!text.includes('<Title>') ||
      !text.includes('**Date:** YYYY-MM-DD')) {
    return { code: 1, out: '',
      err: `bee design new: template lost a placeholder (<Title> or ` +
        `**Date:** YYYY-MM-DD) — hand-fix ${template}, then re-run\n` };
  }
  text = text.replace('<Title>', () => title) // replacer fn: $-sequences in titles stay literal (review r1 SF1)
    .replace('**Date:** YYYY-MM-DD', `**Date:** ${date}`);
  const dir = designDirOf();
  if (dir.err) return { code: 1, out: '', err: dir.err };
  const file = path.join(dir, `${date}-${slug}.md`);
  if (fs.existsSync(file)) {
    return { code: 1, out: '',
      err: `bee design new: ${designShown(file)} already exists — ` +
        `refusing to overwrite\n` +
        `fix: pick a different title, or continue the existing doc ` +
        `— bee design status\n` };
  }
  if (f.values.check) {
    return { code: 0, out: `--check: would create ${designShown(file)} ` +
      `from ${designShown(template)}\n` +
      `# ${title} — design note\n**Date:** ${date}\n`, err: '' };
  }
  try {
    fs.mkdirSync(dir, { recursive: true });
    atomicWrite(file, text);
  } catch (e) {
    return { code: 1, out: '',
      err: `bee design new: cannot write ${file}: ${e.message}\n` };
  }
  return { code: 0,
    out: `created ${designShown(file)}\n` +
      `next: fill the sections, get the keeper's blessing, then ` +
      `bee design pick-up ${designShown(file)} --phase <n>\n`,
    err: '' };
}

// ---- verify (P4 Task 5 — plan-header checks + logbook evidence) ----
// The plan's machine header names the checks (the contract in
// skills/loop/bee-plan/assets/plan-template.md); bee verify runs
// them, link-checks changed docs, structure-checks the repo map
// (Task 8), and emits the logbook entry a state move needs
// (ADR-006: the entry IS the evidence).

const VERIFY_USAGE = `bee verify — run a plan's header checks, record the evidence

usage:
  bee verify --plan <path> [--task <n>] [--base <ref>] [--record] [--check]

flags:
  --plan <path>   the plan to verify; its machine header names the
                  checks
  --task <n>      run only task-<n>'s checks (default: all)
  --base <ref>    link-check base ref (default main): every
                  repo-relative markdown link in docs changed in
                  git diff <base>..HEAD is resolved; broken → FAIL
  --record        write the logbook entry even on FAIL (a run with
                  passing checks writes it by default)
  --role <role>   producing role stamped in the entry (default bee)
  --check         never write; preview the logbook entry
  --logbook <dir> internal: logbook directory
                  (default <plan-root>/.hivemind/logbook)

checks contract (plan machine header; one entry per task):
  checks:
    - id: task-<n>
      cmd: <command proving the step>   (optional)
      expect: exit 0                    (only form this phase)
      files: [<path>, <path>]           (optional; must exist)
  cmd and files are individually optional; at least one required.

output: TOON — task-<n> · cmd · PASS|FAIL · note; every FAIL carries
a fix: line (ruling 4 — agent-facing self-correction); exit 1 on
any FAIL. structure: runs scripts/structure-check.sh (beside this
CLI) against the plan root when it carries scripts/structure.map;
skips with a note otherwise (other repos adopt by adding a map).
logbook entry <plan-slug>-task<n>-verify-<rN>.md (one per
task checked; next free rN): machine header (role, date, verdict,
checks-run, plan path + hash, task, links); prose body only for
anomalies (empty body = clean run).
`;

function verifyUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + VERIFY_USAGE };
}

// Parse a plan's FIRST <!-- machine … --> block. Only the first —
// verbatim template blocks inside the plan's fenced code also
// open with '<!-- machine'. Returns { header } or { err }.
export function parsePlanHeader(text, label = 'the plan') {
  const lines = text.split('\n');
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/<!--\s*machine/.test(lines[i])) { start = i; break; }
  }
  if (start === -1) {
    return { err: `bee verify: ${label} has no <!-- machine --> header — ` +
      'plans carry one; shape: ' +
      'skills/loop/bee-plan/assets/plan-template.md\n' };
  }
  let end = -1;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].trim().startsWith('-->')) { end = i; break; }
  }
  if (end === -1) {
    return { err: `bee verify: ${label} machine header never closes ` +
      '(missing -->)\n' };
  }
  const header = { phase: '', validation: '', stateSource: '',
    design: '', suite: '', targets: [], checks: [] };
  let mode = 'none';
  let cur = null;
  for (let i = start + 1; i < end; i++) {
    const raw = lines[i];
    const t = raw.trim();
    if (t === '') continue;
    const indent = raw.length - raw.trimStart().length;
    if (t.startsWith('- ')) {
      const rest = t.slice(2).trim();
      if (mode === 'targets') {
        const m = /^(.*?)\s*\((create|modify)\)$/.exec(rest);
        header.targets.push(m
          ? { path: m[1], verb: m[2] }
          : { path: rest, verb: '' });
      } else if (mode === 'checks') {
        cur = { line: i + 1 };
        header.checks.push(cur);
        const bm = /^([A-Za-z-]+):\s*(.*)$/.exec(rest);
        if (bm && ['id', 'cmd', 'expect', 'files'].includes(bm[1])) {
          cur[bm[1]] = bm[2].trim();
        }
      }
      continue;
    }
    const m = /^([A-Za-z-]+):\s*(.*)$/.exec(t);
    if (!m) continue; // stray line — ignore
    const key = m[1], val = m[2].trim();
    if (indent === 0) {
      cur = null;
      if (key === 'targets') { mode = 'targets'; continue; }
      if (key === 'checks') { mode = 'checks'; continue; }
      mode = 'none';
      if (key === 'phase') header.phase = val;
      else if (key === 'validation') header.validation = val;
      else if (key === 'state-source') header.stateSource = val;
      else if (key === 'design') header.design = val;
      else if (key === 'suite') header.suite = val;
      // unknown top-level keys: ignored (forward-compatible)
      continue;
    }
    // indented key while collecting checks → sub-field of the
    // current entry (bullets are '- …'; sub-fields sit deeper)
    if (mode === 'checks' && cur &&
        ['id', 'cmd', 'expect', 'files'].includes(key)) {
      cur[key] = val;
    }
  }
  const seen = new Set();
  for (const ch of header.checks) {
    if (!/^task-\d+$/.test(ch.id ?? '')) {
      return { err: `bee verify: checks entry (machine line ${ch.line}) ` +
        `needs id: task-<n>` +
        (ch.id !== undefined ? ` — got '${ch.id}'` : '') +
        ' — see the checks contract in ' +
        'skills/loop/bee-plan/assets/plan-template.md\n' };
    }
    if (seen.has(ch.id)) {
      return { err: `bee verify: duplicate checks id '${ch.id}' — ` +
        'one entry per task\n' };
    }
    seen.add(ch.id);
    ch.n = Number(ch.id.slice(5));
    ch.filesList = ch.files === undefined ? []
      : ch.files.replace(/^\[/, '').replace(/\]$/, '')
          .split(',').map((s) => s.trim()).filter((s) => s !== '');
    if (ch.cmd === undefined && ch.filesList.length === 0) {
      return { err: `bee verify: checks entry '${ch.id}' has neither ` +
        'cmd nor files — at least one is required\n' };
    }
    if (ch.expect !== undefined && ch.expect !== 'exit 0') {
      return { err: `bee verify: checks entry '${ch.id}': ` +
        `expect '${ch.expect}' — expect: exit 0 is the only form ` +
        'this phase\n' };
    }
  }
  return { header };
}

function verifyTimeoutMs() {
  return Number(process.env.BEE_VERIFY_TIMEOUT_MS ?? 600000);
}

function firstOutputLine(r) {
  const src = (r.stderr || '') + '\n' + (r.stdout || '');
  for (const l of src.split('\n')) {
    if (l.trim() !== '') return truncText(l.trim(), 80);
  }
  return '';
}

function runCheckEntry(ch, root, full = false) {
  const notes = [];
  const fixes = [];
  let pass = true;
  if (ch.cmd !== undefined) {
    // review r1 fix: strip the Node test-runner's child-mode marker
    // (NODE_TEST_CONTEXT) — a `node --test` check cmd spawned from
    // inside a test-runner process inherits it and silently exits 0
    // on failure; the check's verdict must be the command's own.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync('sh', ['-c', ch.cmd], {
      cwd: root, encoding: 'utf8',
      timeout: verifyTimeoutMs(), env,
    });
    const timedOut = (r.signal === 'SIGTERM' && r.error !== undefined) ||
      (r.error !== undefined && r.error.code === 'ETIMEDOUT');
    if (timedOut || (r.signal && r.error === undefined)) {
      // review r1 fix: timeout/signal checked FIRST — a hung command
      // lands in "did not finish", not the misleading "make it runnable"
      pass = false;
      notes.push(`${timedOut ? 'timeout' : 'signal'} ${r.signal ?? ''}` +
        ` (after ${verifyTimeoutMs() / 1000}s)`);
      fixes.push(`fix: '${truncText(ch.cmd, 50)}' did not finish — ` +
        'repair or shorten it');
    } else if (r.error) {
      pass = false;
      notes.push(`cannot run: ${r.error.message}`);
      fixes.push(`fix: make '${truncText(ch.cmd, 50)}' runnable`);
    } else if (r.status === 0) {
      notes.push('exit 0');
    } else {
      pass = false;
      const l = firstOutputLine(r);
      notes.push(`exit ${r.status}` + (l ? `: ${l}` : ''));
      fixes.push(`fix: run '${truncText(ch.cmd, 50)}' and repair what ` +
        'it reports until exit 0');
    }
  }
  if (ch.filesList.length > 0) {
    const missing = ch.filesList.filter(
      (p) => !fs.existsSync(path.resolve(root, p)));
    if (missing.length > 0) {
      pass = false;
      notes.push(`missing: ${missing.join(', ')}`);
      for (const p of missing) {
        fixes.push(`fix: ${p} — place it or fix the path`);
      }
    } else {
      notes.push(`${ch.filesList.length} file` +
        (ch.filesList.length === 1 ? '' : 's'));
    }
  }
  const shown = ch.cmd !== undefined
    ? (full ? ch.cmd : truncText(ch.cmd, 60))
    : `files: ${full ? ch.filesList.join(', ')
      : truncText(ch.filesList.join(', '), 40)}`;
  return { id: ch.id, n: ch.n, pass, note: notes.join(' · '), fixes,
    shown };
}

// Links: every repo-relative markdown link in a changed doc must
// resolve. Fenced code blocks are excluded; URLs, anchors,
// absolute paths, and ~ paths are not repo-relative.
function isRepoRelativeLink(t) {
  if (t === '') return false;
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(t)) return false; // scheme
  if (t.startsWith('#') || t.startsWith('/') || t.startsWith('~')) {
    return false;
  }
  return true;
}

function docLinkFindings(root, doc) {
  const abs = path.join(root, doc);
  const text = fs.readFileSync(abs, 'utf8');
  const findings = [];
  let nLinks = 0;
  let inFence = false;
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) { inFence = !inFence; continue; }
    if (inFence) continue;
    // Inline-code spans are skipped the way fences are: docs show
    // link EXAMPLES in backticks, not links to check (task-6
    // deviation fix — the task-5 review's latent-edge note (c),
    // applied after its own examples bit for real).
    const bare = lines[i].replace(/``.*?``/g, '')
      .replace(/`[^`]*`/g, '');
    const targets = [];
    // Angle-bracketed destinations get their own branch so spaced
    // targets (<a b.md>) capture whole (same note, edge (a)).
    for (const m of bare
      .matchAll(/\[[^\]]*\]\(\s*(?:<([^<>]*)>|<?([^)\s<>]+)>?[^)]*\))/g)) {
      targets.push(m[1] ?? m[2]);
    }
    for (const m of bare
      .matchAll(/^\s{0,3}\[[^\]]+\]:\s*(?:<([^<>]*)>|([^\s<>]+))/g)) {
      targets.push(m[1] ?? m[2]);
    }
    for (const t of targets) {
      const clean = t.split('#')[0];
      if (!isRepoRelativeLink(clean)) continue;
      nLinks++;
      if (!fs.existsSync(path.resolve(path.dirname(abs), clean))) {
        findings.push({ doc, line: i + 1, target: clean });
      }
    }
  }
  return { nLinks, findings };
}

function changedDocsForLinks(root, base) {
  const inside = spawnSync('git',
    ['rev-parse', '--is-inside-work-tree'],
    { cwd: root, encoding: 'utf8' });
  if (inside.status !== 0) {
    return { skip: 'no git repo at plan root — link-check needs git' };
  }
  const r = spawnSync('git', ['diff', '--name-only', `${base}..HEAD`],
    { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) {
    return { err: `bee verify: --base '${base}' does not resolve (` +
      `${firstOutputLine(r) || 'git exit ' + r.status}) — ` +
      `fix: pass a ref that exists here: git -C . rev-parse ${base}\n` };
  }
  return { docs: r.stdout.split('\n').filter(Boolean)
    .filter((f) => f.endsWith('.md'))
    .filter((f) => fs.existsSync(path.join(root, f))) };
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function nextVerifyRound(logbookDir, stem, taskN) {
  let max = 0;
  let names = [];
  try {
    names = fs.readdirSync(logbookDir);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const re = new RegExp(
    `^${escapeRe(stem)}-task${taskN}-verify-r(\\d+)\\.md$`);
  for (const n of names) {
    const m = re.exec(n);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

function verifyEntryText(role, verdict, checksRun, planShown, planHash,
  taskN, anomalies) {
  let e = '<!-- machine\n' +
    `role: ${role}\n` +
    `date: ${isoStampLocal()}\n` +
    `verdict: ${verdict}\n` +
    `checks-run: ${checksRun}\n` +
    `plan: ${planShown} @ ${planHash}\n` +
    `task: task-${taskN}\n` +
    // links: the cross-link slot from birth — related entry paths,
    // comma-separated, '-' while none exist (P5 Task 2)
    'links: -\n' +
    '-->\n';
  if (anomalies && anomalies.trim() !== '') {
    e += '\n' + anomalies.trimEnd() + '\n';
  }
  return e;
}

// D9 (P8 Task 5): is the checkout at <root> the repo's MAIN
// checkout? `git rev-parse --git-common-dir` (absolute) equal
// to the checkout's own .git → main; any other value → the
// checkout is a linked worktree. No git at all → { noGit } —
// callers skip silently.
function isMainCheckout(root) {
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute',
    '--git-common-dir'], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) return { noGit: true };
  const norm = (p) => {
    try {
      return fs.realpathSync(p);
    } catch (e) {
      return path.resolve(p);
    }
  };
  return { main: norm(r.stdout.trim()) ===
    norm(path.join(root, '.git')) };
}

function cmdVerify(rest) {
  if (rest[0] === 'help') {
    return { code: 0, out: VERIFY_USAGE, err: '' };
  }
  const f = flags(rest, {
    plan: { type: 'string' },
    task: { type: 'string' },
    base: { type: 'string' },
    record: { type: 'boolean' },
    check: { type: 'boolean' },
    role: { type: 'string' },
    logbook: { type: 'string' },
    full: { type: 'boolean' },
  });
  if (f.error) return verifyUsageErr(f.error);
  if (f.values.plan === undefined) {
    return verifyUsageErr('bee verify: --plan <path> is required — ' +
      'fix: e.g. bee verify --plan .hivemind/plans/<slug>.md');
  }
  const planPath = path.resolve(f.values.plan);
  let text;
  try {
    text = fs.readFileSync(planPath, 'utf8');
  } catch (e) {
    return { code: 1, out: '',
      err: `bee verify: cannot read ${planPath}: ${e.message} — ` +
        'fix: point --plan at an existing plan\n' };
  }
  const parsed = parsePlanHeader(text, planPath);
  if (parsed.err) return { code: 1, out: '', err: parsed.err };
  const header = parsed.header;

  let scope = header.checks;
  if (f.values.task !== undefined) {
    if (!/^\d+$/.test(f.values.task)) {
      return verifyUsageErr(`bee verify: --task expects a task number, ` +
        `got '${f.values.task}'`);
    }
    const id = 'task-' + f.values.task;
    scope = header.checks.filter((c) => c.id === id);
    if (scope.length === 0) {
      const ids = header.checks.map((c) => c.id).join(', ');
      return { code: 1, out: '',
        err: `bee verify: no check '${id}' in ${planPath} — ` +
          (ids !== '' ? `checks here: ${ids}`
            : 'the plan declares no checks') +
          '\nfix: run without --task for all checks, or use a ' +
          'number from the list\n' };
    }
  }

  const planDir = path.dirname(planPath);
  const rootR = spawnSync('git', ['rev-parse', '--show-toplevel'],
    { cwd: planDir, encoding: 'utf8' });
  const planRoot = rootR.status === 0
    ? rootR.stdout.trim() : planDir;

  const results = scope.map((ch) =>
    runCheckEntry(ch, planRoot, f.values.full === true));

  const base = f.values.base ?? 'main';
  const lc = changedDocsForLinks(planRoot, base);
  if (lc.err) return { code: 1, out: '', err: lc.err };
  let linksLine;
  const linkFindings = [];
  if (lc.skip) {
    linksLine = `links · skipped · ${lc.skip}`;
  } else {
    let nLinks = 0;
    for (const doc of lc.docs) {
      const r = docLinkFindings(planRoot, doc);
      nLinks += r.nLinks;
      linkFindings.push(...r.findings);
    }
    linksLine = `links · ${lc.docs.length} docs · ` +
      (linkFindings.length === 0 ? 'PASS' : 'FAIL') +
      ` · ${nLinks} links checked` +
      (linkFindings.length > 0
        ? `, ${linkFindings.length} broken` : '');
  }

  // Structure (Task 8 — manifest map): runs bee's own shipped
  // scripts/structure-check.sh against the plan root whenever the
  // repo carries scripts/structure.map (skips with a note when
  // not — other repos adopt by adding a map). Findings fail the
  // run like link findings do.
  const mapPath = path.join(planRoot, 'scripts', 'structure.map');
  let structureLine;
  const structureFindings = [];
  if (!fs.existsSync(mapPath)) {
    structureLine = 'structure · skipped · no scripts/structure.map ' +
      'at the plan root — add one to adopt the structure check';
  } else {
    const sr = spawnSync('bash',
      [path.join(REPO_ROOT, 'scripts', 'structure-check.sh'), planRoot],
      { cwd: planRoot, encoding: 'utf8', timeout: verifyTimeoutMs() });
    const sLines = (sr.stdout ?? '').split('\n')
      .map((l) => l.trimEnd()).filter((l) => l !== '');
    const sTimedOut = (sr.signal === 'SIGTERM' && sr.error !== undefined) ||
      (sr.error !== undefined && sr.error.code === 'ETIMEDOUT');
    if (sTimedOut || (sr.signal && sr.error === undefined)) {
      // review r1 fix: timeout/signal checked FIRST (the task-5
      // lesson) — a hung check lands in "did not finish"
      structureLine = 'structure · FAIL · ' +
        (sTimedOut ? 'timeout' : 'signal') + ' ' + (sr.signal ?? '');
      structureFindings.push('fix: structure-check.sh did not ' +
        'finish — repair or shorten it');
    } else if (sr.error) {
      structureLine = 'structure · FAIL · cannot run: ' + sr.error.message;
      structureFindings.push('fix: bee needs scripts/' +
        'structure-check.sh beside bin/bee.js — restore it or drop ' +
        'the map');
    } else if (sr.status === 0) {
      structureLine = 'structure · map · PASS · ' +
        (sLines[0] ?? '0 findings');
    } else {
      structureLine = 'structure · map · FAIL · ' +
        (sLines[0] ?? `exit ${sr.status}`);
      structureFindings.push(...sLines.slice(1));
      if (sLines.length <= 1) {
        structureFindings.push('structure-check.sh: ' +
          (firstOutputLine(sr) || `exit ${sr.status}`));
      }
    }
  }

  const nPass = results.filter((r) => r.pass).length;
  const nFail = results.length - nPass;

  // D9 (P8 Task 5) — merge-level worktree suite: once the
  // declared checks pass at merge or phase level, re-run the
  // plan's suite in a throwaway --detach worktree of HEAD, but
  // only from the MAIN checkout. The class it catches: suites
  // green only at the checkout they were written in (hardcoded
  // checkout paths in tests). A verify already inside a linked
  // worktree skips with a note; a plan without a suite line
  // (or below merge level, or no git) skips silently. Reuses
  // phaseSuiteGate's throwaway path — same env hygiene
  // (NODE_TEST_CONTEXT strip), timeout, and cleanup.
  const suiteCmd = (header.suite || '').trim();
  let suiteLine = null;
  const suiteFindings = [];
  if (suiteCmd !== '' && results.length > 0 && nFail === 0 &&
      (header.validation === 'merge' ||
        header.validation === 'phase' ||
        header.validation === 'release')) {
    const mc = isMainCheckout(planRoot);
    if (!mc.noGit && !mc.main) {
      suiteLine = 'suite · skipped · already inside a linked ' +
        'worktree (D9)';
    } else if (!mc.noGit) {
      const g = phaseSuiteGate(planRoot, 'HEAD', suiteCmd, null,
        false);
      if (g.err) {
        suiteLine = `suite · ${truncText(suiteCmd, 60)} · FAIL · ` +
          `cannot create worktree: ${g.err}`;
        suiteFindings.push('fix: git worktree add --detach <tmp> ' +
          'HEAD at the plan root failed — clear what it reports, ' +
          'then re-run');
      } else if (g.pass) {
        suiteLine = `suite · ${truncText(suiteCmd, 60)} · PASS · ` +
          `${g.note} · worktree re-run of HEAD`;
      } else {
        suiteLine = `suite · ${truncText(suiteCmd, 60)} · FAIL · ` +
          `${g.note} · worktree re-run of HEAD`;
        suiteFindings.push('fix: the suite fails in a fresh ' +
          'worktree of HEAD — run it from a new checkout and repair ' +
          'what it reports (a checkout-derived path is the usual ' +
          'suspect)');
      }
    }
  }

  const anyFail = nFail > 0 || linkFindings.length > 0 ||
    structureFindings.length > 0 || suiteFindings.length > 0;
  let out = '';
  if (results.length === 0) {
    out += '0 checks\n' +
      'fix: add a checks: block to the plan machine header — one ' +
      'entry per task (skills/loop/bee-plan/assets/plan-template.md)\n';
  } else {
    out += `${results.length} checks · ${nPass} pass · ${nFail} fail\n`;
  }
  for (const r of results) {
    out += `${r.id} · ${r.shown} · ${r.pass ? 'PASS' : 'FAIL'} · ` +
      `${r.note}\n`;
    for (const fx of r.fixes) out += `  ${fx}\n`;
  }
  out += linksLine + '\n';
  for (const b of linkFindings) {
    out += `  ${b.doc}:${b.line} → ${b.target}\n`;
    out += `  fix: repair the link or the target (${b.target})\n`;
  }
  out += structureLine + '\n';
  for (const l of structureFindings) {
    out += `  ${l}\n`;
  }
  if (suiteLine !== null) {
    out += suiteLine + '\n';
    for (const l of suiteFindings) {
      out += `  ${l}\n`;
    }
  }

  // Logbook emission: one entry per task checked; written when
  // the run passed (evidence), or with --record (a failing round
  // still records). --check previews; 0 checks → nothing to
  // evidence.
  const checksRun = results.length;
  const stem = path.basename(planPath, '.md');
  const logbookDir = f.values.logbook !== undefined
    ? path.resolve(f.values.logbook)
    : path.join(planRoot, '.hivemind', 'logbook');
  const relPlan = path.relative(planRoot, planPath);
  const hashR = spawnSync('git', ['log', '-1', '--format=%h', '--', relPlan],
    { cwd: planRoot, encoding: 'utf8' });
  const planHash = hashR.status === 0 && hashR.stdout.trim() !== ''
    ? hashR.stdout.trim() : '-';
  const planShown = designShown(planPath);
  const role = f.values.role || 'bee';

  if (f.values.record && checksRun === 0) {
    out += 'logbook: not written (0 checks ran — nothing to record)\n';
  }
  // review r1 fix: unscoped full runs write only with --record (a
  // status-shaped sweep must not mint one entry per task); scoped
  // --task runs keep writing on success as the loop's evidence.
  // task-6 deviation fix: link findings fail the run too — any
  // FAIL (checks OR links) records nothing without --record, per
  // the documented contract (a scoped link-FAIL used to mint an
  // unintended entry).
  const scoped = f.values.task !== undefined;
  const willWrite = checksRun > 0 &&
    (scoped ? (!anyFail || f.values.record === true)
      : f.values.record === true);
  if (checksRun > 0 && nFail === 0 && !scoped && !f.values.record) {
    out += 'logbook: not written (unscoped run — pass --task <n> or ' +
      '--record to evidence)\n';
  }
  if (scoped && anyFail && !f.values.record) {
    out += 'logbook: not written (FAIL — pass --record to capture ' +
      'this round)\n';
  }
  if (willWrite) {
    const byTask = new Map();
    let wrote = 0;
    for (const r of results) {
      if (!byTask.has(r.n)) byTask.set(r.n, []);
      byTask.get(r.n).push(r);
    }
    for (const [n, trs] of byTask) {
      const taskFail = trs.filter((r) => !r.pass);
      const verdict = taskFail.length === 0 &&
        linkFindings.length === 0 &&
        structureFindings.length === 0 &&
        suiteFindings.length === 0 ? 'PASS' : 'FAIL';
      let anomalies = '';
      for (const r of taskFail) {
        anomalies += `${r.id} · ${r.shown} · FAIL · ${r.note}\n`;
        for (const fx of r.fixes) anomalies += `${fx}\n`;
      }
      if (linkFindings.length > 0) {
        anomalies += linksLine + '\n';
        for (const b of linkFindings) {
          anomalies += `${b.doc}:${b.line} → ${b.target}\n`;
        }
      }
      if (structureFindings.length > 0) {
        anomalies += structureLine + '\n';
        for (const l of structureFindings) {
          anomalies += `${l}\n`;
        }
      }
      if (suiteFindings.length > 0) {
        anomalies += suiteLine + '\n';
        for (const l of suiteFindings) {
          anomalies += `${l}\n`;
        }
      }
      const round = nextVerifyRound(logbookDir, stem, n);
      const file = path.join(logbookDir,
        `${stem}-task${n}-verify-r${round}.md`);
      const entry = verifyEntryText(role, verdict, trs.length,
        planShown, planHash, n, anomalies);
      if (f.values.check) {
        out += `--check: would write ${designShown(file)}\n${entry}`;
      } else {
        try {
          fs.mkdirSync(logbookDir, { recursive: true });
          atomicWrite(file, entry);
        } catch (e) {
          return { code: 1, out: '',
            err: `bee verify: cannot write ${file}: ${e.message}\n` };
        }
        out += `logbook: ${designShown(file)}\n`;
        wrote++;
      }
    }
    if (wrote > 0 && !anyFail) {
      // AXI P9: one next-step line rides the mutation — the entry
      // is the evidence bee task move done requires. FAIL runs
      // never take the hint: --record exists to capture failed
      // rounds, and a FAIL entry is not done-evidence (review r1).
      out += 'next: bee task move <plan> <task-n> done --record ' +
        '<entry above>\n';
    }
  }
  return { code: anyFail ? 1 : 0, out, err: '' };
}

// ---- logbook (P5 Task 2 — headers from birth, stamp, index) ----
// Entries born under this CLI carry the full machine header
// (verifyEntryText); `stamp` mints the same shape onto the legacy
// corpus in one scripted pass, and `index` derives from headers —
// no regex over prose. Field order everywhere: role, date,
// verdict, checks-run, plan, task, links.

const LOGBOOK_TASK_RE = /^(.+)-task(\d+)-(verify|review)-r(\d+)\.md$/;

const LOGBOOK_USAGE = `bee logbook — entry headers: derived index, legacy stamp

usage:
  bee logbook [index] [--logbook <dir>]
  bee logbook stamp [--logbook <dir>] [--check]
  bee logbook compact <phase> [--logbook <dir>]

flags:
  --logbook <dir>  internal: logbook directory
                   (default <repo-root>/.hivemind/logbook)
  --phases <dir>   internal: phase-list directory (compact)
                   (default <repo-root>/.hivemind/phases)
  --check          never write; report what would happen
                   (stamp, compact)

index (default): one TOON line per task-tier entry, derived from
its machine block — file :: role :: date :: task :: verdict,
sorted by filename; any missing field renders '-'. Task-tier
entries match <plan-slug>-task<n>-verify|review-r<N>.md; every
other file is out of scope. Derived on demand; writes nothing.

stamp: one scripted pass over the logbook dir. Legacy task-tier
entries gain a machine block — role from the body's Role: line
(bold or plain), date from the file's last-commit committer date
(git %cI), verdict from the body's '**Verdict:**' line,
checks-run: - (no countable source for past runs), plan path from
the filename stem with the plan's last-commit hash ('-' when the
plan has no history). Entries already carrying a block but
missing task:/links: are topped up from their filename, inserted
after plan: (header field order). A field that cannot be derived
lands on the hand-fix list with the file named and its missing
fields — hand-add the machine lines, re-run; the pass exits 1
while any remain. Non-matching files are skipped and reported as
out-of-scope (not errors). Idempotent: nothing to stamp → exit 0.

compact <phase>: rewrite the phase's entries to their machine
block + one marker line ('compacted at phase close; full text in
git history'). An entry belongs to <phase> when its machine
plan: path equals a plan linked in the phase's row of the phase
list (<repo-root>/.hivemind/phases/<project>.md) — the list is
the plan↔phase source of truth; plan files need no headers.
Rows with plan — match nothing: 0 entries, exit 0. A missing
phase list or row fails loud naming it. Task-tier files only;
a task-tier file with no machine block fails loud (run
bee logbook stamp first). Entries whose body is already only
the marker line are skipped — idempotent. --check lists what
would compact, writes nothing.
`;

function logbookUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + LOGBOOK_USAGE };
}

function logbookDirOf(p, cmd) {
  if (p) return { path: path.resolve(p) };
  return defaultStorePath(cmd, 'logbook');
}

function cmdLogbook(rest) {
  const [sub] = rest;
  if (sub === undefined || sub === 'index' || sub.startsWith('--')) {
    return logbookIndex(sub === 'index' ? rest.slice(1) : rest);
  }
  if (sub === 'stamp') return logbookStamp(rest.slice(1));
  if (sub === 'compact') return logbookCompact(rest.slice(1));
  if (sub === 'help') return { code: 0, out: LOGBOOK_USAGE, err: '' };
  return { code: 1, out: '',
    err: `bee logbook: unknown subcommand '${sub}'\n\n` +
      LOGBOOK_USAGE };
}

// First <!-- machine … --> block of a logbook entry. Returns
// { start, end, fields } — line indexes into split('\n') plus the
// parsed top-level key: value lines — or null when the file
// carries no block. An unterminated block reads as none (the
// stamp pass mints a fresh one at the top; the stray fragment
// stays in the body). Marker matches inside a fenced code
// block don't count — a quoted block is evidence, not the
// file's own (fence state toggles on every ``` line).
function entryBlockOf(text) {
  const lines = text.split('\n');
  let start = -1;
  let fenced = false;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t.startsWith('```')) { fenced = !fenced; continue; }
    if (!fenced && /<!--\s*machine/.test(lines[i])) {
      start = i; break;
    }
  }
  if (start === -1) return null;
  let end = -1;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].trim().startsWith('-->')) { end = i; break; }
  }
  if (end === -1) return null;
  const fields = {};
  for (let i = start + 1; i < end; i++) {
    const m = /^([A-Za-z-]+):\s*(.*)$/.exec(lines[i]);
    if (m) fields[m[1]] = m[2].trim();
  }
  return { start, end, fields };
}

// git output or null (non-repo, git error, empty) — the stamp
// pass treats null as "no source", never as a crash.
function gitOut(cwd, args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.error || r.status !== 0) return null;
  const t = r.stdout.trim();
  return t === '' ? null : t;
}

function logbookStamp(args) {
  const f = flags(args, {
    check: { type: 'boolean' },
    logbook: { type: 'string' },
  });
  if (f.error) return logbookUsageErr(f.error);
  const dp = logbookDirOf(f.values.logbook, 'logbook stamp');
  if (dp.err) return { code: 1, out: '', err: dp.err };
  const dir = dp.path;
  let names;
  try {
    names = fs.readdirSync(dir).sort();
  } catch (e) {
    if (e.code === 'ENOENT') {
      return { code: 0, out: `0 entries · nothing to stamp\n` +
        `logbook: ${dir}\n`, err: '' };
    }
    return { code: 1, out: '',
      err: `bee logbook stamp: cannot read ${dir}: ${e.message}\n` };
  }
  const gitRoot = gitOut(dir, ['rev-parse', '--show-toplevel']);
  const stamped = [];
  const topped = [];
  const hand = [];
  const oos = [];
  for (const name of names) {
    const m = LOGBOOK_TASK_RE.exec(name);
    if (!m) { oos.push(name); continue; }
    const stem = m[1];
    const taskN = m[2];
    const file = path.join(dir, name);
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch (e) {
      hand.push({ name, missing: [`unreadable: ${e.message}`] });
      continue;
    }
    const block = entryBlockOf(text);
    if (block) {
      const add = [];
      if (block.fields.task === undefined) {
        add.push(`task: task-${taskN}`);
      }
      if (block.fields.links === undefined) add.push('links: -');
      if (add.length === 0) continue; // complete — nothing to do
      const lines = text.split('\n');
      // insert after plan: when present (header field order),
      // else just before the closing -->
      let at = block.end;
      for (let i = block.start + 1; i < block.end; i++) {
        if (/^plan:/.test(lines[i])) { at = i + 1; break; }
      }
      lines.splice(at, 0, ...add);
      if (!f.values.check) {
        announceWrite(file);
        atomicWrite(file, lines.join('\n'));
      }
      topped.push(`${name} + ${add.map((a) => a.split(':')[0]).join(', ')}`);
      continue;
    }
    // legacy entry: derive every field from body + git + filename
    const missing = [];
    let role = null;
    for (const line of text.split('\n')) {
      const rm = /^\*{0,2}Role:\*{0,2} ([A-Za-z][A-Za-z0-9-]*)/.exec(line);
      if (rm) { role = rm[1]; break; }
    }
    if (role === null) missing.push('role');
    let date = null;
    if (gitRoot) {
      date = gitOut(gitRoot,
        ['log', '--format=%cI', '-1', '--', path.relative(gitRoot, file)]);
    }
    if (date === null) missing.push('date');
    let verdict = null;
    for (const line of text.split('\n')) {
      const vm = /^\*\*Verdict:\*\* (\w+)/.exec(line);
      if (vm) { verdict = vm[1]; break; }
    }
    if (verdict === null) missing.push('verdict');
    if (missing.length > 0) { hand.push({ name, missing }); continue; }
    const planRel = `.hivemind/plans/${stem}.md`;
    const hash = gitRoot
      ? (gitOut(gitRoot, ['log', '-1', '--format=%h', '--', planRel]) ?? '-')
      : '-';
    const header = '<!-- machine\n' +
      `role: ${role}\n` +
      `date: ${date}\n` +
      `verdict: ${verdict}\n` +
      'checks-run: -\n' +
      `plan: ${planRel} @ ${hash}\n` +
      `task: task-${taskN}\n` +
      'links: -\n' +
      '-->\n\n';
    if (!f.values.check) {
      announceWrite(file);
      atomicWrite(file, header + text);
    }
    stamped.push(name);
  }
  let out = `${stamped.length} stamped · ${topped.length} topped-up · ` +
    `${hand.length} hand-fix · ${oos.length} out-of-scope\n`;
  for (const s of stamped) out += `stamped: ${s}\n`;
  for (const t of topped) out += `topped-up: ${t}\n`;
  for (const h of hand) {
    out += `hand-fix: ${h.name} — missing ${h.missing.join(', ')}\n`;
  }
  for (const o of oos) out += `out-of-scope: ${o}\n`;
  if (hand.length > 0) {
    out += 'fix: hand-add the missing machine lines to each named ' +
      'file, then re-run bee logbook stamp\n';
    return { code: 1, out, err: '' };
  }
  if (!f.values.check && stamped.length + topped.length > 0) {
    out += 'next: bee logbook index shows the derived view\n';
  }
  return { code: 0, out, err: '' };
}

function logbookIndex(args) {
  const f = flags(args, {
    logbook: { type: 'string' },
  });
  if (f.error) return logbookUsageErr(f.error);
  const dp = logbookDirOf(f.values.logbook, 'logbook index');
  if (dp.err) return { code: 1, out: '', err: dp.err };
  const dir = dp.path;
  let names;
  try {
    names = fs.readdirSync(dir).sort();
  } catch (e) {
    if (e.code === 'ENOENT') {
      return { code: 0, out: `0 entries\nlogbook: ${dir}\n`, err: '' };
    }
    return { code: 1, out: '',
      err: `bee logbook index: cannot read ${dir}: ${e.message}\n` };
  }
  const rows = [];
  for (const name of names) {
    if (!LOGBOOK_TASK_RE.test(name)) continue;
    let fields = {};
    try {
      const b = entryBlockOf(
        fs.readFileSync(path.join(dir, name), 'utf8'));
      if (b) fields = b.fields;
    } catch (e) { /* unreadable — every field renders '-' */ }
    rows.push([name, fields.role ?? '-', fields.date ?? '-',
      fields.task ?? '-', fields.verdict ?? '-'].join(' :: '));
  }
  let out = `${rows.length} entries\n`;
  for (const r of rows) out += r + '\n';
  return { code: 0, out, err: '' };
}

const LOGBOOK_COMPACT_MARKER =
  'compacted at phase close; full text in git history';

// Plan paths linked in a phase's row of the phase list. The
// list is the plan↔phase source of truth — plan files
// themselves are never read. Returns { plans, file } or
// { err }. A row with plan — yields plans: [] (matches
// nothing — a clean no-op for compact).
function phaseRowPlans(phasesDir, phase) {
  let names;
  try {
    names = fs.readdirSync(phasesDir).sort();
  } catch (e) {
    return { err: `bee logbook compact: cannot read phase list ` +
      `${phasesDir}: ${e.message}\n` };
  }
  const files = names.filter((n) => n.endsWith('.md') &&
    n !== 'TEMPLATE.md');
  if (files.length === 0) {
    return { err: `bee logbook compact: no phase list in ` +
      `${phasesDir} (expected <project>.md)\n` };
  }
  const hits = [];
  const known = [];
  for (const name of files) {
    let text;
    try {
      text = fs.readFileSync(path.join(phasesDir, name), 'utf8');
    } catch (e) {
      return { err: `bee logbook compact: cannot read ` +
        `${path.join(phasesDir, name)}: ${e.message}\n` };
    }
    for (const line of text.split('\n')) {
      if (!line.startsWith('|')) continue;
      const cells = line.split('|').map((c) => c.trim());
      // | id | description | status | designs | plan | owner | …
      // (7 columns → 9 cells after the split; shorter rows are
      // malformed — skipped, so the phase reads as row-less)
      if (cells.length < 9) continue;
      const id = cells[1];
      if (id === undefined || id === '' || id === 'id' ||
          id.startsWith('---')) continue;
      known.push(id);
      if (id !== phase) continue;
      const plans = [...cells[5].matchAll(/\.hivemind\/plans\/[^\s`|]+/g)]
        .map((m) => m[0]);
      hits.push({ name, plans });
      break;
    }
  }
  if (hits.length === 0) {
    return { err: `bee logbook compact: no row for phase ${phase} ` +
      `in ${phasesDir}` +
      (known.length > 0 ? ` — phases with rows: ` +
        `${[...new Set(known)].join(', ')}` : '') + '\n' };
  }
  if (hits.length > 1) {
    return { err: `bee logbook compact: phase ${phase} has rows ` +
      `in ${hits.length} lists: ${hits.map((h) => h.name).join(', ')}\n` };
  }
  return { plans: hits[0].plans, file: hits[0].name };
}

function logbookCompact(args) {
  const f = flags(args, {
    check: { type: 'boolean' },
    logbook: { type: 'string' },
    phases: { type: 'string' },
  }, true);
  if (f.error) return logbookUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return logbookUsageErr('bee logbook compact: expected <phase>');
  }
  const dp = logbookDirOf(f.values.logbook, 'logbook compact');
  if (dp.err) return { code: 1, out: '', err: dp.err };
  const dir = dp.path;
  let phasesDir;
  if (f.values.phases !== undefined) {
    phasesDir = path.resolve(f.values.phases);
  } else {
    // Defaulting only — an explicit --phases bypasses the guard.
    const phasesDefault = defaultStorePath('logbook compact', 'phases');
    if (phasesDefault.err) {
      return { code: 1, out: '', err: phasesDefault.err };
    }
    phasesDir = phasesDefault.path;
  }
  const row = phaseRowPlans(phasesDir, pos[0]);
  if (row.err) return { code: 1, out: '', err: row.err };
  const plans = new Set(row.plans);
  let names;
  try {
    names = fs.readdirSync(dir).sort();
  } catch (e) {
    if (e.code === 'ENOENT') return { code: 0, out: `0 entries\n`, err: '' };
    return { code: 1, out: '',
      err: `bee logbook compact: cannot read ${dir}: ${e.message}\n` };
  }
  // pass 1: classify every task-tier entry; any unstamped one
  // fails loud BEFORE a single file is rewritten
  const compacted = [];
  const already = [];
  let other = 0;
  for (const name of names) {
    if (!LOGBOOK_TASK_RE.test(name)) continue; // out of scope
    let text;
    try {
      text = fs.readFileSync(path.join(dir, name), 'utf8');
    } catch (e) {
      return { code: 1, out: '',
        err: `bee logbook compact: cannot read ` +
        `${name}: ${e.message}\n` };
    }
    const block = entryBlockOf(text);
    if (!block) {
      return { code: 1, out: '',
        err: `bee logbook compact: ${name} has no machine block ` +
        '— run `bee logbook stamp` first\n' };
    }
    if (block.fields.plan === undefined) {
      return { code: 1, out: '',
        err: `bee logbook compact: ${name} has no plan: field ` +
        '— run `bee logbook stamp` first\n' };
    }
    const planPath = block.fields.plan.split(' @ ')[0].trim();
    if (!plans.has(planPath)) { other++; continue; }
    const lines = text.split('\n');
    const body = lines.slice(block.end + 1)
      .filter((l) => l.trim() !== '');
    if (body.length === 1 &&
        body[0].trim() === LOGBOOK_COMPACT_MARKER) {
      already.push(name);
      continue;
    }
    compacted.push({ name, keep:
      lines.slice(block.start, block.end + 1).join('\n') });
  }
  // pass 2: rewrite members (never under --check)
  if (!f.values.check) {
    for (const c of compacted) {
      const file = path.join(dir, c.name);
      announceWrite(file);
      atomicWrite(file,
        c.keep + '\n\n' + LOGBOOK_COMPACT_MARKER + '\n');
    }
  }
  const total = compacted.length + already.length;
  if (total === 0) return { code: 0, out: `0 entries\n`, err: '' };
  const verb = f.values.check ? 'to compact' : 'compacted';
  let out = `${total} entries · ${compacted.length} ${verb} · ` +
    `${already.length} already` +
    (other > 0 ? ` · ${other} other-phase` : '') + '\n';
  for (const c of compacted) {
    out += (f.values.check ? 'would compact: ' : 'compacted: ') +
      c.name + '\n';
  }
  for (const a of already) out += `already compacted: ${a}\n`;
  if (!f.values.check && compacted.length > 0) {
    out += `next: bee phase close ${pos[0]} --check\n`;
  }
  return { code: 0, out, err: '' };
}

// ---- glossary (P5 Task 4 — .hivemind/glossary.toon) ----
// Shared vocabulary, one line per term (line-based TOON like
// memory): term :: gist :: see. Supply, never update — no edit
// path; a conflicting gist resolves by hand on the spot (D4
// spirit), not by CLI. Every store write regenerates the rendered
// markdown view (D5: the view is KEPT, script-owned, concurrent
// with the write); read-only lookups never touch it.

const GLOSSARY_HEADER =
  '# glossary — shared vocabulary (term :: gist :: see; supply, never update)';

// Template glossary seed (P8 task 17, item 4, D10): the core bee
// vocabulary a fresh consumer repo starts with — the header plus
// 21 term lines, self-contained and user-extendable. Written by
// scaffold step 6; the step's exists-guard means a repo's
// glossary.toon is never re-seeded once it exists.
const TEMPLATE_GLOSSARY_SEED = GLOSSARY_HEADER + `
bee :: the harness CLI; its commands operate on the project's .hivemind/ stores :: -
bee- kit :: the shipped skills; the bee- prefix marks what ships with the harness :: -
bee-loop :: the plan → implement → verify → review cycle; entered only by explicit direction :: -
plan :: the step-by-step document a loop executes; lives in .hivemind/plans/ :: -
phase list :: one line per phase in .hivemind/phases/; the queue's source of truth :: -
dispatch :: a role sending work to a subagent within its own mandate :: -
dispatch brief :: the contract sent with a dispatch: plan path, phase, escalation envelope, workspace, pass-back shape :: -
keeper :: the human owner; final authority on every decision that matters :: -
escalate :: stop and ask the keeper: one decision per card, options, a recommendation :: -
logbook :: the loop's written account in .hivemind/logbook/; claims don't move states — records do :: -
work-item states :: draft → implemented → verified → reviewed → done; each move needs its evidence :: -
claim :: the phase list's owner column: role + timestamp, written before dispatch :: -
validation level :: how much checking a stage gets: task · merge · phase · release :: -
parking lot :: deferred decisions with unpark conditions; only the keeper resolves one :: -
status surface :: the cross-role notes file; both roles read it at session start :: -
inbox :: the store of items waiting on someone: add · list · show · done :: -
TOON :: token-oriented notation: the token-lean, line-oriented store format agents read :: -
handoff :: same role, fresh context: handoff file plus a wake prompt for the keeper :: -
relay :: context between different roles: gated (keeper-passed) or ambient (shared surfaces) :: -
role :: a named agent spec: mandate plus attributes; assumed by direction, never inferred; listed with bee role list, read with bee role show :: -
skill :: a procedure: how a class of work gets done; skills stay role-agnostic :: -
`;

const GLOSSARY_VIEW_MARKER = '<!-- glossary view — script-owned: ' +
  'bee glossary regenerates this file on every store write; ' +
  'hand edits are overwritten -->';

const GLOSSARY_USAGE = `bee glossary — shared vocabulary (a store, not a document)

usage:
  bee glossary [<term>] [--markdown]
  bee glossary add <term> "<gist>" [--see <path>] [--check]
  bee glossary convert <md> [--check]

commands:
  [<term>]          lookup: exact match prints the entry; else a
                    unique prefix match prints it; multiple prefix
                    matches print all (exit 0); zero exit 1 with
                    nearest matches (substring hits). Bare
                    'bee glossary' lists terms (content first).
  add …             supply a new term; fails loud when the term
                    already exists — supply, not update (no edit
                    path; hand-fix the store line if a gist changes)
  convert <md>      one-shot conversion of a hand-written glossary
                    (the '- **term** — gist' bullet shape): wrapped
                    continuation lines join space-joined into the
                    single-line gist; a trailing 'See \`<path>\`.'
                    sentence moves to the see field; gists ride
                    as-is (conversion never editorializes).
                    Headings and prose outside bullets are skipped
                    and reported. Duplicate terms and unparseable
                    bullet lines land on the hand-fix list (exit 1,
                    nothing written). Tests-only until phase close
                    (D6).

flags:
  --markdown        lookup/list output as markdown lines
                    ('**term** — gist' + indented see: pointer)
                    instead of TOON — on demand; the committed view
                    file is a separate, script-owned artifact
  --see <path>      add: pointer to the term's law (default: -)
  --check           mutations (add/convert): never write; report
                    what would happen
  --store <path>    internal: store path
                    (default .hivemind/glossary.toon)
  --view <path>     internal: rendered-view path
                    (default skills/GLOSSARY.md when it exists,
                    else GLOSSARY.md at the repo root)

store: TOON — one term per line, ' :: ' separated:
term :: gist :: see. Every store write regenerates the view
atomically (D5): marker line, then '**term** — gist' lines with
indented 'see: <path>' pointers, alphabetical. Read-only
lookups never touch the view.`;

function glossaryUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + GLOSSARY_USAGE };
}

function glossaryStorePathOf(p, cmd) {
  if (p) return { path: path.resolve(p) };
  return defaultStorePath(cmd, 'glossary.toon');
}

function glossaryViewPathOf(p, cmd) {
  if (p) return { path: path.resolve(p) };
  const r = perRepoRoot(cmd);
  if (r.err) return { err: r.err };
  const skills = path.join(r.root, 'skills', 'GLOSSARY.md');
  return { path: fs.existsSync(skills) ? skills
    : path.join(r.root, 'GLOSSARY.md') };
}

// A --store override without --view would regenerate the
// repo-default view (the live skills/GLOSSARY.md) from the
// overridden store — fail loud instead. Write paths only
// (add/convert); lookups never resolve the view.
function glossaryStoreWithoutView(storeArg, viewArg) {
  if (storeArg && !viewArg) return { code: 1, out: '',
    err: 'bee glossary: --store given without --view — pass ' +
      '--view too, or drop both\n' };
  return null;
}

function readGlossaryStore(storePath) {
  let text;
  try {
    text = fs.readFileSync(storePath, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return { items: [] };
    return { err: `bee glossary: cannot read ${storePath}: ${e.message}\n` };
  }
  const items = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('#') || line.trim() === '') continue;
    const parts = line.split(' :: ');
    if (parts.length !== 3 || parts.some((p) => p === '')) {
      return { err: `bee glossary: cannot parse ${storePath}: ` +
        `line ${i + 1} is not an entry — hand-fix the store, ` +
        'then retry\n' };
    }
    items.push({ term: parts[0], gist: parts[1], see: parts[2] });
  }
  return { items };
}

function glossaryEntryLine(e) {
  return [e.term, e.gist, e.see ?? '-'].join(' :: ');
}

function renderGlossaryStore(items) {
  return GLOSSARY_HEADER + '\n' +
    items.map(glossaryEntryLine).join('\n') + '\n';
}

// One rendered entry: '**term** — gist' plus an indented see:
// pointer when one exists (markdown lines, also the --markdown
// output shape).
function glossaryMarkdownLines(e) {
  const lines = [`**${e.term}** — ${e.gist}`];
  if (e.see && e.see !== '-') lines.push(`  see: \`${e.see}\``);
  return lines;
}

function glossaryTermCmp(a, b) {
  return a.term.toLowerCase() < b.term.toLowerCase() ? -1
    : a.term.toLowerCase() > b.term.toLowerCase() ? 1 : 0;
}

function glossaryViewText(items) {
  const sorted = [...items].sort(glossaryTermCmp);
  return GLOSSARY_VIEW_MARKER + '\n\n' +
    sorted.map((e) => glossaryMarkdownLines(e).join('\n'))
      .join('\n\n') + '\n';
}

// Store write + concurrent view regeneration (D5). The store
// lands first; a view failure is reported with the partial state
// named (never silent).
function writeGlossary(storePath, viewPath, items) {
  try {
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    announceWrite(storePath);
    atomicWrite(storePath, renderGlossaryStore(items));
  } catch (e) {
    return { err: `bee glossary: cannot write ${storePath}: ` +
      `${e.message}\n` };
  }
  try {
    fs.mkdirSync(path.dirname(viewPath), { recursive: true });
    announceWrite(viewPath);
    atomicWrite(viewPath, glossaryViewText(items));
  } catch (e) {
    return { err: `bee glossary: store written (${storePath}) but ` +
      `cannot write the view ${viewPath}: ${e.message}\n` };
  }
  return {};
}

function cmdGlossary(rest) {
  const [sub] = rest;
  if (sub === undefined || sub.startsWith('--')) {
    return glossaryLookup(rest);
  }
  if (sub === 'add') return glossaryAdd(rest.slice(1));
  if (sub === 'convert') return glossaryConvert(rest.slice(1));
  if (sub === 'help') return { code: 0, out: GLOSSARY_USAGE, err: '' };
  // no named subcommands beyond add/convert/help — a positional
  // is a term (the [<term>] grammar), so anything else is a lookup
  return glossaryLookup(rest);
}

function glossaryLookup(args) {
  const f = flags(args, {
    markdown: { type: 'boolean' },
    store: { type: 'string' },
  }, true);
  if (f.error) return glossaryUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length > 1) {
    return glossaryUsageErr(
      `bee glossary: unexpected argument '${pos[1]}'`);
  }
  const sp = glossaryStorePathOf(f.values.store, 'glossary');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const storePath = sp.path;
  const r = readGlossaryStore(storePath);
  if (r.err) return { code: 1, out: '', err: r.err };
  const items = r.items;
  const md = f.values.markdown;
  if (pos.length === 0) {
    if (items.length === 0) {
      return { code: 0, out: '0 terms\n' +
        'add one: bee glossary add <term> "<gist>"\n', err: '' };
    }
    let out = `${items.length} terms\n`;
    out += md
      ? items.map((e) => glossaryMarkdownLines(e).join('\n'))
          .join('\n\n') + '\n'
      : items.map((e) => `${e.term} · ${truncText(e.gist)}`)
          .join('\n') + '\n';
    return { code: 0, out, err: '' };
  }
  const q = pos[0];
  const exact = items.find((e) => e.term === q);
  const hits = exact ? [exact]
    : items.filter((e) => e.term.startsWith(q));
  if (hits.length > 0) {
    const out = md
      ? hits.map((e) => glossaryMarkdownLines(e).join('\n'))
          .join('\n\n') + '\n'
      : hits.map(glossaryEntryLine).join('\n') + '\n';
    return { code: 0, out, err: '' };
  }
  const near = items.filter((e) =>
    e.term.toLowerCase().includes(q.toLowerCase()));
  let err = `bee glossary: no term '${q}' — store ${storePath}` +
    (fs.existsSync(storePath) ? '' : ' (absent)');
  err += near.length > 0
    ? ` — nearest: ${near.map((e) => e.term).join(', ')}`
    : ' — no near matches';
  err += ' — bee glossary (bare) lists terms\n';
  return { code: 1, out: '', err };
}

function glossaryAdd(args) {
  const f = flags(args, {
    see: { type: 'string' },
    check: { type: 'boolean' },
    store: { type: 'string' },
    view: { type: 'string' },
  }, true);
  if (f.error) return glossaryUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 2 || pos[0] === '' || pos[1] === '') {
    return glossaryUsageErr(
      'bee glossary add: expected <term> "<gist>"');
  }
  const [term, gist] = pos;
  const see = f.values.see || '-';
  for (const v of [term, gist, see]) {
    if (v.includes('\n') || v.includes(' :: ')) {
      return glossaryUsageErr('bee glossary: field values must be ' +
        `single-line and must not contain ' :: '`);
    }
  }
  const guard = glossaryStoreWithoutView(f.values.store, f.values.view);
  if (guard) return guard;
  const sp = glossaryStorePathOf(f.values.store, 'glossary add');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const vp = glossaryViewPathOf(f.values.view, 'glossary add');
  if (vp.err) return { code: 1, out: '', err: vp.err };
  const storePath = sp.path;
  const viewPath = vp.path;
  const r = readGlossaryStore(storePath);
  if (r.err) return { code: 1, out: '', err: r.err };
  const dup = r.items.find((e) => e.term === term);
  if (dup) {
    return { code: 1, out: '', err:
      `bee glossary: term '${term}' already exists — supply, ` +
      'not update\n' +
      `existing: ${truncText(dup.gist)}\n` +
      'fix: hand-fix the store line if the gist must change ' +
      '(there is no edit path)\n' };
  }
  const entry = { term, gist, see };
  const items = [...r.items, entry];
  if (f.values.check) {
    return { code: 0, out: `--check: would append to ${storePath}\n` +
      glossaryEntryLine(entry) + '\n' +
      `--check: would regenerate the view ${viewPath}\n`, err: '' };
  }
  const w = writeGlossary(storePath, viewPath, items);
  if (w.err) return { code: 1, out: '', err: w.err };
  return { code: 0,
    out: `${term} added · ${truncText(gist)} — bee glossary ${term}\n`,
    err: '' };
}

// Parse a hand-written glossary: '- **term** — gist' bullets,
// wrapped continuation lines join space-joined into the gist
// until the next bullet; a trailing 'See `<path>`.' sentence
// moves to the see field. Headings and prose outside bullets are
// skipped (counted for the report); bullet lines that do not
// parse land on the hand-fix list with their line number.
function glossaryConvertParse(text) {
  const entries = [];
  const hand = [];
  const headings = [];
  let prose = 0;
  let cur = null;
  const seen = new Set();
  const flush = () => {
    if (cur === null) return;
    const joined = cur.parts.map((p) => p.trim())
      .filter((p) => p !== '').join(' ');
    const sm = /\s*See `([^`]+)`\.$/.exec(joined);
    let gist = joined;
    let see = '-';
    if (sm) {
      gist = joined.slice(0, sm.index).trim();
      see = sm[1];
    }
    const problems = [];
    if (gist === '') problems.push('empty gist');
    if (cur.term.includes(' :: ') || gist.includes(' :: ')) {
      problems.push("contains ' :: '");
    }
    if (seen.has(cur.term)) problems.push('duplicate term');
    if (problems.length > 0) {
      hand.push({ line: cur.line, term: cur.term,
        why: problems.join(', ') });
    } else {
      seen.add(cur.term);
      entries.push({ term: cur.term, gist, see });
    }
    cur = null;
  };
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^#{1,6} /.test(line) || line.trim() === '') {
      if (/^#{1,6} /.test(line)) headings.push(line.replace(/^#+ /, ''));
      flush();
      continue;
    }
    if (line.startsWith('- ')) {
      flush();
      const m = /^- \*\*(.+?)\*\* — (.*)$/.exec(line);
      if (!m) {
        hand.push({ line: i + 1, term: truncText(line, 40),
          why: "expected '- **term** — gist'" });
        continue;
      }
      cur = { term: m[1], parts: [m[2]], line: i + 1 };
      continue;
    }
    if (cur !== null) {
      cur.parts.push(line); // continuation of the current bullet
    } else {
      prose++; // prose outside bullets — skipped and reported
    }
  }
  flush();
  return { entries, hand, headings, prose };
}

function glossaryConvert(args) {
  const f = flags(args, {
    check: { type: 'boolean' },
    store: { type: 'string' },
    view: { type: 'string' },
  }, true);
  if (f.error) return glossaryUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1 || pos[0] === '') {
    return glossaryUsageErr('bee glossary convert: expected <md>');
  }
  const mdPath = path.resolve(pos[0]);
  let text;
  try {
    text = fs.readFileSync(mdPath, 'utf8');
  } catch (e) {
    return { code: 1, out: '',
      err: `bee glossary convert: cannot read ${mdPath}: ` +
        `${e.message}\n` };
  }
  const guard = glossaryStoreWithoutView(f.values.store, f.values.view);
  if (guard) return guard;
  const sp = glossaryStorePathOf(f.values.store, 'glossary convert');
  if (sp.err) return { code: 1, out: '', err: sp.err };
  const vp = glossaryViewPathOf(f.values.view, 'glossary convert');
  if (vp.err) return { code: 1, out: '', err: vp.err };
  const storePath = sp.path;
  const viewPath = vp.path;
  const r = readGlossaryStore(storePath);
  if (r.err) return { code: 1, out: '', err: r.err };
  const parsed = glossaryConvertParse(text);
  // collisions with the existing store count as duplicates too
  for (const e of parsed.entries) {
    if (r.items.some((it) => it.term === e.term)) {
      parsed.hand.push({ line: '-', term: e.term,
        why: 'duplicate term (already in the store)' });
    }
  }
  if (parsed.hand.length > 0) {
    let err = `bee glossary convert: ${parsed.hand.length} hand-fix — ` +
      `nothing written (store ${storePath}, view ${viewPath})\n`;
    for (const h of parsed.hand) {
      err += `hand-fix: ${mdPath}:${h.line} — ${h.why}` +
        ` — ${truncText(String(h.term), 50)}\n`;
    }
    err += 'fix: hand-fix each named line (or the store), then ' +
      're-run bee glossary convert\n';
    return { code: 1, out: '', err };
  }
  if (parsed.entries.length === 0) {
    return { code: 1, out: '',
      err: `bee glossary convert: no '- **term** — gist' bullets ` +
        `found in ${mdPath} — already converted, or not a ` +
        'glossary file\n' };
  }
  const items = [...r.items, ...parsed.entries];
  let out = `${parsed.entries.length} terms converted`;
  if (parsed.headings.length > 0) {
    out += ` · skipped headings: ${parsed.headings.join(' · ')}`;
  }
  if (parsed.prose > 0) {
    out += ` · skipped prose lines outside bullets: ${parsed.prose}`;
  }
  out += `\nstore: ${storePath}\nview: ${viewPath} (regenerated)\n`;
  if (f.values.check) {
    return { code: 0, out: '--check: would write — nothing written\n' +
      out, err: '' };
  }
  const w = writeGlossary(storePath, viewPath, items);
  if (w.err) return { code: 1, out: '', err: w.err };
  return { code: 0, out: out + 'next: bee glossary lists the terms\n',
    err: '' };
}

// ---- task (P4 Task 6 — work-item state moves, script-owned) ----
// The work-item state (GLOSSARY: work-item states) lives in the
// plan itself: the task's checkboxes (done ⇄ all ticked) + a
// state ledger inside the machine block (intermediate states;
// provenance on every line). Header parsing is parsePlanHeader's,
// reused — its checks list is the task universe, and it ignores
// the ledger's task-<n>: keys (forward-compatible); the ledger
// lines are parsed here.

const TASK_STATES = ['draft', 'implemented', 'verified', 'reviewed',
  'done'];

const TASK_USAGE = `bee task — work-item states of a plan (script-owned)

usage:
  bee task show <plan-path> [--full]
  bee task move <plan-path> <task-n> <state>
                [--origin <role>] [--record <path>] [--check]

states (forward only): draft → implemented → verified → reviewed → done
  done   every checkbox of the task's section ticks '- [x]'
  draft  the section's checkboxes untick to '- [ ]'
  other  intermediate states ride the ledger only; the body is
         never touched (checkbox rewrites are byte-exact: only
         the '- [ ]'/'- [x]' marker changes)

the ledger — one line per move, appended inside the plan's
machine block before '-->' (script territory):
  task-<n>: <state> <ISO-8601> by <role>[ record: <verify entry>]
the last ledger line for a task is its state; with no lines the
state derives from the boxes (all ticked → done, else draft).

move rules:
  unknown task number      exit 1 + the tasks the plan declares
  backwards move           exit 1 + fix (moves go forward only;
                           undo = hand-correct the ledger line)
  same state               no-op note, exit 0
  done without --record    exit 1 + fix — done needs the verify
                           entry path (existence-checked; judging
                           the entry's content stays with the loop)
  --record elsewhere       usage error (it evidences done moves)

flags:
  --origin <role>  provenance on the ledger line (default bee)
  --record <path>  verify entry path, required for done
  --full           show: the last ledger line per task
  --check          move: never write; report what would happen

<task-n> accepts 6 or task-6. bee verify parses plans with
parsePlanHeader, which ignores the ledger lines — the header
contract is unaffected.
`;

function taskUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + TASK_USAGE };
}

// The FIRST machine block's line range — the same first-only
// rule parsePlanHeader applies (fenced copies inside the plan
// body are not the header). Called after parsePlanHeader has
// already accepted the plan, so null is defensive only.
function machineRange(lines) {
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/<!--\s*machine/.test(lines[i])) { start = i; break; }
  }
  if (start === -1) return null;
  let end = -1;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].trim().startsWith('-->')) { end = i; break; }
  }
  return end === -1 ? null : { start, end };
}

// Ledger lines: 'task-<n>: <state> <ISO-timestamp> by <role>
// [record: <path>]' at the machine block's top level. A line
// that starts like one but does not parse is a hand-fix finding.
const TASK_LEDGER_RE =
  /^task-(\d+):\s+(\S+)\s+(\S+)\s+by\s+(\S+)(?:\s+record:\s+(\S+))?$/;

function parseTaskLedger(lines, range, label) {
  const byTask = new Map();
  for (let i = range.start + 1; i < range.end; i++) {
    const line = lines[i];
    if (!/^task-\d+\s*:/.test(line)) continue;
    const m = TASK_LEDGER_RE.exec(line);
    if (!m || !TASK_STATES.includes(m[2])) {
      return { err: `bee task: cannot parse ledger line ${i + 1} of ` +
        `${label}: '${truncText(line, 60)}' — expected 'task-<n>: ` +
        `<state> <ISO-timestamp> by <role>[ record: <path>]'\n` +
        'fix: hand-correct the ledger line in the machine block, ' +
        'then re-run\n' };
    }
    const n = Number(m[1]);
    if (!byTask.has(n)) byTask.set(n, []);
    byTask.get(n).push(
      { state: m[2], ts: m[3], role: m[4], record: m[5] });
  }
  return { byTask };
}

// The task's body region: from its '## Task <n>:' heading to
// the next '## ' heading (a following task or '## Phase exit').
function taskSectionRange(lines, n) {
  const re = new RegExp(`^## Task ${n}:`);
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (re.test(lines[i])) { start = i; break; }
  }
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^## /.test(lines[i])) { end = i; break; }
  }
  return { start, end };
}

function taskCheckboxStats(lines, range) {
  let total = 0;
  let checked = 0;
  let inFence = false;
  for (let i = range.start + 1; i < range.end; i++) {
    // review r1 fix: fenced verbatim blocks are not step boxes —
    // the fence rule docLinkFindings applies (plans carry
    // path=-tagged contracts inside task sections).
    if (/^\s*(```|~~~)/.test(lines[i])) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = /^(\s*)- \[( |x)\]/.exec(lines[i]);
    if (m) { total++; if (m[2] === 'x') checked++; }
  }
  return { total, checked };
}

function taskCurrentState(entries, stats) {
  if (entries.length > 0) return entries[entries.length - 1].state;
  return stats.total > 0 && stats.checked === stats.total
    ? 'done' : 'draft';
}

// Ledger record paths display repo-relative inside the plan's
// repo (house convention), absolute outside it.
function taskRecordShown(absRecord, planPath) {
  const rootR = spawnSync('git', ['rev-parse', '--show-toplevel'],
    { cwd: path.dirname(planPath), encoding: 'utf8' });
  if (rootR.status === 0) {
    const rel = path.relative(rootR.stdout.trim(), absRecord);
    if (!rel.startsWith('..')) return rel;
  }
  return absRecord;
}

function cmdTask(rest) {
  const [sub] = rest;
  if (sub === undefined || sub === 'show' || sub.startsWith('--')) {
    return taskShow(sub === 'show' ? rest.slice(1) : rest);
  }
  if (sub === 'move') return taskMove(rest.slice(1));
  if (sub === 'help') return { code: 0, out: TASK_USAGE, err: '' };
  return { code: 1, out: '',
    err: `bee task: unknown subcommand '${sub}'\n\n` + TASK_USAGE };
}

function readPlanFor(cmd, planArg) {
  const planPath = path.resolve(planArg);
  let text;
  try {
    text = fs.readFileSync(planPath, 'utf8');
  } catch (e) {
    return { err: `bee ${cmd}: cannot read ${planPath}: ${e.message}` +
      ' — fix: point at an existing plan\n' };
  }
  const parsed = parsePlanHeader(text, planPath);
  if (parsed.err) return { err: parsed.err };
  const lines = text.split('\n');
  const range = machineRange(lines);
  if (!range) {
    return { err: `bee ${cmd}: ${planPath} machine header never ` +
      'closes (missing -->)\n' };
  }
  return { planPath, text, lines, range, header: parsed.header };
}

function taskShow(args) {
  const f = flags(args, { full: { type: 'boolean' } }, true);
  if (f.error) return taskUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return taskUsageErr('bee task show: expected <plan-path> — ' +
      'fix: e.g. bee task show .hivemind/plans/<slug>.md');
  }
  const r = readPlanFor('task show', pos[0]);
  if (r.err) return { code: 1, out: '', err: r.err };
  const ledger = parseTaskLedger(r.lines, r.range, r.planPath);
  if (ledger.err) return { code: 1, out: '', err: ledger.err };
  const checks = r.header.checks;
  if (checks.length === 0) {
    return { code: 0, out: '0 tasks\n' +
      'fix: add a checks: block to the plan machine header — one ' +
      'entry per task (skills/loop/bee-plan/assets/plan-template.md)\n',
      err: '' };
  }
  const rows = checks.map((ch) => {
    const section = taskSectionRange(r.lines, ch.n);
    const stats = section
      ? taskCheckboxStats(r.lines, section) : { total: 0, checked: 0 };
    const entries = ledger.byTask.get(ch.n) ?? [];
    const state = taskCurrentState(entries, stats);
    const rawTitle = section
      ? (/^## Task \d+: ?(.*)$/.exec(r.lines[section.start])?.[1] ?? '')
        .trim()
      : 'no task section in body';
    // review r1 fix: --full relieves the title truncation
    const title = f.values.full ? rawTitle : truncText(rawTitle, 48);
    return { ch, state, stats, entries, title };
  });
  const nDone = rows.filter((x) => x.state === 'done').length;
  let out = `${rows.length} tasks · ${nDone} done\n`;
  for (const x of rows) {
    out += `${x.ch.id} · ${x.state} · ${x.stats.checked}/${x.stats.total}` +
      ` steps · ${x.title}\n`;
    if (f.values.full && x.entries.length > 0) {
      const e = x.entries[x.entries.length - 1];
      out += `  last: ${e.state} ${e.ts} by ${e.role}` +
        (e.record !== undefined ? ` · record: ${e.record}` : '') + '\n';
    }
  }
  return { code: 0, out, err: '' };
}

function taskMove(args) {
  const f = flags(args, {
    origin: { type: 'string' },
    record: { type: 'string' },
    check: { type: 'boolean' },
  }, true);
  if (f.error) return taskUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 3) {
    return taskUsageErr(
      'bee task move: expected <plan-path> <task-n> <state>');
  }
  const [planArg, nArg, stateArg] = pos;
  const nm = /^(?:task-)?(\d+)$/.exec(nArg);
  if (!nm) {
    return taskUsageErr(`bee task move: <task-n> expects a task ` +
      `number, got '${nArg}'`);
  }
  const n = Number(nm[1]);
  if (!TASK_STATES.includes(stateArg)) {
    return taskUsageErr(`bee task move: unknown state '${stateArg}' — ` +
      `states: ${TASK_STATES.join(' → ')}`);
  }
  const origin = (f.values.origin || 'bee').toLowerCase();
  if (!/^[a-z][a-z0-9-]*$/i.test(f.values.origin || 'bee')) {
    return taskUsageErr(`bee task move: --origin ` +
      `'${f.values.origin}' must be letters/digits/hyphens`);
  }
  const r = readPlanFor('task move', planArg);
  if (r.err) return { code: 1, out: '', err: r.err };
  const ids = r.header.checks.map((c) => c.id);
  if (!r.header.checks.some((c) => c.n === n)) {
    return { code: 1, out: '',
      err: `bee task move: no task ${n} in ${r.planPath} — ` +
        (ids.length > 0 ? `tasks here: ${ids.join(', ')}`
          : 'the plan declares no checks') +
        '\nfix: move a task from the list (its \'## Task <n>:\' ' +
        'section must exist too)\n' };
  }
  const ledger = parseTaskLedger(r.lines, r.range, r.planPath);
  if (ledger.err) return { code: 1, out: '', err: ledger.err };
  const section = taskSectionRange(r.lines, n);
  if (!section) {
    return { code: 1, out: '',
      err: `bee task move: ${r.planPath} has no '## Task ${n}:' ` +
        'section — the machine header declares the task but the ' +
        'body does not\nfix: add the section (or fix the checks ' +
        'id), then re-run\n' };
  }
  const stats = taskCheckboxStats(r.lines, section);
  const entries = ledger.byTask.get(n) ?? [];
  const cur = taskCurrentState(entries, stats);
  const curIdx = TASK_STATES.indexOf(cur);
  const newIdx = TASK_STATES.indexOf(stateArg);
  if (newIdx === curIdx) {
    return { code: 0, out: `task-${n} already ${cur} — nothing to do\n`,
      err: '' };
  }
  if (newIdx < curIdx) {
    return { code: 1, out: '',
      err: `bee task move: task-${n} is ${cur}; moves go forward ` +
        `only (${TASK_STATES.join(' → ')}) — '${stateArg}' is ` +
        'backwards\nfix: if the recorded state is wrong, ' +
        `hand-correct the task-${n} ledger line in the plan's ` +
        'machine block (the last line wins), then re-run\n' };
  }
  // done requires its evidence: the verify entry path. The
  // script checks existence only — judging the entry's content
  // stays with the loop (it reads the entry before the move).
  let record = null;
  if (stateArg === 'done') {
    if (f.values.record === undefined) {
      return { code: 1, out: '',
        err: `bee task move: task-${n} → done requires --record ` +
          '<path> — the verify entry evidencing it\nfix: run ' +
          `bee verify --task ${n} first, then pass its logbook ` +
          `entry (e.g. .hivemind/logbook/<plan-slug>-task${n}-verify-rN.md)\n` };
    }
  } else if (f.values.record !== undefined) {
    return taskUsageErr('bee task move: --record belongs to done ' +
      `moves (got state '${stateArg}')`);
  }
  if (f.values.record !== undefined) {
    if (f.values.record === '' || /\s/.test(f.values.record)) {
      return taskUsageErr('bee task move: --record expects a ' +
        'space-free path (ledger lines are single-token fields)');
    }
    const recAbs = path.resolve(f.values.record);
    if (!fs.existsSync(recAbs)) {
      return { code: 1, out: '',
        err: `bee task move: --record path does not exist: ` +
          `${f.values.record}\nfix: pass the entry bee verify ` +
          `wrote — e.g. .hivemind/logbook/<plan-slug>-task${n}-verify-rN.md\n` };
    }
    record = recAbs;
  }
  // Rewrite: checkboxes (done ticks, draft unticks; byte-exact —
  // only the leading marker changes) + the ledger line inserted
  // before the machine block's '-->'.
  const newLines = [...r.lines];
  let inFence = false; // review r1 fix: never rewrite inside fences
  for (let i = section.start + 1; i < section.end; i++) {
    if (/^\s*(```|~~~)/.test(newLines[i])) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (stateArg === 'done') {
      newLines[i] = newLines[i].replace(/^(\s*- \[) \]/, '$1x]');
    } else if (stateArg === 'draft') {
      newLines[i] = newLines[i].replace(/^(\s*- \[)x\]/, '$1 ]');
    }
  }
  const ts = isoStampLocal();
  let ledgerLine = `task-${n}: ${stateArg} ${ts} by ${origin}`;
  if (record !== null) {
    ledgerLine += ` record: ${taskRecordShown(record, r.planPath)}`;
  }
  newLines.splice(r.range.end, 0, ledgerLine);
  if (f.values.check) {
    return { code: 0, out: `--check: would move task-${n} ${cur} → ` +
      `${stateArg} in ${r.planPath}\n${ledgerLine}\n` +
      (stateArg === 'done' && stats.checked < stats.total
        ? `${stats.total - stats.checked} checkbox(es) would tick\n`
        : ''), err: '' };
  }
  try {
    atomicWrite(r.planPath, newLines.join('\n'));
  } catch (e) {
    return { code: 1, out: '',
      err: `bee task move: cannot write ${r.planPath}: ${e.message}\n` };
  }
  return { code: 0, out: `task-${n} ${stateArg} · ${ts} by ${origin}\n` +
    `plan: ${r.planPath}\n` +
    `next: bee task show ${r.planPath}\n`, err: '' };
}

// ---- guidance (P4 Task 7 — docs/guidance topics, read-only) ----
// Minimal skeleton per the plan: list/show over docs/guidance/*.md
// (topic = filename stem). No injection machinery — that is the
// init contract's (P6). Read-only family: no store, no mutations,
// no --check; the --dir seam mirrors inbox's --store.

const GUIDANCE_USAGE = `bee guidance — guidance topics (docs/guidance/*.md)

usage:
  bee guidance [list] [--full]
  bee guidance show <topic>

commands:
  list [--full]   every topic: stem · one-line purpose, sorted;
                  the purpose is the file's first non-heading line,
                  truncated ~60 cols with a size hint (--full
                  untruncates). Bare 'bee guidance' = list.
  show <topic>    print the topic's markdown (topic = filename
                  stem; unknown topic → exit 1 + the list fix line)

flags:
  --full          list: untruncated purpose lines
  --dir <path>    internal: guidance directory
                  (default docs/guidance)

read-only — topics are markdown files; this command never writes.
`;

function guidanceUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + GUIDANCE_USAGE };
}

function guidanceDirOf(p) {
  return p ? path.resolve(p)
    : path.join(REPO_ROOT, 'docs', 'guidance');
}

function guidanceTopics(dir) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch (e) {
    if (e.code === 'ENOENT') return { topics: [] };
    return { err: `bee guidance: cannot read ${dir}: ${e.message}\n` };
  }
  const topics = names.filter((n) => n.endsWith('.md'))
    .sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 :
      a.toLowerCase() > b.toLowerCase() ? 1 : 0);
  return { topics };
}

// One-line purpose: the file's first non-empty non-heading line;
// a file with none shows '-'.
function guidanceOneLiner(text) {
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (t === '' || t.startsWith('#')) continue;
    return t;
  }
  return '-';
}

function cmdGuidance(rest) {
  const [sub] = rest;
  if (sub === undefined || sub === 'list' || sub.startsWith('--')) {
    return guidanceList(sub === 'list' ? rest.slice(1) : rest);
  }
  if (sub === 'show') return guidanceShow(rest.slice(1));
  if (sub === 'help') return { code: 0, out: GUIDANCE_USAGE, err: '' };
  return { code: 1, out: '',
    err: `bee guidance: unknown subcommand '${sub}'\n\n` + GUIDANCE_USAGE };
}

function guidanceList(args) {
  const f = flags(args, {
    full: { type: 'boolean' },
    dir: { type: 'string' },
  }, true);
  if (f.error) return guidanceUsageErr(f.error);
  if (f.positionals.length > 0) {
    return guidanceUsageErr(
      `bee guidance list: unexpected argument '${f.positionals[0]}'`);
  }
  const dir = guidanceDirOf(f.values.dir);
  const r = guidanceTopics(dir);
  if (r.err) return { code: 1, out: '', err: r.err };
  if (r.topics.length === 0) {
    return { code: 0, out: '0 topics\n' +
      `add one: ${designShown(path.join(dir, '<topic>.md'))}\n`, err: '' };
  }
  let out = `${r.topics.length} topics\n`;
  for (const name of r.topics) {
    const stem = name.slice(0, -3);
    let text;
    try {
      text = fs.readFileSync(path.join(dir, name), 'utf8');
    } catch (e) {
      return { code: 1, out: '',
        err: `bee guidance: cannot read ${path.join(dir, name)}: ` +
          `${e.message}\n` };
    }
    const line = guidanceOneLiner(text);
    out += `${stem} · ${f.values.full ? line : truncText(line)}\n`;
  }
  return { code: 0, out, err: '' };
}

function guidanceShow(args) {
  const f = flags(args, {
    dir: { type: 'string' },
  }, true);
  if (f.error) return guidanceUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return guidanceUsageErr('bee guidance show: expected <topic>');
  }
  const topic = pos[0];
  if (/[/\\]/.test(topic)) {
    return guidanceUsageErr(
      `bee guidance show: <topic> is a filename stem, got '${topic}'`);
  }
  const dir = guidanceDirOf(f.values.dir);
  const file = path.join(dir, `${topic}.md`);
  if (!fs.existsSync(file)) {
    return { code: 1, out: '',
      err: `bee guidance: no topic ${topic} — bee guidance list\n` };
  }
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    return { code: 1, out: '',
      err: `bee guidance: cannot read ${file}: ${e.message}\n` };
  }
  return { code: 0, out: text, err: '' };
}

// ---- phase (P4 Task 9 — decision inventory + scripted close) ----
// The close is the loop's mechanical tail: gate (branch exists +
// suite green at its tree), no-ff merge phase/<n> → main (the P3/P7
// lesson — a phase is a real merge commit, never a fast-forward),
// flip the phase row → done + close note and stamp its unstamped
// design docs via design.sh (P8 Task 2), rest the persistent
// worktree detached at main, delete the phase branch, emit the
// close card with the split decision count (front-loaded vs
// in-phase — the under-asked flag fires on in-phase only), push.
// The decision inventory is agent-assembled content in a
// script-owned format: one line per decision, id · one-line ·
// source-record-path.

const PHASE_FLAG_THRESHOLD = 8;

const PHASE_USAGE = `bee phase — phase inventory + scripted close

usage:
  bee phase [list [--full]]
  bee phase inventory <phase-id> --decisions <file> [--origin <role>] [--check]
  bee phase close <phase-id> [--check]

commands:
  list [--full]   every phase with a plan: id · plan · title;
                  bare 'bee phase' = list
  inventory …     write the phase's decision inventory to
                  .hivemind/logbook/<plan-slug>-decisions.toon;
                  the decisions file is agent-assembled (the sign-off
                  inventory is judgment) — one line per decision:
                  id · one-line · source-record-path ('#' comments
                  and blank lines skipped; lines ride verbatim;
                  re-runs replace the file atomically)
  close …         the scripted close; each step refuses with a fix
                  line when its preconditions fail:
                  1 gate    branch phase/<n> exists + its tree
                            passes the plan's suite
                  2 merge   --no-ff phase/<n> → main, from the main
                            checkout on main, tree clean (the
                            decision inventory itself is exempt —
                            it is expected pre-close); then flip
                            the phase row → done + close note and
                            stamp its unstamped design docs, then
                            commit the tail — row flip + tracked
                            stamp writes, one commit before the
                            push (missing row: informational,
                            never a failure)
                  3 rest    persistent worktree on phase/<n>
                            detached at main (skipped when none)
                  4 delete  branch phase/<n> (-d, merged only)
                  5 card    decisions: <n> (front-loaded <k> ·
                            in-phase <r>) — kickoff:/plan-time:
                            one-lines count front-loaded; flag
                            'under-asked
                            kickoff — front-load harder next phase'
                            when in-phase > ${PHASE_FLAG_THRESHOLD}
                            and in-phase > front-loaded (threshold
                            calibratable later; waivers count —
                            a waiver is a decision)
                  6 push    origin main (skipped with a note when
                            no remote 'origin')

flags:
  --decisions <file>  inventory: the assembled decisions file
  --origin <role>      inventory: provenance (default bee)
  --full               list: untruncated plan titles
  --check              close/inventory: never merge/push/write;
                      close's gates still run (throwaway worktree
                      when no clean persistent one holds the branch)
  --root <path>        internal: repo root (default: git toplevel
                       of the cwd)

phase-id: <n>, P<n>, or phase/<n>. one plan per phase — the plan
whose machine header carries 'phase: P<n>'; ambiguous → exit 1.
`;

function phaseUsageErr(e) {
  const msg = e && e.message ? e.message
    : String(e).replace(/^Error: /, '');
  return { code: 1, out: '', err: msg + '\n\n' + PHASE_USAGE };
}

function phaseGit(root, args) {
  return spawnSync('git', args, { cwd: root, encoding: 'utf8' });
}

function phaseRootOf(p) {
  if (p) return { root: path.resolve(p) };
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'],
    { encoding: 'utf8' });
  if (r.status !== 0) {
    return { err: 'bee phase: no git repository at ' + process.cwd() +
      ' — fix: run inside the repo or pass --root <path>\n' };
  }
  return { root: r.stdout.trim() };
}

// <n> | P<n> | phase/<n> → n (null when none parse)
function phaseNormId(arg) {
  const m = /^(?:phase\/)?[Pp]?(\d+)$/.exec(arg);
  return m === null ? null : Number(m[1]);
}

// Every plan whose machine header names a phase. Plans without a
// machine header (pre-contract) are skipped, not findings.
function phasePlanMap(root) {
  const plansDir = path.join(root, '.hivemind', 'plans');
  let names;
  try {
    names = fs.readdirSync(plansDir);
  } catch (e) {
    if (e.code === 'ENOENT') return { phases: [] };
    return { err: `bee phase: cannot read ${plansDir}: ${e.message}\n` };
  }
  const phases = [];
  for (const name of names.filter((x) => x.endsWith('.md')).sort()) {
    const file = path.join(plansDir, name);
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch (e) {
      continue; // unreadable — not a phase-plan candidate
    }
    const parsed = parsePlanHeader(text, name);
    if (parsed.err) continue; // no machine header — pre-contract plan
    const pm = /^p(\d+)$/i.exec((parsed.header.phase || '').trim());
    if (!pm) continue;
    const h = text.split('\n').find((l) => l.startsWith('# '));
    phases.push({ n: Number(pm[1]), file, header: parsed.header,
      title: h !== undefined
        ? h.slice(2).trim().replace(/^Plan:\s*/, '')
        : '-' });
  }
  phases.sort((a, b) => a.n - b.n || a.file.localeCompare(b.file));
  return { phases };
}

function phaseFindPlan(root, n) {
  const r = phasePlanMap(root);
  if (r.err) return r;
  const hits = r.phases.filter((p) => p.n === n);
  if (hits.length === 0) {
    const known = [...new Set(r.phases.map((p) => 'P' + p.n))];
    return { err: `bee phase: no plan for phase P${n} in ` +
      `${path.join(root, '.hivemind', 'plans')}` +
      (known.length > 0 ? ` — phases with plans here: ${known.join(', ')}`
        : " — no plan here carries a phase header") +
      `\nfix: check the phase id, or give the phase's plan a machine ` +
      `header with 'phase: P${n}'\n` };
  }
  if (hits.length > 1) {
    return { err: `bee phase: ${hits.length} plans claim P${n}: ` +
      `${hits.map((h) => path.basename(h.file)).join(', ')}\n` +
      'fix: a phase has one plan — archive or rename the stale one, ' +
      'then re-run\n' };
  }
  return { plan: hits[0].file, header: hits[0].header };
}

// The phase's plan as it lives on the phase BRANCH tree — the
// close's plan fallback (a plan written during the phase may not
// be on main yet; it arrives with the close merge). Returns
// { plan, header } — plan is the repo-relative path, since the
// main checkout may not hold the file — or null when the branch
// tree carries no unambiguous P<n> plan. The shared lookups
// (list, inventory) stay main-tree; only the close falls back.
function phaseBranchPlan(root, branch, n) {
  const ls = phaseGit(root, ['ls-tree', '--name-only', branch,
    '.hivemind/plans/']);
  if (ls.status !== 0) return null;
  const hits = [];
  for (const rel of ls.stdout.split('\n')
      .filter((x) => x.endsWith('.md'))) {
    const show = phaseGit(root, ['show', `${branch}:${rel}`]);
    if (show.status !== 0) continue;
    const parsed = parsePlanHeader(show.stdout, path.basename(rel));
    if (parsed.err) continue;
    const pm = /^p(\d+)$/i.exec((parsed.header.phase || '').trim());
    if (pm !== null && Number(pm[1]) === n) {
      hits.push({ plan: rel, header: parsed.header });
    }
  }
  return hits.length === 1 ? hits[0] : null;
}

// The worktree holding <branch> checked out (null when none) —
// the same porcelain walk `bee worktree` uses.
function phaseWorktreeOf(root, branch) {
  const r = phaseGit(root, ['worktree', 'list', '--porcelain']);
  if (r.status !== 0) return null;
  let wt = null;
  for (const line of r.stdout.split('\n')) {
    if (line.startsWith('worktree ')) wt = line.slice(9);
    else if (line.startsWith(`branch refs/heads/${branch}`)) return wt;
  }
  return null;
}

function phaseMainCheckout(root) {
  const r = phaseGit(root, ['worktree', 'list', '--porcelain']);
  const line = r.stdout.split('\n').find((l) => l.startsWith('worktree '));
  return line !== undefined ? line.slice(9) : root;
}

function cmdPhase(rest) {
  const [sub] = rest;
  if (sub === undefined || sub === 'list' || sub.startsWith('--')) {
    return phaseList(sub === 'list' ? rest.slice(1) : rest);
  }
  if (sub === 'inventory') return phaseInventory(rest.slice(1));
  if (sub === 'close') return phaseClose(rest.slice(1));
  if (sub === 'help') return { code: 0, out: PHASE_USAGE, err: '' };
  return { code: 1, out: '',
    err: `bee phase: unknown subcommand '${sub}'\n\n` + PHASE_USAGE };
}

function phaseList(args) {
  const f = flags(args, {
    full: { type: 'boolean' },
    root: { type: 'string' },
  }, true);
  if (f.error) return phaseUsageErr(f.error);
  if (f.positionals.length > 0) {
    return phaseUsageErr(
      `bee phase list: unexpected argument '${f.positionals[0]}'`);
  }
  let root;
  if (f.values.root !== undefined) {
    root = path.resolve(f.values.root);
  } else {
    const r = spawnSync('git', ['rev-parse', '--show-toplevel'],
      { encoding: 'utf8' });
    root = r.status === 0 ? r.stdout.trim() : process.cwd();
  }
  const m = phasePlanMap(root);
  if (m.err) return { code: 1, out: '', err: m.err };
  if (m.phases.length === 0) {
    return { code: 0, out: '0 phases\n' +
      `fix: no plan in ${path.join(root, '.hivemind', 'plans')} carries ` +
      "a machine header with 'phase:' — add one " +
      '(skills/loop/bee-plan/assets/plan-template.md)\n', err: '' };
  }
  let out = `${m.phases.length} phase${m.phases.length === 1 ? '' : 's'}\n`;
  for (const p of m.phases) {
    const slug = path.basename(p.file, '.md');
    const title = f.values.full ? p.title : truncText(p.title, 48);
    out += `P${p.n} · ${slug} · ${title}\n`;
  }
  return { code: 0, out, err: '' };
}

function phaseDecisionLines(text) {
  // Decision lines carry the ' · ' separator; header fields
  // (phase:, plan:, count:, assembled:) and '#' comments do not.
  return text.split('\n')
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l.trim() !== '' && !l.trim().startsWith('#'))
    .filter((l) => l.includes(' · '));
}

// P8 Task 2 (D5): the inventory's one-line text encodes provenance
// — a kickoff/plan-time prefix marks a front-loaded decision; every
// other prefix (review-driven, dogfood, …) is in-phase. Returns
// { front, inPhase } over phaseDecisionLines output.
function phaseDecisionSplit(lines) {
  let front = 0;
  for (const l of lines) {
    const first = l.indexOf(' · ');
    const last = l.lastIndexOf(' · ');
    const oneLine = first === -1 || last === first
      ? l
      : l.slice(first + 3, last);
    if (/^(kickoff|plan-time)\b/.test(oneLine.trim())) front++;
  }
  return { front, inPhase: lines.length - front };
}

function phaseInventory(args) {
  const f = flags(args, {
    decisions: { type: 'string' },
    origin: { type: 'string' },
    check: { type: 'boolean' },
    root: { type: 'string' },
  }, true);
  if (f.error) return phaseUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return phaseUsageErr('bee phase inventory: expected <phase-id>');
  }
  const n = phaseNormId(pos[0]);
  if (n === null) {
    return phaseUsageErr(`bee phase inventory: <phase-id> expects a ` +
      `phase number, got '${pos[0]}' (forms: 4, P4, phase/4)`);
  }
  if (f.values.decisions === undefined) {
    return phaseUsageErr(
      'bee phase inventory: --decisions <file> is required — fix: ' +
      'point it at the assembled inventory (one line per decision: ' +
      'id · one-line · source-record-path)');
  }
  const origin = f.values.origin || 'bee';
  if (!/^[a-z][a-z0-9-]*$/i.test(origin)) {
    return phaseUsageErr(`bee phase inventory: --origin '${origin}' ` +
      'must be letters/digits/hyphens');
  }
  const rr = phaseRootOf(f.values.root);
  if (rr.err) return { code: 1, out: '', err: rr.err };
  const root = rr.root;
  const found = phaseFindPlan(root, n);
  if (found.err) return { code: 1, out: '', err: found.err };
  const decPath = path.resolve(f.values.decisions);
  let text;
  try {
    text = fs.readFileSync(decPath, 'utf8');
  } catch (e) {
    return { code: 1, out: '',
      err: `bee phase inventory: cannot read ${decPath}: ${e.message}\n` +
        'fix: point --decisions at the assembled inventory file\n' };
  }
  const lines = [];
  const raw = text.split('\n');
  for (let i = 0; i < raw.length; i++) {
    const l = raw[i].replace(/\r$/, '');
    if (l.trim() === '' || l.trim().startsWith('#')) continue;
    const parts = l.split(' · ');
    const oneLine = parts.slice(1, -1).join(' · ');
    if (parts.length < 3 || parts[0].trim() === '' ||
        oneLine.trim() === '' || parts[parts.length - 1].trim() === '') {
      return { code: 1, out: '',
        err: `bee phase inventory: ${designShown(decPath)} line ${i + 1} ` +
          `is not 'id · one-line · source-record-path': ` +
          `'${truncText(l, 50)}'\n` +
          'fix: hand-fix the decisions file, then re-run\n' };
    }
    lines.push(l);
  }
  const slug = path.basename(found.plan, '.md');
  const outFile = path.join(root, '.hivemind', 'logbook',
    `${slug}-decisions.toon`);
  const relPlan = path.relative(root, found.plan);
  const body = [
    `# decisions — P${n} close inventory (plan: ${slug})`,
    '# one line per decision: id · one-line · source-record-path',
    `phase: P${n}`,
    `plan: ${relPlan}`,
    `count: ${lines.length}`,
    `assembled: ${isoStampLocal()} by ${origin}`,
    '',
    ...lines,
  ].join('\n') + '\n';
  if (f.values.check) {
    return { code: 0, out: `--check: would write ${designShown(outFile)} ` +
      `(${lines.length} decisions)\n${body}`, err: '' };
  }
  try {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    atomicWrite(outFile, body);
  } catch (e) {
    return { code: 1, out: '',
      err: `bee phase inventory: cannot write ${outFile}: ${e.message}\n` };
  }
  return { code: 0,
    out: `${lines.length} decisions · P${n} · ${slug}\n` +
      `wrote: ${designShown(outFile)}\n` +
      `next: bee phase close ${n} --check\n`, err: '' };
}

// The suite gate: run the plan's suite against the phase tree —
// at the persistent worktree when it is clean, else a throwaway
// detached worktree (added + removed; the honest branch tree, not
// a possibly-dirty checkout).
// Copy the branch's gitignored local-fluid files from the root's
// working tree into a freshly materialized branch tree, so a suite
// run (or a new task worktree) there sees the same world the root
// runs in (the fluid set does not ride git worktree add). Handles
// plain paths and plain `dir/*` directory globs (untracked ignored
// contents only, enumerated by git); other globs and negation lines
// are not paths. Never overwrites a path the branch tracks, even when
// the root holds an untracked ignored copy. Best-effort by design:
// returns { copied, skipped } relative-path lists, never throws.
function syncLocalFluid(root, branch, dst) {
  const copied = [];
  const skipped = [];
  const ig = phaseGit(root, ['show', `${branch}:.gitignore`]);
  if (ig.status !== 0) return { copied, skipped };
  const lt = phaseGit(root, ['ls-tree', '-r', '--name-only', '-z', branch]);
  const tracked = new Set(lt.status === 0
    ? lt.stdout.split('\0').filter((x) => x !== '') : []);
  const copyFile = (rel) => {
    if (tracked.has(rel)) { skipped.push(rel); return; }
    try {
      const to = path.join(dst, rel);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(path.join(root, rel), to);
      copied.push(rel);
    } catch (e) { skipped.push(rel); /* best-effort */ }
  };
  for (const raw of ig.stdout.split('\n')) {
    const pat = raw.trim();
    if (pat === '' || pat.startsWith('#') || pat.startsWith('!')) continue;
    if (/^[^*?[\\]+\/\*$/.test(pat)) { // plain dir/* glob
      const dir = pat.slice(0, -2).replace(/^\//, '');
      const ls = phaseGit(root, ['ls-files', '-z', '--others', '--ignored',
        '--exclude-standard', '--', dir]);
      if (ls.status !== 0) { skipped.push(pat); continue; }
      for (const rel of ls.stdout.split('\0')) {
        if (rel !== '') copyFile(rel);
      }
      continue;
    }
    if (pat.includes('*')) { skipped.push(pat); continue; } // other glob
    const rel = pat.replace(/\/$/, '').replace(/^\//, '');
    const src = path.join(root, rel);
    let st;
    try {
      st = fs.statSync(src);
    } catch (e) {
      skipped.push(rel); // absent on the root's disk
      continue;
    }
    if (!st.isDirectory()) { copyFile(rel); continue; }
    try {
      fs.cpSync(src, path.join(dst, rel), {
        recursive: true,
        filter: (from) => {
          const r = path.relative(root, from).split(path.sep).join('/');
          return !tracked.has(r);
        },
      });
      copied.push(rel + '/');
    } catch (e) { skipped.push(rel); /* best-effort */ }
  }
  return { copied, skipped };
}

function phaseSuiteGate(root, branch, suite, pwt, pwtClean) {
  let dir = null;
  let tmp = null;
  if (pwt !== null && pwtClean) {
    dir = pwt;
  } else {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-phase-suite-'));
    tmp = path.join(base, 'tree');
    dir = tmp;
  }
  let addErr = null;
  if (tmp !== null) {
    const add = phaseGit(root, ['worktree', 'add', '--detach', tmp, branch]);
    if (add.status !== 0) {
      addErr = firstOutputLine(add) || `git exit ${add.status}`;
    } else {
      // Post-sweep closes (commit-record map): the branch's
      // deliberately-untracked local-fluid files (designs/,
      // status.md, keeper-report.md — the map's OUT set) do not
      // ride `git worktree add`, but the suite exercises them
      // (scaffold templates, hash-untouched probes). Copy the
      // branch-ignored plain paths from the root's disk into the
      // materialized tree so the gate tests the world the close
      // runs in. Best-effort: unreadable or glob paths skip, never
      // gate-fatal.
      syncLocalFluid(root, branch, tmp);
    }
  }
  let res = null;
  if (addErr === null) {
    // Strip the Node test-runner's child-mode marker: a `node
    // --test` suite spawned from inside a test-runner process
    // inherits NODE_TEST_CONTEXT and silently exits 0 on failure
    // — the gate's verdict must be the suite's own.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const sr = spawnSync('sh', ['-c', suite], {
      cwd: dir, encoding: 'utf8', timeout: verifyTimeoutMs(), env,
    });
    const timedOut = (sr.signal === 'SIGTERM' && sr.error !== undefined) ||
      (sr.error !== undefined && sr.error.code === 'ETIMEDOUT');
    if (timedOut || (sr.signal && sr.error === undefined)) {
      res = { pass: false,
        note: `${timedOut ? 'timeout' : 'signal'} ${sr.signal ?? ''} ` +
          `(after ${verifyTimeoutMs() / 1000}s)` };
    } else if (sr.error) {
      res = { pass: false, note: `cannot run: ${sr.error.message}` };
    } else if (sr.status === 0) {
      res = { pass: true, note: 'exit 0' };
    } else {
      res = { pass: false, note: `exit ${sr.status}` +
        (firstOutputLine(sr) !== '' ? `: ${firstOutputLine(sr)}` : '') };
    }
  }
  if (tmp !== null) {
    const rm = phaseGit(root, ['worktree', 'remove', tmp]);
    if (rm.status !== 0) {
      phaseGit(root, ['worktree', 'remove', '--force', tmp]);
    }
    try {
      fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
    } catch (e) { /* best-effort; the OS tmp cleaner retires it */ }
  }
  if (addErr !== null) return { err: addErr };
  return res;
}

// The phase row: the first (sorted) .hivemind/phases/ file
// carrying a '| P<n> |' table row. Returns { file, lines, rowIdx }
// or { none: reason } — a missing board is a consumer-layout fact,
// reported informationally, never a close failure.
// The design doc's own machine block, as its implemented stamp —
// used by the close's recovery path (a refused implement may mean
// a previous run already stamped the doc; the row annotation
// recovers from the doc's record, not a fresh stamp). Returns the
// recorded merge sha, or null when the doc is absent, blockless,
// or not implemented.
function phaseDesignStampOf(root, entry) {
  let text;
  try {
    text = fs.readFileSync(path.join(root, '.hivemind', entry), 'utf8');
  } catch (e) {
    return null;
  }
  const m = text.match(/<!--[\s]*machine[\s\S]*?-->/);
  if (m === null) return null;
  const st = /^status:[\s]*(\S+)/m.exec(m[0]);
  const mg = /^merge:[\s]*(\S+)/m.exec(m[0]);
  if (st === null || st[1] !== 'implemented' || mg === null) {
    return null;
  }
  return /^[0-9a-fA-F]{7,40}$/.test(mg[1]) ? mg[1] : null;
}

function phaseRowFind(root, n) {
  const dir = path.join(root, '.hivemind', 'phases');
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch (e) {
    if (e.code === 'ENOENT') {
      return { none: 'no .hivemind/phases/ directory' };
    }
    return { none: `cannot read ${dir}: ${e.message}` };
  }
  const re = new RegExp(`^\\| P${n} \\|`);
  // TEMPLATE.md is not a board — its example row must never win
  // the scan (byte-sort puts it before lowercase-named project
  // files; review r1 should-fix).
  for (const name of names.filter((x) => x !== 'TEMPLATE.md').sort()) {
    let text;
    try {
      text = fs.readFileSync(path.join(dir, name), 'utf8');
    } catch (e) {
      continue; // unreadable — not a board candidate
    }
    const lines = text.split('\n');
    const rowIdx = lines.findIndex((l) => re.test(l));
    if (rowIdx !== -1) {
      return { file: path.join(dir, name), lines, rowIdx };
    }
  }
  return { none: `no | P${n} | row under .hivemind/phases/` };
}

// The row's backticked designs/<file>.md entries (designs cell).
// An entry is stamped when the text after its closing backtick (to
// the next backtick or cell end) carries '(implemented @'.
function phaseRowDesigns(cell) {
  const out = [];
  const re = /`(designs\/[^`]+\.md)`/g;
  let m;
  while ((m = re.exec(cell)) !== null) {
    const afterStart = m.index + m[0].length;
    const nextTick = cell.indexOf('`', afterStart);
    const after = cell.slice(afterStart,
      nextTick === -1 ? cell.length : nextTick);
    out.push({ entry: m[1], stamped: after.includes('(implemented @') });
  }
  return out;
}

// Step 2's mechanical tail: flip the phase row (status → done,
// close note into the escalations cell — replacing a —/empty
// placeholder) and stamp the row's unstamped design docs via
// scripts/design.sh (cwd = the closed repo; refusals informational).
// Flip, note, and (implemented @ …) annotations land in ONE atomic
// row write. Returns { lines, written, file, stampedDocs } — file
// is the board's repo-relative path (undefined when no board was
// found), stampedDocs the repo-relative docs this run stamped or
// recovered (the close's tail commit adds the tracked ones; the
// rest are local-fluid and stay untracked); a missing row, an
// already-done row, and design refusals are informational lines —
// never failures. Only the row write itself failing sets err.
function phaseRowFlip(root, n, mergeSha, check) {
  const lines = [];
  const found = phaseRowFind(root, n);
  if (found.none !== undefined) {
    lines.push(`  phase row: ${found.none} — ` +
      (check ? 'would skip\n' : 'flip skipped\n'));
    return { lines, written: false, stampedDocs: [] };
  }
  const rel = path.relative(root, found.file);
  const cells = found.lines[found.rowIdx].split('|');
  if (cells.length < 9) {
    lines.push(`  phase row: ${rel} row does not follow the 7-column ` +
      `template — ${check ? 'would skip' : 'flip skipped'}\n`);
    return { lines, written: false, file: rel, stampedDocs: [] };
  }
  const statusOld = cells[3].trim();
  if (statusOld === 'done') {
    lines.push(`  phase row: P${n} already done — no-op (${rel})\n`);
    return { lines, written: false, file: rel, stampedDocs: [] };
  }
  const designs = phaseRowDesigns(cells[4]);
  const todo = designs.filter((d) => !d.stamped);
  const designNote = designs.length === 0
    ? `  designs: none linked in the P${n} row\n`
    : '  designs: all stamped — none to implement\n';
  if (check) {
    lines.push(`  phase row: would flip P${n} ${statusOld} → done (${rel})\n`);
    lines.push(todo.length === 0 ? designNote
      : `  designs: would stamp ${todo
          .map((d) => path.join('.hivemind', d.entry)).join(', ')}\n`);
    return { lines, written: false, file: rel, stampedDocs: [] };
  }
  // stamp the unstamped docs first — annotations ride the row write
  const stamped = [];
  const stampedDocs = [];
  for (const d of todo) {
    const r = runDesignScript(
      ['implement', path.join('.hivemind', d.entry),
        '--phase', String(n), '--merge', mergeSha],
      { cwd: root, prog: 'bee phase close' });
    if (r.code === 0) {
      stamped.push(d);
      stampedDocs.push(path.join('.hivemind', d.entry));
      lines.push(`  designs: ${path.join('.hivemind', d.entry)} — ` +
        `stamped (implemented @ ${mergeSha})\n`);
    } else {
      // recovery path (review r1 should-fix): a refused implement
      // may mean a PREVIOUS run stamped the doc and then failed its
      // row write — design.sh refuses on implemented docs, but the
      // row annotation recovers from the doc's own machine block.
      const rec = phaseDesignStampOf(root, d.entry);
      if (rec !== null) {
        stamped.push({ ...d, sha: rec });
        stampedDocs.push(path.join('.hivemind', d.entry));
        lines.push(`  designs: ${path.join('.hivemind', d.entry)} — ` +
          `recovered (implemented @ ${rec})\n`);
      } else {
        const first = (r.err.split('\n')
          .find((l) => l.trim() !== '') || `exit ${r.code}`)
          .replace(/^bee phase close: /, '');
        lines.push(`  note: ${first}\n`);
      }
    }
  }
  if (todo.length === 0) lines.push(designNote);
  cells[3] = statusOld === ''
    ? ' done '
    : cells[3].replace(statusOld, 'done');
  for (const d of stamped) {
    cells[4] = cells[4].replace('`' + d.entry + '`',
      '`' + d.entry + '` (implemented @ ' + (d.sha ?? mergeSha) + ')');
  }
  const escIdx = cells.length - 2;
  const closeNote = `close via bee phase close ${n} (merge ${mergeSha})`;
  const esc = cells[escIdx].trim();
  cells[escIdx] = esc === '' || esc === '—'
    ? ' ' + closeNote + ' '
    : cells[escIdx].trimEnd() + ' · ' + closeNote + ' ';
  const newLines = found.lines.slice();
  newLines[found.rowIdx] = cells.join('|');
  try {
    atomicWrite(found.file, newLines.join('\n'));
  } catch (e) {
    return { lines, file: rel, stampedDocs,
      err: `  phase row: cannot write ${rel}: ${e.message}\n` +
        '  fix: repair the write, then re-run — the merge landed; ' +
        'the row flip is idempotent\n' };
  }
  lines.unshift(`  phase row: P${n} ${statusOld} → done (${rel})\n`);
  return { lines, written: true, file: rel, stampedDocs };
}

function phaseClose(args) {
  const f = flags(args, {
    check: { type: 'boolean' },
    root: { type: 'string' },
  }, true);
  if (f.error) return phaseUsageErr(f.error);
  const pos = f.positionals;
  if (pos.length !== 1) {
    return phaseUsageErr('bee phase close: expected <phase-id>');
  }
  const n = phaseNormId(pos[0]);
  if (n === null) {
    return phaseUsageErr(`bee phase close: <phase-id> expects a phase ` +
      `number, got '${pos[0]}' (forms: 4, P4, phase/4)`);
  }
  const check = f.values.check === true;
  const rr = phaseRootOf(f.values.root);
  if (rr.err) return { code: 1, out: '', err: rr.err };
  const root = rr.root;
  const branch = `phase/${n}`;
  const out = [];
  out.push(`bee phase close ${n}${check ? ' --check' : ''} · P${n}\n`);
  // step 1, first half — the branch exists (checked before the plan
  // lookup: it needs no plan, and it is the most immediate finding)
  if (phaseGit(root, ['show-ref', '--verify', '--quiet',
      `refs/heads/${branch}`]).status !== 0) {
    const br = phaseGit(root, ['for-each-ref', '--format=%(refname:short)',
      'refs/heads/']);
    const local = br.stdout.split('\n').filter(Boolean).join(', ');
    out.push(`1 · gate · FAIL · no branch ${branch}` +
      (local !== '' ? ` (local: ${local})` : '') + '\n');
    out.push(`fix: create it, or close from the repo that holds it\n`);
    return { code: 1, out: out.join(''), err: '' };
  }
  const branchSha = phaseGit(root, ['rev-parse', '--short', branch])
    .stdout.trim();
  let found = phaseFindPlan(root, n);
  if (found.err !== undefined) {
    // a plan written during the phase may live only on the phase
    // branch — it reaches main with the close merge. Look in the
    // branch tree before refusing.
    const fromBranch = phaseBranchPlan(root, branch, n);
    if (fromBranch === null) {
      return { code: 1, out: out.join(''), err: found.err };
    }
    found = fromBranch;
  }
  const slug = path.basename(found.plan, '.md');
  out.push(`plan: ${slug}\n`);
  const suite = (found.header.suite || '').trim();
  const decRel = path.join('.hivemind', 'logbook', `${slug}-decisions.toon`);

  // step 1 — gate: the branch's tree passes the suite
  if (suite === '') {
    out.push(`1 · gate · FAIL · plan ${slug} names no suite\n`);
    out.push(`fix: add 'suite: <cmd>' to the plan's machine header ` +
      '(skills/loop/bee-plan/assets/plan-template.md), then re-run\n');
    return { code: 1, out: out.join(''), err: '' };
  }
  const pwt = phaseWorktreeOf(root, branch);
  const pwtClean = pwt === null
    ? true
    : phaseGit(pwt, ['status', '--porcelain']).stdout.trim() === '';
  const gate = phaseSuiteGate(root, branch, suite, pwt, pwtClean, check);
  if (gate.err !== undefined) {
    out.push(`1 · gate · FAIL · cannot materialize the ${branch} tree: ` +
      `${gate.err}\n`);
    out.push('fix: clear the worktree state it reports, then re-run\n');
    return { code: 1, out: out.join(''), err: '' };
  }
  if (!gate.pass) {
    out.push(`1 · gate · FAIL · suite '${truncText(suite, 50)}' ` +
      `${gate.note} (at the ${branch} tree)\n`);
    out.push(`fix: run '${suite}' at the ${branch} tree and repair ` +
      'until green, then re-run\n');
    return { code: 1, out: out.join(''), err: '' };
  }
  out.push(`1 · gate · ${branch} @ ${branchSha} · suite PASS\n`);

  // step 2 preconditions — on main, main tree clean
  const cur = phaseGit(root, ['branch', '--show-current']).stdout.trim();
  if (cur !== 'main') {
    out.push(`2 · merge · FAIL · close merges into main, but this ` +
      `checkout is ${cur === '' ? 'detached' : `on '${cur}'`}\n`);
    out.push(`fix: run from the main checkout on main — ` +
      `${phaseMainCheckout(root)}\n`);
    return { code: 1, out: out.join(''), err: '' };
  }
  const dirty = phaseGit(root, ['status', '--porcelain',
    '--untracked-files=all']).stdout
    .split('\n').filter(Boolean)
    .filter((l) => {
      const p = l.slice(3);
      return p !== decRel && !p.endsWith(' -> ' + decRel);
    });
  if (dirty.length > 0) {
    out.push(`2 · merge · FAIL · uncommitted work in ${root} ` +
      `(${dirty.length} path${dirty.length === 1 ? '' : 's'}: ` +
      `${truncText(dirty.map((l) => l.slice(3)).join(', '), 60)})\n`);
    out.push(`fix: commit or stash every uncommitted path first — the ` +
      `decision inventory wants committing too (git add ${decRel})\n`);
    return { code: 1, out: out.join(''), err: '' };
  }
  const mainSha = phaseGit(root, ['rev-parse', '--short', 'main'])
    .stdout.trim();

  // step 3 precondition — persistent worktree clean
  if (pwt !== null && !pwtClean) {
    out.push(`3 · rest · FAIL · worktree ${pwt} (on ${branch}) has ` +
      'uncommitted work\n');
    out.push(`fix: commit or stash it — the persistent worktree must ` +
      'be clean before it rests detached at main\n');
    return { code: 1, out: out.join(''), err: '' };
  }

  // step 5 precondition — the decision inventory exists
  let decText = null;
  const decAbs = path.join(root, decRel);
  if (fs.existsSync(decAbs)) {
    try {
      decText = fs.readFileSync(decAbs, 'utf8');
    } catch (e) {
      decText = null;
    }
  }
  if (decText === null) {
    const show = phaseGit(root, ['show', `${branch}:${decRel}`]);
    if (show.status === 0) decText = show.stdout;
  }
  if (decText === null) {
    out.push(`5 · card · FAIL · no decision inventory at ${decRel} ` +
      `(worktree or ${branch} tree)\n`);
    out.push(`fix: assemble the decisions file, then run ` +
      `bee phase inventory ${n} --decisions <file>\n`);
    return { code: 1, out: out.join(''), err: '' };
  }
  const decLines = phaseDecisionLines(decText);
  const decCount = decLines.length;
  const decSplit = phaseDecisionSplit(decLines);
  const hasOrigin = phaseGit(root, ['remote', 'get-url', 'origin'])
    .status === 0;

  // --check: the plan, nothing run
  if (check) {
    out.push(`2 · merge · would --no-ff ${branch} → main ` +
      `(main @ ${mainSha})\n`);
    out.push(...phaseRowFlip(root, n, mainSha, true).lines);
    out.push(pwt !== null
      ? `3 · rest · would detach ${pwt} at main\n`
      : `3 · rest · no worktree on ${branch} — would skip\n`);
    out.push(`4 · branch · would delete ${branch}\n`);
    out.push(`5 · close card · P${n} (preview)\n`);
    out.push(`  decisions: ${decCount} ` +
      `(front-loaded ${decSplit.front} · in-phase ${decSplit.inPhase})\n`);
    if (decSplit.inPhase > PHASE_FLAG_THRESHOLD &&
        decSplit.inPhase > decSplit.front) {
      out.push('  flag: under-asked kickoff — front-load harder next phase\n');
    }
    out.push(hasOrigin
      ? '6 · push · would push origin main\n'
      : `6 · push · no remote 'origin' — would skip\n`);
    return { code: 0, out: out.join(''), err: '' };
  }

  // step 2 — the real merge commit (never fast-forward: P3/P7)
  const m = phaseGit(root, ['merge', '--no-ff', branch, '-m',
    `merge ${branch} into main (P${n} close)`]);
  if (m.status !== 0) {
    const inMerge = phaseGit(root, ['rev-parse', '-q', '--verify',
      'MERGE_HEAD']).status === 0;
    if (inMerge) phaseGit(root, ['merge', '--abort']);
    out.push(`2 · merge · FAIL · ${firstOutputLine(m) || `git exit ${m.status}`}\n`);
    if (inMerge) {
      out.push(`  merge aborted — main restored to ${mainSha}\n`);
    }
    out.push(`fix: the branches conflict — merge main into ${branch} by ` +
      'hand, resolve, push nothing, then re-run\n');
    return { code: 1, out: out.join(''), err: '' };
  }
  const mergeSha = phaseGit(root, ['rev-parse', '--short', 'main'])
    .stdout.trim();
  const already = mergeSha === mainSha;
  out.push(already
    ? `2 · merge · already merged (no merge commit) · ${mergeSha}\n`
    : `2 · merge · --no-ff ${branch} → main · ${mergeSha}\n`);

  // step 2 tail — the phase-row flip + design stamps + the tail
  // commit (mechanical; missing rows, already-done rows, and
  // design refusals are informational — only a failed row write
  // or a failed tail commit fails the close)
  const flip = phaseRowFlip(root, n, mergeSha, false);
  out.push(...flip.lines);
  if (flip.err !== undefined) {
    out.push(flip.err);
    return { code: 1, out: out.join(''), err: '' };
  }

  // step 2 tail, part 2 — commit the mechanical tail (IN-007 fix):
  // the row flip plus any TRACKED stamp writes land in ONE commit
  // BEFORE the push (step 6), so a 0-exit close is a complete
  // close — the operator's "commit the row" step is gone. Docs the
  // sweep left untracked (local-fluid) are never force-added: the
  // row annotation carries the stamp info, the doc's own machine
  // block is local. Re-runs after completion stage nothing — the
  // staged-diff guard skips the commit (idempotence).
  const tailPaths = [];
  if (flip.file !== undefined) tailPaths.push(flip.file);
  for (const doc of flip.stampedDocs) {
    if (phaseGit(root, ['ls-files', '--error-unmatch', '--', doc])
        .status === 0) {
      tailPaths.push(doc);
    }
  }
  let tailFail = null;
  for (const p of tailPaths) {
    const a = phaseGit(root, ['add', '--', p]);
    if (a.status !== 0) {
      tailFail = `cannot stage ${p}: ` +
        `${firstOutputLine(a) || `git exit ${a.status}`}`;
      break;
    }
  }
  if (tailFail === null &&
      phaseGit(root, ['diff', '--cached', '--quiet']).status !== 0) {
    const c = phaseGit(root, ['commit', '-m',
      `P${n} row: done, designs stamped at close`]);
    if (c.status !== 0) {
      tailFail = firstOutputLine(c) || `git exit ${c.status}`;
    } else {
      out.push(`  tail: committed 'P${n} row: done, designs stamped at ` +
        `close'\n`);
    }
  } else if (tailFail === null) {
    out.push('  tail: nothing staged — commit skipped\n');
  }
  if (tailFail !== null) {
    out.push(`  tail: FAIL · ${tailFail}\n`);
    out.push('  fix: the merge landed and the row is written — stage ' +
      'and commit the tail by hand, then re-run to finish\n');
    return { code: 1, out: out.join(''), err: '' };
  }

  // step 3 — rest the persistent worktree detached at main
  if (pwt === null) {
    out.push(`3 · rest · no worktree on ${branch} — skipped\n`);
  } else {
    const c = phaseGit(pwt, ['checkout', '--detach', 'main']);
    if (c.status !== 0) {
      out.push(`3 · rest · FAIL · ${firstOutputLine(c) || `git exit ${c.status}`}\n`);
      out.push(`fix: clean/rest ${pwt} by hand (git -C ${pwt} checkout ` +
        '--detach main); the merge already landed — re-run after ' +
        'fixing to finish\n');
      return { code: 1, out: out.join(''), err: '' };
    }
    out.push(`3 · rest · ${pwt} detached at main\n`);
  }

  // step 4 — delete the phase branch (merged only)
  const d = phaseGit(root, ['branch', '-d', branch]);
  if (d.status !== 0) {
    out.push(`4 · branch · FAIL · ${firstOutputLine(d) || `git exit ${d.status}`}\n`);
    out.push(`fix: git branch -d refuses unmerged branches — the merge ` +
      `landed; finish by hand (git branch -d ${branch})\n`);
    return { code: 1, out: out.join(''), err: '' };
  }
  out.push(`4 · branch · deleted ${branch}\n`);

  // step 5 — the close card
  out.push(`5 · close card · P${n}\n`);
  out.push(already
    ? `  merge: ${mergeSha} (already merged)\n`
    : `  merge: ${mergeSha} (${branch} → main, no-ff)\n`);
  out.push(`  decisions: ${decCount} ` +
    `(front-loaded ${decSplit.front} · in-phase ${decSplit.inPhase})\n`);
  if (decSplit.inPhase > PHASE_FLAG_THRESHOLD &&
      decSplit.inPhase > decSplit.front) {
    out.push('  flag: under-asked kickoff — front-load harder next phase\n');
  }
  // review r1 fix: surface the untracked inventory — exempt from
  // the clean gate but blocks the NEXT phase's close until committed.
  if (fs.existsSync(path.join(root, decRel)) &&
      phaseGit(root, ['ls-files', '--error-unmatch', decRel]).status !== 0) {
    out.push(`  note: ${decRel} is untracked — commit it ` +
      `(git add ${decRel}) or it will block the next close\n`);
  }

  // step 6 — push
  if (!hasOrigin) {
    out.push(`6 · push · skipped — no remote 'origin'\n`);
  } else {
    const p = phaseGit(root, ['push', 'origin', 'main']);
    if (p.status !== 0) {
      out.push(`6 · push · FAIL · ${firstOutputLine(p) || `git exit ${p.status}`}\n`);
      out.push('fix: the close landed locally — run ' +
        "'git push origin main' by hand\n");
      return { code: 1, out: out.join(''), err: '' };
    }
    out.push('6 · push · origin main · pushed\n');
  }
  out.push('next: bee phase list shows what remains\n');
  return { code: 0, out: out.join(''), err: '' };
}

// ---- worktree (P6 Task 5 — task-tier worktree helper, ADR-012) ----

const WORKTREE_USAGE = `bee worktree — task-tier worktree helper (ADR-012: task branch mechanics)

usage: bee worktree create <phase>-<slug>
       bee worktree merge <slug>
       bee worktree abandon <slug>

  create <phase>-<slug>  branch task/<phase>-<slug> + worktree
                         <root-parent>/$(basename <root>)-task-<slug> at HEAD
  merge <slug>           resolve unique task/*-<slug>, merge into current
                         phase/<n>; remove worktree first, delete branch second
  abandon <slug>         resolve unique task/*-<slug>; remove worktree, then
                         delete branch (git branch -d — merged only)

Repo context resolves from the CURRENT DIRECTORY, never from the
harness checkout; git ops run in cwd.
`;

// git in the caller's cwd — the helper's repo context is always
// process.cwd(), never REPO_ROOT (ADR-012).
function worktreeGit(args) {
  return spawnSync('git', args, { cwd: process.cwd(), encoding: 'utf8' });
}

// Chatter discipline inherited from the script: git's stdout and
// stderr ride the caller's stderr; callers read status only.
function worktreeChatter(r) {
  return (r.stdout ?? '') + (r.stderr ?? '');
}

// Repo root from cwd: dirname of the absolute git-common-dir —
// stable across main checkout, phase worktree, and test sandboxes.
function worktreeRepoRoot() {
  const r = worktreeGit(['rev-parse', '--path-format=absolute',
    '--git-common-dir']);
  if (r.status !== 0) {
    return { err: 'bee worktree: not a git repository (or any parent): ' +
      `${process.cwd()}\n`, code: 1 };
  }
  return { root: path.dirname(r.stdout.trim()) };
}

// A slug may not contain '/' or ref-invalid characters (usage, exit
// 1). Validation is delegated to git itself via check-ref-format.
// Returns the error message or null.
function worktreeCheckSlug(arg) {
  if (arg.includes('/')) {
    return `bee worktree: '${arg}': '/' not allowed in a slug\n`;
  }
  if (worktreeGit(['check-ref-format', '--branch', `task/x-${arg}`]).status !== 0) {
    return `bee worktree: '${arg}': ref-invalid characters\n`;
  }
  return null;
}

// Exit 2 unless the current checkout is on a phase/<n> branch; on
// success the branch name rides .branch.
function worktreePhaseBranch() {
  const r = worktreeGit(['branch', '--show-current']);
  const cur = (r.stdout ?? '').trim();
  if (!/^phase\/[0-9]+$/.test(cur)) {
    return { err: `bee worktree: not on a phase branch (current: ` +
      `${cur || 'detached HEAD'})\n`, code: 2 };
  }
  return { branch: cur };
}

// Resolve <slug> to the unique branch matching task/*-<slug>; rides
// .branch. 0 or 2+ matches: exit 4 (candidates listed when 2+).
function worktreeResolve(slug) {
  const r = worktreeGit(['for-each-ref', '--format=%(refname:short)',
    'refs/heads/task/']);
  const matches = (r.stdout ?? '').split('\n').filter(Boolean)
    .filter((b) => b.startsWith('task/') && b.endsWith('-' + slug));
  if (matches.length === 1) return { branch: matches[0] };
  if (matches.length === 0) {
    return { err: `bee worktree: no branch matches task/*-${slug}\n`,
      code: 4 };
  }
  return {
    err: `bee worktree: ambiguous slug '${slug}' — matches:\n` +
      matches.map((b) => `  ${b}\n`).join(''),
    code: 4,
  };
}

// The worktree holding <branch> checked out (null when none) —
// robust to worktrees created by any means.
function worktreeOfBranch(branch) {
  const r = worktreeGit(['worktree', 'list', '--porcelain']);
  if (r.status !== 0) return null;
  let wt = null;
  for (const line of r.stdout.split('\n')) {
    if (line.startsWith('worktree ')) wt = line.slice(9);
    // Exact line match, not prefix: task/9-ax must never match a
    // porcelain line for task/9-axx (review r1 should-fix).
    else if (line === `branch refs/heads/${branch}`) return wt;
  }
  return null;
}

function worktreeCreate(arg) {
  const slugErr = worktreeCheckSlug(arg);
  if (slugErr !== null) {
    return { code: 1, out: '', err: slugErr + WORKTREE_USAGE };
  }
  if (!arg.includes('-')) {
    return { code: 1, out: '', err:
      "bee worktree: create takes <phase>-<slug> (phase separator '-' " +
      `missing)\n` + WORKTREE_USAGE };
  }
  const pb = worktreePhaseBranch();
  if (pb.err) return { code: pb.code, out: '', err: pb.err };
  const rr = worktreeRepoRoot();
  if (rr.err) return { code: rr.code, out: '', err: rr.err };
  const parent = path.dirname(rr.root);
  const base = path.basename(rr.root);
  const branch = `task/${arg}`;
  const wt = path.join(parent, `${base}-task-${arg.slice(arg.indexOf('-') + 1)}`);
  if (worktreeGit(['show-ref', '--verify', '--quiet',
    `refs/heads/${branch}`]).status === 0) {
    return { code: 3, out: '', err: `bee worktree: branch ${branch} already exists\n` };
  }
  if (fs.existsSync(wt)) {
    return { code: 3, out: '',
      err: `bee worktree: worktree path already exists: ${wt}\n` };
  }
  // One step: branch + worktree. Git's chatter rides stderr so
  // stdout carries only the worktree path.
  const add = worktreeGit(['worktree', 'add', '-b', branch, wt]);
  if (add.status !== 0) {
    return { code: add.status, out: '', err: worktreeChatter(add) };
  }
  // Hydrate the branch-ignored local-fluid files from the main
  // repo root's disk (the fluid set does not ride git worktree add).
  // Best-effort — never undoes the created worktree.
  let fluid = { copied: [], skipped: [] };
  try {
    fluid = syncLocalFluid(rr.root, branch, wt);
  } catch (e) { /* best-effort */ }
  let fluidErr = '';
  if (fluid.copied.length > 0) {
    fluidErr += `bee worktree: local-fluid copied: ${fluid.copied.join(', ')}\n`;
  }
  if (fluid.skipped.length > 0) {
    fluidErr += `bee worktree: local-fluid skipped: ${fluid.skipped.join(', ')}` +
      ' (tracked, absent, glob, or unreadable)\n';
  }
  // Next-step hint rides stderr — stdout is the machine contract
  // (the worktree path alone; AXI P1 outweighs P9 there).
  return { code: 0, out: wt + '\n',
    err: worktreeChatter(add) + fluidErr +
      `bee worktree: next — cd ${wt}\n` };
}

function worktreeMerge(slug) {
  const slugErr = worktreeCheckSlug(slug);
  if (slugErr !== null) {
    return { code: 1, out: '', err: slugErr + WORKTREE_USAGE };
  }
  const rv = worktreeResolve(slug);
  if (rv.err) return { code: rv.code, out: '', err: rv.err };
  const branch = rv.branch;
  const pb = worktreePhaseBranch();
  if (pb.err) return { code: pb.code, out: '', err: pb.err };
  const cur = pb.branch;
  const merge = worktreeGit(['merge', branch]);
  if (merge.status !== 0) {
    return { code: merge.status, out: '', err: worktreeChatter(merge) };
  }
  let err = worktreeChatter(merge);
  const wt = worktreeOfBranch(branch);
  if (wt !== null) {
    // Worktree first (a branch checked out in a worktree cannot be
    // deleted first); dirty worktrees fail here with git's message.
    const rm = worktreeGit(['worktree', 'remove', wt]);
    err += worktreeChatter(rm);
    if (rm.status !== 0) return { code: rm.status, out: '', err };
  } else {
    err += `bee worktree: no worktree registered for ${branch} ` +
      `(nothing to remove)\n`;
  }
  const del = worktreeGit(['branch', '-d', branch]);
  err += worktreeChatter(del);
  if (del.status !== 0) {
    if (wt !== null) {
      err += `bee worktree: worktree ${wt} removed but branch ${branch} ` +
        `remains\n`;
    }
    return { code: del.status, out: '', err };
  }
  let out = `merged ${branch} into ${cur}\n`;
  if (wt !== null) out += `removed worktree ${wt}\n`;
  out += `deleted branch ${branch}\n`;
  const phaseN = cur.slice('phase/'.length);
  err += `bee worktree: next — bee phase close ${phaseN} --check\n`;
  return { code: 0, out, err };
}

function worktreeAbandon(slug) {
  const slugErr = worktreeCheckSlug(slug);
  if (slugErr !== null) {
    return { code: 1, out: '', err: slugErr + WORKTREE_USAGE };
  }
  const rv = worktreeResolve(slug);
  if (rv.err) return { code: rv.code, out: '', err: rv.err };
  const branch = rv.branch;
  // No phase-branch requirement: abandon operates on named refs from
  // any checkout (task reset is PO's call anywhere, ADR-012).
  const wt = worktreeOfBranch(branch);
  let err = '';
  if (wt !== null) {
    const rm = worktreeGit(['worktree', 'remove', wt]);
    err += worktreeChatter(rm);
    if (rm.status !== 0) return { code: rm.status, out: '', err };
  } else {
    err += `bee worktree: no worktree registered for ${branch} ` +
      `(nothing to remove)\n`;
  }
  const del = worktreeGit(['branch', '-d', branch]);
  err += worktreeChatter(del);
  if (del.status !== 0) {
    if (wt !== null) {
      err += `bee worktree: worktree ${wt} removed but branch ${branch} ` +
        `still present\n`;
    }
    err += `bee worktree: branch ${branch} is not fully merged; run ` +
      `'git branch -D ${branch}' if that is really intended\n`;
    return { code: 5, out: '', err };
  }
  let out = '';
  if (wt !== null) out += `removed worktree ${wt}\n`;
  out += `deleted branch ${branch}\n`;
  err += 'bee worktree: next — create a fresh task branch when ' +
    'the task restarts\n';
  return { code: 0, out, err };
}

function cmdWorktree(rest) {
  const [cmd] = rest;
  if (cmd === 'help') return { code: 0, out: WORKTREE_USAGE, err: '' };
  if (cmd === undefined) {
    return { code: 1, out: '', err: WORKTREE_USAGE };
  }
  if (cmd !== 'create' && cmd !== 'merge' && cmd !== 'abandon') {
    return { code: 1, out: '',
      err: `bee worktree: unknown subcommand: ${cmd}\n` + WORKTREE_USAGE };
  }
  if (rest.length !== 2) {
    return { code: 1, out: '',
      err: `bee worktree: ${cmd} takes exactly one argument\n` +
        WORKTREE_USAGE };
  }
  if (cmd === 'create') return worktreeCreate(rest[1]);
  if (cmd === 'merge') return worktreeMerge(rest[1]);
  return worktreeAbandon(rest[1]);
}

if (process.argv[1]) {
  // argv[1] can be a symlink (documented install: ~/.local/bin/bee)
  // while import.meta.url is the realpath — resolve argv[1] before
  // comparing, else the CLI is a silent no-op through a link.
  let invoked = process.argv[1];
  try { invoked = fs.realpathSync(invoked); }
  catch { /* keep the raw path; it cannot match anyway */ }
  if (import.meta.url === pathToFileURL(invoked).href) {
    CLI_MODE = true;
    const r = run(process.argv.slice(2));
    if (r.out) process.stdout.write(r.out);
    if (r.err) process.stderr.write(r.err);
    process.exitCode = r.code;
  }
}
