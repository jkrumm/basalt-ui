/** The assistant's domain: a turn of the conversation and what an `@` mention names. */
import type { MessagePart } from 'basalt-ui/ai'

/** The AI SDK's record on a tool part that asks first: the request, then the person's answer. */
export type Approval = { id: string; approved?: boolean; reason?: string }

export type TurnPart = MessagePart & { approval?: Approval }

/** One turn: who wrote it and its parts, the AI SDK's `UIMessage` shape reduced to what the page reads. */
export type Turn = {
  id: string
  from: 'user' | 'assistant'
  parts: readonly TurnPart[]
}

/** What a mention points at: a supplier or a part of the inventory. */
export type MentionTarget = { kind: 'supplier' | 'part'; id: string }

/** A decision on a tool call that waits for the person; `id` is the request's, from its `approval`. */
export type Decision = { id: string; tool: string; approved: boolean }
