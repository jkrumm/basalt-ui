/**
 * `basalt-ui diagram <spec module> --out <dir> [--check]`: every scene of every diagram the module
 * exports, as a light and a dark SVG file for a README. The files stand still and hold plain colors:
 * the stock identity of `tokens:css`, since a README loads no stylesheet.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

import {
  DIAGRAM_WIDTH,
  checkDiagram,
  diagramMarkup,
  diagramPictureCss,
  escapeXml,
} from '../static/diagram-model'
import type { DiagramColors, DiagramStory } from '../static/diagram-model'
import { DEFAULT_DERIVE_V3_CONFIG, deriveV3 } from '../tokens/derive'
import { opaqueRoles } from '../tokens/emit-json'

type Scheme = 'light' | 'dark'

const FONT = "ui-sans-serif,system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif"

/** `share` percent of `a` over `b`, both `#rrggbb`: a file cannot lean on `color-mix`. */
function mix(a: string, share: number, b: string): string {
  const channel = (i: number): string => {
    const at = (hex: string): number => Number.parseInt(hex.slice(i, i + 2), 16)
    return Math.round((at(a) * share + at(b) * (100 - share)) / 100)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(1)}${channel(3)}${channel(5)}`
}

function colors(scheme: Scheme): DiagramColors {
  const roles = new Map(
    opaqueRoles(deriveV3(DEFAULT_DERIVE_V3_CONFIG)).map((role) => [role.name, role[scheme]]),
  )
  const role = (name: string): string => {
    const value = roles.get(name)
    if (value === undefined) throw new Error(`diagram: no token ${name}`)
    return value
  }
  const ink = role('ink')
  const card = role('card')
  const canvas = role('canvas')
  return {
    ground: card,
    box: canvas,
    line: mix(ink, 12, card),
    zone: mix(ink, 4, card),
    ink,
    muted: role('ink-muted'),
    faint: role('ink-faint'),
    accent: role('brand-fill'),
    onAccent: role('on-brand'),
    good: mix(role('good'), 18, canvas),
    goodLine: mix(role('good'), 60, card),
  }
}

/** The files of one diagram, by name. */
export function diagramFiles(story: DiagramStory): Map<string, string> {
  checkDiagram(story)
  const files = new Map<string, string>()
  const { id, height } = story
  for (const [i, scene] of story.scenes.entries()) {
    for (const scheme of ['light', 'dark'] as const) {
      const css = diagramPictureCss('svg', colors(scheme), FONT)
      files.set(
        `${id}-${i + 1}.${scheme}.svg`,
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DIAGRAM_WIDTH} ${height}" width="${DIAGRAM_WIDTH}" height="${height}" role="img" aria-label="${escapeXml(`${story.title}: ${scene.title}`)}">` +
          `<style>${css}</style><rect class="ground" width="${DIAGRAM_WIDTH}" height="${height}" rx="14"/>` +
          `${diagramMarkup(story, i, false)}</svg>\n`,
      )
    }
  }
  return files
}

const isStory = (value: unknown): value is DiagramStory =>
  typeof value === 'object' && value !== null && 'scenes' in value && 'nodes' in value

export async function diagram(args: readonly string[], cwd: string): Promise<number> {
  const { values, positionals } = parseArgs({
    args: [...args],
    options: { out: { type: 'string' }, check: { type: 'boolean' } },
    allowPositionals: true,
  })
  const [spec] = positionals
  const { out, check = false } = values
  if (spec === undefined || out === undefined || positionals.length > 1) {
    console.error('usage: basalt-ui diagram <spec module> --out <dir> [--check]')
    return 1
  }
  try {
    const loaded = (await import(pathToFileURL(resolve(cwd, spec)).href)) as Record<string, unknown>
    const stories = [...new Set(Object.values(loaded).filter(isStory))]
    if (stories.length === 0) throw new Error(`diagram: ${spec} exports no diagram`)
    const dir = resolve(cwd, out)
    const files = new Map(stories.flatMap((story) => [...diagramFiles(story)]))
    const stale: string[] = []
    if (!check) mkdirSync(dir, { recursive: true })
    for (const [name, svg] of files) {
      const path = resolve(dir, name)
      if (!check) writeFileSync(path, svg)
      else if (!existsSync(path) || readFileSync(path, 'utf8') !== svg) stale.push(name)
    }
    if (stale.length > 0) {
      console.error(`diagram: ${stale.join(', ')} differ from ${spec}; run without --check`)
      return 1
    }
    console.log(`diagram: ${files.size} files ${check ? 'match' : 'written'}`)
    return 0
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    return 1
  }
}
