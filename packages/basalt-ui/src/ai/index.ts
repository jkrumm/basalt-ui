/**
 * basalt-ui/ai: partView, the one safe renderer of a message's parts, and the chat parts around it.
 * Model text always renders as untrusted markdown (the trust level is pinned); reasoning and tool
 * calls fold into one `ReasoningTrace`. `Composer` writes a message (with mentions and files),
 * `ApprovalCard` asks before a tool runs, `QuestionCard` asks the person one matter, `ModelPicker` chooses who answers, `Message` and `MessageActions` draw a turn, `Conversation` holds them in a scroller that keeps the reader's place. No runtime: the
 * app owns its chat object and passes its status and stop function in.
 * It renders through basalt-ui/content, whose markdown stack ships with the package;
 * the AI SDK packages are never imported, the part types are structural. The wire-to-ToolView
 * mapping stays internal.
 */

export { partView } from './part-view'
export type { MessagePart, PartViewOptions, ToolView } from './contract'
export { defineBlock, defineCatalog } from './catalog/define'
export type {
  Block,
  BlockComponentProps,
  BlockEvent,
  Catalog,
  DefineBlockOptions,
  Infer,
  Resolved,
} from './contract'
export { Composer } from './composer'
export type {
  ComposerAttachment,
  ComposerFiles,
  ComposerMessage,
  ComposerProps,
  ComposerStatus,
  Mention,
} from './composer'
export { ModelPicker } from './model-picker'
export type { ModelPickerProps } from './model-picker'
export { ApprovalCard } from './approval-card'
export type { ApprovalCardProps } from './approval-card'
export { QuestionCard } from './question-card'
export type { QuestionAnswer, QuestionCardProps } from './question-card'
export { ReasoningTrace } from './reasoning-trace'
export type { TraceStep } from './reasoning-trace'
export { Conversation } from './conversation'
export type {
  ConversationItem,
  ConversationPlace,
  ConversationProps,
  ConversationTick,
} from './conversation'
export { Message, MessageActions } from './message'
export type { MessageAction } from './message'
