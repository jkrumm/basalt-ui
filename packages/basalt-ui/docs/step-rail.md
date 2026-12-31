---
name: StepRail
use when: 'a pipeline, deploy, job run or trace summary shows its steps and their durations'
never when: 'the rows only happen at a time with no duration (use an event list) or are compared by several columns (use a table)'
instead: [EventList, DataTable]
subpath: basalt-ui/cards
peers: []
slots: [step-rail, step-rail-bar, step-rail-detail, step-rail-fill, step-rail-label, step-rail-row, step-rail-table, step-rail-target, step-rail-time, step-rail-time-room]
---

# StepRail

A vertical list of steps, each with a bar scaled to the longest one (or to a shared `longestMs`): where the time went, at a
glance. A row is a glyph, the words, the bar with its duration and the time; a step with a
`detail` carries that line underneath. A `targetMs` marks the step's usual time on its bar. A
step not yet started leaves out `at` and has a `null` duration. The picture is hidden from assistive technology and a
table behind it says the same, scale included. It has no frame and no phase: compose it in a
`DataPanel` or a section. It never animates.

## Signature

```ts
StepRail({ label, steps, seconds, day, longestMs, wrap, }: StepRailProps): ReactElement
  label: string  // Names the rail for assistive technology; the page already shows its heading
  steps: readonly StepRailRow[]  // Steps in display order: the rail never re-sorts
  seconds?: boolean  // Write each step's time with its seconds, for steps that follow one another within a minute
  day?: boolean  // Write each step's day before its time, for steps that run across days: a timeline reads without guessing
  longestMs?: number  // What a full bar stands for, so several rails share one scale
  wrap?: boolean  // The words get more of the line: the bar takes less room, and a long word wraps instead of overflowing
```

`StepRailProps`, `StepRailRow` import from `basalt-ui/cards`: `import type { StepRailProps, StepRailRow } from 'basalt-ui/cards'`.

## Example

```tsx
<StepRail
  label="Deploy steps"
  steps={[
    { id: 'build', label: 'Build image', durationMs: 42_000, targetMs: 30_000, at: Date.now() },
    { id: 'probe', label: 'Probe', durationMs: 800, at: Date.now(), tone: 'bad', detail: 'Timed out on /health' },
    { id: 'roll', label: 'Roll out', durationMs: null, targetMs: 18_000 },
  ]}
/>
```
