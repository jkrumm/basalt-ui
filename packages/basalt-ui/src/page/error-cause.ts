import type { common } from '../core/messages/common'
import type { ErrorKind } from '../core/phase'

export { RETRY_KEY } from '../core/retry-label'

export const ERROR_KEYS = {
  forbidden: 'common.error.forbidden',
  'not-found': 'common.error.notFound',
  default: 'common.error.default',
} as const satisfies Record<ErrorKind | 'default', keyof typeof common>

/** What a failed query says: the kind's line, and the source's own message only when it has no kind. */
export function errorCause(
  kind: ErrorKind | undefined,
  message: string | undefined,
): { key: (typeof ERROR_KEYS)[ErrorKind | 'default']; detail: string | undefined } {
  return { key: ERROR_KEYS[kind ?? 'default'], detail: kind === undefined ? message : undefined }
}
