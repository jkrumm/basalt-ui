/**
 * What the Forms gallery's pages share: the specimen field a state cell binds, the outline glyphs the
 * buttons carry, and the real data the choice controls list. Prefixed `-`, so the router and the
 * quality matrix skip it.
 */
import { msg } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'
import type { FieldLike } from 'basalt-ui'
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

/**
 * One state cell's field: local state behind FormField's structural `FieldLike` port, with a fixed
 * error for the invalid cell. The whole forms bind TanStack Form through the same port.
 */
export function useSpecimen<T>(initial: T, error?: string): FieldLike<T> {
  const [value, setValue] = useState(initial)
  return {
    state: { value, meta: { errors: error === undefined ? [] : [error] } },
    handleChange: setValue,
    handleBlur: () => {},
  }
}

/** The states every input is shown in. Hover and focus are live on each cell, not pinned. */
export const STATES = ['Rest', 'Filled', 'Invalid', 'Disabled', 'Read-only'] as const
export type State = (typeof STATES)[number]

/** The shown word of each state; `STATES` keeps the English value the cells key on. */
export const STATE_LABELS: Record<State, MessageDescriptor> = {
  Rest: msg`Rest`,
  Filled: msg`Filled`,
  Invalid: msg`Invalid`,
  Disabled: msg`Disabled`,
  'Read-only': msg`Read-only`,
}

/** A 24-unit outline glyph sized by the button (`size-icon`). */
function glyph(paths: ReactNode): (props: { className?: string }) => ReactElement {
  return function Glyph({ className = 'size-icon' }) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {paths}
      </svg>
    )
  }
}

export const Plus = glyph(<path d="M12 5v14M5 12h14" />)
export const Arrow = glyph(<path d="M5 12h14M13 6l6 6-6 6" />)
export const Download = glyph(<path d="M12 4v11M7 10l5 5 5-5M5 20h14" />)
export const Trash = glyph(
  <>
    <path d="M4 7h16" />
    <path d="M10 11v6M14 11v6" />
    <path d="M6 7l1 13h10l1-13M9 7V4h6v3" />
  </>,
)
export const Chevron = glyph(<path d="M6 9l6 6 6-6" />)
export const Link = glyph(
  <>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </>,
)
export const More = glyph(
  <>
    <circle cx="5" cy="12" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
  </>,
)

export const Search = glyph(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </>,
)
export const Mail = glyph(
  <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </>,
)
export const Globe = glyph(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c-3 3-3 15 0 18M12 3c3 3 3 15 0 18" />
  </>,
)

/** Every IANA time zone the runtime knows: a list long enough that a plain select fails it. */
export const TIME_ZONES: readonly string[] = Intl.supportedValuesOf('timeZone')

const LANGUAGE_CODES = [
  'ar',
  'bn',
  'cs',
  'da',
  'de',
  'el',
  'en',
  'es',
  'fa',
  'fi',
  'fr',
  'he',
  'hi',
  'hu',
  'id',
  'it',
  'ja',
  'ko',
  'ms',
  'nl',
  'no',
  'pl',
  'pt',
  'ro',
  'ru',
  'sk',
  'sv',
  'sw',
  'th',
  'tr',
  'uk',
  'vi',
  'zh',
] as const
const namesIn = new Map<string, Intl.DisplayNames>()

/** A language's name in the reader's language, from the runtime's own names. */
export function languageLabel(code: string, locale: string): string {
  const names = namesIn.get(locale) ?? new Intl.DisplayNames([locale], { type: 'language' })
  namesIn.set(locale, names)
  return names.of(code) ?? code
}

/** The codes of the interface languages, in the order of their English names. */
export const LANGUAGES: readonly { value: string }[] = LANGUAGE_CODES.toSorted((a, b) =>
  languageLabel(a, 'en').localeCompare(languageLabel(b, 'en')),
).map((value) => ({ value }))

/** What a translated option list reads its words through: `useLingui`'s `t`. */
export type Translate = (descriptor: MessageDescriptor) => string

type Option = { value: string; label: MessageDescriptor; description?: MessageDescriptor }

/** An option list with its labels and descriptions read in the reader's language. */
export const translateOptions = <T extends Option>(
  t: Translate,
  list: readonly T[],
): (Omit<T, 'label' | 'description'> & { label: string; description?: string })[] =>
  list.map(({ label, description, ...option }) => ({
    ...option,
    label: t(label),
    ...(description === undefined ? {} : { description: t(description) }),
  }))

/** Fewer than ten known values: a `Select`. */
export const ENVIRONMENTS = [
  { value: 'production', label: msg`Production` },
  { value: 'staging', label: msg`Staging` },
  { value: 'preview', label: msg`Preview` },
  { value: 'development', label: msg`Development` },
] as const

export const TEAMS = [
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { value: 'platform', label: 'Platform' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { value: 'payments', label: 'Payments' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { value: 'search', label: 'Search' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { value: 'growth', label: 'Growth' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { value: 'data', label: 'Data' },
] as const

export const TEAM_VALUES: readonly string[] = TEAMS.map((team) => team.value)
export const teamLabel = (value: string): string =>
  TEAMS.find((team) => team.value === value)?.label ?? value

export const STRATEGIES = [
  { value: 'rolling', label: msg`Rolling`, description: msg`Replaces a few instances at a time.` },
  {
    value: 'blue-green',
    label: msg`Blue-green`,
    description: msg`Switches traffic to a full copy at once.`,
  },
  {
    value: 'canary',
    label: msg`Canary`,
    description: msg`Sends a share of traffic first, then the rest.`,
  },
] as const
export type Strategy = (typeof STRATEGIES)[number]['value']

export const EVENTS = [
  { value: 'deploy-started', label: msg`A deploy starts` },
  {
    value: 'deploy-failed',
    label: msg`A deploy fails`,
    description: msg`With the failing step and its log.`,
  },
  { value: 'incident', label: msg`An incident opens` },
  {
    value: 'digest',
    label: msg`The weekly digest`,
    description: msg`Mondays at 9:00 in the workspace time zone.`,
  },
] as const

/** Labels a service already carries somewhere; a new one is created by typing it. */
export const LABELS: readonly string[] = [
  'api',
  'batch',
  'critical',
  'customer-facing',
  'internal',
  'pci',
]

export const SIZES = [
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { value: 's', label: 'S' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { value: 'm', label: 'M' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { value: 'l', label: 'L' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { value: 'xl', label: 'XL' },
] as const

export const later = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
