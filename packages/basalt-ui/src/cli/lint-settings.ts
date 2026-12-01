/**
 * oxlint carries rules, plugins and overrides through `extends`, never `settings`: a rule reads the
 * settings of the config oxlint loads itself. So the two settings the preset's rules need
 * (`shadcn.themeImports` and the `jsx-a11y` component map) are written into the app's own
 * `.oxlintrc.json`, and into each nested one that extends the preset. `init` and `sync` write them,
 * `doctor` check 4 reads them there. The app's other keys, and its own entries beside them, stay.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { ruleSettings } from '../lint/preset'
import { nestedConfigsWithPreset } from '../lint/weakened'
import { SLOTS } from '../ui/slots'
import { lintRoots } from './doctor/types'
import type { Manifest } from './manifest'
import { parseJsonc } from './source-text'
import type { Unit } from './sync/render'

const ROOT_CONFIG = '.oxlintrc.json'

type Json = Record<string, unknown>

const record = (value: unknown): Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {}

/** `config` with the preset's settings in it, or null when it holds them already. */
export function withLintSettings(config: Json): Json | null {
  const wanted = ruleSettings(SLOTS)
  const settings = record(config['settings'])
  const shadcn = record(settings['shadcn'])
  const a11y = record(settings['jsx-a11y'])
  const listed = [shadcn['themeImports'] ?? []].flat()
  const components = record(a11y['components'])
  const themeImports = wanted.shadcn.themeImports.filter((pattern) => !listed.includes(pattern))
  const stale = Object.entries(wanted['jsx-a11y'].components).some(
    ([part, element]) => components[part] !== element,
  )
  if (themeImports.length === 0 && !stale) return null
  return {
    ...config,
    settings: {
      ...settings,
      shadcn: { ...shadcn, themeImports: [...themeImports, ...listed] },
      'jsx-a11y': {
        ...a11y,
        components: { ...components, ...wanted['jsx-a11y'].components },
      },
    },
  }
}

const isStrictJson = (text: string): boolean => {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

const STRING = String.raw`"(?:[^"\\\n]|\\.)*"`
const STRING_ARRAY = new RegExp(String.raw`\[\n\s*(${STRING}(?:,\n\s*${STRING})*)\n\s*\]`, 'g')

/** `config` as oxfmt prints it, so a formatted app stays formatted: a short string array on one line. */
function printed(config: Json, current: string): string {
  const indent = /\n([ \t]+)\S/.exec(current)?.[1] ?? 2
  return `${JSON.stringify(config, null, indent).replace(STRING_ARRAY, (array, items: string) => {
    const line = `[${items.split(/,\n\s*/).join(', ')}]`
    return line.length <= 80 ? line : array
  })}\n`
}

/**
 * Each config of the install that lacks the settings, as the unit that writes them. A missing root
 * config is `init`'s to write; a commented one is never rewritten, so it comes back as a problem.
 */
export function lintSettingsUnits(
  root: string,
  manifest: Manifest,
): { units: Unit[]; problems: string[] } {
  const units: Unit[] = []
  const problems: string[] = []
  const roots = lintRoots(manifest)
  if (roots.length === 0) return { units, problems }
  for (const path of [ROOT_CONFIG, ...nestedConfigsWithPreset(root, roots)]) {
    const file = resolve(root, path)
    if (!existsSync(file)) continue
    const text = readFileSync(file, 'utf8')
    const config = parseJsonc(text)
    if (config === null) {
      problems.push(`${path} does not parse as JSON or JSONC`)
      continue
    }
    const next = withLintSettings(config)
    if (next === null) continue
    if (!isStrictJson(text)) {
      problems.push(
        `${path} lacks the preset's rule settings (oxlint drops them through \`extends\`) and its ` +
          'comments keep it from being rewritten: copy `settings.shadcn` and `settings.jsx-a11y` ' +
          'from .oxlintrc.basalt.json into it',
      )
      continue
    }
    units.push({ path, content: printed(next, text), generated: true })
  }
  return { units, problems }
}
