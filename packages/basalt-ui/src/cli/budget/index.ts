/**
 * The consumer budget, `.basalt/budget.json` (docs/v3/ARCHITECTURE.md section 2, guardrails
 * section 9): the one schema, reader and writer. `init` seeds it, `lint` and `doctor` read it.
 * Nothing here is a verb. It holds the eject ceiling alone: `ejects` goes up only through a raise
 * row naming a consumer (`eject --raise`, G1), and `adopted` counts the ejects that adopted a local
 * file. Waivers and seams have no ceiling: each is a line of the record (`../lint/record`).
 * The file carries `format`; an older format is rewritten by `sync`, which drops the keys and the
 * raise rows format 2 retired, and keys this version does not know are kept (`rest`), so a newer
 * budget survives an older CLI.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { PROFILES } from '../manifest'
import type { Profile } from '../manifest'

export const BUDGET_PATH = '.basalt/budget.json'

/** The format this version writes; a file without the field is format 0. */
export const BUDGET_FORMAT = 2

/** The command that brings the eject ceiling down to the real count: the other half of the hook message. */
export const LOWER_COMMAND = '`basalt-ui eject --lower`'

/** The command that lifts the eject ceiling: the text a breach message hands the reader. */
export const RAISE_COMMAND = '`basalt-ui eject <name> --reason "<why>" --raise "<named consumer>"`'

export type Budget = {
  ejects: number
  adopted: number
  profileFloor: Profile
  /**
   * Root -> the profile it was first declared with, written by `init`: a mixed install's floor per root,
   * so a `tokens` root beside an `app` one does not lower the app's. A root with no entry takes `profileFloor`.
   */
  rootFloors?: Record<string, Profile>
  /** Written by `eject --raise` only (G1): `{ field, from, to, consumer }`. */
  raises: Record<string, unknown>[]
  /** Fields this version does not know, kept so a newer budget survives an older CLI. */
  rest?: Record<string, unknown>
}

export type BudgetRead = { budget: Budget; format?: number } | { error: string }

/** Keys of formats 0 and 1 that format 2 retired, and the `raises` fields that named them. */
const RETIRED: ReadonlySet<unknown> = new Set(['waivers', 'escapes', 'cells'])

const SEED = { ejects: 3, adopted: 0 } as const

/** The section 2 defaults for a profile: three ejects, none adopted. */
export function seedBudget(profile: Profile): Budget {
  return { ...SEED, profileFloor: profile, raises: [] }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0

/** Every key of the file but `format`, in the order `serializeBudget` writes them. */
export const BUDGET_KEYS = ['ejects', 'adopted', 'profileFloor', 'rootFloors', 'raises'] as const

const bad = (why: string): BudgetRead => ({ error: `${BUDGET_PATH}: ${why}` })

/** Parses budget text; an `error` names the first thing wrong. */
export function parseBudget(text: string): BudgetRead {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return bad('not valid JSON')
  }
  if (!isRecord(raw)) return bad('must be a JSON object')
  const format = raw['format'] ?? 0
  if (!isCount(format)) return bad('`format` must be a non-negative integer')
  if (format > BUDGET_FORMAT) {
    return bad(
      `format ${format} is newer than this basalt-ui reads (${BUDGET_FORMAT}); upgrade basalt-ui`,
    )
  }
  for (const key of ['ejects', 'adopted'] as const) {
    if (!(key in raw)) return bad(`missing \`${key}\``)
    if (!isCount(raw[key])) return bad(`\`${key}\` must be a non-negative integer`)
  }
  const { ejects, adopted, profileFloor, rootFloors, raises } = raw
  if (!PROFILES.includes(profileFloor as Profile)) {
    return bad(`\`profileFloor\` must be one of ${PROFILES.join(' | ')}`)
  }
  if (
    rootFloors !== undefined &&
    !(
      isRecord(rootFloors) &&
      Object.values(rootFloors).every((p) => PROFILES.includes(p as Profile))
    )
  ) {
    return bad('`rootFloors` must map a root to a profile')
  }
  if (!Array.isArray(raises) || !raises.every(isRecord)) {
    return bad('`raises` must be an array of objects')
  }
  const known = new Set<unknown>(['format', ...BUDGET_KEYS, ...RETIRED])
  const rest = Object.fromEntries(Object.entries(raw).filter(([key]) => !known.has(key)))
  return {
    format,
    budget: {
      ejects: ejects as number,
      adopted: adopted as number,
      profileFloor: profileFloor as Profile,
      ...(rootFloors === undefined ? {} : { rootFloors: rootFloors as Record<string, Profile> }),
      raises: raises.filter((row) => !RETIRED.has(row['field'])),
      ...(Object.keys(rest).length > 0 ? { rest } : {}),
    },
  }
}

/** The canonical bytes: `format` first, fixed key order, unknown keys last, two-space indent, one trailing newline. */
export function serializeBudget(b: Budget): string {
  const { ejects, adopted, profileFloor, rootFloors, raises, rest } = b
  const floors = rootFloors === undefined ? {} : { rootFloors }
  const body = { format: BUDGET_FORMAT, ejects, adopted, profileFloor, ...floors, raises, ...rest }
  return `${JSON.stringify(body, null, 2)}\n`
}

/** `<dir>/.basalt/budget.json` parsed; a missing file is an error too, never a default. */
export function readBudget(dir: string): BudgetRead {
  let text: string
  try {
    text = readFileSync(resolve(dir, BUDGET_PATH), 'utf8')
  } catch {
    return { error: `${BUDGET_PATH}: not found; \`basalt-ui init\` or \`migrate\` seeds it` }
  }
  return parseBudget(text)
}

export function writeBudget(dir: string, budget: Budget): void {
  const path = resolve(dir, BUDGET_PATH)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, serializeBudget(budget), 'utf8')
}

export type Ceiling = 'ejects' | 'adopted'

/** The budget after a raise: `field` at `max(ceiling, needed)` and one `raises` row appended. */
export function raiseBudget(
  budget: Budget,
  field: Ceiling,
  needed: number,
  consumer: string,
): Budget {
  const from = budget[field]
  const to = Math.max(from, needed)
  return { ...budget, [field]: to, raises: [...budget.raises, { field, from, to, consumer }] }
}

/**
 * The budget after a lowering: each ceiling set to the most any root holds (never below a count that
 * is there, never above the ceiling it had). Null when both ceilings already match.
 */
export function lowerBudget(budget: Budget, counts: Record<Ceiling, number>): Budget | null {
  const ejects = Math.min(budget.ejects, counts.ejects)
  const adopted = Math.min(budget.adopted, counts.adopted)
  return ejects === budget.ejects && adopted === budget.adopted
    ? null
    : { ...budget, ejects, adopted }
}

/** `1 eject is` / `2 ejects are`: the counted figure and its verb agreeing in number (`adopted` has no plural). */
export function countedFigure(name: string, count: number): string {
  const noun = name === 'adopted' || count !== 1 ? name : name.replace(/s$/, '')
  return `${count} ${noun} ${count === 1 ? 'is' : 'are'}`
}

/** Rewrites a budget of an older format in the current one; true when it wrote. */
export function migrateBudget(dir: string): boolean {
  const current = readBudget(dir)
  if ('error' in current || (current.format ?? BUDGET_FORMAT) >= BUDGET_FORMAT) return false
  writeBudget(dir, current.budget)
  return true
}
