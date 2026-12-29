/**
 * The oxlint preset, built from the rule table (guardrails sections 6, 9, 10): which ids run at
 * which profile, the options each profile writes, the zones a rule is off in, the shadcn rules and
 * the jsx-a11y component map. Nothing here lists an id or an option by hand; `presetInput(table)`
 * is the one source and `scripts/gen-oxlint.ts` writes the result to `configs/oxlint-<profile>.json`.
 *
 * Pure data in, config out: the generator reads the files (pins, contracts, `SLOTS`) and passes
 * them in, so `sync` can call the same builder with a manifest's roots and ejected paths.
 */
import { UI_SDK_PARTS } from '../ui/slots'
import { siteClasses } from './generated/site-classes'
import { zoneAPremixed, zoneATokenClasses } from './generated/zone-a'
import { mergeOverrides } from './merge-overrides'
import type { PresetInput, Profile, RuleTable } from './rule-table'
import { PLUGIN_NAME, presetInput } from './rule-table'
import { ALLOWED_STRINGS, RESTRICTED_PROPS } from './rules/structure/label-literal'

/** `tokens` has no oxlint preset (guardrails section 6); the other four ship as files. */
export type PresetProfile = 'tokens' | 'bridge' | 'parts' | 'app' | 'site'
export const SHIPPED_PROFILES = [
  'bridge',
  'parts',
  'app',
  'site',
] as const satisfies readonly Profile[]

/** The five bought token rules every shipped profile runs. */
export const SHADCN_TOKEN_RULES = [
  'no-raw-colors',
  'no-arbitrary-values',
  'no-unknown-classes',
  'no-inline-styles',
  'require-static-classes',
] as const
export const SHADCN_RESTYLE = 'no-restyle'

/**
 * The React Compiler rules, its sibling `no-constant-binary-expression`, and the two React rules
 * every component depends on. `parts` and `app` run them at `error` (`CORE_RULES`, but for
 * `OFF_REACT_RULES`). The repo's own lint config (`.oxlintrc.json`) also turns off `react/globals`,
 * `react/immutability` and `react/refs`.
 */
export const REACT_RULES = [
  'react/globals',
  'react/immutability',
  'react/incompatible-library',
  'react/preserve-manual-memoization',
  'react/refs',
  'react/set-state-in-effect',
  'no-constant-binary-expression',
  'react/rules-of-hooks',
  'react/jsx-key',
] as const

/** `REACT_RULES` no preset runs: Bun 1.5's `react/refs` reports ref reads oxlint's does not. */
export const OFF_REACT_RULES: readonly (typeof REACT_RULES)[number][] = ['react/refs']

/**
 * Core oxlint rules a profile runs (not the plugin's): `no-use-before-define` at `parts` and `app`
 * flags a binding read before its declaration, a closure above a later `const` included (n18's
 * `announce` read a `const` three lines below it and threw on the first focus). Functions, classes
 * and types hoist, so they stay allowed. A closure that provably runs later (a submit handler
 * clearing a draft built below it) is the one shape it reports falsely: waive that line with a
 * reason. `REACT_RULES` run beside it. All are managed ids like the plugin's (`isManagedRuleId`).
 */
export const CORE_RULES: Readonly<Record<string, readonly [string, ...unknown[]]>> = {
  'no-use-before-define': [
    'error',
    { functions: false, classes: false, typedefs: false, variables: true },
  ],
  ...Object.fromEntries(REACT_RULES.map((rule) => [rule, ['error'] as const])),
  ...Object.fromEntries(OFF_REACT_RULES.map((rule) => [rule, ['off'] as const])),
}

/** oxlint's half of the literal-text guard; `basalt/label-literal` covers what it cannot see. */
export const JSX_LITERALS_RULE = 'react/jsx-no-literals'

export const JSX_LITERALS_OPTIONS: Readonly<Record<string, unknown>> = {
  noStrings: true,
  ignoreProps: true,
  allowedStrings: ALLOWED_STRINGS,
  restrictedAttributes: RESTRICTED_PROPS,
  elementOverrides: { Trans: { allowElement: true } },
}

/** An app that declares two or more languages is held to literal-free text. */
export const isTranslated = (manifest: { locales?: readonly string[] } | null): boolean =>
  (manifest?.locales?.length ?? 0) > 1

/** Test files seed literal text as input and expect it back: the text guards stand down there. */
const TEST_GLOBS = ['**/*.test.{ts,tsx,js,jsx}', '**/*.spec.{ts,tsx,js,jsx}']

/**
 * True when a file of this install lints at `parts` or `app`, so `REACT_RULES` are the preset's to
 * hold. A `bridge` or `site` install leaves them to oxlint's defaults and the app's own config. With
 * no readable manifest the answer is yes.
 */
export function holdsReactRules(
  manifest: { profile: string; roots?: Readonly<Record<string, string>> } | null,
): boolean {
  if (manifest === null) return true
  const profiles = [manifest.profile, ...Object.values(manifest.roots ?? {})]
  return profiles.some((profile) => (CORE_PROFILES as readonly string[]).includes(profile))
}

/**
 * The preset's whole rule list: the plugin's (`basalt/*`), shadcn's (`shadcn/*`) and `CORE_RULES`,
 * which oxlint also spells `eslint/<id>` (and `react-hooks/<id>` for a hooks rule). `doctor` check 11
 * refuses one set by hand in `.oxlintrc.json`, and the record lists a reasoned waiver of one.
 * `translated` adds `react/jsx-no-literals`, which the preset holds only for such an install.
 */
export function isManagedRuleId(id: string, react = true, translated = false): boolean {
  if (id.startsWith('basalt/') || id.startsWith('shadcn/')) return true
  const name = coreRuleName(id)
  if (translated && name === JSX_LITERALS_RULE) return true
  if (!react && isReactRule(name)) return false
  return Object.hasOwn(CORE_RULES, name)
}

const isReactRule = (name: string): boolean => (REACT_RULES as readonly string[]).includes(name)

/**
 * An id as `CORE_RULES` keys it: no `eslint/` prefix, and `react/` for `react-hooks/`, which oxlint
 * accepts as an alias of every `react/` rule.
 */
const coreRuleName = (id: string): string =>
  id.replace(/^eslint\//, '').replace(/^react-hooks\//, 'react/')
const CORE_PROFILES: readonly PresetProfile[] = ['parts', 'app']
const SHADCN_RULES = [...SHADCN_TOKEN_RULES, SHADCN_RESTYLE] as const

/** The npm specifiers oxlint loads as JS plugins; the shipped file extends from a consumer's tree. */
export const JS_PLUGINS = ['basalt-ui/lint', 'basalt-ui/lint/shadcn'] as const

/** `no-restyle` recognises primitives by import specifier: basalt's own at parts and app. */
export const PARTS_COMPONENT_IMPORTS = ['^basalt-ui/ui/'] as const
/** At bridge it recognises only the app's own `components/ui` (zone V is where they live). */
export const BRIDGE_COMPONENT_IMPORTS = ['(?:^|/)components/ui(?:/|$)'] as const
/** At site, basalt's own primitives and static parts: the site parts are basalt's, never a restyle. */
export const SITE_COMPONENT_IMPORTS = ['^basalt-ui/(?:ui/|static(?:/|$))'] as const
/** The profiles that carry bridge's shape: bridge's rule options, no restyle contracts, zone V. */
const BRIDGE_LIKE: readonly PresetProfile[] = ['bridge', 'site']
const componentImportsAt = (profile: PresetProfile): readonly string[] =>
  profile === 'bridge'
    ? BRIDGE_COMPONENT_IMPORTS
    : profile === 'site'
      ? SITE_COMPONENT_IMPORTS
      : PARTS_COMPONENT_IMPORTS
/** The profile's options for a rule with a zone's `formsOff` added to the profile's own. */
function zoneOptions(
  input: ReturnType<typeof presetInput>,
  {
    profile,
    name,
    ids,
  }: { profile: Exclude<PresetProfile, 'tokens'>; name: string; ids: readonly string[] },
): object {
  const own = input.options[profile][name]?.[0] as { formsOff?: readonly string[] } | undefined
  return { ...own, formsOff: [...(own?.formsOff ?? []), ...ids] }
}

/**
 * Zones E and S: a rule that stays on but loses single forms there gets `formsOff` in its options,
 * written per profile so the options the profile gives the rule (`bridge`'s gate) are kept.
 */
function formZones(files: readonly string[], inputs: PresetInputs): Override[] {
  const input = presetInput(inputs.table)
  const formsOff: Record<string, string[]> = {}
  for (const zone of ['ejected', 'seed'] as const) {
    for (const [name, ids] of Object.entries(input.formsOff[zone])) {
      formsOff[name] = [...new Set([...(formsOff[name] ?? []), ...ids])]
    }
  }
  const byProfile = new Map<PresetProfile, string[]>()
  for (const file of files) {
    const profile = profileOfPath(file, inputs)
    byProfile.set(profile, [...(byProfile.get(profile) ?? []), file])
  }
  return [...byProfile].flatMap(([profile, group]) => {
    if (profile === 'tokens') return []
    const rules: Rules = {}
    for (const [name, ids] of Object.entries(formsOff)) {
      if (!input.profiles[profile].includes(name)) continue
      rules[name] = [levelOf(input, name), zoneOptions(input, { profile, name, ids })]
    }
    return Object.keys(rules).length > 0 ? [{ files: group, rules }] : []
  })
}

/** Zone V: the console's own shadcn files, a bridge-only zone (section 6). */
export const VENDORED_GLOB = '**/components/ui/**'

/**
 * `no-arbitrary-values` passes a grid track list: `grid-cols-[auto_1fr]` carries no length. A length
 * inside one is `basalt/tw-off-law` `track-length`'s. An entry with `:` is a full-token glob, so the
 * variant spellings are listed too.
 */
export const GRID_TRACKS = [
  'grid-cols-[*]',
  'grid-rows-[*]',
  '*:grid-cols-[*]',
  '*:grid-rows-[*]',
] as const

/**
 * `no-unknown-classes` leaves a viewport variant to `basalt/viewport-keyed`: its advice (declare it
 * with `@custom-variant`) would re-add what that rule bans, and the token would be reported twice. An
 * entry with `:` is a full-token glob, so each breakpoint is listed bare and behind any other variant.
 */
const VIEWPORT_VARIANTS = ['sm', 'md', 'lg', 'xl', '2xl'].flatMap((bp) => [
  bp,
  `max-${bp}`,
  `min-${bp}`,
])
export const VIEWPORT_ALLOW = [...VIEWPORT_VARIANTS, 'min-[*]', 'max-[*]'].flatMap((variant) => [
  `${variant}:*`,
  `*:${variant}:*`,
])

/**
 * `no-raw-colors` reads `shadow-<anything>` as a color utility and flags the shadow sizes; the
 * sizes are not colors. `shadow-<color>` stays checked. Limit: the rule cannot tell a type step
 * (`text-title`) from a color name, so an unknown `text-*` is still called out as a color.
 */
const SHADOW_SIZES = ['2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', 'inner', 'none'].map(
  (size) => `shadow-${size}`,
)

/**
 * A pre-mixed token carries its alpha already; `basalt/tw-off-law` `alpha-on-premixed` owns the
 * `bg-accent/60` report, so `no-raw-colors` lets the pre-mixed theme classes through (an entry
 * matches the token without its `/NN` modifier). The names are the theme's (`accent`, `border`),
 * never the token's (`hover`, `hairline`): `bg-hover` is no class.
 */
const PREMIXED_ALPHA = zoneAPremixed.map((name) => `*-${name}`)

/**
 * A `--basalt-*` token name written as a class (`bg-hover`, `bg-canvas`) is no class: the theme reads the
 * token under another name. Both color messages print the class for each such token (lint-4.14),
 * generated from the `@theme inline` map, so `bg-hover` is told `bg-accent`, not its nearest spelling.
 */
const TOKEN_CLASSES = `Token names are not classes: ${Object.entries(zoneATokenClasses)
  .map(([token, cls]) => `${token} is ${cls}`)
  .join(', ')}.`

/** oxlint validates a JS plugin's options against its schema: shadcn caps `message` at 500 characters. */
export const SHADCN_MESSAGE_MAX = 500

/**
 * The `message` option of the bought rules, where the rule's own advice names a fix another shipped
 * rule reports (lint-1.16): `use margin here` against app-spacing, `w-120` against fixed-width, a new
 * `--color-<name>` against the derived palette, `declare it with @utility` against the stylesheet's
 * at-rule ban (lint-3.12). `{{suggestions|...}}` is a universal slot, so it never prints raw.
 *
 * Bridge's `no-raw-colors` names its fix by role and prints no `{{suggestions}}` (lint-4.13): shadcn
 * picks them by color distance alone and keeps the token's variants (`withBase`), so `dark:bg-gray-900`
 * got `dark:bg-primary` (dark-fork), `text-gray-400` got `text-dim-bar` (status-fill-as-text) and a
 * border got `border-seq-1`, and the rule takes no option to filter them. The role list holds only
 * classes the bridge class forms pass.
 */
export const SHADCN_MESSAGES: Readonly<
  Partial<Record<PresetProfile, Readonly<Record<string, string | Record<string, string>>>>>
> = (() => {
  const owned = {
    'no-restyle': {
      spacing:
        '"{{className}}" is not allowed on <{{component}}>: it owns its spacing. Use its size prop if it has one, or gap-* on the parent for space around it.',
    },
    // One string for every kind of value (the option takes no per-kind form), so it names the fix by kind;
    // only a spacing value takes a ladder step, which is what app-spacing would reject on a margin.
    'no-arbitrary-values':
      '"{{className}}" hardcodes an off-token value. By kind: a color comes from Status, Badge, DeltaBadge or a Num tone; overflow is ui/scroll-area, or the page owns the scroll; space around an element is gap on the parent; a spacing value is a step of the spacing ladder (integers, halves below 4); a width belongs to the parent container, and one computed from data is BarList, ui/progress or ui/meter.',
    'no-raw-colors': `"{{className}}" is no color the theme declares. ${TOKEN_CLASSES} Otherwise app color comes from Status, Badge, DeltaBadge or a Num tone; the palette is derived, so no color is declared per app. A shadow or a type step is not a color: check its spelling.`,
    // One string for the four reports (a property, a dynamic object, a raw color in a custom
    // property, a `<style>` element). shadcn's own text sends a dynamic value to a custom property,
    // which this rule does not read: a bar sized through one (`w-(--w)`, `grow-(--g)`) is
    // `basalt/primitive-bypass`'s html-data-marks, so this text claims no custom-property route
    // (lint-5.6, lint-10.4).
    'no-inline-styles':
      'An inline style sets a value outside the design system. A bar, column or mark sized from data is BarList from basalt-ui/cards, ui/progress, ui/meter or a chart kind; a mark placed from state is a custom property a class reads (style={vars({ "--x": v })}, vars from basalt-ui); any other value is a class, or a theme token in CSS.',
    // One string for the unknown class and the unknown variant; `rounded-card` is surface-recipe's to report.
    'no-unknown-classes': `"{{className}}" is no class or variant this project's Tailwind knows. ${TOKEN_CLASSES} Nearest spelling: {{suggestions|none}}. A radius is rounded-ctrl or rounded-chip; a card surface is owned by Card and Inset; no class or variant is declared per app.`,
  }
  const bridge = {
    'no-raw-colors': `"{{className}}" is a raw color. Use one theme class with no dark: variant (tokens switch per scheme): ink is text-foreground or text-muted-foreground, status text text-good or text-brand, a surface bg-background, bg-card or bg-popover, a line border-border. ${TOKEN_CLASSES} No color is added per app.`,
  }
  return { bridge, site: bridge, parts: owned, app: owned }
})()

/** One `shadcn/no-restyle` contract, generated from a primitive's cva table. */
export type Contract = {
  readonly pattern: string
  readonly allow: readonly string[]
  readonly deny: readonly string[]
  readonly message: string
}

export type PresetInputs = {
  readonly table: RuleTable
  readonly pins: { readonly oxlint: string; readonly shadcnLint: string }
  /** Generated from the cva tables; the contract list is empty until `ui/*` exists. */
  readonly contracts: readonly Contract[]
  /** `SLOTS`: every `basalt-ui/ui/*` module and the `data-slot` of each part it renders. */
  readonly uiSlots: Readonly<Record<string, readonly string[]>>
  /** The default profile of the repo (`manifest.profile`). */
  readonly profile: PresetProfile
  /** `manifest.roots`: a path to the profile its files lint at (E6). */
  readonly roots?: Readonly<Record<string, PresetProfile>>
  /**
   * The preset applies to `roots` only: the top level turns every rule it owns off, and each root
   * (one at the default profile too) switches its profile's rules on through an override. Server, CLI
   * and test code beside the app then stays on the base. Unset, the default profile covers every file.
   */
  readonly scoped?: boolean
  /**
   * The roots that hold a `components/ui` folder, for a scoped preset written next to the files it
   * lints. A bridge-like root outside the list gets no zone V block (it would switch rules off for
   * files that do not exist). Unset: every bridge-like root gets one, as in the shipped files.
   */
  readonly vendored?: readonly string[]
  /** Zone E: `manifest.ejected[*].path`. */
  readonly ejected?: readonly string[]
  /** Zone S: seeds, in basalt-ui's own repo only. */
  readonly seeds?: readonly string[]
  /** Zone B: `manifest.bespoke`, directories that draw their own surface. */
  readonly bespoke?: readonly string[]
  /** The manifest declares two or more `locales`: the literal-text guards run. */
  readonly translated?: boolean
  /** `manifest.wordModules`: a site root's words modules, where the literal-text guards stand down. */
  readonly wordModules?: readonly string[]
  /** `manifest.classPrefixes`: third-party class prefixes (`maplibregl-`) `no-unknown-classes` lets through. */
  readonly classPrefixes?: readonly string[]
}

type Rules = Record<string, unknown>
export type Override = { files: string[]; rules: Rules }
export type PresetConfig = {
  extends?: string[]
  options?: Record<string, unknown>
  categories?: Record<string, string>
  plugins: string[]
  jsPlugins: string[]
  settings: Record<string, unknown>
  rules: Rules
  overrides: Override[]
}

const qualified = (rule: string): string => `shadcn/${rule}`

const ERROR_LEVELS: ReadonlySet<unknown> = new Set(['error', 'deny', 2])

/**
 * True when a consumer config that sets `id` to `setting` changes what the preset holds: any
 * setting of a managed id. A `REACT_RULES` id at a bare `error` is the one exception, since the
 * app's own config may already run it (create-vite writes `react/rules-of-hooks`) and that weakens
 * nothing. Options can narrow a rule, so `error` with options is a setting like any other.
 */
export function isManagedRuleSetting(
  id: string,
  setting: unknown,
  react = true,
  translated = false,
): boolean {
  if (!isManagedRuleId(id, react, translated)) return false
  const bare = Array.isArray(setting) && setting.length === 1 ? setting[0] : setting
  return !(isReactRule(coreRuleName(id)) && ERROR_LEVELS.has(bare))
}

/** The ids a `rules` table sets that the preset holds (`isManagedRuleSetting`). */
export function managedSettings(rules: unknown, react = true, translated = false): string[] {
  if (typeof rules !== 'object' || rules === null || Array.isArray(rules)) return []
  return Object.entries(rules).flatMap(([id, setting]) =>
    isManagedRuleSetting(id, setting, react, translated) ? [id] : [],
  )
}

// ── jsx-a11y component map ───────────────────────────────────────────────────────────────────────

/** `toggle-group` → `ToggleGroup`: the export name of a part, as the no-restyle contracts name it. */
export const pascal = (slot: string): string =>
  slot
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('')

/**
 * Parts that are controls of their own, by part name (the kebab-case of the export, whatever slot UI SDK
 * gives it): the primitive library gives each its role and its keys, which differ
 * from a native `button` or `input` (a combobox, a menu item, a tab). Each maps to its own name, so
 * jsx-a11y reads neither a static box under its click handler nor a native element's ARIA rules.
 */
const OWN_ROLE_SLOTS: ReadonlySet<string> = new Set([
  'accordion-trigger',
  'alert-dialog-trigger',
  'autocomplete-input',
  'autocomplete-item',
  'checkbox',
  'collapsible-trigger',
  'combobox-input',
  'combobox-item',
  'dialog-close',
  'dialog-trigger',
  'menu-checkbox-item',
  'menu-item',
  'menu-radio-item',
  'menu-trigger',
  'popover-trigger',
  'radio',
  'resizable-handle',
  'segmented-item',
  'select-item',
  'select-trigger',
  'sheet-close',
  'sheet-trigger',
  'slider',
  'switch',
  'tabs-trigger',
  'toast-close',
  'toolbar-button',
])

/**
 * The native element a part renders as, by part name, for the parts that render one jsx-a11y reads differently
 * from a `div`. Every other part maps to `div`, which keeps the interaction rules on a wrapper.
 * The three overlay popups map to `dialog`, which jsx-a11y lets carry a key handler (a page's own
 * arrow keys in a lightbox). `field-label` stays a `div`: its `Field` associates it with the control, which
 * `label-has-associated-control` cannot read.
 */
const NATIVE_ELEMENT: Readonly<Record<string, string>> = {
  button: 'button',
  pressable: 'button',
  'swatch-button': 'button',
  'copy-button': 'button',
  'change-mark': 'button',
  input: 'input',
  'password-input': 'input',
  textarea: 'textarea',
  'native-select': 'select',
  'number-field': 'input',
  form: 'form',
  'dialog-content': 'dialog',
  'alert-dialog-content': 'dialog',
  'sheet-content': 'dialog',
  fieldset: 'fieldset',
  'fieldset-legend': 'legend',
  kbd: 'kbd',
  table: 'table',
  'table-header': 'thead',
  'table-body': 'tbody',
  'table-row': 'tr',
  'table-head': 'th',
  'table-cell': 'td',
  'table-caption': 'caption',
}

/**
 * `settings.jsx-a11y.components`: every `ui/*` part, so native rules see through the wrapper. A part's
 * name is its slot, but on UI SDK (`uiSdkParts`), where the slot is the library's.
 */
export function a11yComponents(
  uiSlots: Readonly<Record<string, readonly string[]>>,
  uiSdkParts: typeof UI_SDK_PARTS = UI_SDK_PARTS,
): Record<string, string> {
  const parts = Object.entries(uiSlots).flatMap(([module, slots]) => {
    const moved = uiSdkParts[module]
    return moved === undefined ? slots : Object.keys(moved)
  })
  return Object.fromEntries(
    parts
      .toSorted()
      .map((part) => [
        pascal(part),
        OWN_ROLE_SLOTS.has(part) ? pascal(part) : (NATIVE_ELEMENT[part] ?? 'div'),
      ]),
  )
}

/**
 * The settings the preset's rules read. oxlint drops a config's `settings` through `extends`, so
 * the app's own config carries them too (`cli/lint-settings.ts`).
 */
export const ruleSettings = (uiSlots: Readonly<Record<string, readonly string[]>>) => ({
  shadcn: { themeImports: ['^basalt-ui/'] },
  'jsx-a11y': { components: a11yComponents(uiSlots) },
})

// ── rules per profile ────────────────────────────────────────────────────────────────────────────

const on = (options: readonly unknown[] | undefined, level = 'error'): unknown =>
  options && options.length > 0 ? [level, ...options] : level

/** The level the table writes a basalt rule at: `warn` for a rule in its first release. */
const levelOf = (input: PresetInput, name: string): 'warn' | 'error' =>
  input.grace.includes(name) ? 'warn' : 'error'

function restyleOptions(profile: PresetProfile, contracts: readonly Contract[]): unknown {
  const message = SHADCN_MESSAGES[profile]?.[SHADCN_RESTYLE]
  return [
    'error',
    {
      allow: ['layout'],
      ...(message === undefined ? {} : { message }),
      componentImports: componentImportsAt(profile),
      contracts: BRIDGE_LIKE.includes(profile) ? [] : contracts,
    },
  ]
}

/** A bought token rule at a profile: `error`, with the options it carries there. */
function shadcnRule(profile: PresetProfile, rule: string, inputs: PresetInputs): unknown {
  const message = SHADCN_MESSAGES[profile]?.[rule]
  const options: Record<string, unknown> = {}
  if (rule === 'no-arbitrary-values') options['allow'] = [...GRID_TRACKS]
  // It finds a design-system component as `no-restyle` does; with no option it reads only a
  // components.json ui directory, which a basalt app has none of, and never fires (lint-8.6).
  if (rule === 'require-static-classes')
    options['componentImports'] = [...componentImportsAt(profile)]
  if (rule === 'no-raw-colors') options['allow'] = [...SHADOW_SIZES, ...PREMIXED_ALPHA]
  if (rule === 'no-unknown-classes') {
    const prefixes = inputs.classPrefixes ?? []
    // The rule reads the Tailwind sheet its file's own root imports. A site has none (the integration
    // injects it), and a parts root nested in an app's has none beside it (the sheet sits in the sibling
    // root), so the rule falls back to a grammar that lacks the package's own utilities and theme names
    // (`rounded-ctrl`): they are allowed by list (`gen-site-classes.ts`). Bridge brings its own sheet.
    const own = profile === 'bridge' ? [] : siteClasses
    options['allow'] = [...VIEWPORT_ALLOW, ...own, ...prefixes.flatMap((p) => [`${p}*`, `*:${p}*`])]
  }
  if (message !== undefined) options['message'] = message
  return on(Object.keys(options).length > 0 ? [options] : undefined)
}

/**
 * Every rule the preset can set, each `off`: the base a profile's rules are written over. A
 * `REACT_RULES` entry is written `off` only where another part of the manifest switches it on (a
 * `bridge` root in an `app` repo): oxlint runs some of them by default, and a preset with no
 * `parts` or `app` file leaves them as they are.
 */
function allOff(inputs: PresetInputs): Rules {
  const profiles = [inputs.profile, ...Object.values(inputs.roots ?? {})]
  const standDown = profiles.some((profile) => CORE_PROFILES.includes(profile))
  const react: ReadonlySet<string> = new Set(REACT_RULES)
  return Object.fromEntries(
    [
      ...Object.keys(inputs.table).map((id) => `${PLUGIN_NAME}/${id}`),
      ...SHADCN_RULES.map(qualified),
      ...Object.keys(CORE_RULES).filter((name) => standDown || !react.has(name)),
      ...(inputs.translated === true ? [JSX_LITERALS_RULE] : []),
    ].map((name) => [name, 'off']),
  )
}

/** The rules a profile switches on, written over the all-off base so a root can stand any down. */
export function rulesFor(profile: PresetProfile, inputs: PresetInputs): Rules {
  const rules = allOff(inputs)
  if (profile === 'tokens') return rules
  const input = presetInput(inputs.table)
  const waiting: ReadonlySet<string> = new Set(inputs.translated ? [] : input.needsLocales)
  for (const name of input.profiles[profile]) {
    if (!waiting.has(name)) rules[name] = on(input.options[profile][name], levelOf(input, name))
  }
  if (inputs.translated === true) rules[JSX_LITERALS_RULE] = ['error', JSX_LITERALS_OPTIONS]
  for (const rule of SHADCN_TOKEN_RULES) rules[qualified(rule)] = shadcnRule(profile, rule, inputs)
  rules[qualified(SHADCN_RESTYLE)] = restyleOptions(profile, inputs.contracts)
  if (CORE_PROFILES.includes(profile))
    for (const [name, setting] of Object.entries(CORE_RULES)) rules[name] = [...setting]
  return rules
}

// ── zones ────────────────────────────────────────────────────────────────────────────────────────

const offAll = (names: readonly string[]): Rules => Object.fromEntries(names.map((n) => [n, 'off']))

const literalsOff = (inputs: PresetInputs): Rules =>
  inputs.translated === true ? { [JSX_LITERALS_RULE]: 'off' } : {}

/**
 * `manifest.wordModules`: the modules a site root keeps a language's words in, off for both halves of
 * the literal-text guard.
 */
function wordModuleZone(files: readonly string[]): Override {
  return {
    files: [...files],
    rules: { [JSX_LITERALS_RULE]: 'off', [`${PLUGIN_NAME}/label-literal`]: 'off' },
  }
}

/**
 * Zones E and S: eject transfers structure, never tokens. The file is the primitive, so the rules that
 * police how a primitive is built from structure go off: the ones in the table, `no-restyle`, and the
 * bought `no-arbitrary-values`, `no-inline-styles` (a primitive's geometry is calc, anchor and
 * position values and a virtualised list's measured height) and `require-static-classes` (a seed
 * builds its classes with `cva` and merges the caller's `className`, the shape that rule cannot
 * read). The color rules stay on.
 */
function structureZone(files: readonly string[], inputs: PresetInputs): Override {
  const input = presetInput(inputs.table)
  const names = [...new Set([...input.zonesOff.ejected, ...input.zonesOff.seed])]
  return {
    files: [...files],
    rules: {
      ...offAll(names),
      [qualified(SHADCN_RESTYLE)]: 'off',
      [qualified('no-arbitrary-values')]: 'off',
      [qualified('no-inline-styles')]: 'off',
      [qualified('require-static-classes')]: 'off',
      ...literalsOff(inputs),
    },
  }
}

/** Zone V: the console's own shadcn files, where the class rules and the bought rules are off. */
function vendoredZone(files: string, inputs: PresetInputs): Override {
  const input = presetInput(inputs.table)
  return {
    files: [files],
    rules: {
      ...offAll([...input.zonesOff.vendored, ...SHADCN_RULES.map(qualified)]),
      ...literalsOff(inputs),
    },
  }
}

const rootGlob = (root: string): string => {
  const clean = root.replace(/\/+$/, '')
  return clean === '.' || clean === '' ? '**' : `${clean}/**`
}

/** The profile an ejected file lints at: its longest declared root, else the default. */
function profileOfPath(path: string, inputs: PresetInputs): PresetProfile {
  const own = Object.entries(inputs.roots ?? {})
    .filter(
      ([root]) => root === '.' || path === root || path.startsWith(`${root.replace(/\/+$/, '')}/`),
    )
    .toSorted(([a], [b]) => b.length - a.length)[0]
  return own?.[1] ?? inputs.profile
}

/**
 * Zone B for `manifest.bespoke`: a directory that draws its own surface (a game table, a seating
 * plan, a canvas renderer) positions and draws marks from state, so the forms marked off in
 * `bespoke` (positioned geometry, hand-drawn marks, a chart package no kind covers) go off in
 * `formsOff` for its files, per the profile its files lint at.
 * Every other rule and form stays on, `shadcn/no-inline-styles` included: a mark is placed through a
 * custom property a class reads (`left-(--x)`), not an inline `left`. `shadcn/require-static-classes` is
 * the one bought rule off here: it refuses a CSS-module member as a class (`className={styles.reset}`).
 */
function bespokeZones(dirs: readonly string[], inputs: PresetInputs): Override[] {
  const input = presetInput(inputs.table)
  return dirs.flatMap((dir) => {
    const profile = profileOfPath(dir, inputs)
    if (profile === 'tokens') return []
    const rules: Rules = {}
    for (const [name, ids] of Object.entries(input.formsOff.bespoke)) {
      if (!input.profiles[profile].includes(name)) continue
      rules[name] = [levelOf(input, name), zoneOptions(input, { profile, name, ids })]
    }
    // The bought rule reads only a static class string or a one-hop variable: a CSS-module member
    // (`className={styles.reset}`) is refused. A surface the app draws itself owns its ink, so the
    // design-system component's class is not read here. The trade-off: a class built at runtime on
    // that component (a concatenation, a map lookup) is no longer checked in the zone, and Tailwind
    // never emits it. The class-token rules still run on static strings.
    rules[qualified('require-static-classes')] = 'off'
    return Object.keys(rules).length > 0 ? [{ files: [rootGlob(dir)], rules }] : []
  })
}

/**
 * Zone E for `manifest.ejected`: the structure block, plus `import-boundary` told which files are
 * owned copies (so a copy may hold its own `@base-ui` import) where that rule runs at all.
 */
function ejectedZones(ejected: readonly string[], inputs: PresetInputs): Override[] {
  const zones = [structureZone(ejected, inputs), ...formZones(ejected, inputs)]
  const boundary = ejected.filter((path) => {
    const profile = profileOfPath(path, inputs)
    return profile === 'parts' || profile === 'app'
  })
  const name = `${PLUGIN_NAME}/import-boundary`
  const input = presetInput(inputs.table)
  // One block per profile: an override replaces the rule's options, so it keeps the profile's own.
  for (const profile of ['parts', 'app'] as const) {
    const files = boundary.filter((path) => profileOfPath(path, inputs) === profile)
    if (files.length === 0) continue
    const own = input.options[profile][name]?.[0] as object | undefined
    zones.push({ files, rules: { [name]: ['error', { ...own, ejected: files }] } })
  }
  return zones
}

// ── the preset ───────────────────────────────────────────────────────────────────────────────────

/**
 * `control-has-associated-label` reads the empty element of a `render={<Button />}` and an empty
 * `TableCell` as a control with no name; eslint-plugin-jsx-a11y's recommended set leaves it off.
 */
const A11Y_OFF: Rules = { 'jsx-a11y/control-has-associated-label': 'off' }

/**
 * TanStack file routes keep their component unexported (an exported one is not code-split) beside
 * `export const Route`; `react/only-export-components` warns on that, so it is off under `routes/`.
 */
const ROUTE_FILE_OVERRIDE: Override = {
  files: ['**/routes/**'],
  rules: { 'react/only-export-components': 'off' },
}

const depth = (root: string): number => (root === '.' ? 0 : root.split('/').length)

/**
 * The preset for a manifest: the default profile's rules at the top, an `overrides` block per
 * root whose profile differs (E6), then the zone blocks; blocks with equal rules become one that
 * lists every root in `files` (`mergeOverrides`). With `scoped` the top level holds every rule
 * off and each root, one at the default profile too, carries its rules in its own block. `undefined` when every file lints at
 * `tokens`: that profile ships no oxlint preset.
 */
export function buildPreset(inputs: PresetInputs): PresetConfig | undefined {
  const roots = Object.entries(inputs.roots ?? {})
  const profiles = [inputs.profile, ...roots.map(([, profile]) => profile)]
  if (profiles.every((profile) => profile === 'tokens')) return undefined

  // Route files keep their component unexported so the router splits it; the rule would warn on `Route`.
  const overrides: Override[] = [ROUTE_FILE_OVERRIDE]
  const scoped = inputs.scoped === true
  // Zone V first: a root at another profile then re-enables its own `components/ui` files. A scoped
  // preset has no repo-wide profile, so each bridge-like root carries its own zone below.
  if (!scoped && BRIDGE_LIKE.includes(inputs.profile))
    overrides.push(vendoredZone(VENDORED_GLOB, inputs))
  // A nested root comes after the root that holds it, so the narrower profile wins.
  const ordered = scoped ? roots.toSorted(([a], [b]) => depth(a) - depth(b)) : roots
  const rootZone = (root: string): Override =>
    vendoredZone(`${rootGlob(root)}/components/ui/**`, inputs)
  for (const [root, profile] of ordered) {
    if (scoped || profile !== inputs.profile) {
      overrides.push({ files: [rootGlob(root)], rules: rulesFor(profile, inputs) })
    }
    // Scoped, a root's zone follows its own block, so a root nested in it at another profile still wins.
    if (scoped && BRIDGE_LIKE.includes(profile) && (inputs.vendored?.includes(root) ?? true))
      overrides.push(rootZone(root))
  }
  if (!scoped) {
    for (const [root, profile] of roots) {
      if (BRIDGE_LIKE.includes(profile)) overrides.push(rootZone(root))
    }
  }
  if (inputs.translated === true) {
    overrides.push({ files: TEST_GLOBS, rules: literalsOff(inputs) })
    const words = inputs.wordModules ?? []
    if (words.length > 0) overrides.push(wordModuleZone(words))
  }
  // Zone B before E and S: an ejected file inside a bespoke directory keeps the rule off.
  overrides.push(...bespokeZones(inputs.bespoke ?? [], inputs))
  const ejected = inputs.ejected ?? []
  if (ejected.length > 0) overrides.push(...ejectedZones(ejected, inputs))
  const seeds = inputs.seeds ?? []
  if (seeds.length > 0) overrides.push(structureZone(seeds, inputs), ...formZones(seeds, inputs))

  return {
    plugins: ['react', 'typescript', 'jsx-a11y'],
    jsPlugins: [...JS_PLUGINS],
    settings: {
      ...ruleSettings(inputs.uiSlots),
      basalt: { pins: { oxlint: inputs.pins.oxlint, '@shadcn/lint': inputs.pins.shadcnLint } },
    },
    rules: { ...(scoped ? allOff(inputs) : rulesFor(inputs.profile, inputs)), ...A11Y_OFF },
    overrides: mergeOverrides(overrides),
  }
}

/** The base rules a frontend does not take: `react-in-jsx-scope` is a 2.x-era rule, React 19 needs no import. */
const SHIPPED_BASE_RULES: Rules = { 'react/react-in-jsx-scope': 'off' }

/**
 * The shared base a shipped preset extends, as a path from `configs/`: `extends` is read as a file
 * path and package `exports` are ignored, so `basalt-config` (an optional peer of this package) is
 * reached through the sibling it is installed next to. oxlint walks the path on disk, `bun lint` as
 * written, so under `bun lint` the app declares `basalt-config` itself.
 */
export const BASE_PRESET = '../../basalt-config/oxlint.json'

/**
 * The same base as an app's `.oxlintrc.basalt.json` reaches it, from the folder that holds the file.
 * `bun lint` follows an `extends` path as written, never through a package link, so that folder
 * declares `basalt-config` itself (`doctor` names a missing one).
 */
export const APP_BASE_PRESET = './node_modules/basalt-config/oxlint.json'

/**
 * A built preset laid over the `basalt-config` base at `base`, with what a frontend keeps from before.
 * The shipped files and the file `sync` writes into an app take the same wrapper, so both report the same.
 */
export function overBase(preset: PresetConfig, base: string): PresetConfig {
  return {
    extends: [base],
    // The base turns on type-aware rules, which need `oxlint-tsgolint` and TypeScript 7 in the app; a
    // frontend keeps the 5.9 floor and opts in with its own `options.typeAware`.
    options: { typeAware: false },
    // The base's `suspicious` at error reports 150+ findings on the playground (99 unstable nested
    // components) that no shipped preset ran before; a frontend keeps what it passed, `correctness` only.
    categories: { suspicious: 'off' },
    ...preset,
    rules: { ...SHIPPED_BASE_RULES, ...preset.rules },
  }
}

/**
 * The preset a shipped profile writes to `configs/oxlint-<profile>.json`: no roots, no zones E/S/B.
 * It extends the `basalt-config` base, so the shared correctness rules sit under the React and design
 * rules; the preset `sync` writes into an app takes the same base through `overBase`.
 */
export const shippedPreset = (
  profile: (typeof SHIPPED_PROFILES)[number],
  inputs: Omit<PresetInputs, 'profile' | 'roots' | 'ejected' | 'seeds' | 'bespoke' | 'wordModules'>,
): PresetConfig => {
  const preset = buildPreset({ ...inputs, profile })
  if (!preset) throw new Error(`no preset for profile ${profile}`)
  return overBase(preset, BASE_PRESET)
}

// ── oxfmt ────────────────────────────────────────────────────────────────────────────────────────

/** The class-merge helpers whose arguments `sortTailwindcss` reorders (the table's class contexts). */
export const SORTED_FUNCTIONS = ['cn', 'clsx', 'cx', 'cva'] as const

/** The oxfmt options the package's formatter preset starts from. */
export type OxfmtBase = Readonly<Record<string, unknown>>

/** The oxfmt preset: the base options plus `sortTailwindcss` on the class helpers. */
export const oxfmtPreset = (base: OxfmtBase): Record<string, unknown> => ({
  ...base,
  sortTailwindcss: { functions: [...SORTED_FUNCTIONS] },
})
