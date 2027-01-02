// tests/bee-dispatch.test.mjs — bee dispatch (P11 task 4): the
// model allow-list. The table is central; the backup is once, on
// primary unavailability only; the Record step logs model: and
// thinking:. Fixture repos not needed — the table is in the module.
import { test } from 'node:test';
import assert from 'node:assert';
import { run, isCreditExhausted } from '../bin/bee.js';

test('dispatch <type> prints the table entry exactly', () => {
  const r = run(['dispatch', 'implement']);
  assert.equal(r.code, 0);
  assert.match(r.out,
    /^bee dispatch: implement · model zai\/glm-5\.3-flash · thinking medium · backup openrouter\/moonshotai\/kimi-k3\.2-flash \(once, only on primary unavailability\)\n$/);
});

test('dispatch list prints all six types', () => {
  const r = run(['dispatch', 'list']);
  assert.equal(r.code, 0);
  for (const t of ['implement', 'verify', 'skill-test', 'argue',
    'plan-review', 'review']) {
    assert.match(r.out, new RegExp(`^${t} · model `, 'm'));
  }
  assert.match(r.out, /6 dispatch type\(s\)/);
});

test('dispatch check passes on the shipped table', () => {
  const r = run(['dispatch', 'check']);
  assert.equal(r.code, 0);
  assert.match(r.out, /bee dispatch: check — 6 type\(s\) ok/);
});

test('unknown type → exit 1 listing the six valid types', () => {
  const r = run(['dispatch', 'poet']);
  assert.equal(r.code, 1);
  assert.match(r.err, /unknown type 'poet' — one of /);
  for (const t of ['implement', 'review']) {
    assert.match(r.err, new RegExp(`\\b${t}\\b`));
  }
});

test('isCreditExhausted matches the three credit shapes, rejects ordinary failures', () => {
  assert.equal(isCreditExhausted('402 Payment Required from provider'),
    true);
  assert.equal(isCreditExhausted('provider error: out of credit'),
    true);
  assert.equal(isCreditExhausted('insufficient quota for model'),
    true);
  assert.equal(isCreditExhausted('spawn failed: ENOENT'), false);
  assert.equal(isCreditExhausted('model returned empty output'), false);
  assert.equal(isCreditExhausted(''), false);
  assert.equal(isCreditExhausted(undefined), false);
});

test('table invariants: six types, backup provider differs, thinking valid', () => {
  const list = run(['dispatch', 'list']).out;
  const rows = list.split('\n').filter((l) => / · model /.test(l));
  assert.equal(rows.length, 6);
  for (const row of rows) {
    const model = /model (\S+)/.exec(row)[1];
    const backup = /backup (\S+)/.exec(row)[1];
    assert.notEqual(model.split('/')[0], backup.split('/')[0]);
    assert.match(row, /thinking (low|medium|high) /);
  }
});
