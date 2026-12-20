---
name: ai-approvals-sources
use-when: a chat asks before a tool runs and cites sources, which `partView` leaves to the app
---

`partView` draws text, and reasoning and tools as one `ReasoningTrace`; `source-*` parts get a quiet line, so the app draws them.
An approval is a `toolRenderers` entry per tool name that returns an `ApprovalCard`: Approve and Deny call `chat.addToolApprovalResponse({ id, approved })`.
Nothing resolves without a click; `denied` is its own state, not an error. `ToolView` has no ids, so the renderer finds the request by `args`.
Sources dedupe by url, link only `http(s)`, show the hostname and fetch no favicon. Inline citations are `[1](#src-1)` links.

```tsx
import { ApprovalCard, partView, type MessagePart, type ToolView } from 'basalt-ui/ai'
import { Status } from 'basalt-ui/ui/status'

type Part = MessagePart & { approval?: { id: string; approved?: boolean; reason?: string } }
type Respond = (r: { id: string; approved: boolean }) => void // addToolApprovalResponse
const row = ([label, x]: [string, unknown]) => ({ label, value: JSON.stringify(x), mono: true })
const approval = (parts: readonly Part[], respond: Respond) => (v: ToolView) => {
  const asked = parts.find((p) => 'input' in p && p.input === v.args)?.approval
  const settled = v.state === 'done' || v.state === 'error'
  if (!asked || (settled && asked.approved === undefined)) return `${v.name}: ${v.state}`
  const { id, approved, reason } = asked
  // A refused call reads `running` until the server settles it: the answer decides first.
  const refused = approved === false || v.state === 'denied'
  return (
    <>
      <ApprovalCard
        name={v.name}
        state={refused ? 'denied' : approved ? 'approved' : 'pending'}
        details={Object.entries(v.args ?? {}).map(row)}
        reason={reason}
        onApprove={() => respond({ id, approved: true })}
        onDeny={() => respond({ id, approved: false })}
      />
      {v.state === 'error' && <Status tone="bad">{v.error ?? v.name}</Status>}
    </>
  )
}
const host = (url: string) => (/^https?:\/\//i.test(url) ? URL.parse(url)?.hostname : undefined)

export function Message(p: { parts: readonly Part[]; tools: string[]; respond: Respond }) {
  const urls = new Set(
    p.parts.flatMap((x) => (x.type === 'source-url' && host(x.url) ? x.url : [])),
  )
  const toolRenderers = Object.fromEntries(p.tools.map((t) => [t, approval(p.parts, p.respond)]))
  return (
    <>
      {partView(p.parts, { toolRenderers })}
      <ol aria-label="Sources">
        {[...urls].map((u, i) => (
          <li key={u} id={`src-${i + 1}`}>
            <a href={u} rel="noreferrer noopener">
              {host(u)}
            </a>
          </li>
        ))}
      </ol>
    </>
  )
}
```
