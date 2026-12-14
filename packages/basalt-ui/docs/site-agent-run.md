---
name: SiteAgentRun
use when: 'a landing page or a guide shows what a user asked, what the agent answered and which tools it called'
never when: 'the shell is live, or the text is source to paste (use `SiteTranscript` for a command''s output, `SiteCodeBlock` for source)'
instead: [SiteTranscript]
subpath: basalt-ui/static
peers: [react]
slots: [site-agent-run]
---

# SiteAgentRun

The transcript of one finished agent run, as the body of a window: the user's messages in a
bubble at the end, the agent's as plain text with a mark, and each tool call as a mono row with
its input, a state chip, its duration and what it returned. It draws no frame: set it in a
`SiteWindow`. It is HTML and CSS and ships no script.

## Signature

```ts
SiteAgentRun({ turns, roleLabels, label, reveal, className, }: SiteAgentRunProps): ReactElement
  turns: readonly SiteAgentTurn[]  // The messages and tool calls, in the order they happened
  roleLabels: { user: string; agent: string; }  // Who a message is from, read aloud and not drawn
  label: string  // The run's accessible name: "Agent run"
  reveal?: boolean  // Staggers the rows in on load, one after the other
  className?: string  // On the part's own box: a width, a grid area, a background
```

`SiteAgentRunProps`, `SiteAgentTurn` import from `basalt-ui/static`: `import type { SiteAgentRunProps, SiteAgentTurn } from 'basalt-ui/static'`.

## Example

```tsx
<SiteWindow title="~/app">
  <SiteAgentRun
    label="Agent run"
    roleLabels={{ user: 'You', agent: 'Agent' }}
    turns={[
      { role: 'user', text: 'The check fails. Fix it.' },
      {
        tool: 'bash',
        input: 'make check',
        output: '1 finding in src/page.tsx',
        state: 'failed',
        stateLabel: 'Failed',
        duration: '4.1 s',
      },
      { role: 'agent', text: 'One color literal. I replace it with the token.' },
    ]}
  />
</SiteWindow>
```
