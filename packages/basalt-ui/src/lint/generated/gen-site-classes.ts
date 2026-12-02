#!/usr/bin/env bun
/**
 * Emit `site-classes.ts` beside this file: the classes `static.css` declares that `shadcn/no-unknown-classes`
 * cannot find in a site. A site has no stylesheet of its own that imports Tailwind (`basaltAstro()` injects
 * the sheet, and the lint's discovery skips `.basalt`), so the rule reads its bundled grammar and calls a
 * package `@utility` (`focus-ring`, `min-h-ctl`) and a theme name (`rounded-ctrl`, `duration-fast`) unknown.
 * The list is read off `static.css`, so the sheet stays the one source.
 * `bun gen-site-classes.ts --write` regenerates; `site-classes.test.ts` fails on drift.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const SITE_CLASSES_PATH = resolve(import.meta.dirname, 'site-classes.ts')
const STATIC_CSS = resolve(import.meta.dirname, '../../css/static.css')

const PRINT_WIDTH = 100

/** The theme namespaces whose names the bundled grammar lacks, with the utility each one is written as. */
const NAMESPACES: readonly (readonly [
  theme: string,
  utilities: readonly string[],
  sides: boolean,
])[] = [
  ['radius', ['rounded'], true],
  ['tracking', ['tracking'], false],
  ['transition-duration', ['duration'], false],
  ['ease', ['ease'], false],
  ['z-index', ['z'], false],
  ['animate', ['animate'], false],
  ['container', ['max-w', 'min-w', 'w'], false],
]

export function siteClasses(css: string = readFileSync(STATIC_CSS, 'utf8')): string[] {
  const out = new Set<string>()
  for (const [, name] of css.matchAll(/^@utility ([\w-]+) \{/gm)) out.add(name as string)
  for (const [theme, utilities, sides] of NAMESPACES) {
    for (const [, name] of css.matchAll(new RegExp(`^ {2}--${theme}-([a-z][\\w-]*):`, 'gm'))) {
      for (const utility of utilities) {
        out.add(`${utility}-${name}`)
        if (sides) out.add(`${utility}-*-${name}`)
      }
    }
  }
  return [...out].toSorted()
}

export function renderSiteClasses(): string {
  const items = siteClasses().map((c) => `'${c}'`)
  const inline = `export const siteClasses = [${items.join(', ')}] as const`
  const body =
    inline.length <= PRINT_WIDTH
      ? inline
      : `export const siteClasses = [\n${items.map((i) => `  ${i},\n`).join('')}] as const`
  return `// Generated from src/css/static.css by gen-site-classes.ts. Do not edit.\n${body}\n`
}

if (import.meta.main && process.argv.includes('--write'))
  writeFileSync(SITE_CLASSES_PATH, renderSiteClasses())
