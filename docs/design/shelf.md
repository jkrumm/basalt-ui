# Design shelf

The references the owner sent for basalt-ui's design, one row per find, with his words kept as he said them. No agent rewrites a row. The shots sit outside the repo in `~/.local/state/design-shelf/basalt-ui/`, so removing a worktree takes none of them.

- **his words**: the sentence of his that names the address, copied verbatim (German stays German); `—` where he sent a bare address.
- **surface**: what the page is: `sells`, `app`, `article`, `docs` or `part`. A first pass from the address and his words; no page is opened to set it.
- **same as**: the address was sent again; the id after it is the first send.
- **shots**: the folder of the shots, `not shot` (nothing shot yet) or `not kept`.
- **cut**: his paste cut the address off; written as pasted.

How a find is shot: `./node_modules/.bin/basalt-ui shot / --base <address> --out .claude/e2e-shots/<id> --states rest --landing /` (`--out` must resolve inside the project, the directory it runs in, and takes a fresh directory). Then move it out: `mv .claude/e2e-shots/<id> ~/.local/state/design-shelf/basalt-ui/<id>`, so the shots sit outside every worktree. `--states rest` is enough for a find: the full state matrix took about 5 minutes a site, `rest` about 30 s. Its `_fold` crops are the 1440 and 390 first screens.

| id   | date       | address                                | his words                                                                                        | surface | shots                       |
| ---- | ---------- | -------------------------------------- | ------------------------------------------------------------------------------------------------ | ------- | --------------------------- |
| F-01 | 2026-12-17 | (the picture, no address)              | —                                                                                                | app     | F-01.jpg                    |
| F-02 | 2026-12-17 | https://evilcharts.com/ same as F-19   | —                                                                                                | part    | not shot                    |
| F-03 | 2026-12-17 | https://libraries.dev/ same as F-18    | —                                                                                                | part    | not shot                    |
| F-04 | 2026-12-17 | https://www.affectui.com/ same as F-17 | —                                                                                                | part    | not shot                    |
| F-05 | 2026-12-17 | https://uistacks.dev/                  | —                                                                                                | part    | not shot                    |
| F-06 | 2026-12-17 | https://transitions.dev/ same as F-20  | —                                                                                                | part    | not shot                    |
| F-07 | 2026-12-17 | https://kobra.systems/ same as F-22    | —                                                                                                | part    | not shot                    |
| F-08 | 2026-12-17 | https://illos.dev/                     | —                                                                                                | part    | not shot                    |
| F-09 | 2026-12-17 | https://horizonx.so/ same as F-21      | —                                                                                                | part    | not shot                    |
| F-10 | 2026-12-17 | https://bencho.dev/ same as F-26       | —                                                                                                | part    | not shot                    |
| F-11 | 2026-12-17 | https://keyframery.com/                | —                                                                                                | sells   | not shot                    |
| F-12 | 2026-12-17 | https://www.accordee.app/              | "good example for basaltui frontend landing"                                                     | sells   | not shot                    |
| F-13 | 2026-12-17 | https://uiarc.dev/ same as F-24        | —                                                                                                | part    | not shot                    |
| F-14 | 2026-12-17 | https://beui.dev/ same as F-23         | —                                                                                                | part    | not shot                    |
| F-15 | 2026-12-17 | https://boardui.com/ same as F-25      | —                                                                                                | part    | not shot                    |
| F-16 | 2026-12-17 | https://ui-sdk-hub.dev/                | "UI SDK ist auf jeden Fall der neue Scheiß, da müssen wir eigentlich vollständig tief mitgehen." | docs    | not shot                    |
| F-17 | 2026-12-14 | affectui.com                           | —                                                                                                | part    | not shot                    |
| F-18 | 2026-12-14 | libraries.dev                          | —                                                                                                | part    | not shot                    |
| F-19 | 2026-12-14 | evilcharts.com                         | —                                                                                                | part    | not shot                    |
| F-20 | 2026-12-14 | transitions.dev                        | —                                                                                                | part    | not shot                    |
| F-21 | 2026-12-14 | horizonx.so                            | —                                                                                                | part    | not shot                    |
| F-22 | 2026-12-14 | kobra.systems                          | —                                                                                                | part    | not shot                    |
| F-23 | 2026-12-14 | beui.dev                               | —                                                                                                | part    | not shot                    |
| F-24 | 2026-12-14 | uiarc.dev                              | —                                                                                                | part    | not shot                    |
| F-25 | 2026-12-14 | boardui.com                            | —                                                                                                | part    | not shot                    |
| F-26 | 2026-12-14 | bencho.dev                             | —                                                                                                | part    | not shot                    |
| F-27 | 2026-12-14 | motionsites.ai                         | —                                                                                                | sells   | not shot                    |
| F-28 | 2026-12-14 | godly.website                          | —                                                                                                | sells   | not shot                    |
| F-29 | 2026-12-14 | studio.motionsites.ai                  | —                                                                                                | sells   | not shot                    |
| F-30 | 2026-12-14 | recent.design                          | —                                                                                                | sells   | not shot                    |
| F-31 | 2026-12-14 | fontinlogo.com                         | —                                                                                                | part    | not shot                    |
| F-32 | 2026-12-14 | land-book.com                          | —                                                                                                | sells   | not shot                    |
| F-33 | 2026-12-14 | 60fps.design                           | —                                                                                                | sells   | not shot                    |
| F-34 | 2026-12-14 | landdding.com                          | —                                                                                                | sells   | not shot                    |
| F-35 | 2026-12-14 | github.com/nextlevelbuild… `cut`       | —                                                                                                | docs    | not shot                    |
| F-36 | 2026-12-14 | github.com/Leonxlnx/taste… `cut`       | —                                                                                                | docs    | not shot                    |
| F-37 | 2026-12-14 | github.com/tt-a1i/archify              | —                                                                                                | docs    | not shot                    |
| F-38 | 2026-12-14 | github.com/cathrynlavery/… `cut`       | —                                                                                                | docs    | not shot                    |
| F-39 | 2026-12-14 | github.com/Nutlope/hallma… `cut`       | —                                                                                                | docs    | not shot                    |
| F-40 | 2026-12-14 | github.com/JCodesMore/ai-… `cut`       | —                                                                                                | docs    | not shot                    |
| F-41 | 2026-12-14 | github.com/zarazhangrui/f… `cut`       | —                                                                                                | docs    | not shot                    |
| F-42 | 2026-12-14 | github.com/jakubkrehel/sk… `cut`       | —                                                                                                | docs    | not shot                    |
| F-43 | 2026-12-14 | github.com/oso95/scroll-w… `cut`       | —                                                                                                | docs    | not shot                    |
| F-44 | 2026-12-14 | github.com/google-labs-co… `cut`       | —                                                                                                | docs    | not shot                    |
| F-45 | 2026-12-15 | https://linear.app/                    | —                                                                                                | sells   | bench-2026-12-15/linear-app |
| F-46 | 2026-12-15 | https://attio.com/                     | —                                                                                                | sells   | not kept                    |
| F-47 | 2026-12-15 | https://vercel.com/                    | —                                                                                                | sells   | not kept                    |
| F-48 | 2026-12-15 | https://resend.com/                    | —                                                                                                | sells   | not kept                    |
| F-49 | 2026-12-15 | https://raycast.com/                   | —                                                                                                | sells   | not kept                    |
| F-50 | 2026-12-15 | https://posthog.com/                   | —                                                                                                | sells   | not kept                    |
| F-51 | 2026-12-14 | https://inferact.ai/                   | —                                                                                                | sells   | not kept                    |
| F-52 | 2026-12-14 | https://strawberrybrowser.com/         | —                                                                                                | sells   | not kept                    |
| F-53 | 2026-12-14 | https://mistral.ai/                    | —                                                                                                | sells   | not kept                    |
| F-54 | 2026-12-14 | https://coframe.com/                   | —                                                                                                | sells   | not kept                    |

## Verdict pictures

`verdict-shots/` holds 43 pictures from three design-session Reports. `verdict-shots/manifest.json` lists each one (report, artifact, file, caption).

- `design-session-1-12-15`: 8 pictures, artifact_01a278d2-f9ac-7466-aa67-9f730f2fd5af
- `design-session-2-12-15`: 15 pictures, artifact_01a27ad4-0022-75a2-b26b-416cbb68c174
- `design-session-3-12-15`: 20 pictures, artifact_01a27c41-d30f-77b5-8eed-61783f084d6e

`bench-2026-12-15/ui-shadcn-com` has no row: that page left the bench on 15 December, when attio-com replaced it.
