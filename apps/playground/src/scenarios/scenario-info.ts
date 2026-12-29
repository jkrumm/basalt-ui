/**
 * The scenarios a human opens: nav entries and the index page. Component-free on purpose — the
 * shell chunk imports this, and must not pull every scenario with it. A scenario added to the
 * registry needs an entry here, which `scenarios.test.ts` enforces.
 */
import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import type { ScenarioKey } from './registry'

export type ScenarioInfo = {
  id: ScenarioKey
  title: MessageDescriptor
  blurb: MessageDescriptor
}

// `mdx` stays first: the quality matrix shoots the first entry as `/scenarios/$name`, and its waivers name it.
export const SCENARIO_INFO: readonly ScenarioInfo[] = [
  {
    id: 'mdx',
    title: msg`Authored MDX`,
    blurb: msg`An authored page compiled at build time and rendered through one component map.`,
  },
  {
    id: 'linked-windows',
    title: msg`Linked windows: a table of runs beside an hourly chart`,
    blurb: msg`Each window row holds the hours it spans: point at it or step onto it to hold the run.`,
  },
  {
    id: 'row-list',
    title: msg`Row list: quiet rows beside a chart`,
    blurb: msg`Four row shapes, quiet by default: spacing and a surface, a hairline only on request.`,
  },
  {
    id: 'flat-rows',
    title: msg`Flat rows: one row in three heights`,
    blurb: msg`Lists without a card, with group heads, a fault, an empty line and loading rows.`,
  },
]
