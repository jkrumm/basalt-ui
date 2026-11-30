import { queryOptions } from '@tanstack/react-query'
import type { Conversation } from '../../../../packages/basalt-ui/blocks/mailbox/model'
import { CONVERSATIONS } from '../demo/ref-mail'

/** The mailbox as the app reads it: a query, so the page shows its loading, empty and error frames. */
export const mailQuery = queryOptions({
  queryKey: ['ref', 'mail'],
  queryFn: async (): Promise<readonly Conversation[]> => CONVERSATIONS,
})
