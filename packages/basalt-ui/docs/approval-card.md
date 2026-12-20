---
name: ApprovalCard
use when: 'a model''s tool call must not run until the person says yes'
never when: 'the person confirms an action of their own (use a Dialog), or the call needs no answer (ReasoningTrace shows it)'
instead: [Dialog, ReasoningTrace]
subpath: basalt-ui/ai
peers: []
slots: [ai-approval]
---

# ApprovalCard

The approval of one tool call. The result line is a status region that takes focus once, after a
click made on this card, unless the person has moved to another control since.

## Signature

```ts
ApprovalCard({ name, state, details, reason, onApprove, onDeny, }: ApprovalCardProps): ReactElement
  name: string  // The tool's name
  state: "pending" | "approved" | "denied"  // `ToolView.state` `awaiting-approval` is pending, `denied` is denied, a state after the yes is approved
  details?: readonly { label: string; value: string; mono?: boolean; }[]  // What the call would do, one labelled value per row
  reason?: string  // Why it was denied; shown only then, as plain text
  onApprove?: (() => void)
  onDeny?: (() => void)
```

`ApprovalCardProps` import from `basalt-ui/ai`: `import type { ApprovalCardProps } from 'basalt-ui/ai'`.

## Example

```tsx
<ApprovalCard name="deleteFile" state="pending" details={[{ label: 'path', value: '/tmp/a', mono: true }]} />
```
