/**
 * What a 2.x install left in a tree, and which of it is 2.x's own. A leaf: `init` retires with it
 * (`./init/upgrade`) and `doctor` check 13 names what is left. A file counts as unedited only on an
 * exact digest: the old manifest's ledger when it records the path, else the catalog of every agent
 * file 2.x shipped (`./legacy-2x-files`), so a deleted `.basalt/` strands nothing.
 */
import { createHash } from 'node:crypto'

import { LEGACY_2X_FILES } from './legacy-2x-files'

/** The 2.x manifest's `files`: path to the sha256 of what 2.x wrote there. */
export type LegacyLedger = Readonly<Record<string, string>>

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text)
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** The ledger of a 2.x manifest (`files`, no `format`, no `profile`), or null for anything else. */
export function parseLegacyLedger(text: string): LegacyLedger | null {
  const raw = parseObject(text)
  if (raw === null || 'format' in raw || 'profile' in raw) return null
  const files = raw['files']
  return isRecord(files) && Object.values(files).every((d) => typeof d === 'string')
    ? (files as LegacyLedger)
    : null
}

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex')

/** 2.x's own ledger normalisation: marker version blanked, trailing blanks and blank runs collapsed. */
export const normalise2x = (text: string): string =>
  text
    .replaceAll('\r\n', '\n')
    .replace(/(<!-- basalt:begin)\s+\S+(\s*-->)/, '$1$2')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim()

/** A rule's `paths:` block was rendered per install, so the catalog digests a rule without it. */
function withoutRulePaths(text: string): string {
  const front = /^---\n[\s\S]*?\n---\n/.exec(text)?.[0]
  if (front === undefined) return text
  return front.replace(/^paths:\n(?: {2}- .*\n)+/m, '') + text.slice(front.length)
}

/** A rule, skill file or subagent in basalt's own namespace: the only ledger paths `init` may remove by digest. */
export const AGENT_FILE_2X =
  /^\.claude\/(?:rules\/basalt-[\w-]+\.md|agents\/basalt-[\w-]+\.md|skills\/basalt-[\w-]+\/(?:[\w-]+\/)*[\w-]+\.md)$/

/** True when `text` at `path` is exactly what 2.x placed there. */
export function isShipped2x(path: string, text: string, ledger: LegacyLedger | null): boolean {
  const recorded = ledger?.[path]
  if (recorded !== undefined) {
    return sha256(text) === recorded || sha256(normalise2x(text)) === recorded
  }
  const shipped = LEGACY_2X_FILES[path]
  return shipped?.includes(sha256(normalise2x(withoutRulePaths(text)))) ?? false
}

/** The `.oxlintrc.json` 2.x seeded: one `extends` of a preset 3.x does not ship, and nothing else. */
export function isSeededOxlintrc(text: string): boolean {
  const config = parseObject(text)
  const extended = config?.['extends']
  return (
    config !== null &&
    Object.keys(config).length === 1 &&
    Array.isArray(extended) &&
    extended.length === 1 &&
    typeof extended[0] === 'string' &&
    /(?:^|\/)node_modules\/basalt-ui\/configs\/oxlint\.json$/.test(extended[0])
  )
}

/** The forms 2.x told a repo to register: the bin, plain or by path, and the verb. A compound command is not one. */
const GUARD_HOOK_COMMAND =
  /^(?:(?:bunx|npx)(?: --no-install)? basalt-ui|(?:"?\$CLAUDE_PROJECT_DIR"?\/|\.\/)?(?:[\w@.-]+\/)*node_modules\/\.bin\/basalt-ui"?|"\$CLAUDE_PROJECT_DIR\/(?:[\w@.-]+\/)*node_modules\/\.bin\/basalt-ui") guard-hook$/

export const isGuardHookCommand = (command: string): boolean =>
  GUARD_HOOK_COMMAND.test(command.trim())

/** A call of a verb 3.x removed, however the bin is spelt. */
export const REMOVED_VERB_CALL =
  /(?:basalt-ui|BASALT_BIN[^\s]*)["']?\s+(check-theme|guard-hook)(?![\w-])/

/** The keys of the `basalt` object in a `package.json` that only the 2.x guard read. */
export const LEGACY_CONFIG_KEYS = [
  'profile',
  'exempt',
  'exemptRules',
  'include',
  'severity',
  'spacingSteps',
  'forbiddenAccents',
  'rawRadius',
  'rawSurface',
  'cardWithBorder',
  'offSystemSurfaceVar',
  'mantineShadeIndex',
  'rawHtmlLayout',
  'inlineSpacing',
  'inlineDisplay',
  'rawMotionValue',
  'rawFormControl',
  'sub16InputFont',
] as const
