---
product: basalt-ui
name: Sweep B
about:
  - basalt-ui
outcome: "A lead's check of basalt-ui costs far less CPU, and the confirmed table, routing and live-data bugs are fixed."
title: "A lead's check of basalt-ui costs far less CPU, and the confirmed table, routing and live-data bugs are fixed."
---

The fleet sweep of 2026-12-24, second half of this repo: the lint rules, page, router, shell, table and ui code, all tests, and the scripts.
Every row comes from a finding a second reader tried to refute at 6ba66f998. Each default is the sweep's, not the owner's, and reverts in one commit.

Order: rows at prio 30 cut the CPU of every later lead's check, rows at 20 fix confirmed bugs, the rest deletes what nothing reads.
Out of scope: how a part looks, which parts exist, and a removed public export. The first half of the repo is the plan `sweep-a`.
