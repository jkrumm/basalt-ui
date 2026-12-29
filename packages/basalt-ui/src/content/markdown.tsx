/**
 * Markdown — one react-markdown pipeline with an explicit trust arm. Every import is static: a
 * missing peer is an install error, never a degrade, so the first paint (server, client, hydrate)
 * is already the rendered, sanitized tree.
 *
 * `contentTrust` is REQUIRED and independent of `streaming` (a finished agent message is settled
 * but still model-generated). The `untrusted` arm accepts no `sanitize` and no `rehypePlugins`, and
 * at runtime ONLY the exact string `'trusted'` selects the other arm — a plain-JS caller, an `as`
 * cast or a prototype key (`'toString'`) all fall back to `untrusted` and have the trusted-only
 * props ignored.
 *
 * Pipeline: remark-gfm + consumer remark plugins, (trusted) consumer rehype plugins, then
 * `rehype-sanitize` after every consumer plugin so nothing they inject outruns it (only the table
 * part's own `rehypeStackTables` follows). `urlTransform` applies the parser
 * policy from `core/url` to links and images alike. An untrusted image loads only as `images` says
 * (none, same origin, or also `https:` from listed hosts); a refused one arrives at the `img` part
 * with no `src` and the refused URL in `data-blocked-src`.
 *
 * Streaming: the text is split into blocks; every block but the last is a `memo`ised component
 * keyed by position, so a new token re-renders only the tail, which is repaired by `remend` first.
 * `pipeline` is memoised on its inputs, which is what keeps settled blocks referentially stable.
 */
import { memo, useMemo } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import type { Components, ExtraProps, Options, UrlTransform } from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import remend from 'remend'
import { safeRelativeUrl, safeUrl } from '../core/url'
import type { UrlTrust } from '../core/url'
import { SlugTracker } from '../core/slug'
import { blockSplit } from './block-split'
import type { FenceRenderers } from './contract'
import { FenceTrust } from './fence-trust'
import { FenceSettled, createFencePre } from './fences'
import { HeadingSlugs, createHeadingComponents } from './headings'
import { isAllowedImageUrl } from './image-policy'
import { MarkdownCell, MarkdownHeadCell, MarkdownTable, rehypeStackTables } from './markdown-table'
import { createSanitizeSchema } from './sanitize'
import type { SanitizeAdditions } from './sanitize'

type RemarkPlugins = NonNullable<Options['remarkPlugins']>
type RehypePlugins = NonNullable<Options['rehypePlugins']>
type PluginList = RemarkPlugins & RehypePlugins

type MarkdownBase = {
  children: string
  streaming?: boolean
  fenceRenderers?: FenceRenderers
  components?: Components
  remarkPlugins?: RemarkPlugins
}

export type MarkdownProps = MarkdownBase &
  (
    | {
        contentTrust: 'untrusted'
        /**
         * `'none'` (default) renders an image's alt text only; `'same-origin'` allows relative srcs;
         * `{ hosts }` also allows `https:` srcs on those hosts (`images.example.com`,
         * `*.example.com`). Model text can put data in an image URL: list only hosts you trust with it.
         * An own `img` part passes the `referrerPolicy` it receives to its `<img>`.
         */
        images?: 'none' | 'same-origin' | { hosts: readonly string[] }
        sanitize?: never
        rehypePlugins?: never
      }
    | {
        contentTrust: 'trusted'
        sanitize?: SanitizeAdditions
        rehypePlugins?: PluginList
      }
  )

type LinkProps = ComponentProps<'a'> & ExtraProps
type ImgProps = ComponentProps<'img'> & ExtraProps

const EXTERNAL_HREF = /^https:\/\//i

// `rest` carries what the sanitizer vetted (footnote `id`s a back-link targets); `node` is
// react-markdown's hast handle and must never reach the DOM.
function LinkRenderer({ href, children, node: _node, ...rest }: LinkProps) {
  if (href === undefined || href === '') return <span {...rest}>{children}</span>
  return (
    <a
      href={href}
      {...rest}
      {...(EXTERNAL_HREF.test(href) && { target: '_blank', rel: 'noreferrer noopener' })}
    >
      {children}
    </a>
  )
}

function AltText({ alt }: ImgProps) {
  return alt ? <span>{alt}</span> : null
}

function ImageRenderer({ src, alt, node: _node, ...rest }: ImgProps) {
  if (typeof src !== 'string' || src === '') return <AltText alt={alt} />
  return <img src={src} alt={alt ?? ''} loading="lazy" {...rest} />
}

type Pipeline = {
  remarkPlugins: RemarkPlugins
  rehypePlugins: RehypePlugins
  components: Components
  urlTransform: UrlTransform
  trust: UrlTrust
}

// What the `images` prop resolves to: `null` shows no image, a list (empty for `'same-origin'`)
// allows relative srcs plus `https:` on its hosts. A string, so the pipeline memo survives a caller
// that builds `{ hosts }` on every render.
function imageHostsKey(images: unknown): string | null {
  if (images === 'same-origin') return ''
  const hosts = (images as { hosts?: unknown } | null | undefined)?.hosts
  return Array.isArray(hosts) ? hosts.filter((host) => typeof host === 'string').join(' ') : null
}

// Runs after the sanitizer on the hast node itself, so what it writes reaches the element part: a
// refused image keeps its URL as `data-blocked-src`, a remote one sends no referrer.
function buildUrlTransform(trust: UrlTrust, hosts: readonly string[] | null): UrlTransform {
  return (url, key, node) => {
    if (key !== 'src') return safeUrl(url, trust)
    const isImage = node.tagName === 'img'
    if (trust === 'untrusted' && isImage && hosts !== null && isAllowedImageUrl(url, hosts)) {
      node.properties['referrerPolicy'] = 'no-referrer'
      return url
    }
    const allowed =
      trust === 'trusted'
        ? safeUrl(url, trust)
        : hosts === null
          ? null
          : safeRelativeUrl(url, trust)
    // remend's placeholder for a half-streamed destination is no URL the text wrote.
    if (allowed === null && isImage && url !== '' && !url.startsWith('streamdown:')) {
      node.properties['dataBlockedSrc'] = url
    }
    return allowed
  }
}

// Untrusted also drops `srcset`, which no URL policy reads: markdown cannot write one, but a remark
// plugin that copies text into element properties could.
const BASE_SCHEMA = createSanitizeSchema()
const UNTRUSTED_SCHEMA = { ...BASE_SCHEMA, attributes: { ...BASE_SCHEMA.attributes, source: [] } }

function schemaFor(trusted: boolean, sanitize: SanitizeAdditions | undefined) {
  if (!trusted) return UNTRUSTED_SCHEMA
  return sanitize ? createSanitizeSchema(sanitize) : BASE_SCHEMA
}
const HEADINGS = createHeadingComponents()

function usePipeline(props: MarkdownProps): Pipeline {
  const { components, remarkPlugins, fenceRenderers } = props
  const trusted = props.contentTrust === 'trusted'
  const hostsKey = trusted ? null : imageHostsKey(props.images)
  const sanitize = trusted ? props.sanitize : undefined
  const rehypePlugins = trusted ? props.rehypePlugins : undefined

  return useMemo(
    () => ({
      remarkPlugins: [remarkGfm, ...(remarkPlugins ?? [])],
      rehypePlugins: [
        ...(rehypePlugins ?? []),
        [rehypeSanitize, schemaFor(trusted, sanitize)],
        rehypeStackTables,
      ] as RehypePlugins,
      components: {
        a: LinkRenderer,
        img: trusted || hostsKey !== null ? ImageRenderer : AltText,
        ...HEADINGS,
        table: MarkdownTable,
        td: MarkdownCell,
        th: MarkdownHeadCell,
        pre: createFencePre(fenceRenderers),
        ...components,
      },
      urlTransform: buildUrlTransform(
        trusted ? 'trusted' : 'untrusted',
        hostsKey === null ? null : hostsKey.split(' ').filter(Boolean),
      ),
      trust: trusted ? 'trusted' : 'untrusted',
    }),
    [trusted, hostsKey, sanitize, rehypePlugins, remarkPlugins, components, fenceRenderers],
  )
}

// `settled` is false only for the tail of a streaming message: fences there show as code. Each
// rendered block mints its own slug tracker, so heading ids dedupe within a block (a streamed
// message repeating a heading text across blocks repeats the id; the cost of a stable settled block).
function Block({
  text,
  pipeline,
  settled = true,
}: {
  text: string
  pipeline: Pipeline
  settled?: boolean
}) {
  return (
    <HeadingSlugs value={new SlugTracker()}>
      <FenceSettled value={settled}>
        <FenceTrust value={pipeline.trust}>
          <ReactMarkdown
            remarkPlugins={pipeline.remarkPlugins}
            rehypePlugins={pipeline.rehypePlugins}
            components={pipeline.components}
            urlTransform={pipeline.urlTransform}
          >
            {text}
          </ReactMarkdown>
        </FenceTrust>
      </FenceSettled>
    </HeadingSlugs>
  )
}

// One element type for every block: a block that settles keeps its DOM.
const MemoBlock = memo(Block)

function StreamingBody({ text, pipeline }: { text: string; pipeline: Pipeline }): ReactNode {
  const blocks = blockSplit(text)
  const lastIndex = blocks.length - 1
  // Block positions are stable during a stream (only the tail is replaced in place), so the index
  // is a safe key.
  return blocks.map((block, index) => (
    <MemoBlock
      key={index}
      text={index === lastIndex ? remend(block) : block}
      pipeline={pipeline}
      settled={index !== lastIndex}
    />
  ))
}

export function Markdown(props: MarkdownProps) {
  const pipeline = usePipeline(props)
  return (
    <div data-slot="markdown">
      {props.streaming ? (
        <StreamingBody text={props.children} pipeline={pipeline} />
      ) : (
        <MemoBlock text={props.children} pipeline={pipeline} />
      )}
    </div>
  )
}
