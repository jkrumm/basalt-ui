/**
 * The words the assistant thread writes: the composer, the approval buttons and the new-chat action.
 * The English here is the default; a consumer passes `words` to translate them.
 */
export const ASSISTANT_WORDS = {
  conversation: 'Conversation',
  newChat: 'New chat',
  approve: 'Approve',
  deny: 'Deny',
  composer: {
    label: 'Message',
    placeholder: 'Ask about stock, suppliers or orders. Type @ to mention one.',
    models: 'Models',
    add: { report: 'Stock report', order: 'Purchase order' },
  },
}

export type AssistantWords = typeof ASSISTANT_WORDS
