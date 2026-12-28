import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { navTarget } from 'basalt-ui/router'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { CodeBlock } from 'basalt-ui/content'
import { ArticleLayout, Page, mdxComponents } from 'basalt-ui/page'
import { StaticTable } from 'basalt-ui/ui/table'
import type { ComponentProps, ReactElement } from 'react'
import Article from '../../demo/content-article.mdx'
import ArticleDe from '../../demo/content-article.de.mdx'
import ArticleEs from '../../demo/content-article.es.mdx'
import ArticleFr from '../../demo/content-article.fr.mdx'
import ArticleZh from '../../demo/content-article.zh-Hans.mdx'
import { label } from '../../demo/i18n'

/** The article is prose, so each language has its own file; English is the source. */
const ARTICLES: Record<string, typeof Article> = {
  de: ArticleDe,
  es: ArticleEs,
  fr: ArticleFr,
  'zh-Hans': ArticleZh,
}

/** MDX hands `pre` a `<code>` element; `CodeBlock` takes the language and the text. */
function Pre({ children }: { children?: ReactElement<ComponentProps<'code'>> }): ReactElement {
  const { className = '', children: code = '' } = children?.props ?? {}
  return <CodeBlock lang={className.replace('language-', '')} code={String(code).trimEnd()} />
}

function ContentRoute(): ReactElement {
  const { t, i18n } = useLingui()
  const Body = ARTICLES[i18n.locale] ?? Article
  return (
    <Page area="kit-content">
      <ArticleLayout
        meta={{
          title: t`Ship a page`,
          description: t`From the question to the frames, in four steps.`,
          date: '2026-11-24',
          readingTime: 3,
        }}
        toc
        prev={{ label: t`Charts`, href: navTarget(linkOptions({ to: '/charts' })) }}
        next={{ label: t`States`, href: navTarget(linkOptions({ to: '/kit/states' })) }}
      >
        <Body components={{ ...mdxComponents, pre: Pre, StaticTable }} />
      </ArticleLayout>
    </Page>
  )
}

export const Route = createFileRoute('/kit/content')({
  staticData: { title: label(msg`Content`) },
  component: ContentRoute,
})
