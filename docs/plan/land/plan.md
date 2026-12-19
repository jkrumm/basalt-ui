---
product: basalt-ui
title: 'Landing pages that sell: foundations in basalt-ui, then basalt-ui.com and Free Planning Poker in two rounds'
concept: docs/archive/landing/CONCEPT.md
decided:
  - {
      date: 2026-12-11,
      words: "Owner (voice memo, translated): 'we are extremely bad at building great landing pages'; first proof-of-concept designs for two products, basalt-ui and Free Planning Poker, different versions, over the weekend, without reading a plan in between",
    }
  - {
      date: 2026-12-11,
      words: 'Owner: build the foundations in basalt-ui, a full concept with its own marketing pages, upstream the improvements, do it again, then the same for Free Planning Poker; retrospective on Sunday 2026-12-13',
    }
  - {
      date: 2026-12-11,
      words: 'Owner: skills for the static marketing part, for Claude Code and OpenCode, without duplication',
    }
  - { date: 2026-12-11, words: 'Owner: search engines, crawlers and AI bots may access everything' }
  - {
      date: 2026-12-11,
      words: 'Owner, after the plan: basalt-ui may go live, the winning variant without waiting for him; Free Planning Poker stays on the next host, production is not switched, and its new page does not reach free-planning-poker.com until he releases it',
    }
chunks:
  Quick fixes: [fix]
  Landing parts: [kit]
  Search and head: [seo]
  Agent skill: [skill]
  basalt-ui.com: [site]
  Upstream and release: [up, rel]
  Free Planning Poker: [fpp]
  Retrospective: [read]
---

**Destination.** A stranger understands each product in five seconds and sees it working in the first screen; both pages score 80 or more on
`docs/archive/landing/rubric.md` by a reviewer that did not build them, and an agent in any consumer repository can build such a page from the shipped skill.

It replaces the rough filings issue_6813 and issue_6814.

**Order.** Quick fixes and landing parts run at once. Three variants of basalt-ui.com with different theses stand under /lab, a jury of fresh agents sets the best one
against the live page, the gaps go back into the package, and round two follows. Free Planning Poker starts with its message, then gets two challengers to the page
the owner picked on 2026-12-10. The retrospective reads whatever stands on Sunday at 13:00 UTC.

**Where each page goes live (the owner, 2026-12-11).** basalt-ui.com: the winner of the jury and of round two, at once. Free Planning Poker: the beta host
next.free-planning-poker.com only. A jury win there replaces the page on that host and nothing else. No row of this plan touches the domain free-planning-poker.com, version 1,
the site's production routes or the switch rows of that repository's plan v9, whose go is a gate of its own (issue_5734) and only his to give.

**Decided by this plan (the owner is away; each reverts in one commit):**

- Every version that did not win stays reachable under /lab until he has seen it.
- Two postures: restraint for apps, docs and articles, full commitment for a landing page (docs/archive/landing/CONCEPT.md).
- The public demo is the playground at basalt-ui.com/demo, same origin and image.
- Two releases of basalt-ui (3.x minors, through `make release`) are part of the loop he asked for. A release is not reverted in a commit: a wrong one is fixed by the next.
  Each files a bump Issue in the consumer apps it touches; those belong to their own leads.
- No paid reference service, no paid model API: agents and judges run on the Claude subscription.

**Bounds.** The Queue Manager may re-order, release land-rel-first from any `after` row still open on Saturday 2026-12-12 at 12:00 UTC and the variant rows at 18:00 UTC, drop any `seo` row but land-seo-head, and cut round two when Sunday comes first. Not without the owner: a change to the
Free Planning Poker production domain, money for a service, invented proof.

**Later, after the retrospective:** the content plan (planning poker with Jira, printable decks, German guide, articles), lint rules for page clichés, Starlight 0.43, and a
content-security policy.
