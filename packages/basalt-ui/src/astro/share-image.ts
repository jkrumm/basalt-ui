/**
 * The share image of `basaltAstro({ shareImages })`: one 1200x630 PNG per built page, drawn from the
 * page's own `og:title` and `og:description` by satori and @resvg/resvg-js, which the site installs.
 * It runs at the end of a static build and nothing runs at request time. Apart from Astro, so a test
 * can run it on a folder.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { DEFAULT_DERIVE_V3_CONFIG } from '../tokens/derive'
import type { DeriveV3Config } from '../tokens/derive'
import { emitJson } from '../tokens/emit-json'
import { SHARE_IMAGE_SIZE, shareImagePath } from './head'
import { htmlFiles } from './islands'

/** What a template draws a page's picture from. */
export type ShareImagePage = {
  /** The page's `og:title`, without the site name a title usually carries as a suffix or prefix. */
  title: string
  /** The page's `og:description`; empty without one. */
  description: string
  /** The page's `og:site_name`. */
  siteName: string | undefined
  /** The page's pathname, under the site's base. */
  pathname: string
  /** The light scheme of the site's token colors. */
  colors: { canvas: string; ink: string; inkMuted: string; brand: string }
  /** The site's mark as a data URL: the `mark` option, else `public/favicon.svg`. */
  mark: string | undefined
  /** The `fontFamily` that names the loaded faces. */
  fontFamily: string
}

/** One element of a template, in the shape satori reads (a React element without React). */
export type ShareImageNode = {
  type: string
  props: {
    style?: Record<string, string | number>
    src?: string
    width?: number
    height?: number
    children?: ShareImageNode[] | string
  }
}

export type ShareImageOptions = {
  /** The picture of one page. Default {@link shareImageTemplate}. */
  template?: (page: ShareImagePage) => ShareImageNode
  /**
   * The site's own faces (`.woff`, `.ttf` or `.otf`, a static weight; satori reads no `.woff2` and no
   * variable face), as paths from the site's root or package specifiers. They are tried first and
   * basalt's heading face (latin and latin-ext) after them: name one here for a site with its own
   * face, or for a script beyond Latin.
   */
  fonts?: readonly { regular: string; bold?: string }[]
  /** An `.svg` or `.png` file from the site's root, drawn beside the site name. Default `public/favicon.svg`. */
  mark?: string
}

export type ShareImageFont = {
  name: string
  data: Uint8Array
  weight: 400 | 700
  style: 'normal'
}

/** satori and resvg as one function: a template's tree to a PNG. */
export type ShareImageEngine = (
  node: ShareImageNode,
  fonts: readonly ShareImageFont[],
) => Promise<Uint8Array>

type Satori = (
  node: ShareImageNode,
  options: { width: number; height: number; fonts: readonly ShareImageFont[] },
) => Promise<string>

type Resvg = new (
  svg: string,
  options: { font: { loadSystemFonts: boolean } },
) => { render: () => { asPng: () => Uint8Array } }

/** The engine from the two functions of a site's install. Fonts come from files, so every host draws the same pixels. */
function shareImageEngine(satori: Satori, Resvg: Resvg): ShareImageEngine {
  return async (node, fonts) => {
    const svg = await satori(node, { ...SHARE_IMAGE_SIZE, fonts })
    return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng()
  }
}

/** The engine from the modules `load` imports as the site resolves them; a missing one names the install command. */
export async function loadShareImageEngine(
  load: (specifier: string) => Promise<unknown>,
): Promise<ShareImageEngine> {
  let modules: unknown[]
  try {
    modules = [await load('satori'), await load('@resvg/resvg-js')]
  } catch (cause) {
    throw new Error(
      'basalt-ui: shareImages needs satori and @resvg/resvg-js. Install them with `bun add -d satori @resvg/resvg-js`.',
      { cause },
    )
  }
  const [satori, resvg] = modules as [{ default: Satori | { default: Satori } }, { Resvg: Resvg }]
  // satori resolves to its CommonJS build, whose default export nests one level.
  const draw = typeof satori.default === 'function' ? satori.default : satori.default.default
  return shareImageEngine(draw, resvg.Resvg)
}

/** Flags that make a token output a tenant or an extra sheet: its accent is not the site's own. */
const SCOPED_FLAGS = ['selector', 'accents', 'pick', 'extra']

/**
 * The light colors of the site's tokens: the `--accent`, `--neutral`, `--vibrancy` and `--surfaces` among the flags of
 * the token outputs its manifest records (one list per output), else basalt's own. A tenant or extra
 * sheet is not the site's palette and is skipped.
 */
export function shareColors(outputs: readonly (readonly string[])[]): ShareImagePage['colors'] {
  const flags = outputs
    .filter(
      (own) =>
        !own.some((flag) => SCOPED_FLAGS.includes((flag.split('=')[0] ?? '').replace(/^--/, ''))),
    )
    .flat()
    .flatMap((flag) => (flag.startsWith('--') ? flag.split('=') : [flag]))
  const value = (name: string): string | undefined => {
    const at = flags.indexOf(name)
    return at === -1 ? undefined : flags[at + 1]
  }
  const config: DeriveV3Config = {
    accent: value('--accent') ?? DEFAULT_DERIVE_V3_CONFIG.accent,
    neutral:
      (value('--neutral') as DeriveV3Config['neutral'] | undefined) ??
      DEFAULT_DERIVE_V3_CONFIG.neutral,
    vibrancy: Number(value('--vibrancy') ?? DEFAULT_DERIVE_V3_CONFIG.vibrancy),
    surfaces: (value('--surfaces') as DeriveV3Config['surfaces'] | undefined) ?? 'default',
  }
  const { light } = emitJson({ config, version: '' }).schemes
  const color = (role: string): string => light[role] as string
  return {
    canvas: color('canvas'),
    ink: color('ink'),
    inkMuted: color('ink-muted'),
    brand: color('brand'),
  }
}

const BUNDLED_SUBSETS = ['latin', 'latin-ext'] as const
const WEIGHTS = [400, 700] as const

const bundled = (subset: string, weight: number): Uint8Array =>
  readFileSync(
    fileURLToPath(new URL(`./files/hubot-sans-${subset}-${weight}-normal.woff`, import.meta.url)),
  )

/** The faces a picture loads and the `fontFamily` that tries them in order. */
export function shareImageFonts(
  root: string,
  own: ShareImageOptions['fonts'] = [],
): { fonts: ShareImageFont[]; fontFamily: string } {
  const require = createRequire(join(root, 'package.json'))
  const read = (spec: string): Uint8Array =>
    readFileSync(
      spec.startsWith('.') || isAbsolute(spec) ? resolve(root, spec) : require.resolve(spec),
    )
  const families = [
    ...own.map((face, i) => ({
      name: `Site ${i}`,
      data: (weight: number) => read(weight === 700 ? (face.bold ?? face.regular) : face.regular),
    })),
    ...BUNDLED_SUBSETS.map((subset) => ({
      name: `Basalt ${subset}`,
      data: (weight: number) => bundled(subset, weight),
    })),
  ]
  return {
    fonts: families.flatMap(({ name, data }) =>
      WEIGHTS.map((weight) => ({ name, data: data(weight), weight, style: 'normal' as const })),
    ),
    fontFamily: families.map(({ name }) => name).join(', '),
  }
}

const MARK_TYPES: Readonly<Record<string, string>> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
}

/** The mark's file as a data URL. A named file must exist; the default one may not. */
export function shareImageMark(
  root: string,
  publicDir: string,
  mark: string | undefined,
): string | undefined {
  const path = mark === undefined ? join(publicDir, 'favicon.svg') : resolve(root, mark)
  if (mark === undefined && !existsSync(path)) return undefined
  const type = MARK_TYPES[extname(path).toLowerCase()]
  if (type === undefined)
    throw new Error(`basalt-ui: shareImages mark ${path} is no .svg, .png or .jpg`)
  return `data:${type};base64,${readFileSync(path).toString('base64')}`
}

/** The title's size by its length, so a long one wraps onto more lines of the same box and is never cut. */
function titleSize(length: number): number {
  if (length <= 40) return 76
  if (length <= 80) return 64
  if (length <= 130) return 52
  return length <= 220 ? 40 : 32
}

/** The default picture: the mark and the site name, the title, the description, a brand rule. */
export function shareImageTemplate(page: ShareImagePage): ShareImageNode {
  const { title, description, siteName, colors, mark, fontFamily } = page
  const box = (
    style: Record<string, string | number>,
    children: ShareImageNode[] | string = [],
  ): ShareImageNode => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } })
  const padding = 72
  const width = SHARE_IMAGE_SIZE.width - 2 * padding
  const markNode: ShareImageNode =
    mark === undefined
      ? box({ width: 56, height: 56, borderRadius: 14, backgroundColor: colors.brand })
      : { type: 'img', props: { src: mark, width: 56, height: 56 } }
  const text: ShareImageNode[] = [
    box(
      {
        display: 'block',
        width,
        fontSize: titleSize(title.length),
        fontWeight: 700,
        lineHeight: 1.15,
        wordBreak: 'break-word',
      },
      title,
    ),
  ]
  if (description !== '')
    text.push(
      box(
        {
          display: 'block',
          width,
          fontSize: 30,
          fontWeight: 400,
          lineHeight: 1.35,
          lineClamp: title.length <= 80 ? 3 : 2,
          color: colors.inkMuted,
        },
        description,
      ),
    )
  return box(
    {
      ...SHARE_IMAGE_SIZE,
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding,
      boxSizing: 'border-box',
      borderBottom: `16px solid ${colors.brand}`,
      backgroundColor: colors.canvas,
      color: colors.ink,
      fontFamily,
    },
    [
      box({ alignItems: 'center', gap: 20, fontSize: 32, fontWeight: 700 }, [
        markNode,
        box({}, siteName ?? ''),
      ]),
      box({ flexDirection: 'column', gap: 24, width }, text),
    ],
  )
}

const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

const decodeEntities = (value: string): string =>
  value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, body: string) => {
    if (!body.startsWith('#')) return NAMED[body.toLowerCase()] ?? entity
    const hex = body[1]?.toLowerCase() === 'x'
    return String.fromCodePoint(Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10))
  })

/** The `<meta>` tags of a head by their `property` or `name`, entities decoded. */
function metaOf(head: string): Map<string, string> {
  const meta = new Map<string, string>()
  for (const [tag] of head.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const attrs = new Map<string, string>()
    for (const [, name, value] of tag.matchAll(/([\w:-]+)="([^"]*)"/g))
      attrs.set((name as string).toLowerCase(), decodeEntities(value as string))
    const key = attrs.get('property') ?? attrs.get('name')
    if (key !== undefined) meta.set(key, attrs.get('content') ?? '')
  }
  return meta
}

const SEPARATORS = [' | ', ' · ', ' — ', ' – ', ' - '] as const

/** The title without the site name: the picture names the site in its own line. */
function withoutSiteName(title: string, siteName: string | undefined): string {
  if (siteName === undefined) return title
  for (const separator of SEPARATORS) {
    const suffix = `${separator}${siteName}`
    if (title.endsWith(suffix)) return title.slice(0, -suffix.length)
    const prefix = `${siteName}${separator}`
    if (title.startsWith(prefix)) return title.slice(prefix.length)
  }
  return title
}

const escapeAttribute = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

const metaTag = (kind: string, [key, content]: [string, string]): string =>
  `<meta ${kind}="${key}" content="${escapeAttribute(content)}">`

/** The tags of a head that has none of its own (Starlight's): the image, and a large card without one. */
function imageTags(url: string, alt: string, hasCard: boolean): string {
  const property: [string, string][] = [
    ['og:image', url],
    ['og:image:width', String(SHARE_IMAGE_SIZE.width)],
    ['og:image:height', String(SHARE_IMAGE_SIZE.height)],
    ['og:image:type', 'image/png'],
    ['og:image:alt', alt],
  ]
  const name: [string, string][] = [
    ['twitter:image', url],
    ['twitter:image:alt', alt],
    ...(hasCard ? [] : [['twitter:card', 'summary_large_image'] as [string, string]]),
  ]
  return [
    ...property.map((p) => metaTag('property', p)),
    ...name.map((p) => metaTag('name', p)),
  ].join('')
}

export type DrawShareImages = {
  outDir: string
  /** `site` in `astro.config`. */
  site: string
  /** `base` in `astro.config`, with both slashes. */
  base: string
  colors: ShareImagePage['colors']
  mark: string | undefined
  fonts: readonly ShareImageFont[]
  fontFamily: string
  template?: ShareImageOptions['template']
  engine: ShareImageEngine
}

/**
 * Draws the picture of every built page that has an `og:title`. A page whose head already names an
 * image under `<base>og/` (`SiteHead`) gets that file; one with no `og:image` at all gets the tags too;
 * one that names its own image, or a file that already exists, is left alone. Returns the files written.
 */
export async function drawShareImages(input: DrawShareImages): Promise<string[]> {
  const { outDir, base, template = shareImageTemplate } = input
  const own = new URL(`${base}og/`, input.site).href
  const written: string[] = []
  for (const file of htmlFiles(outDir)) {
    const html = readFileSync(file, 'utf8')
    const end = html.indexOf('</head>')
    if (end === -1) continue
    const meta = metaOf(html.slice(0, end))
    const title = meta.get('og:title')
    if (title === undefined) continue
    const pathname = `${base}${relative(outDir, file).split('\\').join('/')}`
    let image = meta.get('og:image')
    if (image === undefined) {
      image = new URL(shareImagePath(pathname, base), input.site).href
      const tags = imageTags(image, title, meta.has('twitter:card'))
      writeFileSync(file, `${html.slice(0, end)}${tags}${html.slice(end)}`)
    }
    if (!image.startsWith(own)) continue
    const target = join(outDir, decodeURIComponent(new URL(image).pathname.slice(base.length)))
    if (existsSync(target)) continue
    const siteName = meta.get('og:site_name')
    const node = template({
      title: withoutSiteName(title, siteName),
      description: meta.get('og:description') ?? meta.get('description') ?? '',
      siteName,
      pathname,
      colors: input.colors,
      mark: input.mark,
      fontFamily: input.fontFamily,
    })
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, await input.engine(node, input.fonts))
    written.push(target)
    // Native memory of a drawn picture is freed by finalizers Node runs only between turns of the event
    // loop, and nothing else here leaves microtasks: without this a site of 400 pages holds gigabytes.
    await new Promise((done) => setImmediate(done))
  }
  return written
}
