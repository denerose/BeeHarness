// tests/bee-ping.test.mjs — bee ping (P11 task 5): relay nudge over
// a stubbed `paseo` on PATH. The real daemon is never contacted: a
// shim script earlier on PATH captures its argv and answers
// deterministically. Self-identification runs against fixture
// session dirs via process.chdir (restored in each test).
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../bin/bee.js';

const SHIM = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-ping-shim-'));
const CAPTURE = path.join(SHIM, 'argv.log');
// paseo shim: log argv; `ls --json` answers one agent; send exits 0
fs.writeFileSync(path.join(SHIM, 'paseo'), `#!/bin/sh
echo "$@" >> ${JSON.stringify(CAPTURE)}
if [ "$1" = "ls" ]; then
  echo '[{"id":"agent-pp","label":"power-planner"}]'
  exit 0
fi
exit 0
`);
fs.chmodSync(path.join(SHIM, 'paseo'), 0o755);
const SHIM_FAIL = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-ping-fail-'));
fs.writeFileSync(path.join(SHIM_FAIL, 'paseo'),
  '#!/bin/sh\nif [ "$1" = "ls" ]; then echo \'[{"id":"agent-7","label":"power-planner"}]\'; exit 0; fi\nexit 1\n');
fs.chmodSync(path.join(SHIM_FAIL, 'paseo'), 0o755);

function withPath(dir, fn) {
  const old = process.env.PATH;
  process.env.PATH = dir + path.delimiter + old;
  try {
    return fn();
  } finally {
    process.env.PATH = old;
  }
}

function fixtureRepo(sessionRoles) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-ping-'));
  fs.mkdirSync(path.join(dir, '.hivemind', 'sessions'),
    { recursive: true });
  for (const r of sessionRoles) {
    fs.writeFileSync(path.join(dir, '.hivemind', 'sessions', r + '.md'),
      '# memory\n');
  }
  process.chdir(dir);
  return dir;
}

const REAL_CWD = process.cwd();

test('unknown role → exit 1 listing the roles', () => {
  withPath(SHIM, () => {
    const r = run(['ping', 'task-orc', 'IN-1', '--from', 'po',
      '--machine', SHIM]);
    assert.equal(r.code, 1);
    assert.match(r.err, /unknown role 'task-orc' — one of /);
  });
});

test('no paseo on PATH → cannot-run error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-ping-'));
  process.chdir(dir);
  const old = process.env.PATH;
  process.env.PATH = dir; // REPLACE, not prepend: paseo must be
  // unresolvable everywhere, or a machine with the real daemon on
  // PATH would run a real ls and even a real send here
  try {
    const r = run(['ping', 'power-planner', 'IN-1', '--from',
      'project-orchestrator', '--machine', SHIM]);
    assert.equal(r.code, 1);
    assert.match(r.err, /cannot run paseo/);
  } finally {
    process.env.PATH = old;
  }
});

test('no running session → exit 1 with the L1 guidance', () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-ping-e-'));
  fs.writeFileSync(path.join(empty, 'paseo'),
    '#!/bin/sh\nif [ "$1" = "ls" ]; then echo "[]"; exit 0; fi\nexit 0\n');
  fs.chmodSync(path.join(empty, 'paseo'), 0o755);
  withPath(empty, () => {
    const r = run(['ping', 'power-planner', 'IN-9', '--from',
      'project-orchestrator', '--machine', SHIM]);
    assert.equal(r.code, 1);
    assert.match(r.err, /no running session for power-planner/);
    assert.match(r.err, /the keeper keeps the tabs open/);
    assert.match(r.err, /L2 spawn-on-demand is not L1's/);
  });
});

test('self-identification: --from wins; zero/several sessions require it', () => {
  const none = fixtureRepo([]);
  withPath(SHIM, () => {
    const r = run(['ping', 'power-planner', 'IN-1', '--machine', SHIM]);
    assert.equal(r.code, 1);
    assert.match(r.err, /cannot self-identify — no session file/);
  });
  const two = fixtureRepo(['power-planner', 'project-orchestrator']);
  withPath(SHIM, () => {
    const r = run(['ping', 'power-planner', 'IN-1', '--machine', SHIM]);
    assert.equal(r.code, 1);
    assert.match(r.err, /several session file/);
  });
  withPath(SHIM, () => {
    const r = run(['ping', 'power-planner', 'IN-1', '--from',
      'project-orchestrator', '--machine', SHIM]);
    assert.equal(r.code, 0, r.err);
  });
});

test('send composes the self-identifying prompt file with steer pinned', () => {
  const dir = fixtureRepo(['project-orchestrator']);
  fs.writeFileSync(CAPTURE, '');
  withPath(SHIM, () => {
    const r = run(['ping', 'power-planner', 'IN-7', '--machine', SHIM]);
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /IN-7 nudged to power-planner/);
  });
  const argv = fs.readFileSync(CAPTURE, 'utf8');
  assert.match(argv, /send agent-pp --prompt-file \S+ --behavior steer/);
  const sent = argv.match(/--prompt-file (\S+)/)[1];
  const prompt = fs.readFileSync(sent, 'utf8');
  assert.match(prompt,
    /^ping from project-orchestrator: you have an item IN-7 in your inbox \(bee inbox list --for power-planner\)\n$/);
});

test('failing send → exit 1 with paseo output', () => {
  fixtureRepo(['project-orchestrator']);
  withPath(SHIM_FAIL, () => {
    const r = run(['ping', 'power-planner', 'IN-1', '--from',
      'project-orchestrator', '--machine', SHIM]);
    assert.equal(r.code, 1);
    assert.match(r.err, /send exited 1/);
  });
});

// restore a neutral cwd for later test files
process.chdir(REAL_CWD);
