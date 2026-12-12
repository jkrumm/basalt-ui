---
name: SiteTranscript
use when: 'a landing page or a guide shows what a command printed, with an exit state or findings'
never when: 'the text is source a reader will paste (use `SiteCodeBlock`), or the shell is live'
instead: [SiteCodeBlock]
subpath: basalt-ui/static
peers: [react]
slots: [site-transcript]
---

# SiteTranscript

The body of a terminal window: each run is a command (with an optional `label` line above it),
the lines it printed and how it ended, in the mono face, as a recording of a real run. A line is plain text or a finding (location, rule,
what it caught, the fix); a run may end in a chip with its exit code's tone. It draws no frame:
set it in a `SiteWindow`. It is the box its own text sizes by.

## Signature

```ts
SiteTranscript({ runs, reveal, className, wrap, }: SiteTranscriptProps): ReactElement
  runs: readonly SiteTranscriptRun[]  // One or more runs, in the order they happened
  reveal?: boolean  // Staggers the rows in on load, one after the other
  wrap?: "scroll" | "wrap"  // `wrap` breaks a line wider than the box at its edge; `scroll` keeps each command, line and finding on one row that scrolls sideways, the run's label and exit chip stay put
  className?: string  // On the part's own box: a width, a grid area, a background
```

`SiteTranscriptRun` import from `basalt-ui/static`: `import type { SiteTranscriptRun } from 'basalt-ui/static'`.

## Example

```tsx
<SiteWindow title="~/app">
  <SiteTranscript
    runs={[
      {
        command: 'basalt-ui lint',
        lines: [
          { location: ':12', rule: 'basalt/color-literal', caught: '#0077bd', fix: 'Use a token' },
        ],
        exit: { code: 1, label: 'Exit 1', note: '1 finding left' },
      },
    ]}
  />
</SiteWindow>
```
