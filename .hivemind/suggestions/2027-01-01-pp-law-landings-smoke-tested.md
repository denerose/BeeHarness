# Suggestion — landed law that invokes a tool is smoke-tested

**Date:** 2027-01-01
**Project:** BeeHarness
**Role:** power-planner (session hindsight)
**Scope:** repo (the law-landing discipline — PP's role file law-window section; PO inherits at codification)

## What happened

The read-side law landed in three role files and was committed as
done — untested. The lines queried full role names
(--for project-orchestrator) while the inbox store files short
strings (po, keeper); two of three lines returned 0 items and
silently missed a 54-day-old open item. PO caught it in minutes
from its own session log.

## Suggestion

One line in the law-landing discipline:

> Law text that invokes a tool command is smoke-tested against the
> real command before the landing is called done — run the line,
> see the queue it names. An edit that succeeded is not a landing
> that works.

Origin: the addressee mismatch (fixed 50750da, verified live
against all three queues after).
