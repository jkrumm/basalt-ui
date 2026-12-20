---
product: basalt-ui
title: 'Rock: basalt-ui with an identity and a soul, one roof from landing page to app, and both sites rebuilt on it'
name: basalt identity
about: [basalt-ui, free-planning-poker]
outcome: 'basalt-ui has one identity from landing page to docs to app, and basalt-ui.com and the Free Planning Poker beta page are rebuilt on it.'
concept: docs/archive/landing/CONCEPT.md
decided:
  - {
      date: 2026-12-14,
      words: 'Owner verdict after a week away (voice memo, translated): both sites are text-heavy, flat, without soul, with AI slop titles and unnecessary KPIs; missing the animations and rich renderings of SaaS landing pages; docs on Starlight are a completely different experience; the guide code block is the worst he has seen; fix it at the root of basalt-ui, then basalt-ui.com and Free Planning Poker.',
    }
  - {
      date: 2026-12-14,
      words: 'Owner: basalt-ui is mainly for data-dense dashboards on shadcn, plus great Astro content and best-in-class SaaS landing pages, all under one roof with one design language.',
    }
  - {
      date: 2026-12-14,
      words: "Owner, round 1 'yes': UI SDK (Vercel Labs @ui-sdk/react) as an opus spike first, Base UI stays until its numbers decide; drop Starlight, docs become basalt-native; one effect from a shipped CSS kit per landing page and motion in the hero plus two places; basalt-ui.com keeps 'jury winner goes live' under new hard gates (word budget, motion frames, a human reference bench, his rejected pages as negative fixtures under 65); sharp searchable article titles with a real argument.",
    }
  - {
      date: 2026-12-14,
      words: 'Owner: search across docs, articles and guides; use what the Astro ecosystem offers today.',
    }
  - {
      date: 2026-12-14,
      words: 'Owner: basalt-ui lacks an identity. Basalt is volcanic rock: rock-solid, fire, strong professional data visualisation, one end-to-end aesthetic from marketing pages to apps.',
    }
chunks:
  Agent layer: [lay]
  Parts: [part]
  One roof: [roof]
  Identity: [id]
  Content: [cont]
  basalt-ui.com: [site]
  Spikes: [spike]
  Releases: [rel]
  Free Planning Poker: [fpp]
  Read: [read]
---

**Destination.** A stranger sees a product with an identity in five seconds: basalt-ui.com and the Free Planning Poker beta page each show the real product
large and moving, carry at most about 80 prose words per screen, and name things plainly. Docs, guides and articles share one header, frame, code block and
search with the landing page. An agent in any consumer repo builds such a page from the shipped skill, and the lint and rubric refuse the pages the owner
rejected on 2026-12-14.

**Why it failed before.** The shipped layer asked for it: "headings are claims" (basalt-landing copy.md) produced slogan headings, a mandated proof strip
produced the KPIs, Motion weighed 5 of 100 and shots ran with reduced motion, and Claude scorers calibrated on Linear rated the rejected pages 91.

**Order.** The agent layer (measure, lint, rubric, skill), the parts (effect kit, bento, hero, code block, article type, agent renderings, font axis) and one
roof (docs without Starlight, search, demo, gallery, changelog) run at once with the two spikes and the identity directions. The first release carries them
to Free Planning Poker; both landing pages are rebuilt on it; the second release carries the identity and what the rounds upstream; a read closes the loop.

**Where pages go live.** basalt-ui.com: the jury winner under the new gates, at once (the owner, 2026-12-11 and 2026-12-14). Free Planning Poker: the beta host
next.free-planning-poker.com only; nothing reaches free-planning-poker.com, whose switch is the owner's gate issue_5734.

**Decided by this plan (each reverts in one commit):**

- Headings name the thing in at most six words; no proof or KPI strip; questions only for real objections; no eyebrow labels; "shown, not stated".
- One highlighter for every site (basaltShiki with SiteCodeBlock); Expressive Code leaves with Starlight.
- The identity keeps the app palette (zinc, #0077bd: the owner, 2026-11-11) and lives in the mark, type, texture, motion and brand surfaces.
- Two 3.x minors through `make release`; no paid service, no non-Claude API judge.

**Bounds.** The Queue Manager may re-order, split a row that a lead hands over for size, and drop rock-spike-tests. Not without the owner: a change to the
Free Planning Poker production domain, money for a service, invented proof, merging UI SDK into the public API.

**Later:** the UI SDK migration (from the spike's numbers), the UI SDK agent bridge in the Free Planning Poker room, paid galleries (declined).
