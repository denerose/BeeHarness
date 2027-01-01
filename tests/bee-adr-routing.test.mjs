import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../bin/bee.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bee-adr-routing-'));
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('brainstorm and its design template route ordinary decisions to living documents', () => {
  const skill = read('skills/thinking/bee-brainstorm/SKILL.md');
  const template = read('skills/thinking/bee-brainstorm/assets/design-doc-template.md');

  assert.match(skill, /Land each keeper decision in the document it changes/);
  assert.match(skill, /rare hard-to-reverse call/);
  assert.doesNotMatch(skill, /Record keeper decisions as ADRs/);
  assert.doesNotMatch(skill, /Every decision worth remembering gets an ADR/);

  assert.match(template, /Decision records:\*\* \[rare only/);
  assert.match(template, /Land the decisions that change this design here/);
  assert.match(template, /rare hard-to-reverse call/);
  assert.doesNotMatch(template, /Governed by ADRs/);
  assert.doesNotMatch(template, /Point at ADRs/);
  assert.doesNotMatch(template, /new ADR/);
});

test('hindsight does not assume each decision has an ADR', () => {
  const skill = read('skills/thinking/bee-hindsight/SKILL.md');

  assert.match(skill, /design notes\s+and decision records it wrote/);
  assert.match(skill, /Link the\s+record\./);
  assert.doesNotMatch(skill, /the ADRs and design/);
  assert.doesNotMatch(skill, /Link the ADR\./);
});

test('bee init seed does not make ADRs the default decision record', () => {
  const dir = tmp();
  const repo = path.join(dir, 'consumer');
  const settings = path.join(dir, 'settings.json');
  const machine = path.join(dir, 'machine');
  fs.mkdirSync(repo);
  fs.writeFileSync(settings, JSON.stringify({ skills: [] }, null, 2));

  const r = run(['init', '--settings', settings, '--machine', machine,
    '--repo', repo]);
  assert.equal(r.code, 0, r.err);

  const seed = fs.readFileSync(
    path.join(repo, '.hivemind', 'glossary.toon'), 'utf8');
  assert.doesNotMatch(seed, /^ADR ::/m);
  assert.doesNotMatch(seed, /^memory ownership ::/m);
  assert.doesNotMatch(seed, /every decision.*ADR/i);
});
