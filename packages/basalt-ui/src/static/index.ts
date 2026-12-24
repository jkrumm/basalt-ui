/**
 * `basalt-ui/static` — parts for content pages that render to static HTML with no client JavaScript:
 * no provider, no context, no hook, no router. Every visible string and accessible name is a prop.
 * The interactive ones (the menus, the theme switch, the copy button) are platform markup;
 * one inline script, placed by the `basalt-ui/astro` integration, serves them all. Peers: react only.
 */
export { Prose } from '../page/prose'
export type { ProseProps } from '../page/prose'
export { SiteHeader } from './site-header'
export type { SiteHeaderProps } from './site-header'
export { SiteFooter } from './site-footer'
export type { SiteFooterProps } from './site-footer'
export { AccentSwitch } from './accent-switch'
export type { AccentOption, AccentSwitchProps } from './accent-switch'
export { ThemeSwitch } from './theme-switch'
export type { ThemeSwitchProps } from './theme-switch'
export { SiteMotionToggle } from './motion-toggle'
export type { SiteMotionToggleProps } from './motion-toggle'
export { SiteCallout } from './callout'
export type { SiteCalloutProps } from './callout'
export { SiteCodeBlock } from './code-block'
export type { SiteCodeBlockProps } from './code-block'
export { SiteArticle, SitePager } from './article-layout'
export type { SiteArticleProps, SitePagerProps } from './article-layout'
export { SiteNav } from './site-nav'
export type { SiteNavProps, SiteNavGroup, SiteNavNode } from './site-nav'
export { siteDocsNav } from './docs-nav'
export type { DocsNavPage } from './docs-nav'
export { SitePostList } from './post-list'
export type { SitePostListProps, SitePost } from './post-list'
export { SiteChangelog } from './changelog'
export type { SiteChangelogProps, SiteRelease, SiteReleaseGroup } from './changelog'
export { SiteTabs, SiteTab } from './tabs'
export type { SiteTabsProps, SiteTabProps } from './tabs'
export { SiteForm, SiteField, SiteSubmit } from './form'
export type { SiteFormProps, SiteFieldProps } from './form'
export { SiteDataTable } from './data-table'
export type { SiteDataTableProps, SiteCell } from './data-table'
export { SiteIndex, SiteIndexGroup, SiteIndexRow } from './site-index'
export type { SiteIndexProps, SiteIndexGroupProps, SiteIndexRowProps } from './site-index'
export { siteScript } from './site-script'
export type { SiteScriptOptions } from './site-script'
export { themeScript } from '../css/theme-script'
export { siteMdxComponents } from './mdx'
export type { SiteMdxLabels } from './mdx'
// The landing blocks export the data shapes a page writes; their props read off `ComponentProps`.
export { BLOCK_FRAME } from './blocks'
export { SiteHero } from './hero'
export { SiteHighlight } from './highlight'
export type { SiteHighlightProps } from './highlight'
export { SiteBand } from './band'
export { SiteBento, SiteFeature } from './bento'
export { SiteFacts } from './facts'
export type { SiteFact } from './facts'
export { SiteTimeline } from './timeline'
export type { SiteTimelinePin, SiteTimelineProps, SiteTimelineSpan } from './timeline'
export { SiteDayBars, SiteDayBarsGroup } from './day-bars'
export type { SiteDayBarsGroupProps, SiteDayBarsProps, SiteDayBarsSeries } from './day-bars'
export { SitePhoneFrame } from './phone-frame'
export { SiteSplit } from './split'
export { SiteSection } from './section'
export { SiteDiagram } from './diagram'
export type { SiteDiagramProps } from './diagram'
export type { DiagramStory } from './diagram-model'
export { SiteStory, SiteStoryStep } from './story'
export { SiteWindow } from './window'
export { SiteTrace } from './agent-trace'
export type { SiteTraceProps, SiteTraceSpan } from './agent-trace'
export { SitePlanCard } from './agent-plan'
export type { SitePlanCardProps, SitePlanStep } from './agent-plan'
export { SiteAgentRun } from './agent-run'
export type { SiteAgentRunProps, SiteAgentTurn } from './agent-run'
export { SiteTranscript } from './transcript'
export type {
  SiteTranscriptExit,
  SiteTranscriptFinding,
  SiteTranscriptLine,
  SiteTranscriptRun,
} from './transcript'
export { SitePicture } from './picture'
export type { SiteShot } from './picture'
export { SiteComparison } from './comparison'
export type { SiteComparisonColumn, SiteComparisonRow } from './comparison'
export { SiteQuestionList } from './question-list'
export type { SiteQuestion } from './question-list'
export { SiteCallToAction } from './call-to-action'
export type {
  SiteAction,
  SiteLink,
  SiteLinkGroup,
  SiteMenuEntry,
  SiteNavItem,
  SiteNavMenu,
  TocEntry,
} from './types'
