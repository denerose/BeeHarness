---
kit: thinking
name: bee-pickup-handoff
description: Wakes a role from its session memory — the Current-state block plus the last three log entries — then re-reads law files changed since the last entry, verifies state against the repo, and announces the resumed role and first move in the first reply. Use when waking into a role whose predecessor refreshed its session (the wake line points here). Writing the refresh is bee-handoff's; the pickup never re-interviews the keeper.
---

# bee-pickup-handoff

Wake into a role from its session memory: same role, fresh context
— you are the successor the Current-state block describes. Read
`../../GLOSSARY.md` (the shared bee glossary, sibling of this kit
folder) first — especially its handoff and wake prompt entries.
There is no handoff file: the memory is the state.

## Bring the repo current first

`git pull --rebase` before reading anything: law and state move
while a context is cold. If the tree is dirty or the rebase
refuses, never force it and never stash, restore, or discard work
you did not make — carry on to the memory (it may name what you
are seeing) and surface the finding in your first reply. Work
left in flight is pickup context; what to do with it, if the
block does not say, is a new decision for the keeper.

## Read the memory: block, then the last three entries

Read the session memory at `<repo-root>/.hivemind/sessions/<role>.md`
(the wake line names it) — the Current-state block whole, then the
last three numbered log entries. Skimming re-creates the context
loss the block exists to prevent. The block's working-mode rules
bind immediately — they apply to you now, not your defaults, and
a conversation resumed mid-thread continues in that thread's
style, not as a formal restart. The `bee` CLI ships in the
harness checkout that ships this skill: when bare `bee` is not on
PATH, run `node <that-checkout>/bin/bee.js` instead — this
skill's own folder lives in that checkout.

## Re-read the law that changed

Law may have moved since the last log entry — law here means the
repo's standing rules: the root rules file (AGENTS.md), the
glossary, and the role file. Date the last entry from its text,
then check the repo-local files for changes since with
`git log --since=<date> -- <path>`, and re-read whatever moved.
The role file is read through the CLI, never an assumed repo
copy: `bee role path <role>` names where it resolves, and
`bee role show <role>` re-reads it. Law that resolves into the
harness checkout — the glossary, a central role — lives in a
different repo than this memory: re-read it rather than diffing
it.

## Verify the state against the repo

The block makes claims about files, branches, and stores — spot-
check them: `git status`, `git log --oneline`, the paths the
block names. A claim the repo contradicts is a finding for your
first reply, not a silent correction.

## Announce, then continue

Your first reply announces the resumed role and your first move —
then continue in conversation style. You never re-interview the
keeper about what the block already answers.

## Boundaries

- The writing half of the pair is bee-handoff's, sibling in this
  folder.
- Same role, fresh context. Cross-role context moves by relay
  (GLOSSARY: relay), never by a wake.
- A block that names no next move and no open thread is a finding
  for the first reply — announce that and ask, don't invent work.
