/**
 * `tokens:css` / `fonts:css` — split out of `src/cli/index.ts` (C2) so the dispatcher file holds
 * routing only. Its shared plumbing comes from `./project` and `./source-text`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'

import { VIBRANCY_RANGE_V3 } from '../tokens/derive'
import type { DeriveV3Config, NeutralV3, SurfacesV3 } from '../tokens/derive'
import { ACCENT_NAMES, isAccentName } from '../tokens/accents'
import type { AccentName } from '../tokens/accents'
import { GENERATED_HEADER_LINE, emitAccentsCss, emitTokensCss } from '../tokens/emit'
import { emitDtcgFiles } from '../tokens/emit-dtcg'
import { emitJsonText } from '../tokens/emit-json'
import { packageRoot, readFrameworkVersion, readSource } from './project'
import { readIfExists } from './source-text'
import { MANIFEST_PATH, readManifest, splitFlags, tokenArgv } from './manifest'
import { emitExtra, loadExtra } from './tokens-css-extra'

/** Read the value that follows a `--flag` in an argv slice; `undefined` when absent or terminal. */
function flagValue(flags: string[], name: string): string | undefined {
  const i = flags.indexOf(name)
  if (i === -1) return undefined
  const value = flags[i + 1]
  return value === undefined || value.startsWith('--') ? undefined : value
}

/**
 * The generated-file header: the canonical marker line (imported from the guard, which owns it),
 * then the version + invocation that produced the file.
 *
 * Both lines are load-bearing, not decoration — `checkSource` only exempts a stylesheet whose line
 * 1 is the marker verbatim AND whose line 2 parses as this provenance line. Reword either half and
 * basalt starts reporting its own output again (116 findings in rollhook's token sheet).
 */
function generatedHeader(version: string, command: string, flags: string[]): string {
  const shown = recordedFlags(flags)
  const invocation = shown.length === 0 ? command : `${command} ${shown.join(' ')}`
  return `${GENERATED_HEADER_LINE}\n/* basalt-ui ${version} — \`basalt-ui ${invocation}\` */\n`
}

/**
 * Space- and number-normalize the argument list of a legacy color function so the emitted file
 * survives a repo's formatter (`rgba(255,255,255,0.6)` and `rgba(255, 255, 255, 0.6)` are the same
 * color; `0.10` becomes `0.1`). FORMATTING ONLY: token values are untouched, and only a bare decimal
 * literal is touched (never a `%`, a `var()` or a unit). Exported for tests.
 */
export function normalizeColorFunctions(css: string): string {
  return css.replace(/\b(rgba?|hsla?)\(([^()]*)\)/g, (_match, fn: string, args: string) => {
    const parts = args.split(',').map((part) => normalizeCssNumber(part.trim()))
    return `${fn}(${parts.join(', ')})`
  })
}

/** `0.10` → `0.1`, `1.0` → `1`; anything that is not a bare decimal literal is returned verbatim. */
function normalizeCssNumber(arg: string): string {
  if (!/^\d+\.\d+$/.test(arg)) return arg
  return arg.replace(/\.?0+$/, '')
}

/**
 * Write (or drift-check) a generated stylesheet. `--check` makes no writes and exits 1 when the
 * file on disk differs from what would be emitted — the CI gate for a committed `tokens:css`
 * artifact, mirroring `sync --check`. Without `--out` the content goes to stdout unchanged.
 */
function emitGeneratedCss(content: string, flags: string[], cwd: string, command: string): number {
  const out = flagValue(flags, '--out')
  const check = flags.includes('--check')
  if (out === undefined) {
    if (check) {
      console.error(
        `${command}: --check needs --out <path> — there is nothing to compare stdout to.`,
      )
      return 1
    }
    process.stdout.write(content)
    return 0
  }
  const target = isAbsolute(out) ? out : resolve(cwd, out)
  const shown = relative(cwd, target) || target
  if (check) {
    const onDisk = readIfExists(target)
    if (onDisk === null) {
      console.error(
        `✖ ${command} --check: ${shown} does not exist — run without --check to write it.`,
      )
      return 1
    }
    if (onDisk === content) {
      console.log(`✓ ${command} --check: ${shown} is up to date.`)
      return 0
    }
    const diskLines = onDisk.split('\n')
    const wantLines = content.split('\n')
    console.error(
      `✖ ${command} --check: ${shown} differs from what \`basalt-ui ${command}\` emits today ` +
        `(on disk ${diskLines.length} lines, emitted ${wantLines.length}) — re-run the same ` +
        'command without --check and commit the result. A basalt-ui release moves the ' +
        '`@generated` header line, so this is byte-exact — expect a no-op commit on every upgrade ' +
        'that ships a committed generated sheet.',
    )
    return 1
  }
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, content)
  console.log(`wrote ${content.split('\n').length} lines → ${shown}`)
  return 0
}

/** The 2.x flags the v3 command no longer has: each one exits 1 and names `--selector`, its successor. */
const REMOVED_FLAGS = [
  '--only',
  '--selector-attribute',
  '--selector-class',
  '--light-class',
  '--dark-value',
  '--light-value',
  '--default-scheme',
  '--media-fallback',
] as const

const VALUE_FLAGS = [
  '--accent',
  '--neutral',
  '--vibrancy',
  '--surfaces',
  '--selector',
  '--accents',
  '--pick',
  '--extra',
  '--format',
  '--out',
] as const
const BOOLEAN_FLAGS = ['--check'] as const

const NEUTRALS: readonly NeutralV3[] = ['zinc', 'neutral', 'stone', 'slate']

/** The first reason the flag list is not a legal invocation, or null. */
function flagError(flags: readonly string[]): string | null {
  for (const flag of flags) {
    if (!flag.startsWith('--')) continue
    if ((REMOVED_FLAGS as readonly string[]).includes(flag)) {
      return (
        `${flag} is gone: v3 has one scheme contract (data-theme, with the OS fallback always emitted). ` +
        'Scope a sheet with --selector ":root[<attr>]" (a tenant sheet of the differing roles) instead.'
      )
    }
    if (
      !(VALUE_FLAGS as readonly string[]).includes(flag) &&
      !(BOOLEAN_FLAGS as readonly string[]).includes(flag)
    ) {
      return `unrecognized flag '${flag}'. Accepted: ${[...VALUE_FLAGS, ...BOOLEAN_FLAGS].join(' ')}`
    }
  }
  for (const flag of VALUE_FLAGS) {
    if (flags.includes(flag) && flagValue([...flags], flag) === undefined) {
      return `${flag} needs a value`
    }
  }
  return null
}

const SURFACES: readonly SurfacesV3[] = ['default', 'bright', 'deep']

/** `--accent`, `--neutral`, `--vibrancy`, `--surfaces` as a derive config, or the reason they are not one. */
function readConfig(flags: string[]): { config: Partial<DeriveV3Config> } | { error: string } {
  const config: Partial<DeriveV3Config> = {}
  const accent = flagValue(flags, '--accent')
  if (accent !== undefined) {
    if (!/^#[0-9a-fA-F]{6}$/.test(accent))
      return { error: `--accent must be a #rrggbb hex (got '${accent}')` }
    config.accent = accent.toLowerCase()
  }
  const neutral = flagValue(flags, '--neutral')
  if (neutral !== undefined) {
    if (!NEUTRALS.includes(neutral as NeutralV3)) {
      return { error: `--neutral must be one of ${NEUTRALS.join(', ')} (got '${neutral}')` }
    }
    config.neutral = neutral as NeutralV3
  }
  const vibrancy = flagValue(flags, '--vibrancy')
  if (vibrancy !== undefined) {
    const level = Number(vibrancy)
    const { min, max } = VIBRANCY_RANGE_V3
    if (!Number.isInteger(level) || level < min || level > max) {
      return { error: `--vibrancy must be an integer ${min}..${max} (got '${vibrancy}')` }
    }
    config.vibrancy = level
  }
  const surfaces = flagValue(flags, '--surfaces')
  if (surfaces !== undefined) {
    if (!SURFACES.includes(surfaces as SurfacesV3)) {
      return { error: `--surfaces must be one of ${SURFACES.join(', ')} (got '${surfaces}')` }
    }
    config.surfaces = surfaces as SurfacesV3
  }
  return { config }
}

/** `--accents violet,teal` as names, null when absent, or the reason it is not a list of known names. */
function readAccents(flags: string[]): { names: AccentName[] } | { error: string } | null {
  const raw = flagValue(flags, '--accents')
  if (raw === undefined) return null
  const names = raw.split(',').map((n) => n.trim())
  const unknown = names.find((n) => !isAccentName(n))
  if (unknown !== undefined)
    return { error: `--accents takes names from ${ACCENT_NAMES.join(', ')} (got '${unknown}')` }
  return { names: names as AccentName[] }
}

/** `tokens:css <flags minus --check>`: the invocation line 2 of the header (and `$provenance`) records. */
function invocationOf(flags: string[]): string {
  const shown = recordedFlags(flags)
  return shown.length === 0 ? 'basalt-ui tokens:css' : `basalt-ui tokens:css ${shown.join(' ')}`
}

/**
 * The flags line 2 records. `--out` and `--extra` take paths read from the cwd, so neither is recorded as
 * typed (a check from another directory would drift): `--out` is dropped, `--extra` shows `<file>`.
 */
function recordedFlags(flags: string[]): string[] {
  return flags.flatMap((f, i) => {
    const prev = flags[i - 1]
    if (f === '--check' || f === '--out' || prev === '--out') return []
    if (prev === '--extra') return []
    return f === '--extra' ? ['--extra', '<file>'] : [f]
  })
}

/** What one `tokens:css` run emits: files to `--out` (paths as given), or the stylesheet for stdout. */
export type TokenEmit = { files: { out: string; content: string }[] } | { stdout: string }

/** `--extra`: the app sheet to `--out`. */
function extraOutput(flags: string[], cwd: string, version: string): TokenEmit | { error: string } {
  const file = flagValue(flags, '--extra') as string
  const out = flagValue(flags, '--out')
  if (out === undefined) {
    return {
      error:
        'tokens:css --extra needs --out <path>: the app sheet is a committed file, so there is no stdout form.',
    }
  }
  const clash = [
    '--accent',
    '--neutral',
    '--vibrancy',
    '--surfaces',
    '--selector',
    '--accents',
    '--pick',
    '--format',
  ].find((f) => flags.includes(f))
  if (clash !== undefined) {
    return {
      error: `tokens:css --extra emits the app-owned sheet only; ${clash} belongs to the basalt-ui sheet — run it without --extra.`,
    }
  }
  const abs = isAbsolute(file) ? file : resolve(cwd, file)
  const loaded = loadExtra(abs)
  if (!loaded.ok) return { error: `tokens:css --extra: ${loaded.error}` }
  const header = generatedHeader(version, 'tokens:css', flags)
  const result = emitExtra(loaded.data, file, header)
  if (!result.ok) return { error: `✖ tokens:css --extra: ${result.error}` }
  return { files: [{ out, content: result.css }] }
}

/**
 * What `tokens:css <argv>` emits, in memory: the one renderer `tokensCss` writes from and `sync`
 * compares the committed sheets against. `version` is the header's basalt-ui version.
 */
export function renderTokens(
  argv: readonly string[],
  cwd: string,
  version: string,
): TokenEmit | { error: string } {
  const flags = splitFlags(argv)
  const bad = flagError(flags)
  if (bad !== null) return { error: `tokens:css: ${bad}` }
  if (flags.includes('--extra')) return extraOutput(flags, cwd, version)

  const format = flagValue(flags, '--format') ?? 'css'
  if (format !== 'css' && format !== 'json' && format !== 'dtcg') {
    return { error: `tokens:css: --format must be css, json or dtcg (got '${format}')` }
  }
  const read = readConfig(flags)
  if ('error' in read) return { error: `tokens:css: ${read.error}` }
  const selector = flagValue(flags, '--selector')
  if (selector !== undefined && format !== 'css') {
    return {
      error: `tokens:css: --selector scopes a stylesheet; the ${format} output has no selectors.`,
    }
  }
  const accents = readAccents(flags)
  if (accents !== null) {
    if ('error' in accents) return { error: `tokens:css: ${accents.error}` }
    if (selector !== undefined || format !== 'css') {
      return {
        error:
          'tokens:css: --accents emits its own :root[data-accent] sheet; drop --selector and --format.',
      }
    }
  }

  const pick = flagValue(flags, '--pick')
    ?.split(',')
    .map((n) => n.trim())
    .filter((n) => n !== '')
  if (
    pick !== undefined &&
    (selector !== undefined || accents !== null || format !== 'css' || pick.length === 0)
  ) {
    return {
      error:
        'tokens:css: --pick <name,…> cuts the full stylesheet down; drop --selector, --accents and --format.',
    }
  }

  const options = {
    version,
    command: invocationOf(flags),
    ...(Object.keys(read.config).length === 0 ? {} : { config: read.config }),
    ...(selector === undefined ? {} : { selector }),
    ...(pick === undefined ? {} : { pick }),
  }
  const out = flagValue(flags, '--out')
  if (format === 'dtcg') {
    if (out === undefined) {
      return {
        error:
          'tokens:css: --format dtcg writes several files; give the directory with --out <dir> (there is no stdout form).',
      }
    }
    try {
      return {
        files: emitDtcgFiles(options).map(({ name, content }) => ({
          out: join(out, name),
          content,
        })),
      }
    } catch (err) {
      return { error: `✖ tokens:css: ${err instanceof Error ? err.message : String(err)}` }
    }
  }
  let content: string
  try {
    content =
      format === 'json'
        ? emitJsonText(options)
        : normalizeColorFunctions(
            accents === null
              ? emitTokensCss(options)
              : emitAccentsCss({ ...options, accents: accents.names }),
          )
  } catch (err) {
    return { error: `✖ tokens:css: ${err instanceof Error ? err.message : String(err)}` }
  }
  return out === undefined ? { stdout: content } : { files: [{ out, content }] }
}

/**
 * tokens:css — emit the `--basalt-*` stylesheet (or, with `--format json`, the resolved hex per opaque
 * role, or with `--format dtcg --out <dir>`, DTCG token files and a resolver) for an app that installs nothing: `bunx basalt-ui tokens:css --accent #0f8a7e --out
 * src/tokens.css`. The values come from the v3 emitters (`emitTokensCss`, `emitJsonText`), so the
 * CLI and the API cannot disagree; the CLI adds file framing only: the provenance header already
 * written by the emitter, and `rgba()` spacing a formatter would otherwise rewrite.
 *
 * - `--accent --neutral --vibrancy` retune the identity; a config that fails a gate exits 1 with
 *   the gate, the scheme and the ratio.
 * - `--surfaces bright` parts frame, page and well; `deep` is that in light and near black in dark.
 * - `--selector ":root[<attr>]"` emits a tenant sheet: only the roles that differ from the default.
 * - `--pick canvas,ink` cuts the sheet down to those tokens and what they reference, for a standalone
 *   document that loads no basalt sheet.
 * - `--extra <file>` emits the app-owned tokens instead (see `./tokens-css-extra`).
 * - `--check` writes nothing and exits 1 on any byte of drift in what `--out` names.
 */
export function tokensCss(argv: string[], cwd: string = process.cwd()): number {
  const flags = splitFlags(argv)
  const emitted = renderTokens(flags, cwd, readFrameworkVersion(packageRoot()))
  if ('error' in emitted) {
    console.error(emitted.error)
    return 1
  }
  if ('stdout' in emitted) return emitGeneratedCss(emitted.stdout, flags, cwd, 'tokens:css')
  const check = flags.includes('--check') ? ['--check'] : []
  const codes = emitted.files.map(({ out, content }) =>
    emitGeneratedCss(content, ['--out', out, ...check], cwd, 'tokens:css'),
  )
  return codes.every((code) => code === 0) ? 0 : 1
}

/**
 * The `--basalt-font*` declarations of the shipped token sheet, each under the selector that declares
 * it: the Han faces differ by `:lang()`, so one flat `:root` would hand every page the last list.
 */
function readShippedFontBlocks(pkgRoot: string): { selector: string; decls: string[] }[] {
  const css =
    readSource(pkgRoot, 'dist/css/tokens.css') ?? readSource(pkgRoot, 'src/css/tokens.css') ?? ''
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)
  return [...rules].flatMap(([, selector = '', body = '']) => {
    const decls = [...body.matchAll(/(--basalt-font[\w-]*)\s*:\s*([^;]+);/g)].map(
      ([, name, value = '']) => `  ${name}: ${value.replace(/\s+/g, ' ').trim()};`,
    )
    return decls.length === 0 ? [] : [{ selector: selector.trim(), decls }]
  })
}

/** A sheet without its provenance lines: two argv that draw one palette compare equal. */
const drawn = (content: string): string =>
  content
    .split('\n')
    .filter((line) => !line.includes('basalt-ui tokens:css'))
    .join('\n')

/**
 * One line when `--out` names a sheet the manifest of `root` records with other flags: `sync` renders
 * that sheet from the row and writes these colors away. For the CLI verb; `init` writes the row itself.
 */
export function noteRecordedSheet(argv: string[], cwd: string, root: string): void {
  const flags = splitFlags(argv)
  const out = flagValue(flags, '--out')
  const read = readManifest(root)
  if (out === undefined || flags.includes('--check') || read === null || 'error' in read) return
  const row = read.manifest.tokens.find((t) => resolve(root, t.out) === resolve(cwd, out))
  if (row === undefined) return
  const version = readFrameworkVersion(packageRoot())
  const wanted = renderTokens([...tokenArgv(row), '--out', row.out], root, version)
  const written = renderTokens(flags, cwd, version)
  if (!('files' in wanted) || !('files' in written)) return
  if (drawn(wanted.files[0]?.content ?? '') === drawn(written.files[0]?.content ?? '')) return
  console.log(
    `note: ${MANIFEST_PATH} records ${row.out} with other flags (${row.flags.join(' ') || 'none'}), so ` +
      '`basalt-ui sync` writes it back: to keep these, set them in its `tokens` row, then run `sync`.',
  )
}

/**
 * fonts:css — emit the shipped `--basalt-font-*` stacks as plain CSS, for an app that changes them.
 *
 * The declarations are READ from the shipped `tokens.css`, so this command and the token sheet can
 * never name different typefaces. It declares no face: `basalt-ui/fonts.css` does, with the woff2
 * files beside it, and without it the stacks fall back to system fonts.
 */
export function fontsCss(argv: string[], cwd: string = process.cwd()): number {
  const flags = splitFlags(argv)
  const pkgRoot = packageRoot()
  const blocks = readShippedFontBlocks(pkgRoot)
  if (blocks.length === 0) {
    console.error(
      'fonts:css: could not read the shipped font stacks from tokens.css — this is a packaging ' +
        'bug in basalt-ui, not a config error.',
    )
    return 1
  }
  const body = blocks.map((b) => `${b.selector} {\n${b.decls.join('\n')}\n}\n`).join('')
  const header = generatedHeader(readFrameworkVersion(pkgRoot), 'fonts:css', flags)
  return emitGeneratedCss(`${header}${body}`, flags, cwd, 'fonts:css')
}
