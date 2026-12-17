/**
 * `basalt/waiver-needs-mark`: a waiver of a basalt rule that says whether basalt-ui is to blame.
 *
 * - `unmarked-waiver`: a `disable`, `disable-next-line` or `disable-line` directive naming a `basalt/*`
 *   rule whose reason neither ends in `upstream:<id>` (the Issue that reports the gap in basalt-ui) nor in
 *   the words `no basalt-ui gap` (the case is local to the app). The factory's drift read counts exactly
 *   these two marks, so a gap worked around with neither is a lesson nobody fixed or encoded. A missing
 *   reason and a reason that blames basalt-ui with no id are the findings of `waiver-needs-reason`.
 *
 * Only `basalt/*` rules are asked for a mark; stylelint, jsx-a11y and other waivers are not.
 */
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'
import { upstreamIds, lacksUpstreamId } from '../../upstream'
import type { HostContext } from './waiver-needs-reason'
import { commentsOf, parseDirective, PLACEHOLDER_REASON } from './waiver-needs-reason'

/** The mark that says the case is local; it ends the reason, as the drift job reads it. */
const NO_GAP_MARK = /\bno basalt-ui gap\s*$/

export const unmarkedWaiver: AstForm = {
  id: 'unmarked-waiver',
  detect: ({ context, report }) => ({
    'Program:exit'() {
      for (const comment of commentsOf(context as HostContext)) {
        const directive = parseDirective(comment.value)
        if (!directive) continue
        if (!directive.rules.some((rule) => rule.startsWith('basalt/'))) continue
        const { reason } = directive
        if (reason === '' || PLACEHOLDER_REASON.test(reason)) continue
        if (lacksUpstreamId(reason) || upstreamIds(reason).length > 0) continue
        if (NO_GAP_MARK.test(reason)) continue
        report(comment, 'waiver names neither upstream:<id> nor no basalt-ui gap')
      }
    },
  }),
  fix: 'End the reason with upstream:<id> (the Issue that reports the gap in basalt-ui) or with the words no basalt-ui gap when the case is local to the app; the drift job reads exactly these',
  next: 'Fix the finding at its source instead of waiving it',
  fixture: 'waiver-needs-mark/waiver-needs-mark.tsx',
}

export const waiverMarkRules = defineRules({
  'waiver-needs-mark': {
    family: 'structure',
    profiles: ['bridge', 'parts', 'app', 'site'],
    grace: true,
    defect:
      'the factory drift job read 92 waivers without an upstream Issue on 2026-12-17, 52 of them naming a basalt/* rule: a library gap worked around, with no Issue and no statement that none exists',
    forms: [unmarkedWaiver],
  },
})
