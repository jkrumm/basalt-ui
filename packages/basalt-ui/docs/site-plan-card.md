---
name: SitePlanCard
use when: 'a landing page or a guide shows what an agent set out to do and how far it got'
never when: 'the plan is an app''s editable list (use `Card` and `DividedList`)'
instead: [DividedList]
subpath: basalt-ui/static
peers: [react]
slots: [site-plan-card, site-plan-line, site-plan-mark]
---

# SitePlanCard

The plan of one agent run as a card: a title with an optional status chip, then the steps in
order, joined by a line, each with a mark for done, running, queued or failed and an optional
note. It is HTML and CSS and never moves.

## Signature

```ts
SitePlanCard({ title, status, steps, className }: SitePlanCardProps): ReactElement
  title: ReactNode  // What the plan is for, as the card's heading
  status?: { label: string; tone: "good" | "warn" | "bad" | "neutral"; }  // A chip beside the title: how the whole plan stands
  steps: readonly SitePlanStep[]  // The steps, in the order they run
  className?: string  // On the part's own box: a width, a grid area
```

`SitePlanCardProps`, `SitePlanStep` import from `basalt-ui/static`: `import type { SitePlanCardProps, SitePlanStep } from 'basalt-ui/static'`.

## Example

```tsx
<SitePlanCard
  title="Fix the failing check"
  status={{ label: 'Running', tone: 'neutral' }}
  steps={[
    { label: 'Read the log', state: 'done', stateLabel: 'Done', note: 'exit 1 in lint' },
    { label: 'Edit the page', state: 'running', stateLabel: 'Running' },
    { label: 'Run the check', state: 'queued', stateLabel: 'Queued' },
  ]}
/>
```
