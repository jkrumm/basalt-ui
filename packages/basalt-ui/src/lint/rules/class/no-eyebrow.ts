/**
 * `basalt/no-eyebrow`: a hand-written eyebrow, a label set in capitals with widened letters above a
 * heading. It takes two halves, `uppercase` and a widening tracking step, so neither class alone
 * reports. A small plain line with no `uppercase` is not read.
 *
 * Known limits: those of `element-classes.ts`, and a stylesheet rule.
 */
import type { AstForm } from '../../rule-table'
import { elementClassVisitor } from './element-classes'

const UPPERCASE = /(?:^|:)!?uppercase!?$/
/**
 * `tracking-label` is the package's own step for a label in capitals, and the one variable read in
 * the `tracking-(…)` shorthand, since another may tighten. A negative arbitrary value
 * (`tracking-[-0.02em]`) tightens, so it is no eyebrow's half.
 */
const WIDENED =
  /(?:^|:)!?tracking-(?:wide|wider|widest|label|\[(?!-)[^\]]*\]|\(--basalt-tracking-label\))!?$/

/** The two classes that make an eyebrow, or undefined when a half is missing. */
export function eyebrow(tokens: readonly string[]): string | undefined {
  const upper = tokens.find((token) => UPPERCASE.test(token))
  const tracking = tokens.find((token) => WIDENED.test(token))
  return upper === undefined || tracking === undefined ? undefined : `${upper} ${tracking}`
}

export const NO_EYEBROW_FORM: AstForm = {
  id: 'class',
  fix: 'Set the label in sentence case, text-sm font-medium text-muted-foreground; the heading below it names the subject',
  next: 'A reasoned per-line waiver for a table header that has to read as a unit label',
  fixture: 'class/no-eyebrow/class.tsx',
  detect: ({ report }) => elementClassVisitor(report, eyebrow),
}
