// bee-worktree.test.mjs — suite for `bee worktree` (P6 Task 5). Each
// test builds a sandbox git repo in a mkdtemp dir and runs bee IN-PROCESS
// with cwd parked in the sandbox (chdir in, restore after — the
// command reads its repo context from process.cwd(), never from the
// harness checkout). Derived worktrees land OUTSIDE the sandbox
// (<sandbox-parent>/$(basename <sandbox>)-task-<slug>) and are cleaned
// up per case.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../bin/bee.js';

const exec = promisify(execFile);

async function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-beewt-'));
  const git = (...args) => exec('git', args, { cwd: dir });
  await git('init', '-b', 'main');
  await git('config', 'user.email', 'test@example.com');
  await git('config', 'user.name', 'test');
  await git('config', 'commit.gpgsign', 'false');
  fs.writeFileSync(path.join(dir, 'README.md'), '# t\n');
  await git('add', '.');
  await git('commit', '-m', 'seed');
  await git('checkout', '-b', 'phase/9'); // plain checkout of the phase
  const wtPath = (slug) =>
    path.join(path.dirname(dir), `${path.basename(dir)}-task-${slug}`);
  const cleanup = () => {
    for (const p of [dir, wtPath('alpha'), wtPath('beta')]) {
      fs.rmSync(p, { recursive: true, force: true });
    }
  };
  return { dir, git, wtPath, cleanup };
}

// Run `bee worktree` in-process (cwd must already sit in the sandbox);
// returns the run() result { code, out, err } — never throws.
const task = (...args) => run(['worktree', ...args]);

// Park cwd in the sandbox for the body, restore it (and clean up)
// after — bee's repo context is process.cwd().
async function inSandbox(s, body) {
  const prev = process.cwd();
  process.chdir(s.dir);
  try {
    await body();
  } finally {
    process.chdir(prev);
    s.cleanup();
  }
}

// Commit inside a worktree (identity is shared via the common config).
const gitIn = (wt, ...args) => exec('git', args, { cwd: wt });

test('create: branch + worktree exist, prints path, exit 0', async () => {
  const s = await sandbox();
  await inSandbox(s, async () => {
    const wt = s.wtPath('alpha');
    const r = task('create', '9-alpha');
    assert.equal(r.code, 0);
    assert.equal(r.out.trim(), wt); // stdout stays the machine contract
    assert.match(r.err, new RegExp(`bee worktree: next — cd ${wt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)); // AXI 9 hint rides stderr
    assert.ok(fs.existsSync(wt));
    const branches = (await s.git('branch', '--list', 'task/9-alpha')).stdout;
    assert.ok(branches.includes('task/9-alpha'));
  });
});

test('merge: branch merged into phase/9, worktree + branch gone',
  async () => {
    const s = await sandbox();
    await inSandbox(s, async () => {
      const wt = s.wtPath('alpha');
      task('create', '9-alpha');
      fs.writeFileSync(path.join(wt, 'work.txt'), 'task work\n');
      await gitIn(wt, 'add', '.');
      await gitIn(wt, 'commit', '-m', 'task work');
      const r = task('merge', 'alpha');
      assert.equal(r.code, 0);
      assert.match(r.out, /merged task\/9-alpha into phase\/9/);
      assert.match(r.err, /bee worktree: next — bee phase close 9 --check/); // AXI 9
      assert.match(r.out, /removed worktree/);
      assert.ok(!fs.existsSync(wt));
      const branches = (await s.git('branch', '--list', 'task/9-alpha')).stdout;
      assert.equal(branches.trim(), '');
      const subject = (await s.git('log', '-1', '--format=%s')).stdout.trim();
      assert.equal(subject, 'task work');
    });
  });

test('abandon: unmerged branch with a commit -> exit 5, branch kept',
  async () => {
    const s = await sandbox();
    await inSandbox(s, async () => {
      const wt = s.wtPath('alpha');
      task('create', '9-alpha');
      fs.writeFileSync(path.join(wt, 'work.txt'), 'task work\n');
      await gitIn(wt, 'add', '.');
      await gitIn(wt, 'commit', '-m', 'task work');
      const r = task('abandon', 'alpha');
      assert.equal(r.code, 5);
      assert.match(r.err, /git branch -D task\/9-alpha/);
      const branches = (await s.git('branch', '--list', 'task/9-alpha')).stdout;
      assert.ok(branches.includes('task/9-alpha'));
      assert.ok(!fs.existsSync(wt)); // worktree removed, branch kept
    });
  });

test('abandon: empty task branch -> clean removal, exit 0', async () => {
  const s = await sandbox();
  await inSandbox(s, async () => {
    const wt = s.wtPath('beta');
    task('create', '9-beta');
    const r = task('abandon', 'beta');
    assert.equal(r.code, 0);
    assert.ok(!fs.existsSync(wt));
    const branches = (await s.git('branch', '--list', 'task/9-beta')).stdout;
    assert.equal(branches.trim(), '');
  });
});

test('create: off a non-phase branch -> exit 2', async () => {
  const s = await sandbox();
  await inSandbox(s, async () => {
    await s.git('checkout', 'main');
    const r = task('create', '9-alpha');
    assert.equal(r.code, 2);
    assert.match(r.err, /not on a phase branch/);
  });
});

test('create: existing branch name -> exit 3', async () => {
  const s = await sandbox();
  await inSandbox(s, async () => {
    await s.git('branch', 'task/9-alpha'); // raw precondition
    const r = task('create', '9-alpha');
    assert.equal(r.code, 3);
    assert.match(r.err, /already exists/);
  });
});

test('merge: ambiguous slug (two phases, same slug) -> exit 4', async () => {
  const s = await sandbox();
  await inSandbox(s, async () => {
    await s.git('branch', 'task/8-alpha'); // other phase, same slug
    task('create', '9-alpha');
    const r = task('merge', 'alpha');
    assert.equal(r.code, 4);
    assert.match(r.err, /ambiguous/);
    assert.match(r.err, /task\/8-alpha/);
    assert.match(r.err, /task\/9-alpha/);
  });
});

test('unknown subcommand -> exit 1, usage on stderr', async () => {
  const s = await sandbox();
  await inSandbox(s, async () => {
    const r = task('frobnicate', 'x');
    assert.equal(r.code, 1);
    assert.match(r.err, /usage:/);
  });
});

test('merge never removes a longer-named branch\'s worktree (review r1)',
  async () => {
    const s = await sandbox();
    await inSandbox(s, async () => {
      // task/9-axx checked out in its own worktree; task/9-ax (a
      // strict name-prefix) merged with NO worktree of its own. The
      // porcelain walk must match `branch refs/heads/<branch>` lines
      // EXACTLY — a prefix match would remove the axx worktree.
      const wtXx = s.wtPath('axx');
      await s.git('worktree', 'add', '-b', 'task/9-axx', wtXx);
      await gitIn(wtXx, 'commit', '--allow-empty', '-m', 'axx work');
      await s.git('branch', 'task/9-ax');
      await s.git('checkout', 'task/9-ax');
      await s.git('commit', '--allow-empty', '-m', 'ax work');
      await s.git('checkout', 'phase/9');
      const r = task('merge', 'ax');
      assert.equal(r.code, 0);
      assert.match(r.out, /merged task\/9-ax into phase\/9/);
      assert.ok(!r.out.includes('removed worktree'),
        `must not claim a worktree removal: ${r.out}`);
      assert.match(r.err, /no worktree registered for task\/9-ax/);
      assert.ok(fs.existsSync(wtXx), 'axx worktree must survive');
      const xxBranch = (await s.git('branch', '--list', 'task/9-axx')).stdout;
      assert.ok(xxBranch.includes('task/9-axx'),
        'task/9-axx branch must survive');
      fs.rmSync(wtXx, { recursive: true, force: true });
      await s.git('worktree', 'prune');
    });
  });

test('abandon (clean branch): removes both, stderr carries the restart hint (AXI 9)', async () => {
  const s = await sandbox();
  await inSandbox(s, async () => {
    const wt = s.wtPath('alpha');
    task('create', '9-alpha');
    const r = task('abandon', 'alpha');
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /deleted branch task\/9-alpha/);
    assert.match(r.err,
      /bee worktree: next — create a fresh task branch when the task restarts/);
    assert.ok(!fs.existsSync(s.wtPath('alpha')));
  });
});

// ---- local-fluid hydration (P12 Task 6) ----

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Commit a .gitignore (plus optional tracked files) on the sandbox's
// current branch, then lay down source-disk-only files on top.
async function seedFluid(s, ignoreLines, fluid, tracked = {}) {
  const put = (rel, text) => {
    const p = path.join(s.dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  };
  put('.gitignore', ignoreLines.join('\n') + '\n');
  for (const [rel, text] of Object.entries(tracked)) put(rel, text);
  await s.git('add', '-A');
  await s.git('add', '-f', '.gitignore');
  await s.git('commit', '-m', 'ignore rules');
  for (const [rel, text] of Object.entries(fluid)) put(rel, text);
}

test('create hydrates a branch-ignored plain file and plain directory', async () => {
  const s = await sandbox();
  await seedFluid(s, ['local.txt', 'fluid-dir/'], {
    'local.txt': 'root-only file\n',
    'fluid-dir/a.txt': 'a\n',
    'fluid-dir/deep/b.txt': 'b\n',
  });
  await inSandbox(s, async () => {
    const wt = s.wtPath('alpha');
    const r = task('create', '9-alpha');
    assert.equal(r.code, 0, r.err);
    assert.equal(r.out, wt + '\n'); // stdout is the path alone
    assert.equal(fs.readFileSync(path.join(wt, 'local.txt'), 'utf8'),
      'root-only file\n');
    assert.equal(fs.readFileSync(path.join(wt, 'fluid-dir/a.txt'), 'utf8'), 'a\n');
    assert.equal(fs.readFileSync(path.join(wt, 'fluid-dir/deep/b.txt'), 'utf8'), 'b\n');
    assert.match(r.err, /local-fluid copied: .*local\.txt/);
    assert.match(r.err, /fluid-dir/);
    // reporting precedes the existing cd hint
    assert.ok(r.err.indexOf('local-fluid copied') <
      r.err.indexOf('bee worktree: next — cd'));
    assert.equal(r.out.includes('local.txt'), false);
  });
});

test('create hydrates dir/* contents; negations, unrelated globs, absent paths stay out', async () => {
  const s = await sandbox();
  await seedFluid(s,
    ['fluid/*', '!fluid/KEEP.md', 'noise-*.log', 'absent.txt'], {
      'fluid/one.md': 'one\n',
      'fluid/sub/two.md': 'two\n',
      'fluid/KEEP.md': 'negated, untracked\n',
      'noise-1.log': 'glob-ignored, unrelated\n',
    });
  await inSandbox(s, async () => {
    const wt = s.wtPath('alpha');
    const r = task('create', '9-alpha');
    assert.equal(r.code, 0, r.err);
    assert.equal(r.out, wt + '\n');
    assert.equal(fs.readFileSync(path.join(wt, 'fluid/one.md'), 'utf8'), 'one\n');
    assert.equal(fs.readFileSync(path.join(wt, 'fluid/sub/two.md'), 'utf8'), 'two\n');
    assert.equal(fs.existsSync(path.join(wt, 'fluid/KEEP.md')), false);
    assert.equal(fs.existsSync(path.join(wt, 'noise-1.log')), false);
    assert.match(r.err, /local-fluid copied: .*fluid\/one\.md/);
    assert.match(r.err, /local-fluid skipped: .*absent\.txt/);
    assert.match(r.err, /local-fluid skipped: .*noise-\*\.log/);
    // a negation line is never treated as a path
    assert.equal(/skipped:.*!fluid/.test(r.err), false);
    assert.equal(/copied:.*KEEP/.test(r.err), false);
  });
});

test('create keeps branch-tracked template bytes over an untracked source copy', async () => {
  // root (main checkout) holds an untracked ignored template; the
  // phase worktree tracks different bytes for the same path
  const s = await sandbox();
  const tpl = '.hivemind/designs/TEMPLATE.md';
  await s.git('checkout', 'main');
  await s.git('branch', '-D', 'phase/9');
  await seedFluid(s, ['.hivemind/designs/*'], {
    [tpl]: 'SOURCE root bytes\n',
    '.hivemind/designs/local-note.md': 'local design note\n',
  });
  const pw = `${s.dir}-pw`;
  await s.git('worktree', 'add', '-b', 'phase/9', pw);
  fs.writeFileSync(path.join(pw, '.gitignore'),
    '.hivemind/designs/*\n!.hivemind/designs/TEMPLATE.md\n');
  fs.mkdirSync(path.join(pw, '.hivemind/designs'), { recursive: true });
  fs.writeFileSync(path.join(pw, tpl), 'BRANCH tracked bytes\n');
  await gitIn(pw, 'add', '-A');
  await gitIn(pw, 'commit', '-m', 'track template');
  const prev = process.cwd();
  process.chdir(pw);
  try {
    const wt = s.wtPath('alpha');
    const r = task('create', '9-alpha');
    assert.equal(r.code, 0, r.err);
    assert.equal(r.out, wt + '\n');
    assert.equal(fs.readFileSync(path.join(wt, tpl), 'utf8'),
      'BRANCH tracked bytes\n'); // never overwritten
    await gitIn(wt, 'ls-files', '--error-unmatch', tpl); // still tracked
    assert.equal((await gitIn(wt, 'status', '--porcelain')).stdout, '');
    assert.equal(fs.readFileSync(
      path.join(wt, '.hivemind/designs/local-note.md'), 'utf8'),
    'local design note\n'); // other design docs still hydrate
    assert.match(r.err, /local-fluid copied: .*local-note\.md/);
    assert.equal(/copied:.*TEMPLATE/.test(r.err), false);
    assert.match(r.err, /local-fluid skipped: .*TEMPLATE\.md/);
  } finally {
    process.chdir(prev);
    fs.rmSync(pw, { recursive: true, force: true });
    s.cleanup();
  }
});

test('create: hydration copy failure is best-effort, worktree survives', async () => {
  const s = await sandbox();
  await seedFluid(s, ['local.txt', 'broken/'], {
    'local.txt': 'fine\n',
    'broken/secret.txt': 'x\n',
  });
  const unreadable = path.join(s.dir, 'broken/secret.txt');
  fs.chmodSync(unreadable, 0o000);
  await inSandbox(s, async () => {
    const wt = s.wtPath('alpha');
    const r = task('create', '9-alpha');
    assert.equal(r.code, 0, r.err);
    assert.equal(r.out, wt + '\n');
    assert.ok(fs.existsSync(wt));
    assert.equal(fs.readFileSync(path.join(wt, 'local.txt'), 'utf8'), 'fine\n');
    if (process.getuid() !== 0) { // root reads through mode 000
      assert.match(r.err, /local-fluid skipped: .*broken/);
    }
  });
});
