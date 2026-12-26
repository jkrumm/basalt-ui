/**
 * A class the site styles itself that Tailwind also emits: both rules land on the element. Asked of the
 * design system of the sheet the site loads, so basalt's own utilities (`reveal`) count too. A warning,
 * never a failure: the site may mean it.
 */
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

import { filesUnder, readText } from './types'
import type { Ctx } from './types'

export type Sheet = { path: string; text: string }

type DesignSystem = { candidatesToCss(candidates: string[]): (string | null)[] }
type Tailwind = {
  __unstable__loadDesignSystem(
    css: string,
    options: {
      base: string
      loadStylesheet: (id: string, base: string) => Promise<{ base: string; content: string }>
    },
  ): Promise<DesignSystem>
}

/** A `<style>` block's body, or a comment or string of CSS. */
const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style>/g
const NOT_SELECTOR = /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g

/** Keeps every line break, so a match's line stays the file's. */
const blank = (text: string): string => text.replace(/[^\n]/g, ' ')

/** Each class name a selector of `css` names, with the line it stands on. */
function classesIn(css: string, firstLine: number): [name: string, line: number][] {
  const code = css.replace(NOT_SELECTOR, blank)
  const found: [string, number][] = []
  for (const prelude of code.matchAll(/[^{};]+(?=\{)/g)) {
    if (prelude[0].trimStart().startsWith('@')) continue
    for (const match of prelude[0].matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
      const before = code.slice(0, prelude.index + match.index)
      found.push([match[1] ?? '', firstLine + before.split('\n').length - 1])
    }
  }
  return found
}

/** The classes of the site's own sheets and `<style>` blocks, each at its first definition. */
function siteClasses(ctx: Ctx, roots: readonly string[]): Map<string, string> {
  const found = new Map<string, string>()
  const files = new Set(roots.flatMap((root) => filesUnder(ctx.root, root, /\.(?:css|astro)$/)))
  for (const file of [...files].toSorted()) {
    const text = readText(ctx.root, file) ?? ''
    const blocks = file.endsWith('.css')
      ? [{ css: text, at: 0 }]
      : [...text.matchAll(STYLE_BLOCK)].map((m) => ({
          css: m[1] ?? '',
          at: m.index + m[0].indexOf('>') + 1,
        }))
    for (const { css, at } of blocks) {
      for (const [name, line] of classesIn(css, text.slice(0, at).split('\n').length)) {
        if (!found.has(name)) found.set(name, `${file}:${line}`)
      }
    }
  }
  return found
}

/** Tailwind as the site resolves it, else as this package does. */
function resolveFrom(ctx: Ctx, id: string): string | null {
  for (const dir of [ctx.root, ctx.pkgRoot]) {
    try {
      return createRequire(resolve(dir, 'package.json')).resolve(id)
    } catch {
      // the next one
    }
  }
  return null
}

/** `clashes`, never failing the check: a sheet or a Tailwind that cannot be asked is a warning too. */
export async function utilityClashes(
  ctx: Ctx,
  roots: readonly string[],
  sheet: Sheet | null,
): Promise<string[]> {
  try {
    return await clashes(ctx, roots, sheet)
  } catch (error) {
    return [`site class clashes not checked: ${(error as Error).message}`]
  }
}

/** One warning per class both the site and Tailwind style; none without a sheet or Tailwind to ask. */
async function clashes(ctx: Ctx, roots: readonly string[], sheet: Sheet | null): Promise<string[]> {
  const classes = siteClasses(ctx, roots)
  const entry = resolveFrom(ctx, 'tailwindcss')
  if (sheet === null || classes.size === 0 || entry === null) return []
  // Required, not imported: Node's import of Tailwind's CommonJS build has no named export.
  const tailwind = createRequire(entry)(entry) as Tailwind
  const design = await tailwind.__unstable__loadDesignSystem(sheet.text, {
    base: dirname(sheet.path),
    loadStylesheet: async (id, base) => {
      const path = id.startsWith('.')
        ? resolve(base, id)
        : resolveFrom(ctx, id === 'tailwindcss' ? 'tailwindcss/index.css' : id)
      const content = path === null ? null : readText(dirname(path), path)
      if (path === null || content === null) throw new Error(`${id} does not resolve from ${base}`)
      return { base: dirname(path), content }
    },
  })
  const names = [...classes.keys()]
  const css = design.candidatesToCss(names)
  return names.flatMap((name, i) =>
    css[i] === null
      ? []
      : [
          `${classes.get(name)}: .${name} is also a Tailwind utility, so an element with class="${name}" gets both rules; rename it if you do not mean that`,
        ],
  )
}
