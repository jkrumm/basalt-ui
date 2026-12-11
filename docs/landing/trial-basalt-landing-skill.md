# Trial: a fresh agent and the basalt-landing skill (2026-12-11)

The acceptance test of plan row land-skill-landing. A fresh agent (claude-haiku-5-5, no tools: 0 tool uses) was given only the six files of
`packages/basalt-ui/agent/skills/basalt-landing/` and this two-line product description, and asked to run phases 1 and 2:

> Tidewatch is a self-hosted uptime monitor for small teams: one Docker container checks HTTP endpoints, TCP ports and cron-job heartbeats and alerts to Slack, email or a webhook.
> It is open source (AGPL-3.0), needs no account, and its status page is a static HTML file you can host anywhere.

Tidewatch is invented for the trial. What came back, unedited, follows: a filled brief with three questions and their defaults, and three theses whose first
screens differ in composition (a centered window cut by the fold, a code-and-result split, an interactive strip), each at 1440 and 390, with the choice.

---

## Questions

1. Who reads the page: the person who sets Tidewatch up once for a small team, or the team member who receives the alert? Default: the person who sets it up (default).
2. Which promise should the page sign: the static status page file, or the one-container monitor with no account? Default: the status page file (default).
3. Is there a running demo or a live status page route today? Default: none. The one action is the Docker install command, and the second link is the example status page (default).

## Brief

Evidence for every field is the two-line product description only. The repository was not read, so each source marked "to confirm" is still open.

| Field                 | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Audience**          | a developer or tech lead who sets up self-hosted monitoring for a team of two to ten and wants to hear first when a site, port or cron job stops (default). Evidence: "small teams", "self-hosted", "one Docker container".                                                                                                                                                                                                                                |
| **Job**               | get told in Slack, email or a webhook that an HTTP endpoint, a TCP port or a cron heartbeat has stopped, without creating an account. Evidence: the checks, the alert channels and "needs no account" in the description.                                                                                                                                                                                                                                  |
| **Alternative today** | a hosted uptime service, a self-hosted monitor run beside the stack (Uptime Kuma is a common one, named from memory and not checked in this run), or a cron job that posts to Slack by hand. Named products: to confirm.                                                                                                                                                                                                                                   |
| **Promise**           | Candidate, not yet evidenced: your status page is one static HTML file you can host anywhere, written by a monitor that is one container and needs no account. Evidence: the description only. The README and a competitor check must show no other product signs this before Copy.                                                                                                                                                                        |
| **Proof objects**     | 1) the generated status page at 1440 and 390, both schemes; source: the file the monitor writes, shot from a committed sample output (path and command to confirm). 2) a Slack alert for a failing endpoint; source: a run against a sample endpoint, captured from a test channel (to confirm). 3) an eight-line excerpt of that HTML beside its render; source: the same generated file, excerpted at build. No count is typed; any number is generated. |
| **Objections**        | 1) "AGPL-3.0 means changes to a hosted copy must be shared" (licence in the description). 2) "We must run, patch and back up the container ourselves" (self-hosted). 3) "Only Slack, email and webhook, no SMS or phone" (channels in the description). 4) "Is it maintained?" (needs the release dates; open until checked).                                                                                                                              |
| **One action**        | run it with one Docker command (the install command from the README, to confirm); second link: the example status page (route to confirm) (default).                                                                                                                                                                                                                                                                                                       |
| **Not for**           | teams that want a hosted service with no container to run; teams that need SMS or phone alerts; teams that cannot accept AGPL-3.0 terms for their own changes.                                                                                                                                                                                                                                                                                             |
| **Must not claim**    | user, star or download counts; "trusted by" or any logo; uptime percentages or SLAs; check intervals or response times not generated from a run; "free" as a price (AGPL is a licence term); a mobile app; channels beyond Slack, email and webhook; "modern", "fast", "simple", "for teams"; a maintenance claim without the changelog date; any competitor comparison without a dated source.                                                            |

## Concept

### Thesis A: the monitor is already built

- **Claim**: one container covers the three checks a small team needs, and the alert reaches the channel the team already reads.
- **Headline**: "One container watches your endpoints, ports and cron jobs, and tells Slack." (12 words)
- **Proof object**: a Slack alert for a failing endpoint, captured beside the monitor window (to confirm).
- **Hero pattern**: Hero, product in frame (`SiteHero` centered with bleed, `SiteWindow` crop).
- **Bold element**: the Slack alert capture set over the window's corner, in the product's own colours, no tilt and no shadow.
- **Composition**: centered headline over a window cut by the fold.
- **Weakness**: the headline fails the swap test if a competitor also checks these three things in one container. Only the promise can separate it.

1440, above the fold (900 px):

```text
+----------------------------------------------------------------------+
| Tidewatch                              Docs  Install  Example  GitHub|
|                                                                      |
|         One container watches your endpoints, ports and cron         |
|                        jobs, and tells Slack.                        |
|                                                                      |
|      [subline: 20 words, what one container checks and alerts]      |
|            [Install with Docker]   [Example status page]            |
|                                                                      |
|   +----------------------------------------------------------+       |
|   |  endpoints: 3 checks, one red row, light scheme (capture) |       |
|   |  Slack alert: endpoint down, sent to the team channel     |       |
|   |                                                          |       |
|   |                                                          |       |
|   ~~~~~~~~~~~~~~~~~~~~~~~~~ fold at 900 px ~~~~~~~~~~~~~~~~~~~~~~~~~   |
```

390, above the fold (844 px):

```text
+--------------------------+
| Tidewatch         [Menu] |
| One container watches    |
| your endpoints, ports    |
| and cron jobs, and tells |
| Slack.                   |
| [Install with Docker]    |
| +----------------------+ |
| | endpoint list, light | |
| | one red row, the fold| |
~~~~ fold at 844 px ~~~~~~~
```

### Thesis B: the status page is a file

- **Claim**: the status page is one file you own and host wherever you like, not a service you log into.
- **Headline**: "Your status page is one HTML file you can host anywhere." (11 words)
- **Proof object**: the generated status page render beside an eight-line excerpt of its HTML, both generated at build from a committed sample output (to confirm).
- **Hero pattern**: Hero, code and result (`SiteHero` `layout="split"`, the excerpt beside the render in a `SiteWindow`).
- **Bold element**: the full-height render of the page, with the file's real first lines beside it.
- **Composition**: left-aligned headline over a split: a narrow code column, a wide product column.

1440, above the fold (900 px):

```text
+----------------------------------------------------------------------+
| Tidewatch                              Docs  Install  Example  GitHub|
|                                                                      |
|  Your status page is one HTML file                                   |
|  you can host anywhere.                                              |
|  [subline: 20 words, generated from the status file at build]        |
|  [Install with Docker]   [Example status page]                       |
|                                                                      |
|  +--------------------+  +--------------------------------------+    |
|  | 8-line HTML excerpt|  | status page render, light scheme     |    |
|  | what the file holds|  | the render, same bytes               |    |
|  |                    |  |                                      |    |
|  | (true, from build) |  | the fold at 900 px                   |    |
```

390, above the fold (844 px):

```text
+--------------------------+
| Tidewatch         [Menu] |
| Your status page is one  |
| HTML file you can host   |
| anywhere.                |
| +----------------------+ |
| | | 8-line HTML excerpt  | |
| | | the eight lines      | |
| +----------------------+ |
| +----------------------+ |
| | | status render, fold  | |
~~~~ fold at 844 px ~~~~~~~
```

### Thesis C: a missed heartbeat speaks first

- **Claim**: the failure a small team misses most is a cron job that stops reporting, and the heartbeat turns that silence into an alert.
- **Headline**: "A cron job that stops reporting reaches Slack before anyone checks." (11 words)
- **Proof object**: a heartbeat row replayed from a committed snapshot: a ping is missed, the row turns red, the alert text appears (to confirm).
- **Hero pattern**: Hero, the product itself (`SiteHero` with an island in `media`, `client:idle`). Entry condition not yet met: the island needs no backend, and its replay data must be a committed snapshot.
- **Bold element**: the red heartbeat row, with the time since the last ping counted from the snapshot.
- **Product share**: the visitor presses "Skip a ping" and the row goes red, so the product is the action and the strip may be smaller than half the fold.
- **Composition**: left-aligned headline over one full-width strip.

1440, above the fold (900 px):

```text
+----------------------------------------------------------------------+
| Tidewatch                              Docs  Install  Example  GitHub|
|                                                                      |
|  A cron job that stops reporting                                     |
|  reaches Slack before anyone checks.                                 |
|  [subline: 20 words, what the heartbeat checks and sends]            |
|  [Skip a ping]   [Install with Docker]                               |
|                                                                      |
|  +----------------------------------------------------------------+  |
|  | nightly-backup       last ping 02:00                    ok     |  |
|  | invoice-sync         missed ping, 03:10                 RED    |  |
|  | [island: a scripted replay, client:idle, no data sent]         |  |
|  +----------------------------------------------------------------+  |
|                                                                      |
~~~~~~~~~~~~~~~~~~~~~~~~~~~~ fold at 900 px ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
```

390, above the fold (844 px):

```text
+--------------------------+
| Tidewatch         [Menu] |
| A cron job that stops    |
| reporting reaches Slack  |
| before anyone checks.    |
| [Skip a ping]            |
| +----------------------+ |
| | | nightly-backup: ok   | |
| | | invoice-sync: RED    | |
| +----------------------+ |
~~~~ fold at 844 px ~~~~~~~
```

### Choice: Thesis B

Thesis B has the strongest proof object the product has today: the status page is a file the monitor already writes, so its render and excerpt can be generated at build without a running instance, an alert channel or a demo URL. A needs a captured alert from a live run, and C needs a demo island and a snapshot that does not exist yet. Theses A and C stay in this file as the variants for the next round. The uniqueness of the file-based status page is still unverified against competitors, and that check gates the Copy phase.
