/**
 * Renders what `sync` places, in memory, as bytes the engine compares with the tree: the managed
 * agent files, the AGENTS block and (through the `presetFiles` seam) generated preset files.
 *
 * One source, a placement per harness (`../harness`, which file a root receives: `AGENT_SETS`):
 *   agent/rules/basalt-*.md                              -> the rules directory (.claude/rules or .agents/rules)
 *   agent/skills/basalt-<name>/ (every file)             -> each skills directory (.claude/skills, .agents/skills)
 *   agent/agents/basalt-*.md, agent/reviewer/basalt-*.md -> each subagent directory, in its harness's form
 *   agent/templates/AGENTS-block.md.tpl                  -> the block in AGENTS.md
 *   agent/templates/AGENTS-block.tokens.md.tpl           -> the block of a tokens-only install
 *   agent/templates/hook.mjs.tpl                         -> .basalt/hook.mjs (generated)
 *   agent/templates/hook-run.js.tpl + one per harness    -> that harness's plugin file (generated)
 * and, from the install itself, the merged hook entries of each harness's hook file and every token
 * sheet the manifest records (`renderInstallUnits`), so a later release reaches each of them.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, posix, relative, resolve, sep } from 'node:path'

import { renderRulePaths } from '../project'
import { HARNESS_NAMES, HOOK_ADAPTERS, HOOK_TARGETS, harnessesOf, placementFor } from '../harness'
import type { Harness, HookAdapter } from '../harness'
import { hooksObject, mergeSettings, SHIM, stripHookEntries } from '../lint/settings'
import { DEFAULT_REPORT, designPath, isSiteManifest, tokenArgv } from '../manifest'
import type { Manifest, Profile } from '../manifest'
import { renderTokens } from '../tokens-css'
import { portableSkill, subagentFor } from './formats'
import { REPO, renameRefs, siblingName } from './sibling'
import type { Sibling } from './sibling'

/**
 * A file `sync` places. `generated` files are overwritten; the rest are digest-guarded. `source` is
 * the shipped file it renders from, relative to the package root (the tarball-parity gate reads it).
 */
export type Unit = { path: string; content: string; generated?: boolean; source?: string }
export type PresetFiles = (manifest: Manifest) => Unit[]

/** Every declared non-`tokens` root with its profile, normalised; `src` at the manifest's profile if none. */
function profiledRoots(manifest: Manifest): [string, Profile][] {
  const roots = Object.entries(manifest.roots)
    .filter(([, profile]) => profile !== 'tokens')
    .map(([root, profile]): [string, Profile] => [
      root.replace(/^(?:\.\/)+/, '').replace(/\/+$/, '') || '.',
      profile,
    ])
  return roots.length > 0 ? roots : [['src', manifest.profile]]
}

/** Rule roots: every declared non-`tokens` root, sorted so a reorder is no drift; `src` if none. */
export function ruleRoots(manifest: Manifest): string[] {
  return [...new Set(profiledRoots(manifest).map(([root]) => root))].toSorted()
}

/**
 * Which shipped agent files a profile receives, by name: a rule's file stem, a skill's directory, a
 * subagent's file stem. A `site` root is a content site on Astro: the tokens law, its own rule and
 * its own skills, and nothing about the app frame, the router, charts or tables it does not build. Every
 * profile from `bridge` up takes every file but the site ones; `tokens` takes none.
 */
export const SITE_AGENT_SET: ReadonlySet<string> = new Set([
  'basalt-tokens',
  'basalt-site',
  'basalt-landing',
  'basalt-site-reviewer',
])
/** The files only a site takes: the site set less the tokens rule every profile shares; the app reviewer is the app's, this one scores by the content rubric. */
const SITE_ONLY: ReadonlySet<string> = new Set(
  [...SITE_AGENT_SET].filter((stem) => stem !== 'basalt-tokens'),
)

/** Whether a root of `profile` receives the shipped agent file named `stem`. */
export function placesAgentFile(profile: Profile, stem: string): boolean {
  if (profile === 'tokens') return false
  return profile === 'site' ? SITE_AGENT_SET.has(stem) : !SITE_ONLY.has(stem)
}

/** The rule keyed on the `src-tauri/` beside each code root. */
const TAURI_RULE = 'basalt-tauri'

/** The basalt lint ids the shipped preset of `profile` turns off: a placed rule never cites one. */
export function offLintIds(pkgRoot: string, profile: Profile): Set<string> {
  const path = resolve(pkgRoot, `configs/oxlint-${profile}.json`)
  if (!existsSync(path)) return new Set()
  const rules = (JSON.parse(readFileSync(path, 'utf8')) as { rules?: Record<string, unknown> })
    .rules
  return new Set(
    Object.entries(rules ?? {})
      .filter(
        ([id, level]) =>
          id.startsWith('basalt/') && (Array.isArray(level) ? level[0] : level) === 'off',
      )
      .map(([id]) => id.slice('basalt/'.length)),
  )
}

const TRAILING_TAGS = /((?:\s*\[[a-z]+:[^\]\s]+\])+)\s*$/
const ONE_TAG = /\[([a-z]+):([^\]\s]+)\]/g

/**
 * A rule's text without the `[lint:<id>]` tags of `off` ids. A bullet left with no tag goes with
 * them: the rule it stated does not run at that profile, so it is no law there.
 */
export function withoutOffTags(text: string, off: ReadonlySet<string>): string {
  if (off.size === 0) return text
  const lines = text.split('\n')
  const out: string[] = []
  for (let at = 0; at < lines.length;) {
    if (!/^[-*]\s/.test(lines[at] ?? '')) {
      out.push(lines[at] ?? '')
      at++
      continue
    }
    let end = at + 1
    while (end < lines.length && /^\s+\S/.test(lines[end] ?? '')) end++
    const bullet = lines.slice(at, end)
    at = end
    const last = bullet.length - 1
    const tail = bullet[last] ?? ''
    const tags = TRAILING_TAGS.exec(tail)
    if (tags === null) {
      out.push(...bullet)
      continue
    }
    const kept = [...(tags[1] ?? '').matchAll(ONE_TAG)]
      .filter(([, kind, id]) => !(kind === 'lint' && off.has(id ?? '')))
      .map(([tag]) => tag)
    if (kept.length === 0) continue
    bullet[last] = `${tail.slice(0, tags.index)} ${kept.join(' ')}`
    out.push(...bullet)
  }
  return out.join('\n')
}

/** Every declared root is `tokens` (or none is declared at profile `tokens`): no agent layer, no lint, no hook. */
export function tokensOnly(manifest: Manifest): boolean {
  const declared = Object.values(manifest.roots)
  return (declared.length > 0 ? declared : [manifest.profile]).every((p) => p === 'tokens')
}

/** Files under `dir`, relative and POSIX, sorted; a `basalt-` name at the top, no dot-segments. */
function basaltFiles(dir: string, nested: boolean): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)).split(sep).join('/'))
    .filter((rel) => rel.startsWith('basalt-') && rel.includes('/') === nested)
    .filter((rel) => !rel.split('/').some((part) => part.startsWith('.')))
    .toSorted()
}

/** The shipped skill directory names (`basalt-design`, ...). */
function skillNames(pkgRoot: string): string[] {
  const dir = resolve(pkgRoot, 'agent/skills')
  return existsSync(dir) ? readdirSync(dir).filter((n) => n.startsWith('basalt-')) : []
}

/**
 * The app directory of a root install that keeps its design record beside an app below the root
 * (`--design apps/web/DESIGN.md` with every code root inside `apps/web`), else null.
 */
function appBelow(manifest: Manifest): string | null {
  const dir = posix.dirname(designPath(manifest))
  const holds = ([root]: [string, Profile]): boolean => root === dir || root.startsWith(`${dir}/`)
  return dir !== '.' && profiledRoots(manifest).every(holds) ? dir : null
}

/** `note` as the first paragraph after the frontmatter. */
const withNote = (text: string, note: string): string =>
  text.replace(/^---\n[\s\S]*?\n---\n/, (front) => `${front}\n${note}\n`)

/**
 * The desktop shell's rule, keyed on `src-tauri/`: it sits beside an app's `src/`, and a root that is
 * the app itself holds it. An app below the repo root is named, for the paths its bullets write.
 */
function tauriRule(text: string, roots: readonly string[]): string {
  const apps = [...new Set(roots.map((r) => (posix.basename(r) === 'src' ? posix.dirname(r) : r)))]
  const shells = apps.map((app) => posix.join(app, 'src-tauri')).toSorted()
  const rule = renderRulePaths(text, shells)
  const below = apps.filter((app) => app !== '.').toSorted()
  if (below.length === 0) return rule
  const named = below.map((app) => `\`${app}\``).join(', ')
  return withNote(rule, `Paths in this rule are relative to the app directory: ${named}.`)
}

/** Where the paths of a skill's or subagent's text are, for a root session of a monorepo. */
const rootInstallNote = (app: string): string =>
  `The app is \`${app}\`: \`DESIGN.md\` and \`docs/design/\` are relative to that directory; \`node_modules/\` and \`.basalt/\` are at the repo root, where \`basalt-ui\` runs (\`--dist ${app}/dist\`).`

/**
 * The managed agent files, in path order. Empty when every root is `tokens` or no harness is listed:
 * no agent layer. Each file goes to every directory of the placement that takes its kind. A
 * `sibling` install places its rules, skills and subagents at the repo root under its prefix
 * (`repo:` paths), with the rules' `paths:` keyed on the app directory.
 */
export function renderManaged(
  pkgRoot: string,
  manifest: Manifest,
  sibling: Sibling | null = null,
): Unit[] {
  if (tokensOnly(manifest)) return []
  const placement = placementFor(manifest)
  const declared = profiledRoots(manifest)
  const placed = (root: string): string =>
    sibling === null || sibling.appRel === ''
      ? root
      : root === '.'
        ? sibling.appRel
        : `${sibling.appRel}/${root}`
  const siteOff = offLintIds(pkgRoot, 'site')
  const below = sibling === null ? appBelow(manifest) : null
  const located = (text: string): string =>
    below === null ? text : withNote(text, rootInstallNote(below))
  /** The text a rule renders to: keyed on the roots that receive it, the site-off tags gone where every one is a site. */
  const ruleText = (
    stem: string,
    text: string,
    receivers: readonly [string, Profile][],
  ): string => {
    const roots = [...new Set(receivers.map(([root]) => placed(root)))].toSorted()
    const site = receivers.every(([, profile]) => profile === 'site')
    const body = site ? withoutOffTags(text, siteOff) : text
    return stem === TAURI_RULE ? tauriRule(body, roots) : renderRulePaths(body, roots)
  }
  type Kind = 'rules' | 'skills' | 'agents'
  const place = (from: string, kind: Kind, nested: boolean): Unit[] =>
    basaltFiles(resolve(pkgRoot, from), nested).flatMap((rel) => {
      const stem = (rel.split('/')[0] ?? '').replace(/\.md$/, '')
      const receivers = declared.filter(([, profile]) => placesAgentFile(profile, stem))
      if (receivers.length === 0) return []
      const text = readFileSync(resolve(pkgRoot, from, rel), 'utf8')
      const source = `${from}/${rel}`
      if (kind === 'agents') {
        const body =
          sibling === null ? located(text) : siblingText(text, sibling, skillNames(pkgRoot), false)
        const stemmed = rel.replace(/\.md$/, '')
        const name = sibling === null ? stemmed : siblingName(stemmed, sibling.prefix)
        return placement.agents.map(({ dir, format }) => {
          const agent = subagentFor(body, format)
          const at = `${dir}/${name}${agent.ext}`
          return {
            path: sibling === null ? at : `${REPO}${at}`,
            content: agent.text,
            source,
          }
        })
      }
      const dirs =
        kind === 'rules' ? (placement.rules === null ? [] : [placement.rules]) : placement.skills
      return dirs.map((dir) => {
        const portable = (body: string): string =>
          kind === 'skills' && !dir.startsWith('.claude/') && rel.endsWith('/SKILL.md')
            ? portableSkill(body)
            : body
        if (sibling === null) {
          return {
            path: `${dir}/${rel}`,
            content:
              kind === 'rules'
                ? ruleText(stem, text, receivers)
                : portable(rel.endsWith('/SKILL.md') ? located(text) : text),
            source,
          }
        }
        const [head = '', ...tail] = rel.split('/')
        const rules = kind === 'rules'
        const renamed = [siblingName(head.replace(/\.md$/, ''), sibling.prefix), ...tail].join('/')
        const content = rules
          ? ruleText(stem, text, receivers)
          : tail.join('/') === 'SKILL.md'
            ? siblingText(text, sibling, skillNames(pkgRoot), true)
            : renameRefs(text, sibling.prefix, skillNames(pkgRoot))
        return {
          source,
          path: `${REPO}${dir}/${renamed}${rules ? '.md' : ''}`,
          content: portable(
            rules || tail.join('/') !== 'SKILL.md'
              ? content
              : content.replace(/^name: .*$/m, `name: ${siblingName(head, sibling.prefix)}`),
          ),
        }
      })
    })
  return [
    ...place('agent/rules', 'rules', false),
    ...place('agent/skills', 'skills', true),
    ...place('agent/agents', 'agents', false),
    ...place('agent/reviewer', 'agents', false),
  ].toSorted((a, b) => a.path.localeCompare(b.path))
}

/**
 * A sibling's skill or subagent as a root session reads it: renamed with the skills, and told under
 * its front matter which directory its paths are relative to.
 */
function siblingText(text: string, sibling: Sibling, skills: readonly string[], skill: boolean) {
  const where = skill ? 'in this skill and its references' : 'below'
  const bin = skill ? " Run `basalt-ui` there: the repo root's bin can be another app's." : ''
  const note = `The app is \`${sibling.appRel}\`: every path ${where} (\`node_modules/\`, \`.basalt/\`, \`docs/design/\`) is relative to that directory.${bin}`
  return withNote(renameRefs(text, sibling.prefix, skills), note)
}

/** The AGENTS block, markers included, or null when the package ships no template. */
export function renderBlock(
  pkgRoot: string,
  manifest: Manifest,
  version: string,
  sibling: Sibling | null = null,
): string | null {
  const profiles = profiledRoots(manifest).map(([, profile]) => profile)
  const site = isSiteManifest(manifest)
  const template = resolve(pkgRoot, blockTemplate(manifest, site))
  if (!existsSync(template)) return null
  const vars: Record<string, string> = {
    BASALT_VERSION: version,
    PROFILE: manifest.profile,
    ...layerVars(renderManaged(pkgRoot, manifest, sibling), manifest, sibling),
  }
  const fill = (_: string, key: string): string => vars[key] ?? `{{${key}}}`
  let block = readFileSync(template, 'utf8')
    .replace(/\{\{(\w+)\}\}/g, fill)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  // A mixed install places the site skill for its site roots: the app block names it beside the app skills.
  if (!site && profiles.includes('site')) block = withSiteSkill(block)
  return sibling === null ? block : renameRefs(block, sibling.prefix, skillNames(pkgRoot))
}

/** Whether the install places a block at all: not once `harnesses` is empty (what `remove` writes). */
export const placesBlock = (manifest: Manifest): boolean => harnessesOf(manifest).length > 0

const names = (harnesses: readonly Harness[]): string => {
  const list = harnesses.map((h) => HARNESS_NAMES[h])
  return list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
}
const code = (s: string): string => `\`${s}\``
const posixRepo = (path: string): string => path.replace(REPO, '')

/** Which listed harness reads a skills directory. */
const SKILL_READERS: Record<string, readonly Harness[]> = {
  '.claude/skills': ['claude-code', 'opencode'],
  '.agents/skills': ['codex', 'opencode', 'pi'],
}

/**
 * The block's placement-dependent text: each rule with the paths it applies to (only Claude Code
 * scopes a rule by path, so the block carries the scope for every other harness), where the skills
 * and the reviewer are, and which harness lints an edit as it is written.
 */
function layerVars(
  units: readonly Unit[],
  manifest: Manifest,
  sibling: Sibling | null,
): Record<string, string> {
  const harnesses = harnessesOf(manifest)
  const placement = placementFor(manifest)
  const site = isSiteManifest(manifest)
  const ruleDirs = [
    ...new Set(
      units
        .filter((u) => u.source?.startsWith('agent/rules/') === true)
        .map((u) => posixRepo(u.path).split('/').slice(0, -1).join('/')),
    ),
  ]
  const skillDirs = placement.skills.map((dir) => {
    const readers = (SKILL_READERS[dir] ?? []).filter((h) => harnesses.includes(h))
    // OpenCode reads both: it is named beside the one placed for it alone.
    const shown =
      placement.skills.length > 1
        ? readers.filter((h) => h !== 'opencode' || dir === '.claude/skills')
        : readers
    return `${code(`${dir}/`)} (${names(shown)})`
  })
  const placedReviewer = units.some(
    (u) =>
      u.source?.startsWith('agent/reviewer/') === true &&
      (u.source.includes('basalt-site-reviewer') === true) === site,
  )
  // A sibling or tokens-only install wires no hook (`renderInstallUnits`), so the block names none.
  const hooked: Harness[] =
    sibling !== null || tokensOnly(manifest)
      ? []
      : [...placement.hooks, ...placement.adapters]
          .map((t) => t.harness)
          .toSorted((a, b) => harnesses.indexOf(a) - harnesses.indexOf(b))
  const unhooked = harnesses.filter((h) => !hooked.includes(h))
  const lintFirst = 'run `basalt-ui lint --changed` before reporting done'
  const hook =
    manifest.hook === false
      ? `Off (\`hook: false\` in \`.basalt/manifest.json\`): ${lintFirst}.`
      : sibling !== null
        ? `None: a sibling install registers none, since the repo root's hooks are the other install's. Run \`basalt-ui lint --changed\` in \`${sibling.appRel}\` after each edit; \`bun run check\` there is the gate.`
        : [
            hooked.length === 0
              ? ''
              : `\`.basalt/hook.mjs\` lints each edit in ${names(hooked)} as it is written and refuses an edit of a managed file.`,
            hooked.includes('codex') ? 'Codex runs it once you trust it in `/hooks`.' : '',
            hooked.includes('pi') ? 'Pi runs it once you trust the project.' : '',
            hooked.includes('opencode')
              ? `OpenCode 1 loads no hook and OpenCode 2 has no end-of-turn re-check: there, ${lintFirst}.`
              : '',
            unhooked.length === 0
              ? ''
              : `${names(unhooked)} ${unhooked.length === 1 ? 'runs' : 'run'} no edit hook here: ${lintFirst}.`,
            '`bun run check` is the gate.',
          ]
            .filter((s) => s !== '')
            .join(' ')
  const load = harnesses.includes('claude-code')
    ? 'Claude Code loads each by its paths; any other agent reads the one whose paths match before it edits'
    : 'each names its paths: read the one that matches before you edit'
  return {
    RULES_AT: ruleDirs.map((dir) => code(`${dir}/`)).join(' and '),
    LOAD: load,
    DESIGN: designPath(manifest),
    REPORT: manifest.report ?? DEFAULT_REPORT,
    SKILLS_AT: skillDirs.join(' and '),
    REVIEWER: placedReviewer
      ? `; the \`basalt-${site ? 'site' : 'design'}-reviewer\` subagent`
      : '',
    HOOK: hook,
  }
}

/** The app block with the site skills named after the app skills. */
function withSiteSkill(block: string): string {
  return block.replace('`/basalt-app`', (app) => `${app}, \`/basalt-site\`, \`/basalt-landing\``)
}

export const HOOK_TEMPLATE = 'agent/templates/hook.mjs.tpl'
const ADAPTER_RUNNER_TEMPLATE = 'agent/templates/hook-run.js.tpl'
const adapterTemplate = (adapter: HookAdapter): string => `agent/templates/${adapter.template}`
/** What a placed plugin file starts with: only a file that does is basalt's to delete. */
const MANAGED_HEADER = '// Managed by basalt-ui:'

/** A harness's plugin file, the shared runner then its own half; null when the package ships neither. */
export function renderAdapter(pkgRoot: string, adapter: HookAdapter): string | null {
  const parts = [ADAPTER_RUNNER_TEMPLATE, adapterTemplate(adapter)].map((rel) =>
    resolve(pkgRoot, rel),
  )
  return parts.every((path) => existsSync(path))
    ? parts.map((path) => readFileSync(path, 'utf8')).join('')
    : null
}
const BLOCK_TEMPLATE = 'agent/templates/AGENTS-block.md.tpl'
/** The block of an install whose every root is a `site`: it names the site set only. */
const SITE_BLOCK_TEMPLATE = 'agent/templates/AGENTS-block.site.md.tpl'
/** The block of a tokens-only install: it places no rules or skills, so it names none. */
const TOKENS_BLOCK_TEMPLATE = 'agent/templates/AGENTS-block.tokens.md.tpl'

const blockTemplate = (manifest: Manifest, site: boolean): string => {
  if (site) return SITE_BLOCK_TEMPLATE
  return tokensOnly(manifest) ? TOKENS_BLOCK_TEMPLATE : BLOCK_TEMPLATE
}

/**
 * What `init` places beside the agent files, rendered for `sync` so a later release reaches it: the
 * hook shim, the basalt entries merged into each listed harness's hook file (every other byte as
 * written), the plugin file of each listed harness that needs one and each token sheet the manifest records, rendered from its flags. All generated. A
 * sibling install registers no hook (its `check-v3` holds the line); an install that runs no lint
 * neither. A hook file no longer wanted (`hook: false`, its harness gone from the list) loses the
 * basalt entries, and `drops` names the files to delete: the shim once nothing runs it, a hook
 * file that held only basalt's entries. `problems` names what could not be rendered.
 */
export function renderInstallUnits({
  root,
  pkgRoot,
  manifest,
  sibling,
  version,
  tokens = true,
}: {
  root: string
  pkgRoot: string
  manifest: Manifest
  sibling: Sibling | null
  version: string
  /** `remove` renders the hook half alone. */
  tokens?: boolean
}): { units: Unit[]; problems: string[]; drops: string[] } {
  const units: Unit[] = []
  const problems: string[] = []
  const drops: string[] = []
  const unhooked = sibling !== null || tokensOnly(manifest)
  const placement = placementFor(manifest)
  const wanted = unhooked ? [] : placement.hooks
  const adapters = unhooked ? [] : placement.adapters
  const read = (path: string): string | null => {
    const abs = resolve(root, path)
    return existsSync(abs) ? readFileSync(abs, 'utf8') : null
  }
  if (wanted.length > 0 || adapters.length > 0) {
    const shim = resolve(pkgRoot, HOOK_TEMPLATE)
    if (existsSync(shim)) {
      units.push({
        path: SHIM,
        content: readFileSync(shim, 'utf8'),
        generated: true,
        source: HOOK_TEMPLATE,
      })
    } else problems.push(`${pkgRoot} ships no ${HOOK_TEMPLATE}`)
  } else if (sibling === null && read(SHIM) !== null) drops.push(SHIM)
  for (const target of HOOK_TARGETS) {
    const existing = read(target.path)
    if (wanted.includes(target)) {
      const merged = mergeSettings(existing, target)
      if ('text' in merged) units.push({ path: target.path, content: merged.text, generated: true })
      else {
        const entries = JSON.stringify({ hooks: hooksObject(target.harness) }, null, 2)
        problems.push(`${merged.error}; merge these hook entries into it by hand:\n${entries}`)
      }
      continue
    }
    const stripped = existing === null || sibling !== null ? null : stripHookEntries(existing)
    if (stripped === '') drops.push(target.path)
    else if (stripped !== null)
      units.push({ path: target.path, content: stripped, generated: true })
  }
  for (const adapter of HOOK_ADAPTERS) {
    if (adapters.includes(adapter)) {
      const content = renderAdapter(pkgRoot, adapter)
      if (content === null) problems.push(`${pkgRoot} ships no ${adapterTemplate(adapter)}`)
      else {
        units.push({
          path: adapter.path,
          content,
          generated: true,
          source: adapterTemplate(adapter),
        })
      }
    } else if (sibling === null && read(adapter.path)?.startsWith(MANAGED_HEADER) === true) {
      drops.push(adapter.path)
    }
  }
  for (const entry of tokens ? manifest.tokens : []) {
    const emitted = renderTokens([...tokenArgv(entry), '--out', entry.out], root, version)
    if ('error' in emitted) problems.push(`${entry.out}: ${emitted.error}`)
    else if ('files' in emitted) {
      for (const { out, content } of emitted.files)
        units.push({ path: out, content, generated: true })
    }
  }
  return { units, problems, drops }
}

/**
 * Every shipped file `sync` and `init` read, relative to the package root: what each profile's
 * render takes its bytes from, the block template, the hook template and the lint presets. The
 * tarball-parity gate asserts each is in the packed artifact.
 */
export function shippedSources(pkgRoot: string): string[] {
  const profiles = ['site', 'bridge', 'parts', 'app'] as const
  const sources = profiles.flatMap((profile) =>
    renderManaged(pkgRoot, {
      profile,
      version: '',
      roots: { src: profile },
      ejected: {},
      managed: {},
      deepRender: [],
      authoredContent: [],
      viewports: [],
      tokens: [],
      rest: {},
    }).flatMap((unit) => (unit.source === undefined ? [] : [unit.source])),
  )
  const presets = profiles.map((profile) => `configs/oxlint-${profile}.json`)
  return [
    ...new Set([
      ...sources,
      BLOCK_TEMPLATE,
      SITE_BLOCK_TEMPLATE,
      TOKENS_BLOCK_TEMPLATE,
      HOOK_TEMPLATE,
      ADAPTER_RUNNER_TEMPLATE,
      ...HOOK_ADAPTERS.map(adapterTemplate),
      ...presets,
    ]),
  ].toSorted()
}
