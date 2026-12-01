import type { BasaltMessages } from './index'

/** The strings of `content`'s rendered parts: the name of a diagram, the mermaid block a reader can read. */
export type ContentMessages = Record<'content.diagram', string>

export const content = {
  'content.diagram': 'Diagram',
} satisfies Partial<BasaltMessages>
