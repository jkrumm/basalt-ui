// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `label` once unless `// @errors` says otherwise.

// @invalid
export const a = <Section title="🚀 Launches" />

// @invalid
export const nav = defineNav({ items: [{ id: 'home', label: '🏠 Home' }] })

// @invalid
const TABS = [{ value: 'a', label: '⚡ Live' }]
export const a = <PageBar title="Runs" tabs={TABS} />

// @invalid
export const a = <PageBar title="Runs" actions={[{ id: 'new', label: '➕ New run', onClick: create }]} />

// @invalid
export const a = <SiteTab label="🔥 Popular">posts</SiteTab>

// @invalid
export const a = <Segmented options={[{ value: 'a', label: '⚡ Live' }]} />

// @invalid
export const a = <ViewTabs state={view} options={[{ value: 'live', label: '⚡ Live' }]} />

// @invalid
export const a = (
  <InnerNav label="Settings" groups={[{ id: 'a', items: [{ id: 'k', label: '🔑 Keys' }] }]} />
)

// @invalid
export const a = <SiteNav groups={[{ items: [{ label: '📚 Docs', href: '/docs' }] }]} />

// @invalid
export const a = <SiteFooter groups={[{ title: 'Docs', links: [{ href: '/d', label: '📚 Docs' }] }]} />

// @invalid
export const a = <QuickPicks options={[{ value: '7d', label: '⚡ Week' }]} />

// @invalid
export const a = <SiteToc entries={[{ id: 'a', label: '🚀 Start', level: 2 }]} />

// @invalid
export const a = <TocList entries={[{ id: 'a', label: '🚀 Start', level: 2 }]} />

// @invalid
export const a = <Toc items={[{ id: 'a', label: '🚀 Start', level: 2 }]} />

// @invalid
export const a = <ArticleLayout title="Guide" tocItems={[{ id: 'a', label: '🚀 Start', level: 2 }]} />

// @invalid
export const a = <Stepper steps={[{ label: '🚀 Basics' }]} step={0} />

// @invalid
export const a = <WizardDialog steps={[{ label: '🚀 Basics', title: 'Basics' }]} />

// @invalid
export const a = <SiteTabs label="Views" tabs={['⚡ Live', 'All']} />

// @invalid
// @ts
export const a = <Section title={'🚀 Launches' as string} />

// @invalid
// @ts
export const a = <SiteTabs label="Views" tabs={['⚡ Live', 'All'] as const} />

// @valid
const items = [{ label: '🚀 Launch' }]
export const nav = defineNav({ items: [{ id: 'home', label: 'Home' }] })

// @valid
const steps = [{ label: '🚀 Launch' }]
export const a = <Stepper steps={flow.steps} step={0} />

// @valid
export const a = <ModelPicker options={[{ value: 'de', label: '🇩🇪 German' }]} />

// @valid
export const a = <abbr title="★ means featured">star</abbr>

// @valid
export const rows = [{ label: '🚀 Launch' }]

// @valid
export const nav = defineNav({ items: [{ id: 'home', label: 'Home', icon: House }] })

// @valid
export const a = <Section title="Launches" info="🚀 counts too" />
