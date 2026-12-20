---
name: ReasoningTrace
use when: 'the reasoning and tool calls behind a model reply, from another runtime than partView reads'
never when: 'the steps are a process the person drives (use a StepRail or a Stepper)'
instead: [StepRail, Stepper]
subpath: basalt-ui/ai
peers: []
slots: [ai-tool, ai-trace, ai-trace-step]
---

# ReasoningTrace

The steps behind a reply, folded to one line once it has settled. A tool step opens to its
arguments and its result, each cut at 220 px with a copy button. A failed step opens itself on its
error, with Retry when `onRetry` is passed; a denied step has no result. `partView` draws a message's reasoning and tool parts
through it; draw it yourself for steps another runtime reports.

## Signature

```ts
ReasoningTrace({ steps, settled, toolRenderers, onRetry, }: ReasoningTraceProps): ReactElement
  steps: readonly TraceStep[]
  settled?: boolean  // False while the reply streams: the rail stays open
  toolRenderers?: Record<string, (view: ToolView) => ReactNode>  // A tool's own row by tool name, as `partView`'s option of the same name
  onRetry?: ((view: ToolView) => void)  // Draws a Retry button on a failed step
```

`ToolView`, `TraceStep` import from `basalt-ui/ai`: `import type { ToolView, TraceStep } from 'basalt-ui/ai'`.

## Example

```tsx
<ReasoningTrace steps={[{ kind: 'reasoning', text: 'Checking stock' }, { kind: 'tool', view }]} settled />
```
