# Brief: Free Planning Poker

Read `CONCEPT.md` first. Paths are in the free-planning-poker repository. The site under `apps/site` is served on the beta host; the public domain still shows
version 1. The owner, 2026-12-11: the new page stays on the beta host, next.free-planning-poker.com, until he releases production. No landing work changes that.

| Field                 | Content                                                                                              |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| **Audience**          | whoever runs refinement this week: scrum master, tech lead, product owner of a remote or hybrid team |
| **Job**               | a fair estimate in the next minutes, with nobody on the team creating an account                     |
| **Alternative today** | a freemium tool that stops at a round, player or meeting limit, or a spreadsheet                     |
| **Promise**           | free planning poker with no account and no limits: open a room, send the link, vote                  |
| **One action**        | Start planning. Joining is a quiet link, because an invited person arrives with the link             |
| **Friction line**     | no sign-up, no round limit, no ads, no cookie banner, open source                                    |

The owner, voice memo 2026-12-11 (translated): "this super fast, simple planning of tickets without any sign-ups or registrations, any usage limits, none of it.
It is completely open. And that is what we have to build out."

## What the current page gets right and wrong

Right: the hero is the real table as a playable round, and at 1440 it beats every competitor first screen shot on 2026-12-11. Keep it. Wrong:

- The h1 "Every voice, revealed at once." never says planning poker, free or no account.
- Two actions and a helper text compete in the first screen; at 390 px it shows no product at all (the table starts at 668 px).
- The same green table appears four times; the strongest claim, that a vote cannot be seen before the reveal, has no proof beside it.
- Version 1 states lifetime users and estimations on its own page; the new page shows no proof of scale.
- The comparison leads with 30 seats, which two rivals match or beat (scrumpokerplay.com: 50, theplanningpoker.com: 30, both read on their own pages on 2026-12-11).
- Guide, glossary, comparison and blog pages are text walls with no figure and no way into a room except the header.

## Message order

1. **Free planning poker. No account, no round limits.** (h1 to start from; it carries the search words)
2. **Nobody sees a vote before the reveal. Not even your browser.** The server withholds the cards. Proof: the network tab before and after the reveal, with "check it yourself".
3. **The result shows the spread.** The result card is the best-looking asset on the page; give it the width.
4. **On every phone.** A real phone frame.
5. **Open, all of it.** AGPL source, one compose file, what is kept and what is never stored.
6. **Where the free plans stop.** Dated, sourced, with a column for where each tool is ahead of us. Lead with rounds, accounts, ads and cookies, not seats.
7. Questions, then the action again.

Never write "the only": write "check it".

## Two challengers (one row each, beta host only, under /lab/, English only)

|       | Thesis                                     | First screen                                                                                                                   |
| ----- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| **A** | Nobody sees a vote before the reveal.      | the table and the network response side by side; the reveal is the bold moment on the page                                     |
| **B** | A fair estimate in one click and one link. | the three steps as one continuous scene (open, send the link, the team votes), large type, the table arriving at the end of it |

The champion they must beat is the current landing page after the row `land-fpp-message`. The winner is translated into the six languages; the challengers are not.

## Events

`landing_cta {location, way}` exists. Add `demo_round_done`, `demo_skip_to_room`, `article_cta {page_type}`. Never a room slug, name or password in an event.

## Later, not in this plan

Pages rivals win search with that we lack: planning poker with Jira, per-deck pages with printable cards, calculators, a statistics page, German guide and
glossary. They belong to the content plan that follows the retrospective.
