/**
 * The font provider of `basaltAstro()`: basalt's faces read from the `@fontsource-variable/*` packages
 * basalt-ui depends on, so a build asks no network for them. Astro's Fontsource provider only warned
 * when its API was unreachable, and the site was built without a face; it also took the newest release
 * of each face, not the pinned one.
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

import { BASALT_FONTS } from './fonts'

/** Each face's package and the file of its axes, by CSS variable: the file holds every axis the family has. */
const PACKAGES: Readonly<Record<string, { id: string; axes: 'full' | 'wdth' | 'wght' }>> = {
  '--font-basalt-sans': { id: 'nunito-sans', axes: 'full' },
  '--font-basalt-head': { id: 'hubot-sans', axes: 'wdth' },
  '--font-basalt-mono': { id: 'jetbrains-mono', axes: 'wght' },
}

type Face = {
  style: 'normal'
  weight: [number, number]
  src: { url: string; format: 'woff2' }[]
  unicodeRange: string[]
  meta: { subset: string }
}

type InstalledFontProvider = {
  name: 'basalt-ui-installed'
  resolveFont: (options: { familyName: string; subsets?: readonly string[] | undefined }) => {
    fonts: Face[]
  }
}

/**
 * Reads every face now and throws on a missing package or file: an error thrown later, inside
 * `resolveFont`, is only a warning to Astro. A subset a family lacks is left out, and a family with none
 * of the asked ones keeps `latin`.
 */
export function installedFontProvider(subsets: readonly string[]): InstalledFontProvider {
  const require = createRequire(import.meta.url)
  const families = new Map(
    BASALT_FONTS.map((font) => {
      const source = PACKAGES[font.cssVariable]
      if (source === undefined) throw new Error(`basalt-ui: no package for the face ${font.name}.`)
      const dir = dirname(require.resolve(`@fontsource-variable/${source.id}/package.json`))
      const ranges = JSON.parse(readFileSync(join(dir, 'unicode.json'), 'utf8')) as Record<
        string,
        string
      >
      const [min, max] = font.weights[0].split(' ').map(Number) as [number, number]
      const asked = subsets.filter((subset) => Object.hasOwn(ranges, subset))
      const faces = (asked.length > 0 ? asked : ['latin']).map((subset): Face => {
        const url = join(dir, 'files', `${source.id}-${subset}-${source.axes}-normal.woff2`)
        if (!existsSync(url))
          throw new Error(`basalt-ui: the face ${font.name} has no file ${url}; reinstall.`)
        return {
          style: 'normal',
          weight: [min, max],
          src: [{ url, format: 'woff2' }],
          unicodeRange: (ranges[subset] as string).split(','),
          meta: { subset },
        }
      })
      return [font.name, faces] as const
    }),
  )
  return {
    name: 'basalt-ui-installed',
    resolveFont: ({ familyName }) => ({ fonts: families.get(familyName) ?? [] }),
  }
}
