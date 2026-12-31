import type { ComponentProps, ComponentType, ReactElement, ReactNode } from 'react'
import { Children, cloneElement, isValidElement } from 'react'
import { cn } from '../core/cn'
import { headingSlug } from '../core/slug'
import { safeUrl } from '../core/url'
import { SiteCallout } from './callout'
import { SiteCodeBlock } from './code-block'
import type { SiteCodeBlockProps } from './code-block'
import { BLOCK, HEADING_LINK, TABLE_SCROLLER } from './markup'
import { SiteField, SiteForm, SiteSubmit } from './form'
import { SiteTab, SiteTabs } from './tabs'

/** The words the map's parts show or announce; your catalogue's strings. */
export type SiteMdxLabels = {
  /** The code blocks' copy button name ("Copy code"). */
  copyLabel: string
  /** Announced after a copy ("Copied"). */
  copiedLabel: string
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children)
  return ''
}

/** The class `prose.css` colors Shiki's tokens under. Astro's MDX hands a component's `pre` the `style` and no `class`. */
const SHIKI_CLASS = 'astro-code'

/** True for a `pre` Shiki wrote: its inline style carries the `--shiki-*` custom properties (a string or an object). */
function isHighlighted(style: ComponentProps<'pre'>['style'] | string): boolean {
  if (typeof style === 'string') return style.includes('--shiki-')
  return style !== undefined && Object.keys(style).some((key) => key.startsWith('--shiki-'))
}

/** The id GFM writes on the footnote section's heading, the one heading that is for screen readers only. */
const FOOTNOTE_LABEL_ID = 'footnote-label'

function heading(Tag: 'h2' | 'h3' | 'h4') {
  return function Heading({ id, children, ...rest }: ComponentProps<'h2'>): ReactElement {
    // Astro's MDX drops the `sr-only` class GFM wrote, so the id says it. No anchor: nobody sees it to click it.
    if (id === FOOTNOTE_LABEL_ID) {
      return (
        <Tag {...rest} id={id} className={cn('sr-only', rest.className)}>
          {children}
        </Tag>
      )
    }
    const slug = id ?? headingSlug(textOf(children))
    return (
      <Tag {...rest} id={slug}>
        <a href={`#${slug}`} className={HEADING_LINK}>
          {children}
        </a>
      </Tag>
    )
  }
}

/** A link through the url policy: a blocked `href` (`//h`, `javascript:`) renders no `href`. */
function A({ href, children, ...rest }: ComponentProps<'a'>): ReactElement {
  const safe = href === undefined ? null : safeUrl(href, 'trusted')
  return (
    <a {...rest} {...(safe !== null && { href: safe })}>
      {children}
    </a>
  )
}

/** A table that scrolls sideways inside its own box, so a wide one never widens the page. */
function Table(props: ComponentProps<'table'>): ReactElement {
  return (
    <div data-slot="markdown-table" className={TABLE_SCROLLER}>
      <table {...props} className={cn('m-0', props.className)} />
    </div>
  )
}

function Steps({ children }: { children?: ReactNode }): ReactElement {
  return <ol className={BLOCK}>{children}</ol>
}

function Step({ title, children }: { title: string; children?: ReactNode }): ReactElement {
  return (
    <li>
      <strong className="block">{title}</strong>
      {children}
    </li>
  )
}

/** A picture or a diagram with its caption; `wide` leaves the reading measure where the page has the room. */
function Figure({
  caption,
  width = 'text',
  children,
}: {
  caption?: string
  width?: 'text' | 'wide'
  children?: ReactNode
}): ReactElement {
  return (
    <figure data-wide={width === 'wide' ? '' : undefined}>
      {children}
      {caption !== undefined && <figcaption>{caption}</figcaption>}
    </figure>
  )
}

/**
 * The words without the `p` MDX wraps around them when a tag's words sit on their own lines: a `p` cannot
 * hold one. Astro hands a React component its children as rendered HTML on `value`; elsewhere they are elements.
 */
function unwrapParagraphs(children: ReactNode): ReactNode {
  if (isValidElement<{ value?: unknown }>(children) && typeof children.type !== 'string') {
    const { value } = children.props
    if (typeof value === 'string' || value instanceof String) {
      const html = String(value).replace(/<\/p>\s*<p>/g, ' ')
      return cloneElement(children, { value: html.replace(/<\/?p>/g, '') })
    }
  }
  return Children.map(children, (child, index) => {
    if (!isValidElement<{ children?: ReactNode }>(child) || child.type !== 'p') return child
    return (
      <>
        {index > 0 && ' '}
        {child.props.children}
      </>
    )
  })
}

/** An article's opening paragraph, set larger than the body. */
function Lead({ children }: { children?: ReactNode }): ReactElement {
  return <p data-lead="">{unwrapParagraphs(children)}</p>
}

/** A sentence pulled out of the text, with who said it; it leaves the reading measure like a wide figure. */
function Pull({ cite, children }: { cite?: string; children?: ReactNode }): ReactElement {
  return (
    <blockquote data-pull="" data-wide="">
      {children}
      {cite !== undefined && <footer>{cite}</footer>}
    </blockquote>
  )
}

/**
 * The MDX component map for static pages: anchored `h2`-`h4`, `a` through the url policy, a
 * scrolling `table`, every fenced block in a `SiteCodeBlock` with a copy button (a block Shiki colored keeps its
 * `astro-code` class, which Astro's MDX drops from a component's `pre`), and `SiteCallout`,
 * `Steps`, `Step`, `Figure` (a `caption`, and `width="wide"` to leave the reading measure), `Lead` (the
 * opening paragraph, larger), `Pull` (a pull quote with an optional `cite`), `Tabs` and `Tab`, and `Form`, `Field` and `SubmitButton` for the tags an
 * author writes. Nothing in it hydrates; the copy button and the tabs need `siteScript()`. A sortable
 * table and a chart are islands: add `basalt-ui/astro/mdx/DataTable.astro` and `Chart.astro` as the
 * `DataTable` and `Chart` entries. Pass the result as the compiled module's `components` inside
 * `Prose`. The words come from `labels`; none is baked in.
 *
 * @useWhen authored MDX renders on a content page that ships no client JavaScript
 * @neverWhen the MDX needs parts that share state or a provider (use `mdxComponents` from `basalt-ui/page` in an app)
 * @instead mdxComponents
 *
 * @example
 * const components = siteMdxComponents({ copyLabel: 'Copy code', copiedLabel: 'Copied' })
 * <Prose><Content components={components} /></Prose>
 */
export function siteMdxComponents(
  labels: SiteMdxLabels,
): Readonly<Record<string, ComponentType<never>>> {
  function Pre({
    className,
    ...rest
  }: ComponentProps<'pre'> & {
    'data-title'?: string
    'data-variant'?: SiteCodeBlockProps['variant']
  }): ReactElement {
    return (
      <SiteCodeBlock
        copyLabel={labels.copyLabel}
        copiedLabel={labels.copiedLabel}
        caption={rest['data-title']}
        variant={rest['data-variant']}
      >
        <pre {...rest} className={cn(isHighlighted(rest.style) && SHIKI_CLASS, className)} />
      </SiteCodeBlock>
    )
  }
  return {
    h2: heading('h2'),
    h3: heading('h3'),
    h4: heading('h4'),
    a: A,
    table: Table,
    pre: Pre,
    SiteCallout,
    Steps,
    Step,
    Figure,
    Lead,
    Pull,
    Tabs: SiteTabs,
    Tab: SiteTab,
    Form: SiteForm,
    Field: SiteField,
    SubmitButton: SiteSubmit,
  }
}
