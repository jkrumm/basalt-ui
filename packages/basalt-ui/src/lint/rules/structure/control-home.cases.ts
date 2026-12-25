/** The RuleTester suite of `control-home`: the grammar and the builder of `color-literal.cases.ts`. */
import type { Suite } from './color-literal.cases'
import { suiteFor } from './color-literal.cases'
import { controlHomeRules } from './control-home'

export const SUITES: Suite[] = [suiteFor(controlHomeRules, 'control-home')]
