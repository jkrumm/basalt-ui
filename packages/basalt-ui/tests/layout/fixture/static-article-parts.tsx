import type { ComponentType, ReactElement, ReactNode } from 'react'
import { SiteArticle, SitePostList, siteMdxComponents } from '../../../src/static'

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAMLCwgAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw=='
const image = { light: PIXEL, dark: PIXEL, width: 1200, height: 630 }
const parts = siteMdxComponents({ copyLabel: 'Copy code', copiedLabel: 'Copied' })
const Figure = parts['Figure'] as unknown as ComponentType<{
  caption: string
  width: 'wide'
  children: ReactNode
}>
const Lead = parts['Lead'] as unknown as ComponentType<{ children: ReactNode }>
const Pull = parts['Pull'] as unknown as ComponentType<{ cite: string; children: ReactNode }>

/** One article that uses every part of the way on, and the index that leads to it. */
export function Parts(): ReactElement {
  return (
    <main>
      <SiteArticle
        title="What a static page costs"
        description="One number per interactive part."
        breadcrumb={[
          { href: '/articles', label: 'Articles' },
          { href: '/articles/cost', label: 'Cost', current: true },
        ]}
        breadcrumbLabel="Breadcrumb"
        author={{ name: 'Ada', href: '/about' }}
        modified={{ date: '2026-12-01', label: 'Updated' }}
        meta="4 min read"
        action={<a href="/start">Try it on your page</a>}
        related={[{ href: '/articles/islands', title: 'Islands', date: '2026-11-20' }]}
        relatedLabel="Read next"
      >
        <Lead>A static page ships no script until a part on it has to open.</Lead>
        <h2>The answer</h2>
        <p>Nothing, until a part needs to open.</p>
        <Figure caption="Bytes per part." width="wide">
          <img src={PIXEL} width={1200} height={400} alt="A bar per part" />
        </Figure>
        <h2>The measurement</h2>
        <p>Each part is built alone and its script is counted.</p>
        <h3>What is counted</h3>
        <Pull cite="Ada">The cheapest script is the one the page never asks for.</Pull>
      </SiteArticle>
      <SitePostList
        layout="cards"
        featured
        label="Articles"
        className="mx-auto max-w-[80rem] px-4"
        posts={[
          {
            href: '/articles/cost',
            title: 'What a static page costs',
            description: 'One number per interactive part.',
            date: '2026-12-01',
            image,
          },
          { href: '/articles/islands', title: 'Islands', image },
          { href: '/articles/words', title: 'Words only', description: 'A post with no picture.' },
        ]}
      />
    </main>
  )
}
