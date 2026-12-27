/**
 * `basalt-ui/lint` — the basalt oxlint JS plugin (tooling, no app bundle). Peers: none.
 *
 * The single aggregator of rule families: each family declares its ids in its own module and adds
 * one import and one entry to the families list here, one per line. Merging rejects an id declared
 * twice. The subpath exports the plugin alone (no rule API is
 * public); package tooling reads the merged table off it through the factory module.
 */
import { createPlugin } from './factory'
import type { RuleTable } from './rule-table'
import { mergeTables } from './rule-table'
import { CLASS_RULES } from './rules/class/table'
import { appCopyRules } from './rules/structure/app-copy'
import { colorLiteralRules } from './rules/structure/color-literal'
import { controlHomeRules } from './rules/structure/control-home'
import { dataPrimitiveRules } from './rules/structure/data-primitive'
import { emojiChromeRules } from './rules/structure/emoji-chrome'
import { formatHomeRules } from './rules/structure/format-home'
import { importBoundaryRules } from './rules/structure/import-boundary'
import { inertControlRules } from './rules/structure/inert-control'
import { labelLiteralRules } from './rules/structure/label-literal'
import { motionLiteralRules } from './rules/structure/motion-literal'
import { nativeTitleRules } from './rules/structure/native-title'
import { oldAnatomyRules } from './rules/structure/old-anatomy'
import { pageRootRules } from './rules/structure/page-root'
import { primitiveBypassRules } from './rules/structure/primitive-bypass'
import { queryHomeRules } from './rules/structure/query-home'
import { routerSearchRules } from './rules/structure/router-search'
import { siteCopyRules } from './rules/structure/site-copy'
import { untrustedMarkdownRules } from './rules/structure/untrusted-markdown'
import { waiverMarkRules } from './rules/structure/waiver-needs-mark'
import { waiverRules } from './rules/structure/waiver-needs-reason'

/** The rule families, one per line; a family adds its import and its entry and nothing else. */
const FAMILIES: readonly RuleTable[] = [
  CLASS_RULES,
  importBoundaryRules,
  primitiveBypassRules,
  colorLiteralRules,
  motionLiteralRules,
  waiverRules,
  waiverMarkRules,
  dataPrimitiveRules,
  routerSearchRules,
  controlHomeRules,
  untrustedMarkdownRules,
  pageRootRules,
  queryHomeRules,
  formatHomeRules,
  labelLiteralRules,
  emojiChromeRules,
  inertControlRules,
  nativeTitleRules,
  oldAnatomyRules,
  siteCopyRules,
  appCopyRules,
]

/** The plugin oxlint loads through `jsPlugins: ["basalt-ui/lint"]`; rules report as `basalt/<id>`. */
const plugin = createPlugin(mergeTables(FAMILIES))

// oxlint-disable-next-line import/no-default-export -- oxlint loads a JS plugin's default export
export default plugin
