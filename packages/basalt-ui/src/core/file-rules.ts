/**
 * What a chosen, pasted or dropped file is checked against and how a refusal reads: the limits of
 * `FileUpload`, shared with the parts that take files another way (`Composer`).
 */
import type { Format } from './format'
import type { common } from './messages/common'
import type { upload } from './messages/upload'
import type { Translate } from './messages/use-messages'

/** One file the part refused, with why: `type` (not in `accept`), `size` (over `maxSize`) or `count` (over `maxFiles`, or a second file in single mode). */
export type FileRejection = { file: File; reason: 'type' | 'size' | 'count' }

const UNITS = ['kilobyte', 'megabyte', 'gigabyte'] as const

/** A byte count as `512 B`, `12 kB` or `5 MB` in the locale: one decimal at most, none when whole. */
export function formatSize(format: Format, bytes: number): string {
  // Intl spells the byte unit out (`512 byte`), so below a kilobyte the symbol is written here.
  if (bytes < 1024) return `${format.number(bytes)} B`
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit += 1
  }
  return format.number(value, {
    style: 'unit',
    unit: UNITS[unit],
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  })
}

export const acceptTokens = (accept: string | undefined): string[] =>
  (accept ?? '')
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token !== '')

function matchesAccept(file: File, tokens: readonly string[]): boolean {
  if (tokens.length === 0) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token)
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1))
    return type === token
  })
}

function tokenLabel(token: string, t: UploadText): string {
  if (token.startsWith('.')) return token.slice(1).toUpperCase()
  const [kind = '', sub = ''] = token.split('/')
  if (sub === '*') return t('upload.fileKind', kind)
  const subtype = (sub.split('+')[0] ?? '').split('.').pop() ?? ''
  return subtype.toUpperCase()
}

/** `['pdf', '.png']` as `PDF or PNG`; empty when nothing is restricted. */
function typeLabel(tokens: readonly string[], t: UploadText): string {
  const labels = [
    ...new Set(tokens.map((token) => tokenLabel(token, t)).filter((label) => label !== '')),
  ]
  return labels.length <= 1 ? labels.join('') : t('upload.typeList', ...labels)
}

const sameFile = (a: File, b: File): boolean =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

export type Limits = {
  tokens: readonly string[]
  multiple: boolean
  maxSize: number | undefined
  maxFiles: number | undefined
}

/** Splits a choice into the files to keep and the ones to refuse; pure, so the handler stays flat. */
export function sortFiles(
  incoming: readonly File[],
  current: readonly File[],
  { tokens, multiple, maxSize, maxFiles }: Limits,
  /** Places already used by files the caller does not hold as `File`s. */
  taken = 0,
): { accepted: File[]; rejected: FileRejection[] } {
  const accepted: File[] = []
  const rejected: FileRejection[] = []
  const capacity = multiple ? (maxFiles ?? Infinity) : 1
  const room = multiple ? capacity - current.length - taken : capacity
  for (const file of incoming) {
    if (!matchesAccept(file, tokens)) {
      rejected.push({ file, reason: 'type' })
      continue
    }
    if (maxSize !== undefined && file.size > maxSize) {
      rejected.push({ file, reason: 'size' })
      continue
    }
    if (multiple && [...current, ...accepted].some((kept) => sameFile(kept, file))) continue
    if (accepted.length >= room) {
      rejected.push({ file, reason: 'count' })
      continue
    }
    accepted.push(file)
  }
  return { accepted, rejected }
}

type UploadText = Translate<typeof upload & typeof common>

export function describeRejection(
  { file, reason }: FileRejection,
  limits: Limits,
  format: Format,
  t: UploadText,
): string {
  if (reason === 'size') {
    return t('upload.overSize', file.name, formatSize(format, limits.maxSize ?? 0))
  }
  if (reason === 'count') {
    return t('upload.onlyCount', limits.multiple ? (limits.maxFiles ?? 1) : 1)
  }
  return t('upload.notAccepted', file.name, typeLabel(limits.tokens, t))
}

export function derivedHint(
  { tokens, multiple, maxSize, maxFiles }: Limits,
  format: Format,
  t: UploadText,
): string {
  return t(
    'upload.limits',
    typeLabel(tokens, t),
    maxSize === undefined ? undefined : formatSize(format, maxSize),
    multiple,
    multiple ? maxFiles : undefined,
  )
}
