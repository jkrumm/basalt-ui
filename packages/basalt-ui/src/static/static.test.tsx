/**
 * The `basalt-ui/static` contract, one test per clause:
 * (a) every part is a pure function of its props: called outside a React render, where any hook
 *     throws, it expands to host elements, and its markup carries no script;
 * (b) no visible word and no accessible name is baked in: with every label a sentinel, nothing
 *     with a letter is left once the sentinels are removed;
 * (d) the prose sheet styles raw Markdown output by element.
 * The script budget and the scheme parity of `siteScript()` close the file. (c), logical
 * properties, is the `logical-properties` lint rule's test over this directory.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import renderer from '@astrojs/react/server.js'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { Fragment, isValidElement } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { APPEARANCE_KEY, setAppearance } from '../core/appearance'
import { setScheme, SCHEME_KEY } from '../core/scheme'
import { groupTokens } from '../tokens'
import { themeScript } from '../css/theme-script'
import {
  SiteArticle,
  SiteCallout,
  SiteCodeBlock,
  SiteDataTable,
  SiteDayBars,
  SiteDayBarsGroup,
  SiteFacts,
  SiteIndex,
  SiteIndexGroup,
  SiteIndexRow,
  SiteField,
  SiteForm,
  SitePager,
  Prose,
  SiteBand,
  SiteBento,
  SiteCallToAction,
  SiteComparison,
  SiteFeature,
  SitePhoneFrame,
  SiteSection,
  SiteSplit,
  SiteDiagram,
  SiteStory,
  SiteStoryStep,
  SitePicture,
  SiteWindow,
  SiteTrace,
  SitePlanCard,
  SiteAgentRun,
  SiteTranscript,
  SiteFooter,
  SiteHeader,
  SiteHero,
  SiteHighlight,
  SiteMotionToggle,
  SiteTimeline,
  siteMdxComponents,
  SiteSubmit,
  SiteTab,
  SiteTabs,
  SiteQuestionList,
  SiteChangelog,
  SiteNav,
  SitePostList,
  ThemeSwitch,
  AccentSwitch,
} from './index'
import * as parts from './index'
import { siteScript } from './site-script'
import { SiteToc } from './toc'

const S = (key: string): string => `«${key}»`

/** Calls every function component directly, outside a render: a hook has no dispatcher and throws. */
function expand(node: ReactNode): ReactNode {
  if (Array.isArray(node)) return node.map(expand)
  if (!isValidElement(node)) return node
  const { type } = node
  const props = node.props as Record<string, unknown> & { children?: ReactNode }
  if (typeof type === 'function') return expand((type as (p: unknown) => ReactNode)(props))
  if ((type as unknown) === Fragment) return expand(props.children)
  const children = props.children === undefined ? undefined : expand(props.children)
  return { ...node, props: { ...props, children } } as ReactElement
}

const switchProps = {
  label: S('scheme'),
  labels: { light: S('light'), dark: S('dark'), auto: S('auto') },
}
const pager = (
  <SitePager
    label={S('pages')}
    prevLabel={S('prev')}
    nextLabel={S('next')}
    prev={{ href: '/a', label: S('prev-page') }}
    next={{ href: '/b', label: S('next-page') }}
  />
)
const mdx = siteMdxComponents({ copyLabel: S('copy'), copiedLabel: S('copied') })
const Mdx = (name: string, props: Record<string, unknown>): ReactElement => {
  const Part = mdx[name] as unknown as (p: Record<string, unknown>) => ReactElement
  return <Part {...props} />
}

const PARTS: Record<string, ReactElement> = {
  Prose: (
    <Prose>
      <p>{S('body')}</p>
    </Prose>
  ),
  SiteHeader: (
    <SiteHeader
      brand={<a href="/">{S('brand')}</a>}
      links={[{ href: '/docs', label: S('link'), current: true }]}
      navLabel={S('nav')}
      menuLabel={S('menu')}
      skipLabel={S('skip')}
      actions={<ThemeSwitch {...switchProps} />}
    />
  ),
  'SiteHeader with menus': (
    <SiteHeader
      brand={<a href="/">{S('brand')}</a>}
      links={[
        { href: '/docs', label: S('link') },
        {
          label: S('menu-item'),
          menu: [
            {
              title: S('section'),
              entries: [
                {
                  href: '/tile',
                  label: S('tile'),
                  description: S('line'),
                  image: { src: '/tile.png', alt: S('picture') },
                },
                { href: '/row', label: S('row'), description: S('row-line') },
              ],
            },
          ],
        },
      ]}
      navLabel={S('nav')}
      menuLabel={S('menu')}
      skipLabel={S('skip')}
    />
  ),
  'SiteHeader with an announcement, an action and a featured entry': (
    <SiteHeader
      announcement={<a href="/news">{S('announcement')}</a>}
      primary={{ href: '/start', label: S('primary') }}
      links={[
        {
          label: S('menu-item'),
          menu: [{ entries: [{ href: '/row', label: S('row') }] }],
          featured: { href: '/featured', label: S('featured'), current: true },
        },
      ]}
      navLabel={S('nav')}
      menuLabel={S('menu')}
      skipLabel={S('skip')}
    />
  ),
  SiteFooter: (
    <SiteFooter
      brand={<p>{S('brand')}</p>}
      groups={[{ title: S('group'), links: [{ href: '/x', label: S('footer-link') }] }]}
      license={{ href: '/license', label: S('license') }}
      source={{ href: '/source', label: S('source') }}
      label={S('footer')}
    >
      {S('fine-print')}
    </SiteFooter>
  ),
  ThemeSwitch: <ThemeSwitch {...switchProps} />,
  SiteMotionToggle: <SiteMotionToggle pause={S('pause')} play={S('play')} />,
  SiteIndex: (
    <SiteIndex>
      <SiteIndexGroup label={S('group')}>
        <SiteIndexRow href="/a" title={S('title')} line={S('line')} fact={S('fact')}>
          <p>{S('preview')}</p>
        </SiteIndexRow>
      </SiteIndexGroup>
    </SiteIndex>
  ),
  SiteTimeline: (
    <SiteTimeline
      label={S('axis')}
      locale="en"
      from="2025-01"
      to="2027-01"
      lanes={[[{ label: S('span'), note: S('note'), start: '2025-03', open: true }]]}
      pins={[{ label: S('pin'), note: S('pin-note'), at: '2026-02', href: '/a' }]}
    />
  ),
  SiteDayBars: (
    <SiteDayBarsGroup>
      <SiteDayBars
        title={S('title')}
        locale="en"
        dates={['2026-03-01', '2026-03-02']}
        series={[
          { label: S('first'), values: [1, 2] },
          { label: S('second'), values: [3, 4] },
        ]}
        format={String}
        resting={S('resting')}
      />
    </SiteDayBarsGroup>
  ),
  AccentSwitch: (
    <AccentSwitch
      label={S('accent')}
      options={[
        { accent: null, label: S('default') },
        { accent: 'violet', label: S('violet') },
      ]}
    />
  ),
  'SiteCallout with title': (
    <SiteCallout tone="warn" title={S('title')}>
      {S('note')}
    </SiteCallout>
  ),
  'SiteCallout with tone label': (
    <SiteCallout tone="good" toneLabel={S('tip')}>
      {S('note')}
    </SiteCallout>
  ),
  SiteCodeBlock: (
    <SiteCodeBlock copyLabel={S('copy')} copiedLabel={S('copied')} caption={S('file')}>
      <pre>
        <code>{S('code')}</code>
      </pre>
    </SiteCodeBlock>
  ),
  SiteToc: (
    <SiteToc
      label={S('toc')}
      entries={[
        { id: 'a', label: S('entry-a'), level: 2 },
        { id: 'b', label: S('entry-b'), level: 3 },
      ]}
    />
  ),
  SitePager: pager,
  SiteArticle: (
    <SiteArticle
      title={S('title')}
      description={S('description')}
      meta={S('meta')}
      toc={[{ id: 'a', label: S('entry'), level: 2 }]}
      tocLabel={S('toc')}
      nav={<a href="/n">{S('nav-link')}</a>}
      navLabel={S('docs')}
      footer={pager}
    >
      <p>{S('body')}</p>
    </SiteArticle>
  ),
  SiteHero: (
    <SiteHero
      title={S('title')}
      description={S('description')}
      actions={[
        { href: '/start', label: S('start'), primary: true },
        { href: '/code', label: S('code') },
      ]}
      media={<p>{S('media')}</p>}
    >
      {S('install')}
    </SiteHero>
  ),
  SiteHighlight: <SiteHighlight>{S('word')}</SiteHighlight>,
  'SiteHero stacked': (
    <SiteHero
      layout="stacked"
      bleed
      titleSize="masthead"
      pill={{ href: '/news', label: S('news') }}
      title={S('title')}
      actions={[{ href: '/start', label: S('start'), primary: true }]}
      note={S('note')}
      media={<p>{S('media')}</p>}
    />
  ),
  'SiteHero centered': (
    <SiteHero layout="centered" title={S('title')} note={S('note')} media={<p>{S('media')}</p>} />
  ),
  SiteWindow: (
    <SiteWindow variant="browser" title={S('address')} toolbar={<a href="/x">{S('tool')}</a>} crop>
      <p>{S('screen')}</p>
    </SiteWindow>
  ),
  SiteTrace: (
    <SiteTrace
      reveal
      label={S('trace')}
      unit={S('unit')}
      total={10}
      spans={[
        {
          label: S('agent'),
          kind: 'agent',
          start: 0,
          duration: 10,
          children: [
            { label: S('step'), detail: S('detail'), state: 'failed', start: 2, duration: 3 },
          ],
        },
      ]}
    />
  ),
  SitePlanCard: (
    <SitePlanCard
      title={S('plan')}
      status={{ label: S('status'), tone: 'warn' }}
      steps={[
        { label: S('step'), stateLabel: S('done'), note: S('note'), state: 'done' },
        { label: S('next'), stateLabel: S('queued'), state: 'queued' },
      ]}
    />
  ),
  SiteAgentRun: (
    <SiteAgentRun
      reveal
      label={S('run')}
      roleLabels={{ user: S('you'), agent: S('agent') }}
      turns={[
        { role: 'user', text: S('ask') },
        { role: 'agent', text: S('answer') },
        {
          tool: S('tool'),
          input: S('input'),
          output: S('output'),
          state: 'ok',
          stateLabel: S('passed'),
          duration: S('took'),
        },
      ]}
    />
  ),
  SiteTranscript: (
    <SiteTranscript
      reveal
      runs={[
        {
          label: S('step'),
          command: S('command'),
          lines: [
            S('plain'),
            { location: S('where'), rule: S('rule'), caught: S('caught'), fix: S('fix') },
          ],
          exit: { code: 1, label: S('exit'), note: S('note') },
        },
      ]}
    />
  ),
  SitePicture: (
    <SitePicture
      alt={S('alt')}
      light={{ src: '/a.png', width: 1440, height: 900 }}
      dark={{ src: '/a-dark.png', width: 1440, height: 900 }}
    />
  ),
  SiteBento: (
    <SiteBento title={S('title')} description={S('description')}>
      <SiteFeature title={S('feature')} description={S('text')} span="wide">
        <p>{S('body')}</p>
      </SiteFeature>
      <SiteFeature title={S('feature-2')} span="tall" />
    </SiteBento>
  ),
  SiteBentoKinds: (
    <SiteBento title={S('title')} joined>
      <SiteFeature title={S('bleed')} description={S('text')} body="bleed">
        <img src="/p.png" alt={S('picture')} />
      </SiteFeature>
      <SiteFeature title={S('linked')} href="/a" figure={{ value: S('number') }} />
      <SiteFeature
        title={S('figure')}
        figure={{ value: S('count'), source: { href: '/s', label: S('source') } }}
      />
    </SiteBento>
  ),
  SiteFacts: (
    <SiteFacts
      facts={[
        { value: S('v1'), label: S('l1'), source: { href: '/a', label: S('s1') } },
        { value: S('v2'), label: S('l2') },
        { value: S('v3'), label: S('l3') },
      ]}
    />
  ),
  SiteComparison: (
    <SiteComparison
      title={S('title')}
      description={S('description')}
      caption={S('caption')}
      rowHeader={S('row-header')}
      yesLabel={S('yes')}
      noLabel={S('no')}
      columns={[
        { key: 'a', label: S('ours'), ours: true },
        { key: 'b', label: S('theirs') },
      ]}
      rows={[
        { label: S('trait'), values: { a: true, b: false } },
        { label: S('text-trait'), values: { a: S('value') } },
      ]}
      footnote={S('sources')}
    />
  ),
  SiteQuestionList: (
    <SiteQuestionList
      title={S('title')}
      description={S('description')}
      questions={[
        { id: 'q1', question: S('question'), answer: S('answer') },
        { question: S('question-2'), answer: [S('para-1'), S('para-2')] },
      ]}
    />
  ),
  SiteBand: (
    <SiteBand backdrop="grid" tone="inverted">
      <p>{S('body')}</p>
    </SiteBand>
  ),
  SiteSection: (
    <SiteSection id="start" title={S('title')} description={S('description')}>
      <p>{S('body')}</p>
    </SiteSection>
  ),
  SiteSplit: (
    <SiteSplit
      title={S('title')}
      text={S('text')}
      points={[S('point'), S('point-2')]}
      action={{ href: '/a', label: S('action'), primary: true }}
      media={<p>{S('picture')}</p>}
      side="start"
      bleed
    />
  ),
  SiteStory: (
    <SiteStory title={S('title')} description={S('description')}>
      <SiteStoryStep title={S('step')} text={S('step-text')}>
        <p>{S('stage')}</p>
      </SiteStoryStep>
      <SiteStoryStep title={S('step-2')} text={S('step-2-text')}>
        <p>{S('stage-2')}</p>
      </SiteStoryStep>
      <SiteStoryStep title={S('step-3')} text={S('step-3-text')}>
        <p>{S('stage-3')}</p>
      </SiteStoryStep>
    </SiteStory>
  ),
  SiteDiagram: (
    <SiteDiagram
      story={{
        id: 'sentinel',
        title: S('title'),
        height: 100,
        nodes: { a: { label: S('node'), sub: S('sub') } },
        scenes: [{ title: S('scene'), text: S('text'), at: { a: [0, 0, 100, 40] } }],
      }}
    />
  ),
  SitePhoneFrame: (
    <SitePhoneFrame>
      <p>{S('screen')}</p>
    </SitePhoneFrame>
  ),
  SiteCallToAction: (
    <SiteCallToAction
      title={S('title')}
      description={S('description')}
      actions={[{ href: '/start', label: S('start'), primary: true }]}
    />
  ),
  'mdx h2': Mdx('h2', { children: S('heading') }),
  'mdx a': Mdx('a', { href: 'https://example.com', children: S('link') }),
  'mdx table': Mdx('table', {
    children: (
      <tbody>
        <tr>
          <td>{S('cell')}</td>
        </tr>
      </tbody>
    ),
  }),
  'mdx pre': Mdx('pre', { children: <code>{S('code')}</code> }),
  'mdx Steps': Mdx('Steps', { children: Mdx('Step', { title: S('step'), children: S('text') }) }),
  'mdx Figure': Mdx('Figure', { caption: S('caption'), children: S('figure') }),
  'SiteArticle that leads somewhere': (
    <SiteArticle
      title={S('title')}
      breadcrumb={[
        { href: '/blog', label: S('crumb') },
        { href: '/blog/a', label: S('here'), current: true },
      ]}
      breadcrumbLabel={S('trail')}
      author={{ name: S('author'), href: '/about' }}
      modified={{ date: '2026-12-01', label: S('updated') }}
      action={<a href="/go">{S('action')}</a>}
      related={[{ href: '/b', title: S('other') }]}
      relatedLabel={S('next')}
    >
      <h2>{S('one')}</h2>
      <p>{S('body')}</p>
      <h2>{S('two')}</h2>
    </SiteArticle>
  ),
  'SitePostList featured': (
    <SitePostList
      layout="cards"
      featured
      label={S('posts')}
      posts={[
        {
          href: '/a',
          title: S('title'),
          image: { light: '/a.png', dark: '/a-dark.png', width: 1200, height: 630 },
        },
        { href: '/b', title: S('second'), description: S('line') },
      ]}
    />
  ),
  SiteTabs: (
    <SiteTabs label={S('tabs')} tabs={[S('one'), S('two')]}>
      <SiteTab label={S('one')}>{S('first')}</SiteTab>
      <SiteTab label={S('two')}>{S('second')}</SiteTab>
    </SiteTabs>
  ),
  SiteForm: (
    <SiteForm action="/subscribe">
      <SiteField
        label={S('email')}
        name="email"
        type="email"
        autoComplete="email"
        description={S('hint')}
        placeholder={S('placeholder')}
        required
      />
      <SiteField label={S('message')} name="message" type="textarea" autoComplete="off" />
      <SiteSubmit>{S('send')}</SiteSubmit>
    </SiteForm>
  ),
  SiteDataTable: (
    <SiteDataTable
      label={S('table')}
      columns={[
        { key: 'name', label: S('name') },
        { key: 'size', label: S('size'), kind: 'number' },
      ]}
      rows={[
        {
          name: { value: S('row'), source: { href: '/a', label: S('source') } },
          size: 71500,
        },
      ]}
    />
  ),
  SiteNav: (
    <SiteNav
      groups={[
        {
          title: S('group'),
          links: [
            { href: '/a', label: S('first'), current: true },
            { label: S('parent'), items: [{ href: '/b', label: S('child') }] },
          ],
        },
      ]}
    />
  ),
  SitePostList: (
    <SitePostList
      label={S('posts')}
      tagHref="/tags/{tag}"
      posts={[
        {
          href: '/a',
          title: S('title'),
          description: S('line'),
          date: '2026-11-20',
          meta: S('byline'),
          tags: [S('tag')],
        },
      ]}
    />
  ),
  'SitePostList cards': (
    <SitePostList
      layout="cards"
      label={S('posts')}
      posts={[
        {
          href: '/a',
          title: S('title'),
          description: S('line'),
          date: '2026-11-20',
          image: { light: '/a.png', dark: '/a-dark.png', width: 1200, height: 630 },
        },
      ]}
    />
  ),
  SiteChangelog: (
    <SiteChangelog
      foldAfter={0}
      foldLabel={S('fold')}
      releases={[
        {
          version: '3.1.0',
          date: '2026-12-01',
          href: '/tag',
          title: S('title'),
          summary: S('summary'),
          groups: [{ label: S('added'), items: [S('item')] }],
        },
      ]}
    />
  ),
  'mdx Tabs': Mdx('Tabs', {
    label: S('tabs'),
    tabs: [S('one')],
    children: Mdx('Tab', { label: S('one'), children: S('first') }),
  }),
}

const markup = (node: ReactElement): string => renderToStaticMarkup(<>{expand(node)}</>)

/** A month a part formats from a date in the page's locale (every case here is `en`): data, as `TIME` is. */
const MONTHS = new RegExp(
  `\\b(${Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(Date.UTC(2026, i, 1)),
  ).join('|')})\\b`,
  'g',
)

/** Every visible text node plus every accessible-name and announced-label attribute. */
function words(html: string): string[] {
  const host = document.createElement('div')
  host.innerHTML = html
  const out: string[] = []
  const walk = (n: Node): void => {
    // A day is formatted by Intl in the page's locale: data, not a word the part brings.
    // A stylesheet a part writes is not a word either.
    if (['TIME', 'STYLE'].includes((n as Element).tagName)) return
    if (n.nodeType === 3) out.push(n.textContent ?? '')
    for (const c of Array.from(n.childNodes)) walk(c)
  }
  walk(host)
  for (const el of Array.from(host.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      const named =
        /^(aria-label|aria-description|aria-roledescription|title|alt|placeholder|data-copied-label)$/
      if (named.test(attr.name)) out.push(attr.value)
    }
  }
  return out
}

describe('SiteChangelog: titles and folded releases', () => {
  const release = (version: string, groups: { label: string; items: string[] }[]) => ({
    version,
    date: '2026-12-01',
    title: `Title ${version}`,
    summary: `Lead ${version}`,
    groups,
  })
  const changes = [{ label: 'Added', items: ['A change'] }]
  const releases = [release('3.0.0', changes), release('2.0.0', changes), release('1.0.0', [])]
  const articles = (node: ReactElement): Element[] => {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(node)
    return Array.from(host.querySelectorAll('article'))
  }

  test('a title sits in the heading, after the version', () => {
    const [first] = articles(<SiteChangelog releases={releases} />)
    expect(first?.querySelector('h2')?.textContent).toBe('3.0.0 Title 3.0.0')
  })

  test('without foldAfter every release draws its changes open', () => {
    const drawn = articles(<SiteChangelog releases={releases} />)
    expect(drawn.filter((a) => a.querySelector('details') !== null)).toHaveLength(0)
  })

  test('from foldAfter on the changes are closed, the lead stays above them', () => {
    const [newest, older, bare] = articles(
      <SiteChangelog releases={releases} foldAfter={1} foldLabel="All changes" />,
    )
    expect(newest?.querySelector('details')).toBeNull()
    const details = older?.querySelector('details')
    expect(details?.hasAttribute('open')).toBe(false)
    expect(details?.querySelector('summary')?.textContent).toBe('All changes')
    expect(details?.textContent).toContain('A change')
    expect(details?.textContent).not.toContain('Lead 2.0.0')
    expect(older?.textContent).toContain('Lead 2.0.0')
    // Nothing to open, so no disclosure.
    expect(bare?.querySelector('details')).toBeNull()
  })
})

describe('SitePhoneFrame: flush leaves the screen to the child', () => {
  test('the default draws a screen with its own frame and bands', () => {
    const html = renderToStaticMarkup(
      <SitePhoneFrame>
        <p>{S('screen')}</p>
      </SitePhoneFrame>,
    )
    expect(html).toContain('py-6')
    expect(html).not.toContain('data-flush')
  })

  test('flush puts the child straight in the one bezel, with no inner frame or padding', () => {
    const html = renderToStaticMarkup(
      <SitePhoneFrame flush>
        <p className="rounded-[2.25rem] border">{S('screen')}</p>
      </SitePhoneFrame>,
    )
    expect(html).toContain('data-flush=""')
    expect(html).not.toContain('py-6')
    expect(html).toMatch(/p-2"[^>]*><p class="rounded-\[2\.25rem\] border">/)
  })
})

describe('SiteSubmit: the look is a variant, primary by default', () => {
  test('no variant renders the primary look, and secondary renders the secondary one', () => {
    const primary = renderToStaticMarkup(<SiteSubmit>{S('send')}</SiteSubmit>)
    const secondary = renderToStaticMarkup(<SiteSubmit variant="secondary">{S('send')}</SiteSubmit>)
    expect(primary).toContain('bg-primary')
    expect(primary).not.toContain('bg-secondary')
    expect(secondary).toContain('bg-secondary')
    expect(secondary).not.toContain('bg-primary')
    expect(secondary).toContain('type="submit"')
  })
})

describe('SiteField: the error line', () => {
  const field = (props: { error?: string; invalidMessage?: string; description?: string }) =>
    renderToStaticMarkup(<SiteField label="Name" name="name" autoComplete="name" {...props} />)

  test('error shows its text, marks the control and describes it', () => {
    const html = field({ error: 'Taken', description: 'Public', invalidMessage: 'Fill it in' })
    expect(html).toContain('Taken')
    expect(html).not.toContain('Fill it in')
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('aria-describedby="field-name-hint field-name-error"')
    expect(html).not.toContain('*:hidden')
  })

  test('invalidMessage waits for :user-invalid inside a rendered, described wrapper', () => {
    const html = field({ invalidMessage: 'Fill it in' })
    expect(html).toContain('id="field-name-error" class="peer-user-invalid:*:block *:hidden"')
    expect(html).not.toContain('aria-invalid')
  })

  test('without either, or with empty strings, there is no error element', () => {
    expect(field({})).not.toContain('field-error')
    const empty = field({ error: '', invalidMessage: '' })
    expect(empty).not.toContain('field-error')
    expect(empty).not.toContain('aria-invalid')
  })
})

describe('SiteField: length limits reach the control', () => {
  test('maxLength and minLength render on the input and on the textarea', () => {
    const input = renderToStaticMarkup(
      <SiteField label="Name" name="name" autoComplete="name" maxLength={40} minLength={2} />,
    )
    expect(input).toContain('maxLength="40"')
    expect(input).toContain('minLength="2"')
    const textarea = renderToStaticMarkup(
      <SiteField
        label="Message"
        name="message"
        type="textarea"
        autoComplete="off"
        maxLength={500}
      />,
    )
    expect(textarea).toContain('maxLength="500"')
    expect(textarea).not.toContain('minLength')
  })
})

/** Every component type a case puts in the tree, through its children. */
function used(node: ReactNode, types: Set<unknown>): Set<unknown> {
  if (Array.isArray(node)) for (const child of node) used(child, types)
  else if (isValidElement<{ children?: ReactNode }>(node)) {
    types.add(node.type)
    used(node.props.children, types)
  }
  return types
}

describe('basalt-ui/static: (a) static, no hook, no script', () => {
  test('PARTS has a case for every exported part', () => {
    const types = used(Object.values(PARTS), new Set())
    const missing = Object.entries(parts)
      .filter(([name, part]) => /^[A-Z][a-z]/.test(name) && !types.has(part))
      .map(([name]) => name)
    expect(missing).toEqual([])
  })

  for (const [name, node] of Object.entries(PARTS)) {
    test(`${name} renders as a pure function of its props`, () => {
      const html = markup(node)
      expect(html.length).toBeGreaterThan(0)
      expect(html).not.toContain('<script')
    })
  }
})

describe('basalt-ui/static: (b) no baked string', () => {
  for (const [name, node] of Object.entries(PARTS)) {
    test(`${name} shows and announces only the words it was given`, () => {
      const left = words(markup(node))
        .map((w) => w.replaceAll(/«[^»]*»/g, '').replaceAll(MONTHS, ''))
        .filter((w) => /\p{L}/u.test(w))
      expect(left).toEqual([])
    })
  }
})

describe('basalt-ui/static: site header menus', () => {
  const html = markup(PARTS['SiteHeader with menus'] as ReactElement)
  const host = document.createElement('div')
  host.innerHTML = html

  test('a menu is a popover opened by a button, hover included, with no script', () => {
    const trigger = host.querySelector('button[data-basalt-top]')
    const id = trigger?.getAttribute('popovertarget')
    expect(id).toBeTruthy()
    expect(trigger?.getAttribute('interestfor')).toBe(id)
    const panel = host.querySelector(`[id="${id}"]`)
    expect(panel?.getAttribute('popover')).toBe('auto')
    expect(panel?.getAttribute('role')).toBe('group')
    expect(panel?.getAttribute('aria-label')).toBe('«menu-item»')
    expect(html).not.toContain('<script')
  })

  test('every id on the page is unique', () => {
    const ids = [...host.querySelectorAll('[id]')].map((el) => el.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('an entry with an image is a tile with its picture; one without is a row', () => {
    const panel = host.querySelector('[data-slot="site-menu-panel"]')
    const imgs = panel?.querySelectorAll('img') ?? []
    expect(imgs).toHaveLength(1)
    expect(imgs[0]?.getAttribute('alt')).toBe('«picture»')
    expect(panel?.querySelectorAll('a')).toHaveLength(2)
  })

  test('the phone sheet repeats the menu as a closed disclosure of labelled rows', () => {
    const sheet = host.querySelector('[data-slot="site-menu"]')
    expect(sheet?.querySelector('details')?.hasAttribute('open')).toBe(false)
    const headings = [...(sheet?.querySelectorAll('[id]') ?? [])]
      .filter((el) => el.tagName !== 'UL')
      .map((el) => el.textContent)
    expect(headings).toEqual(['«menu-item»', '«section»'])
    const list = sheet?.querySelector('ul[aria-labelledby]')
    expect(
      sheet?.querySelector(`[id="${list?.getAttribute('aria-labelledby')}"]`)?.textContent,
    ).toBe('«section»')
    expect(list?.querySelectorAll('a')).toHaveLength(2)
    expect(sheet?.querySelectorAll('[popover]')).toHaveLength(0)
  })

  test('the sheet is full height only where a menu needs it', () => {
    const links = markup(
      <SiteHeader
        links={[{ href: '/a', label: S('a') }]}
        navLabel="n"
        menuLabel="m"
        skipLabel="s"
      />,
    )
    expect(links).toContain('max-h-[calc(100dvh-3.5rem)]')
    expect(html).not.toContain('max-h-[calc(100dvh-3.5rem)]')
  })
})

describe('basalt-ui/static: site header menu entry attributes', () => {
  const entry = {
    href: '/de',
    label: S('deutsch'),
    lang: 'de',
    hrefLang: 'de',
    current: true,
    'data-umami-event': 'language',
  }
  const host = document.createElement('div')
  host.innerHTML = markup(
    <SiteHeader
      links={[
        {
          label: S('menu'),
          menu: [
            { entries: [entry] },
            { entries: [{ ...entry, href: '/tile', image: { src: '/t.png' } }] },
          ],
          featured: { ...entry, href: '/featured' },
        },
      ]}
      navLabel="n"
      menuLabel="m"
      skipLabel="s"
    />,
  )

  test('rows, tiles and the featured entry carry them, and mark the current one', () => {
    const anchors = [
      ...host.querySelectorAll('a[href="/de"], a[href="/tile"], a[href="/featured"]'),
    ]
    // Each of the three in the panel and in the sheet.
    expect(anchors).toHaveLength(6)
    for (const a of anchors) {
      expect(a.getAttribute('lang')).toBe('de')
      expect(a.getAttribute('hreflang')).toBe('de')
      expect(a.getAttribute('data-umami-event')).toBe('language')
      expect(a.getAttribute('aria-current')).toBe('page')
      expect(a.className).toContain('aria-[current=page]:bg-accent')
    }
  })
})

describe('basalt-ui/static: the header action, announcement and featured entry', () => {
  const host = document.createElement('div')
  host.innerHTML = markup(
    PARTS['SiteHeader with an announcement, an action and a featured entry'] as ReactElement,
  )

  test('the announcement is above the bar, outside it, after the skip link', () => {
    expect(host.firstElementChild?.getAttribute('data-slot')).toBe('site-skip')
    expect(host.children[1]?.getAttribute('data-slot')).toBe('site-announcement')
    expect(host.querySelector('header [data-slot="site-announcement"]')).toBeNull()
  })

  test('the action is in the bar and ends the phone menu', () => {
    const [inBar, inSheet] = [...host.querySelectorAll('[data-slot="site-primary"]')]
    expect(inBar?.closest('[data-slot="site-menu"]')).toBeNull()
    expect(inSheet?.closest('[data-slot="site-menu"]')).not.toBeNull()
    expect(inSheet?.getAttribute('href')).toBe('/start')
  })

  test('a featured entry is in the panel and the sheet, and its page opens the disclosure', () => {
    expect(host.querySelectorAll('a[href="/featured"]')).toHaveLength(2)
    expect(host.querySelector('details')?.hasAttribute('open')).toBe(true)
    expect(host.querySelector('button[data-basalt-top]')?.hasAttribute('data-current')).toBe(true)
  })
})

describe('basalt-ui/static: (d) prose styles raw Markdown by element', () => {
  const css = readFileSync(join(import.meta.dir, '../css/prose.css'), 'utf8')
  for (const el of [
    'p',
    'ul',
    'ol',
    'li',
    'blockquote',
    'pre',
    'code',
    'table',
    'th',
    'td',
    'h2',
    'h3',
    'h4',
    'a',
    'img',
    'hr',
    'figure',
    'figcaption',
  ]) {
    test(`.basalt-prose styles a bare <${el}>`, () => {
      const selector = new RegExp(`\\.basalt-prose[^{]*[\\s(,]${el}[\\s),:]`)
      expect(css).toMatch(selector)
    })
  }
})

describe('SiteHero: layouts', () => {
  const host = (node: ReactElement): HTMLElement => {
    const el = document.createElement('div')
    el.innerHTML = markup(node)
    return el
  }
  const picture = <img src="/p.png" alt="p" />
  const column = (el: HTMLElement): Element => el.querySelector('h1')?.parentElement as Element
  const frame = (el: HTMLElement): Element => el.querySelector('section > div') as Element

  test('the default hero renders the markup it rendered before the layouts', () => {
    const full = (
      <SiteHero
        title="t"
        description="d"
        actions={[
          { href: '/a', label: 'a', primary: true },
          { href: '/b', label: 'b' },
        ]}
        media={<p>m</p>}
      >
        c
      </SiteHero>
    )
    expect(markup(full)).toBe(
      '<section data-slot="site-hero" class="@container"><div class="mx-auto w-full max-w-[80rem] px-4 @regular:px-6 grid grid-cols-[minmax(0,1fr)] items-center gap-10 py-12 @[64rem]:py-20 @[64rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @[64rem]:gap-16"><div class="flex min-w-0 flex-col gap-6"><h1 class="max-w-[22ch] font-head text-display font-semibold text-balance text-foreground @[64rem]:text-hero">t</h1><p class="max-w-[60ch] text-lg text-muted-foreground">d</p><div class="flex flex-wrap items-center gap-3"><a href="/a" class="focus-ring inline-flex h-10 items-center rounded-ctrl px-4 text-sm font-medium no-underline bg-brand-fill text-on-brand hover:bg-brand-fill/90">a</a><a href="/b" class="focus-ring inline-flex h-10 items-center rounded-ctrl px-4 text-sm font-medium no-underline border border-border bg-card text-foreground hover:bg-accent">b</a></div><div class="max-w-[40rem]">c</div></div><div class="min-w-0"><p>m</p></div></div></section>',
    )
    expect(markup(<SiteHero title="t" />)).toBe(
      '<section data-slot="site-hero" class="@container"><div class="mx-auto w-full max-w-[80rem] px-4 @regular:px-6 grid grid-cols-[minmax(0,1fr)] items-center gap-10 py-12 @[64rem]:py-20"><div class="flex min-w-0 flex-col gap-6"><h1 class="max-w-[22ch] font-head text-display font-semibold text-balance text-foreground @[64rem]:text-hero">t</h1></div></div></section>',
    )
  })

  test('split puts the picture in a second column', () => {
    const el = host(<SiteHero title="t" media={picture} />)
    expect(frame(el).className).toContain('@[64rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]')
  })

  test('split top-aligns the text beside the picture only when align is start', () => {
    const top = host(<SiteSplit title="t" text="d" media={picture} align="start" />)
    expect(frame(top).className).toContain('@[64rem]:items-start')
    const centred = host(<SiteSplit title="t" text="d" media={picture} />)
    expect(frame(centred).className).toContain('items-center')
    expect(frame(centred).className).not.toContain('@[64rem]:items-start')
  })

  test('stacked puts the picture under the text, start-aligned', () => {
    const el = host(<SiteHero layout="stacked" title="t" media={picture} />)
    expect(frame(el).className).toContain('flex-col')
    expect(frame(el).className).not.toContain('grid-cols')
    expect(column(el).className).not.toContain('text-center')
    expect(frame(el).lastElementChild?.querySelector('img')).not.toBeNull()
  })

  test('centered centres the text and its actions, not the picture', () => {
    const el = host(
      <SiteHero
        layout="centered"
        title="t"
        actions={[{ href: '/a', label: 'a' }]}
        media={picture}
      />,
    )
    expect(column(el).className).toContain('text-center')
    expect(column(el).querySelector('a')?.parentElement?.className).toContain('justify-center')
    expect(frame(el).lastElementChild?.className).not.toContain('text-center')
  })

  test('bleed runs the picture off the end edge, in the stacked layouts only', () => {
    const stacked = host(<SiteHero layout="stacked" bleed title="t" media={picture} />)
    expect(stacked.querySelector('section')?.className).toContain('overflow-x-clip')
    expect(frame(stacked).lastElementChild?.className).toContain('-me-')
    const split = host(<SiteHero bleed title="t" media={picture} />)
    expect(split.innerHTML).toBe(host(<SiteHero title="t" media={picture} />).innerHTML)
  })

  test('the pill sits above the title and the note beside the actions', () => {
    const el = host(
      <SiteHero
        title="t"
        pill={{ href: '/news', label: 'news' }}
        actions={[{ href: '/a', label: 'a' }]}
        note="free"
      />,
    )
    expect(column(el).firstElementChild?.getAttribute('href')).toBe('/news')
    expect(
      column(el).querySelector('a[href="/a"]')?.parentElement?.parentElement?.textContent,
    ).toBe('afree')
  })

  test('the masthead size is a choice', () => {
    const el = host(<SiteHero title="t" titleSize="masthead" />)
    expect(el.querySelector('h1')?.className).toContain('@[64rem]:text-masthead')
  })

  test('titleWidth wide gives the title a 34ch measure, narrow stays 22ch', () => {
    expect(host(<SiteHero title="t" titleWidth="wide" />).querySelector('h1')?.className).toContain(
      'max-w-[34ch]',
    )
    expect(host(<SiteHero title="t" />).querySelector('h1')?.className).toContain('max-w-[22ch]')
  })

  test('actions come before the children by default and after them with actionsAfter', () => {
    const action = [{ href: '/a', label: 'go' }]
    const before = host(
      <SiteHero title="t" actions={action}>
        <p>prompt</p>
      </SiteHero>,
    ).querySelector('section')?.innerHTML as string
    expect(before.indexOf('href="/a"')).toBeLessThan(before.indexOf('prompt'))
    const after = host(
      <SiteHero title="t" actions={action} actionsAfter>
        <p>prompt</p>
      </SiteHero>,
    ).querySelector('section')?.innerHTML as string
    expect(after.indexOf('prompt')).toBeLessThan(after.indexOf('href="/a"'))
  })
})

describe('SiteWindow', () => {
  test('draws a bar only for a title or a toolbar, and fades only on crop', () => {
    const bare = markup(
      <SiteWindow>
        <p>x</p>
      </SiteWindow>,
    )
    expect(bare).not.toContain('min-h-11')
    expect(bare).not.toContain('mask-')
    expect(bare).not.toContain('shadow')
    const full = markup(
      <SiteWindow title="Overview" crop>
        <p>x</p>
      </SiteWindow>,
    )
    expect(full).toContain('min-h-11')
    expect(full).toContain('mask-')
  })
})

describe('SiteTranscript', () => {
  const dom = (node: ReactElement): HTMLElement => {
    const host = document.createElement('div')
    host.innerHTML = markup(node)
    return host
  }
  const runs = [
    {
      label: 'First',
      command: 'lint',
      lines: [
        'scanned 1 file',
        { location: ':12', rule: 'basalt/page-root', caught: 'div', fix: 'Return Page' },
        { location: ':20', rule: 'basalt/format-home', fix: 'Use useFormat' },
      ],
      exit: { code: 1, label: 'Exit 1', note: '2 findings left' },
    },
    { command: 'lint again', lines: ['clean'], exit: { code: 0, label: 'Passed' } },
  ]

  test('a command, its lines and its exit read in order, the prompt hidden from a reader', () => {
    const host = dom(<SiteTranscript runs={runs} />)
    const prompts = host.querySelectorAll('[aria-hidden="true"]')
    expect(prompts[0]?.textContent).toBe('$ ')
    expect(host.textContent).toContain('lint again')
    const text = host.textContent ?? ''
    expect(text.indexOf('scanned 1 file')).toBeLessThan(text.indexOf(':12'))
    expect(text.indexOf(':12')).toBeLessThan(text.indexOf('Exit 1'))
    expect(text.indexOf('Exit 1')).toBeLessThan(text.indexOf('lint again'))
  })

  test('a finding shows location, rule, the caught value in a code element and the fix', () => {
    const host = dom(<SiteTranscript runs={runs} />)
    expect(host.querySelectorAll('code').length).toBe(1)
    expect(host.querySelector('code')?.textContent).toBe('div')
    for (const word of [':20', 'basalt/format-home', 'Use useFormat']) {
      expect(host.textContent).toContain(word)
    }
  })

  test('the exit code sets the tone and is exposed as data-exit', () => {
    const exits = Array.from(dom(<SiteTranscript runs={runs} />).querySelectorAll('[data-exit]'))
    expect(exits.map((e) => e.getAttribute('data-exit'))).toEqual(['1', '0'])
    expect(exits[0]?.innerHTML).toContain('text-bad')
    expect(exits[0]?.innerHTML).not.toContain('text-good')
    expect(exits[1]?.innerHTML).toContain('text-good')
  })

  test('a run without lines or an exit renders just its command', () => {
    const host = dom(<SiteTranscript runs={[{ command: 'make check' }]} />)
    expect(host.querySelectorAll('p').length).toBe(1)
    expect(host.querySelector('[data-exit]')).toBeNull()
  })

  test('wrap breaks a line at the box edge by default; scroll keeps each command and line on one row and leaves the label and exit chip out', () => {
    expect(markup(<SiteTranscript runs={runs} />)).not.toContain('whitespace-pre')
    const host = dom(<SiteTranscript runs={runs} wrap="scroll" />)
    expect(host.innerHTML).not.toContain('break-')
    const rows = Array.from(host.querySelectorAll('p'))
    const command = rows.find((p) => p.textContent === '$ lint')
    const label = rows.find((p) => p.textContent === 'First')
    expect(command?.className).toContain('overflow-x-auto whitespace-pre')
    const finding = host.querySelector('code')?.closest('div')
    expect(finding?.className).toContain('overflow-x-auto whitespace-pre')
    expect(host.querySelector('code')?.parentElement?.className).toContain('flex-nowrap')
    expect(label?.className).not.toContain('whitespace-pre')
    expect(host.querySelector('[data-exit]')?.className).not.toContain('overflow-x-auto')
  })

  test('reveal staggers every row by its index and is off by default', () => {
    const index = (node: ReactElement): string[] =>
      Array.from(dom(node).querySelectorAll('[style]'), (el) => el.getAttribute('style') ?? '')
    expect(index(<SiteTranscript runs={runs} />)).toEqual([])
    expect(markup(<SiteTranscript runs={runs} />)).not.toContain('animate-enter-item')
    const revealed = index(<SiteTranscript runs={runs} reveal />)
    expect(revealed.length).toBe(9)
    expect(revealed[0]).toContain('--i:0')
    expect(revealed.at(-1)).toContain('--i:8')
  })
})

describe('SitePicture', () => {
  const shot = (name: string) => ({
    src: `/${name}.webp`,
    width: 800,
    height: 500,
    formats: [{ type: 'image/avif', src: `/${name}.avif` }],
  })
  const host = (node: ReactElement): HTMLElement => {
    const el = document.createElement('div')
    el.innerHTML = markup(node)
    return el
  }

  test('draws one lazy image per scheme, narrow and preferred sources first', () => {
    const el = host(
      <SitePicture
        alt="Dashboard"
        light={shot('l')}
        dark={shot('d')}
        narrow={{ light: shot('ln'), dark: shot('dn') }}
      />,
    )
    const pictures = [...el.querySelectorAll('picture')]
    expect(pictures.map((node) => node.className)).toEqual([
      'block dark:hidden',
      'hidden dark:block',
    ])
    expect(
      [...pictures[0]!.children].map(
        (node) => node.getAttribute('srcset') ?? node.getAttribute('src'),
      ),
    ).toEqual(['/ln.avif', '/ln.webp', '/l.avif', '/l.webp'])
    expect(pictures[1]!.querySelector('source')?.getAttribute('media')).toBe('(max-width: 40rem)')
    const images = [...el.querySelectorAll('img')]
    expect(images.map((node) => node.getAttribute('loading'))).toEqual(['lazy', 'lazy'])
    expect(images.map((node) => node.getAttribute('alt'))).toEqual(['Dashboard', 'Dashboard'])
  })

  test('an accent map adds a pair per accent and hides the default pair while one is worn', () => {
    const el = host(
      <SitePicture
        alt="Dashboard"
        light={shot('l')}
        dark={shot('d')}
        accent={{
          violet: {
            light: shot('vl'),
            dark: shot('vd'),
            narrow: { light: shot('vln'), dark: shot('vdn') },
          },
        }}
      />,
    )
    const pictures = [...el.querySelectorAll('picture')]
    expect(pictures).toHaveLength(4)
    expect(pictures[0]!.className).toContain('[:root[data-accent=violet]_&]:hidden')
    expect(pictures[1]!.className).toContain('[:root[data-accent=violet]_&]:hidden')
    expect(pictures[2]!.className).toContain('[:root[data-accent=violet]_&]:block')
    expect(pictures[3]!.className).toContain('[:root[data-accent=violet]_&]:dark:block')
    expect(pictures[2]!.querySelector('source')?.getAttribute('media')).toBe('(max-width: 40rem)')
    expect(
      [...el.querySelectorAll('img')].every((node) => node.getAttribute('loading') === 'lazy'),
    ).toBe(true)
  })

  test('an eager picture stays lazy in the markup and is marked for the script', () => {
    const el = host(<SitePicture alt="a" light={shot('l')} dark={shot('d')} loading="eager" />)
    const images = [...el.querySelectorAll('img')]
    expect(images.map((node) => node.getAttribute('loading'))).toEqual(['lazy', 'lazy'])
    expect(images.map((node) => node.getAttribute('data-basalt-eager'))).toEqual(['', ''])
    expect(markup(<SitePicture alt="a" light={shot('l')} dark={shot('d')} />)).not.toContain(
      'data-basalt-eager',
    )
  })

  test('adds no preload link, which would fetch the hidden file', () => {
    expect(markup(<SitePicture alt="a" light={shot('l')} dark={shot('d')} />)).not.toContain(
      '<link',
    )
  })
})

const ACCENT_OPTIONS = [
  { accent: null, label: 'Default' },
  { accent: 'violet', label: 'Violet' },
  { accent: 'teal', label: 'Teal' },
] as const

describe('siteScript', () => {
  // 2300 -> 2460 (Issue 7190): the eager-picture duty, ~160 B; a built page ships it only with an eager
  // picture or a `client:only` island
  // -> 2533 (fold-part-bento): the follow duty, about 90 B; a built page ships it only with a follow grid
  // -> 2730 (Issue 9399): a code block wider than its frame becomes a named tab stop, and the skip link
  // finds a `<main>` with no id, about 195 B
  // -> 3575 (Issue 9547): the diagram duty, about 840 B; a built page ships it only with a `SiteDiagram`
  // -> 3800 (Issue 10027): the motion duty, about 220 B; a built page ships it only with a
  // `SiteMotionToggle` or a `client:only` island
  // -> 4157 (Issue 10041): the index duty, about 360 B; a built page ships it only with a `SiteIndex`
  // -> 4390 (Issue 10042): the day charts' shared cursor, about 230 B; a built page ships it only with a
  // `SiteDayBarsGroup` or a `client:only` island
  // -> 4480 (Issue 10369): the scheme duty colors the browser bar with the picked scheme, about 85 B
  // -> 4591 (Issue 10427): the index duty marks the resting row once in view, about 110 B
  // -> 4618 (Issue 10756): a modified arrow on a tab or a nav entry is left to the browser, about 27 B
  test('stays inside the 4618 B gzip budget together with themeScript', () => {
    const bytes = gzipSync(`${themeScript()};${siteScript()}`).byteLength
    expect(bytes).toBeLessThanOrEqual(4618)
  })

  test('the theme boot a page with no part ships stays inside 600 B gzip', () => {
    expect(gzipSync(themeScript({ appearance: false })).byteLength).toBeLessThanOrEqual(600)
  })

  test('a duty alone carries nothing of the others, and each runs as a script', () => {
    const marks = {
      scheme: 'data-basalt-scheme',
      accent: 'data-basalt-accent',
      copy: 'data-basalt-copy',
      tabs: 'data-basalt-tabs',
      nav: 'data-basalt-top',
      picture: 'data-basalt-eager',
      follow: 'data-basalt-follow',
      diagram: 'data-basalt-diagram',
      motion: 'data-basalt-motion',
    } as const
    for (const [part, mark] of Object.entries(marks) as [keyof typeof marks, string][]) {
      const script = siteScript({}, [part])
      expect(script).toContain(mark)
      for (const other of Object.values(marks)) {
        if (other !== mark) expect(script).not.toContain(other)
      }
      expect(() => new Function(script)).not.toThrow()
      expect(gzipSync(script).byteLength).toBeLessThan(gzipSync(siteScript()).byteLength)
    }
    expect(siteScript({}, [])).toBe('')
  })

  const html = markup(
    <>
      <ThemeSwitch {...switchProps} />
      <AccentSwitch label="Accent" options={ACCENT_OPTIONS} />
      <AccentSwitch label="This page" options={ACCENT_OPTIONS} persist={false} />
      <SiteCodeBlock copyLabel="copy" copiedLabel="Copied">
        <pre>
          <code>bun add basalt-ui</code>
        </pre>
      </SiteCodeBlock>
    </>,
  )
  const copied: string[] = []

  beforeAll(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: (text: string) => (copied.push(text), Promise.resolve()) },
    })
    new Function(siteScript())()
  })

  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.body.innerHTML = html
  })

  // The DOM is shared with every later test file in this process: leave it as it was found.
  afterEach(() => {
    document.body.innerHTML = ''
  })

  afterAll(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(
      'about:blank',
    )
  })

  const click = (selector: string): void => {
    document
      .querySelector<HTMLElement>(selector)
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  }

  for (const scheme of ['light', 'dark', 'auto'] as const) {
    test(`a ${scheme} click leaves the page as setScheme('${scheme}') does`, () => {
      click(`[data-basalt-scheme="${scheme}"]`)
      const viaScript = [
        document.documentElement.getAttribute('data-theme'),
        localStorage.getItem(SCHEME_KEY),
      ]
      localStorage.clear()
      document.documentElement.removeAttribute('data-theme')
      setScheme(scheme)
      expect(viaScript).toEqual([
        document.documentElement.getAttribute('data-theme'),
        localStorage.getItem(SCHEME_KEY),
      ])
      const pressed = document
        .querySelector(`[data-basalt-scheme="${scheme}"]`)
        ?.getAttribute('aria-pressed')
      expect(pressed).toBe('true')
    })
  }

  test('with scheme options, a click writes what themeScript reads back on the next load', () => {
    // happy-dom drops path-scoped cookies on about:blank
    ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(
      'http://localhost/',
    )
    const options = { key: 'site:scheme', cookie: 'site-scheme' }
    new Function(siteScript(options))()
    click('[data-basalt-scheme="dark"]')
    expect(localStorage.getItem('site:scheme')).toBe('dark')
    expect(document.cookie).toContain('site-scheme=dark')
    document.documentElement.removeAttribute('data-theme')
    new Function(themeScript(options))()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  test('the browser bar follows a click and a reload with a stored pick, and auto restores the pair', () => {
    const before = document.head.innerHTML
    document.head.innerHTML =
      '<meta name="theme-color" media="(prefers-color-scheme: light)" content="white">' +
      '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="black">'
    const bar = (): (string | null)[] =>
      [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) =>
        meta.getAttribute('content'),
      )
    try {
      click('[data-basalt-scheme="dark"]')
      expect(bar()).toEqual(['black', 'black'])
      click('[data-basalt-scheme="auto"]')
      expect(bar()).toEqual(['white', 'black'])
      // the next load: the boot script stamped the pick, the script reads it from the page
      document.documentElement.setAttribute('data-theme', 'dark')
      new Function(siteScript({}, ['scheme']))()
      expect(bar()).toEqual(['black', 'black'])
      document.head.innerHTML = ''
      click('[data-basalt-scheme="light"]')
      expect(document.head.innerHTML).toBe('')
    } finally {
      document.head.innerHTML = before
    }
  })

  const accentClick = (accent: string, group = 0): void => {
    const buttons = document.querySelectorAll<HTMLElement>(`[data-basalt-accent="${accent}"]`)
    buttons[group]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  }
  const accentState = (): unknown[] => [
    document.documentElement.getAttribute('data-accent'),
    localStorage.getItem(APPEARANCE_KEY),
  ]

  for (const accent of ['violet', 'teal', 'default'] as const) {
    for (const stored of [undefined, { density: 'normal', frame: 'flush' }] as const) {
      test(`an ${accent} click leaves the page as setAppearance does, with ${stored ? 'other keys stored' : 'nothing stored'}`, () => {
        const reset = (): void => {
          localStorage.clear()
          document.documentElement.removeAttribute('data-accent')
          if (stored) localStorage.setItem(APPEARANCE_KEY, JSON.stringify(stored))
          document.documentElement.removeAttribute('data-density')
          document.documentElement.removeAttribute('data-frame')
        }
        reset()
        if (accent === 'default') {
          // from a picked accent back to the default: the key is removed, and the object with it when empty
          accentClick('teal')
        }
        accentClick(accent)
        const viaScript = accentState()
        reset()
        if (accent === 'default') setAppearance({ accent: 'teal' })
        setAppearance({ accent: accent === 'default' ? null : accent })
        expect(viaScript).toEqual(accentState())
        const pressed = [...document.querySelectorAll('[data-basalt-accent]')]
          .filter((node) => node.getAttribute('aria-pressed') === 'true')
          .map((node) => node.getAttribute('data-basalt-accent'))
        expect(pressed).toEqual([accent, accent])
        setAppearance({ density: null, frame: null, accent: null })
      })
    }
  }

  test('a click over an unreadable stored value replaces it, as setAppearance does', () => {
    const reset = (): void => {
      localStorage.setItem(APPEARANCE_KEY, '{not json')
      document.documentElement.removeAttribute('data-accent')
    }
    reset()
    accentClick('violet')
    const viaScript = accentState()
    reset()
    setAppearance({ accent: 'violet' })
    expect(viaScript).toEqual(accentState())
    setAppearance({ accent: null })
  })

  test('a click over a stored array replaces it, as setAppearance does', () => {
    const reset = (): void => {
      localStorage.setItem(APPEARANCE_KEY, '[]')
      document.documentElement.removeAttribute('data-accent')
    }
    reset()
    accentClick('violet')
    const viaScript = accentState()
    reset()
    setAppearance({ accent: 'violet' })
    expect(viaScript).toEqual(accentState())
    setAppearance({ accent: null })
  })

  test('a switch with persist={false} applies the accent and stores nothing', () => {
    localStorage.clear()
    accentClick('violet', 1)
    expect(accentState()).toEqual(['violet', null])
    document.documentElement.removeAttribute('data-accent')
  })

  test('a copy click copies the block and announces the given word', async () => {
    click('[data-basalt-copy]')
    await Promise.resolve()
    await Promise.resolve()
    expect(copied.at(-1)).toContain('bun add basalt-ui')
    expect(document.querySelector('[data-basalt-copy]')?.hasAttribute('data-copied')).toBe(true)
    expect(document.querySelector('[data-basalt-copy-status]')?.textContent).toBe('Copied')
  })

  test('a labelled action copies the block and swaps its own text', async () => {
    document.body.innerHTML = markup(
      <SiteCodeBlock copyLabel="icon" copiedLabel="Copied" action="Copy the prompt">
        <pre>Set up basalt-ui</pre>
      </SiteCodeBlock>,
    )
    expect(document.body.querySelectorAll('[data-basalt-copy]')).toHaveLength(1)
    expect(document.querySelector('[data-basalt-copy]')?.getAttribute('aria-label')).toBeNull()
    expect(document.querySelector('[data-basalt-copy]')?.textContent).toContain('Copy the prompt')
    click('[data-basalt-copy]')
    await Promise.resolve()
    await Promise.resolve()
    expect(copied.at(-1)).toContain('Set up basalt-ui')
    expect(document.querySelector('[data-basalt-copy]')?.hasAttribute('data-copied')).toBe(true)
    expect(document.querySelector('[data-basalt-copy-status]')?.textContent).toBe('Copied')
  })

  for (const works of [true, false]) {
    test(`with no navigator.clipboard (plain http), a copy that ${works ? 'works' : 'fails'} ${works ? 'is' : 'is not'} announced`, () => {
      const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
      const exec = Object.getOwnPropertyDescriptor(document, 'execCommand')
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
      const written: string[] = []
      Object.defineProperty(document, 'execCommand', {
        configurable: true,
        value: (command: string): boolean => {
          const area = document.querySelector('textarea')
          if (command === 'copy' && works && area !== null) written.push(area.value)
          return works
        },
      })
      try {
        const button = document.querySelector<HTMLElement>('[data-basalt-copy]')
        button?.focus()
        click('[data-basalt-copy]')
        if (works) expect(written.at(-1)).toContain('bun add basalt-ui')
        expect(button?.hasAttribute('data-copied')).toBe(works)
        expect(document.querySelector('textarea')).toBeNull()
        expect(document.activeElement).toBe(button)
      } finally {
        if (clipboard !== undefined) Object.defineProperty(navigator, 'clipboard', clipboard)
        if (exec === undefined) Reflect.deleteProperty(document, 'execCommand')
        else Object.defineProperty(document, 'execCommand', exec)
      }
    })
  }
})

describe('SiteHeader: where the items come inline', () => {
  const classes = (inlineFrom?: '64rem'): string => {
    const host = document.createElement('div')
    host.innerHTML = markup(
      <SiteHeader
        links={[{ href: '/a', label: S('a') }]}
        navLabel="n"
        menuLabel="m"
        skipLabel="Skip"
        actions={<span>{S('action')}</span>}
        {...(inlineFrom && { inlineFrom })}
      />,
    )
    const bar = host.querySelector('[data-slot="site-header"] > div')
    return Array.from(bar?.querySelectorAll('nav, button, div') ?? [], (el) => el.className).join(
      ' ',
    )
  }

  test('the bar, its actions and its menu button switch at one width', () => {
    expect(classes()).toContain('@wide:block')
    expect(classes()).toContain('@wide:flex')
    expect(classes()).toContain('@wide:hidden')
    expect(classes('64rem')).not.toContain('@wide:')
    expect(classes('64rem')).toContain('@min-[64rem]:block')
    expect(classes('64rem')).toContain('@min-[64rem]:flex')
    expect(classes('64rem')).toContain('@min-[64rem]:hidden')
  })
})

describe('SiteBand: a container for its blocks', () => {
  test('the band is a container, so a @narrow: or @wide: child switches at the band width', () => {
    const host = document.createElement('div')
    host.innerHTML = markup(
      <SiteBand>
        <div className="flex flex-col @wide:flex-row">{S('body')}</div>
      </SiteBand>,
    )
    const band = host.querySelector('[data-slot="site-band"]')
    expect(band?.className.split(' ')).toContain('@container')
    expect(band?.firstElementChild?.className.split(' ')).toContain('@wide:flex-row')
  })
})

describe('SiteQuestionList: the questions are data', () => {
  test('one native details per question, its answer as paragraphs, no script', () => {
    const host = document.createElement('div')
    host.innerHTML = markup(
      <SiteQuestionList
        questions={[
          { id: 'free', question: 'Q1', answer: 'A1' },
          { question: 'Q2', answer: ['A2a', 'A2b'] },
        ]}
      />,
    )
    const items = Array.from(host.querySelectorAll('details'))
    expect(items.map((d) => d.querySelector('summary')?.textContent)).toEqual(['Q1', 'Q2'])
    expect(items[0]?.id).toBe('free')
    expect(Array.from(items[1]?.querySelectorAll('p') ?? []).map((p) => p.textContent)).toEqual([
      'A2a',
      'A2b',
    ])
  })
})

describe('SiteComparison: a mark announces its word', () => {
  test('true and false cells carry the yes and no labels, a missing key is empty', () => {
    const host = document.createElement('div')
    host.innerHTML = markup(
      <SiteComparison
        caption="c"
        rowHeader="r"
        yesLabel="Y"
        noLabel="N"
        columns={[
          { key: 'a', label: 'A' },
          { key: 'b', label: 'B' },
          { key: 'c', label: 'C' },
        ]}
        rows={[{ label: 'row', values: { a: true, b: false } }]}
      />,
    )
    const cells = Array.from(host.querySelectorAll('tbody td')).map((td) => td.textContent)
    expect(cells).toEqual(['Y', 'N', ''])
    expect(host.querySelectorAll('tbody th[scope=row]').length).toBe(1)
  })
})

describe('SiteComparison: the scrolling table is a named, focusable region', () => {
  test('a phone-width table scrolls sideways, so the keyboard reaches it', () => {
    const host = document.createElement('div')
    host.innerHTML = markup(
      <SiteComparison
        caption="Profiles compared"
        rowHeader="r"
        yesLabel="Y"
        noLabel="N"
        columns={[{ key: 'a', label: 'A' }]}
        rows={[{ label: 'row', values: { a: true } }]}
      />,
    )
    const region = host.querySelector('section[aria-label="Profiles compared"]')
    expect(region).not.toBeNull()
    expect(region?.getAttribute('tabindex')).toBe('0')
  })
})

describe('SiteArticle: a wide block and the current section', () => {
  const toc = [{ id: 'a', label: S('a'), level: 2 }]
  const article = (props: Partial<Parameters<typeof SiteArticle>[0]>): string =>
    renderToStaticMarkup(
      <SiteArticle title={S('title')} {...props}>
        <div data-wide />
      </SiteArticle>,
    )

  test('a data-wide block leaves the measure only where no TOC rail takes the room', () => {
    expect(article({})).toContain('data-wide:w-[min(60rem,100cqi-3rem)]')
    expect(article({ nav: S('nav'), navLabel: S('docs') })).toContain(
      'data-wide:w-[calc(100%+17rem)]',
    )
    expect(article({ nav: S('nav'), navLabel: S('docs') })).toContain(
      '@[64rem]:**:data-wide:w-[min(60rem,100cqi-3rem)]',
    )
    expect(article({ nav: S('nav'), navLabel: S('docs') })).toContain(
      '@[64rem]:**:data-wide:ms-[calc((100%-min(60rem,100cqi-3rem))/2)]',
    )
    expect(article({ toc, tocLabel: S('on') })).not.toContain('data-wide:')
  })

  test('the TOC marks the current section by CSS alone', () => {
    const html = article({ toc, tocLabel: S('on') })
    expect(html).toContain('class="site-toc"')
    expect(html).toContain('.site-toc a:target-current')
    // The pseudo matches only inside a list that is a scroll-target group.
    const sheet = readFileSync(join(import.meta.dir, '../css/static.css'), 'utf8')
    expect(sheet).toMatch(/@utility site-toc \{[^}]*scroll-target-group: auto;/)
    expect(html).not.toContain('<script')
  })
})

describe('SiteArticle: each list is in the HTML once', () => {
  test('one landmark, one link per entry and no class on an entry', () => {
    const host = document.createElement('div')
    host.innerHTML = markup(
      <SiteArticle
        title="t"
        toc={[
          { id: 'a', label: 'A', level: 2 },
          { id: 'b', label: 'B', level: 3 },
        ]}
        tocLabel="On this page"
        nav={<SiteNav groups={[{ links: [{ href: '/n', label: 'N', current: true }] }]} />}
        navLabel="Guides"
      >
        <p>body</p>
      </SiteArticle>,
    )
    expect(Array.from(host.querySelectorAll('nav'), (n) => n.getAttribute('aria-label'))).toEqual([
      'Guides',
      'On this page',
    ])
    expect(Array.from(host.querySelectorAll('a'), (a) => a.getAttribute('href'))).toEqual([
      '/n',
      '#a',
      '#b',
    ])
    expect(host.querySelectorAll('a[class], li[class]').length).toBe(0)
    expect(host.querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe('/n')
    expect(host.querySelector('a[data-sub]')?.getAttribute('href')).toBe('#b')
  })
})

describe('SiteArticle: a way here, a byline, an action and further reading', () => {
  const dom = (node: ReactElement): HTMLElement => {
    const host = document.createElement('div')
    host.innerHTML = markup(node)
    return host
  }
  const cta = <a href="/go">go</a>
  /** The element Astro's React renderer hands a part for a slot: static HTML as `value`. */
  function Slotted({ value }: { value: string }): ReactElement {
    return <div dangerouslySetInnerHTML={{ __html: value }} />
  }
  const order = (host: HTMLElement): string[] =>
    Array.from(host.querySelectorAll('h2, a[href="/go"]'), (node) => node.textContent ?? '')

  test('the breadcrumb is a named landmark and marks this page', () => {
    const host = dom(
      <SiteArticle
        title="t"
        breadcrumbLabel="Breadcrumb"
        breadcrumb={[
          { href: '/blog', label: 'Blog' },
          { href: '/blog/a', label: 'A', current: true },
        ]}
      >
        <p>body</p>
      </SiteArticle>,
    )
    const nav = host.querySelector('nav')
    expect(nav?.getAttribute('aria-label')).toBe('Breadcrumb')
    expect(Array.from(nav?.querySelectorAll('li a') ?? [], (a) => a.getAttribute('href'))).toEqual([
      '/blog',
      '/blog/a',
    ])
    expect(nav?.querySelector('[aria-current="page"]')?.textContent).toBe('A')
  })

  test('the author links to their page and the modified day reads in the locale', () => {
    const host = dom(
      <SiteArticle
        title="t"
        author={{ name: 'Ada', href: '/about' }}
        modified={{ date: '2026-12-01', label: 'Updated' }}
        locale="de"
        meta="4 min"
      >
        <p>body</p>
      </SiteArticle>,
    )
    expect(host.querySelector('a[rel="author"]')?.getAttribute('href')).toBe('/about')
    expect(host.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-01')
    expect(host.querySelector('time')?.textContent).toBe('01.12.2026')
    expect(host.querySelector('header')?.textContent).toContain('4 min')
  })

  test('the action is drawn before the second heading and again under the body', () => {
    const host = dom(
      <SiteArticle title="t" action={cta}>
        <p>answer</p>
        <h2>one</h2>
        <h2>two</h2>
        <h2>three</h2>
      </SiteArticle>,
    )
    expect(order(host)).toEqual(['one', 'go', 'two', 'three', 'go'])
  })

  test("a slot's HTML is cut at its second unwrapped heading", () => {
    const html =
      '<!-- <h2> --><script>"<h2>"</script><div data-x="a>b"><h2>in a box</h2><br><svg><path /></svg></div><h2>one</h2><p>x</p><h2 id="b">two</h2>'
    const host = dom(
      <SiteArticle title="t" action={cta}>
        <Slotted value={html} />
      </SiteArticle>,
    )
    expect(order(host)).toEqual(['in a box', 'one', 'go', 'two', 'go'])
    expect(host.querySelectorAll('[data-slot="prose"]').length).toBe(2)
  })

  test('a body with one section gets the action once, at the end', () => {
    for (const body of [<h2 key="h">one</h2>, <Slotted key="s" value="<h2>one</h2><p>x</p>" />]) {
      const host = dom(
        <SiteArticle title="t" action={cta}>
          {body}
        </SiteArticle>,
      )
      expect(order(host)).toEqual(['one', 'go'])
    }
  })

  // The cut reads how Astro hands a slot to React; an `@astrojs/react` that changes it fails here.
  test("Astro's React renderer hands the part a slot it can cut", async () => {
    const { html } = await renderer.renderToStaticMarkup.call(
      undefined,
      SiteArticle,
      { title: 't' },
      { default: '<h2>one</h2><p>x</p><h2>two</h2>', action: '<a href="/go">go</a>' },
      { displayName: 'SiteArticle', astroStaticSlot: true },
    )
    const host = document.createElement('div')
    host.innerHTML = html
    expect(order(host)).toEqual(['one', 'go', 'two', 'go'])
  })

  test('related posts follow the body under their heading, before the footer', () => {
    const host = dom(
      <SiteArticle
        title="t"
        related={[{ href: '/b', title: 'Other' }]}
        relatedLabel="Read next"
        footer={<span>foot</span>}
      >
        <p>body</p>
      </SiteArticle>,
    )
    const related = host.querySelector('[data-slot="article-related"]')
    expect(related?.querySelector('h2')?.textContent).toBe('Read next')
    expect(related?.querySelector('h3 a')?.getAttribute('href')).toBe('/b')
    expect(related?.nextElementSibling?.textContent).toBe('foot')
  })

  test('a search index leaves the navigation, the action and the related list out', () => {
    const host = dom(
      <SiteArticle
        title="t"
        breadcrumbLabel="Breadcrumb"
        breadcrumb={[
          { href: '/blog', label: 'Blog' },
          { href: '/blog/a', label: 'A', current: true },
        ]}
        toc={[{ id: 'a', label: 'Entry', level: 2 }]}
        tocLabel="On this page"
        action={cta}
        related={[{ href: '/b', title: 'Other' }]}
        relatedLabel="Read next"
      >
        <h2>one</h2>
        <h2>two</h2>
      </SiteArticle>,
    )
    for (const selector of [
      'nav[aria-label="Breadcrumb"]',
      'nav[aria-label="On this page"]',
      '[data-slot="article-action"]',
      '[data-slot="article-related"]',
    ]) {
      const nodes = host.querySelectorAll(selector)
      expect(nodes.length).toBeGreaterThan(0)
      for (const node of nodes) expect(node.hasAttribute('data-pagefind-ignore')).toBe(true)
    }
  })

  test('an article without them draws none of them', () => {
    const host = dom(
      <SiteArticle title="t" meta="m">
        <h2>one</h2>
        <h2>two</h2>
      </SiteArticle>,
    )
    expect(host.querySelectorAll('[data-slot="prose"]').length).toBe(1)
    expect(host.querySelector('[data-slot^="article-"]:not([data-slot="article-layout"])')).toBe(
      null,
    )
    expect(host.querySelector('header')?.innerHTML).toMatch(/<\/h1><div class="[^"]*">m<\/div>$/)
  })
})

describe('SitePostList: a featured entry and text cards', () => {
  const image = { light: '/a.png', dark: '/a-dark.png', width: 1200, height: 630 }
  const dom = (featured?: boolean): HTMLElement => {
    const host = document.createElement('div')
    host.innerHTML = markup(
      <SitePostList
        layout="cards"
        {...(featured !== undefined && { featured })}
        label="Posts"
        posts={[
          { href: '/a', title: 'A', image },
          { href: '/b', title: 'B', image },
          { href: '/c', title: 'C' },
        ]}
      />,
    )
    return host
  }

  test('featured draws the first tile alone across the grid', () => {
    const tiles = Array.from(dom(true).querySelectorAll('li'))
    expect(tiles.map((li) => li.hasAttribute('data-featured'))).toEqual([true, false, false])
    expect(tiles[0]?.className).toContain('col-span-full')
    expect(dom().querySelector('[data-featured]')).toBe(null)
  })

  test('an entry without a picture is words only, centred in its tile', () => {
    const tile = dom().querySelectorAll('li')[2]
    expect(tile?.querySelector('img')).toBe(null)
    expect(tile?.children.length).toBe(1)
    expect(tile?.firstElementChild?.className).toContain('justify-center')
  })
})

describe('siteMdxComponents: headings', () => {
  // As Astro's MDX calls the part: the id, and no class.
  test('the GFM footnotes label stays hidden and carries no anchor', () => {
    const html = markup(Mdx('h2', { id: 'footnote-label', children: 'Footnotes' }))
    expect(html).toContain('<h2 id="footnote-label" class="sr-only">Footnotes</h2>')
  })
  test('a class a heading is given is kept', () => {
    expect(markup(Mdx('h2', { id: 'footnote-label', className: 'own' }))).toContain(
      'class="sr-only own"',
    )
    expect(markup(Mdx('h3', { className: 'own', children: 'A' }))).toContain('class="own"')
  })
})

describe('siteMdxComponents: Figure', () => {
  test('wide leaves the measure, text stays in it', () => {
    expect(markup(Mdx('Figure', { caption: 'c', width: 'wide' }))).toContain(
      '<figure data-wide="">',
    )
    expect(markup(Mdx('Figure', { caption: 'c', width: 'text' }))).toContain('<figure>')
    expect(markup(Mdx('Figure', { caption: 'c' }))).toContain('<figure>')
  })
})

describe('SiteBento and SiteFeature: the kinds of tile', () => {
  const dom = (node: ReactElement): HTMLElement => {
    const host = document.createElement('div')
    host.innerHTML = markup(node)
    return host
  }
  const tile = (props: Partial<Parameters<typeof SiteFeature>[0]>): HTMLElement =>
    dom(<SiteFeature title="t" {...props} />)

  test('the default tile renders as it did: text, then the body in an inset well', () => {
    expect(
      markup(
        <SiteFeature title="t" description="d" span="wide">
          <p>x</p>
        </SiteFeature>,
      ),
    ).toBe(
      '<article data-slot="site-feature" data-span="wide" class="flex min-w-0 flex-col gap-4 rounded-card bg-card-face p-4 shadow-card @[40rem]:p-5 @[40rem]:col-span-2"><div class="flex flex-col gap-1.5"><h3 class="font-head text-lg font-semibold text-foreground">t</h3><p class="text-muted-foreground">d</p></div><div class="flex min-w-0 flex-1 flex-col justify-center rounded-inset bg-inset p-3 @[40rem]:p-4"><p>x</p></div></article>',
    )
  })

  test('a bleed tile draws the picture first, unpadded, and clips at its edges', () => {
    const article = tile({ body: 'bleed', children: <img src="/p.png" alt="p" /> }).querySelector(
      'article',
    )
    expect(article?.className).toContain('overflow-clip')
    expect(article?.className.split(' ')).toContain('p-0')
    expect(article?.className.split(' ')).not.toContain('p-4')
    expect(article?.firstElementChild?.querySelector('img')).not.toBeNull()
    expect(article?.lastElementChild?.querySelector('h3')?.textContent).toBe('t')
  })

  test('a tile with href has exactly one link, with and without a sourced figure', () => {
    const source = { href: '/s', label: 'measured' }
    for (const host of [
      tile({ href: '/a' }),
      tile({ href: '/a', body: 'bleed', children: <img src="/p.png" alt="p" /> }),
      tile({ href: '/a', figure: { value: '42', source } }),
    ]) {
      expect(host.querySelectorAll('a').length).toBe(1)
      expect(host.querySelector('a')?.getAttribute('href')).toBe('/a')
      expect(host.querySelector('article')?.className.split(' ')).toContain('relative')
    }
    expect(tile({ href: '/a', figure: { value: '42', source } }).textContent).toContain('measured')
  })

  test('a figure tile prints the number and links its source', () => {
    const host = tile({ figure: { value: '42', source: { href: '/s', label: 'measured' } } })
    expect(host.textContent).toContain('42')
    expect(host.querySelector('a')?.getAttribute('href')).toBe('/s')
  })

  test('joined puts the tiles in one frame, and the open grid keeps its gap', () => {
    const grid = (joined: boolean): string[] =>
      (
        dom(
          <SiteBento joined={joined}>
            <SiteFeature title="t" />
          </SiteBento>,
        ).querySelector('article')?.parentElement?.className ?? ''
      ).split(' ')
    expect(grid(true)).toContain('gap-px')
    expect(grid(true)).toContain('*:outline-border')
    expect(grid(true)).not.toContain('gap-4')
    expect(grid(false)).toContain('gap-4')
    expect(grid(false)).not.toContain('gap-px')
  })

  test('SiteFacts is two columns, a row from 40rem, and a fact without a source has no link', () => {
    const host = dom(
      <SiteFacts
        facts={[
          { value: '1', label: 'a', source: { href: '/a', label: 'src' } },
          { value: '2', label: 'b' },
          { value: '3', label: 'c' },
        ]}
      />,
    )
    expect(host.querySelector('dl')?.className).toContain('grid-cols-2')
    expect(host.querySelector('dl')?.className).toContain('@[40rem]:grid-flow-col')
    expect(host.querySelectorAll('dt').length).toBe(3)
    expect(Array.from(host.querySelectorAll('a'), (a) => a.getAttribute('href'))).toEqual(['/a'])
  })

  test('SiteFacts colors the value of a fact with a series, and nothing else', () => {
    const app = groupTokens('app', { rooms: { light: '#2871c7', dark: '#5190f7' } })
    const host = dom(
      <SiteFacts
        facts={[
          { value: '1', label: 'a', series: app.rooms, source: { href: '/a', label: 'src' } },
          { value: '2', label: 'b' },
        ]}
      />,
    )
    const colored = [...host.querySelectorAll('[style]')]
    expect(colored.map((el) => [el.textContent, el.getAttribute('style')])).toEqual([
      ['1', 'color:var(--basalt-ink-figure, var(--basalt-app-rooms-ink))'],
    ])
  })

  test('SiteFacts sets a name below the title size and a figure at it', () => {
    const valueClass = (value: string) =>
      dom(<SiteFacts facts={[{ value, label: 'a' }]} />).querySelector('dd.order-1')?.className ??
      ''
    expect(valueClass('MIT')).toContain('text-title')
    expect(valueClass('Meridian Ledger Pro')).toContain('text-lg')
    expect(valueClass('Meridian Ledger Pro')).not.toContain('text-title')
    expect(valueClass('12,345,678,901')).toContain('text-title')
  })
})

describe('basalt-ui/static: the options a site sets', () => {
  const dom = (node: ReactElement): HTMLElement => {
    const host = document.createElement('div')
    host.innerHTML = markup(node)
    return host
  }

  test('SiteFacts valueSize="large" grows the figures of a dense row, and no name or default row', () => {
    const facts = [
      { value: '1,204', label: 'a' },
      { value: 'Meridian Ledger Pro', label: 'b' },
    ]
    const sizes = (node: ReactElement) =>
      Array.from(dom(node).querySelectorAll('dd.order-1'), (dd) => dd.className)
    const [figure, name] = sizes(<SiteFacts facts={facts} density="dense" valueSize="large" />)
    expect(figure).toContain('text-figure')
    expect(figure).toContain('font-sans')
    expect(name).toContain('text-lg')
    expect(name).not.toContain('text-figure')
    expect(sizes(<SiteFacts facts={facts} density="dense" />)[0]).toContain('text-lg')
    expect(sizes(<SiteFacts facts={facts} valueSize="large" />)[0]).toContain('text-title')
  })

  test('SiteIndex marks its resting row only when asked', () => {
    expect(dom(<SiteIndex>a</SiteIndex>).querySelector('[data-basalt-index-rest]')).toBeNull()
    expect(
      dom(<SiteIndex markResting>a</SiteIndex>).querySelector('[data-basalt-index-rest]'),
    ).not.toBeNull()
  })

  test('a SiteIndexRow takes a heading level, data-* keys and a media slot', () => {
    const host = dom(
      <SiteIndexRow
        href="/a"
        title="A"
        headingLevel={4}
        data-project="a"
        media={<img src="/a.png" alt="" />}
      />,
    )
    expect(host.querySelector('h4 > a')?.getAttribute('href')).toBe('/a')
    expect(host.querySelector('li')?.getAttribute('data-project')).toBe('a')
    expect(
      host.querySelector('[data-slot=site-index-preview] > [data-slot=site-index-media] img'),
    ).not.toBeNull()
    const plain = dom(<SiteIndexRow href="/a" title="A" />)
    expect(plain.querySelector('h3, h4, h5')).toBeNull()
    expect(plain.querySelector('[data-slot=site-index-preview]')).toBeNull()
  })
})

describe('basalt-ui/static: data-* attributes reach the element that acts', () => {
  const dom = (node: ReactElement): HTMLElement => {
    const host = document.createElement('div')
    host.innerHTML = markup(node)
    return host
  }
  test('a footer link and a header link pass their data-* keys to the anchor, and no other key', () => {
    const extra = { href: '/docs', label: 'Docs', external: true, 'data-umami-event': 'docs_open' }
    const footer = dom(<SiteFooter groups={[{ title: 'Docs', links: [extra] }]} />)
    const anchor = footer.querySelector('a')
    expect(anchor?.getAttribute('data-umami-event')).toBe('docs_open')
    expect(anchor?.hasAttribute('label')).toBe(false)
    expect(anchor?.hasAttribute('external')).toBe(false)
    const header = dom(
      <SiteHeader
        links={[
          {
            href: '/docs',
            label: 'Docs',
            'data-umami-event': 'docs_open',
            'data-umami-event-section': 'header',
          },
        ]}
        navLabel="Main"
        menuLabel="Menu"
        skipLabel="Skip"
      />,
    )
    const links = Array.from(header.querySelectorAll('a[href="/docs"]'))
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) {
      expect(link.getAttribute('data-umami-event')).toBe('docs_open')
      expect(link.getAttribute('data-umami-event-section')).toBe('header')
      expect(link.hasAttribute('current')).toBe(false)
    }
  })

  test('the primary action, passed as primary, carries its data-* keys', () => {
    const host = dom(
      <SiteHeader
        links={[]}
        navLabel="Main"
        menuLabel="Menu"
        skipLabel="Skip"
        primary={{ href: '/start', label: 'Start', 'data-umami-event': 'open_start' }}
      />,
    )
    expect(host.querySelector('a[href="/start"]')?.getAttribute('data-umami-event')).toBe(
      'open_start',
    )
  })

  test('the copy button of a SiteCodeBlock carries its data-* keys, with and without an action', () => {
    const icon = dom(
      <SiteCodeBlock copyLabel="Copy code" copiedLabel="Copied" data-umami-event="copy_install">
        <pre>bun add basalt-ui</pre>
      </SiteCodeBlock>,
    )
    expect(icon.querySelector('button[data-basalt-copy]')?.getAttribute('data-umami-event')).toBe(
      'copy_install',
    )
    const action = dom(
      <SiteCodeBlock
        copyLabel="Copy"
        copiedLabel="Copied"
        action="Copy the prompt"
        data-umami-event="copy_install"
      >
        <pre>Set up basalt-ui here</pre>
      </SiteCodeBlock>,
    )
    expect(action.querySelector('button[data-basalt-copy]')?.getAttribute('data-umami-event')).toBe(
      'copy_install',
    )
  })
})
