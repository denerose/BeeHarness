// tests/bee-level.test.mjs — bee level (P11 task 3): pure read and
// validation of the automation dial in .hivemind/config.toon. The
// keeper edits the config by hand; no write command exists. Fixture
// repos via --repo; the live harness/settings/registry are untouched.
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { run } from '../bin/bee.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function fixtureRepo(configText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-level-'));
  execFileSync('git', ['init'], { cwd: dir });
  fs.mkdirSync(path.join(dir, '.hivemind'), { recursive: true });
  if (configText !== undefined) {
    fs.writeFileSync(path.join(dir, '.hivemind', 'config.toon'),
      configText);
  }
  return dir;
}

test('level L0 read: prints level, gates, repo', () => {
  const repo = fixtureRepo(
    'level :: L0\ngates :: SOUL/identity · config-named items\n');
  const r = run(['level', '--repo', repo]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /bee level: L0 · gates: SOUL\/identity · /);
  assert.match(r.out, new RegExp(`repo ${repo.replace(/[/\\]/g, '.')}`));
});

test('L1 and L2 read clean', () => {
  const l1 = fixtureRepo('level :: L1\ngates :: a · b\n');
  assert.equal(run(['level', '--repo', l1]).code, 0);
  const l2 = fixtureRepo('level :: L2\ngates :: a\n');
  assert.equal(run(['level', '--repo', l2]).code, 0);
});

test('invalid level → exit 1 with the hand-edit line', () => {
  const repo = fixtureRepo('level :: L9\ngates :: a\n');
  const r = run(['level', '--repo', repo]);
  assert.equal(r.code, 1);
  assert.match(r.err, /invalid level 'L9'/);
  assert.match(r.err, /one of L0\/L1\/L2; the keeper edits the config by hand/);
});

test('missing config → exit 1 with run-bee-init line', () => {
  const repo = fixtureRepo(undefined);
  const r = run(['level', '--repo', repo]);
  assert.equal(r.code, 1);
  assert.match(r.err, /no config at .*config\.toon — run bee init/);
});

test('malformed config surfaces the parse error', () => {
  const repo = fixtureRepo('level :: L1\nnot-a-field\n');
  const r = run(['level', '--repo', repo]);
  assert.equal(r.code, 1);
  assert.match(r.err, /config\.toon/);
});

test('cmdLevel has no write path', () => {
  // grep the cmdLevel function body for any store/config write call —
  // the level COMMAND never writes (init's scaffold write is not
  // bee level's).
  const src = fs.readFileSync(path.join(ROOT, 'bin', 'bee.js'), 'utf8');
  const start = src.indexOf('function cmdLevel(');
  assert.ok(start >= 0, 'cmdLevel exists');
  const body = src.slice(start, src.indexOf('\nfunction ', start + 10));
  assert.ok(!/atomicWrite|writeMachineRegistry|writeInbox|writeFileSync|writeStore|writeMemoryStore|writeGlossary/
    .test(body), 'cmdLevel must not write');
});
