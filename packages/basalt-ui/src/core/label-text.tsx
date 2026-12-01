import type { LazyLabel } from './label'
import { readLabel } from './label'
import { useLocale } from './use-locale'

/**
 * A lazy label as text, read at the provider's locale where it renders: for a label drawn inside a
 * list a hook cannot reach per item (a menu of actions).
 */
export function LabelText({ label }: { label: LazyLabel }): string {
  return readLabel(label, useLocale())
}
