/**
 * What `bridge.css` adds on top of `tailwind.css`: the Tailwind scale names the theme clears and the
 * shadcn color names it does not carry, each on a `--basalt-*` token. One table for the sheet
 * (`css/generate.ts`) and for the `migrate` scan that says which dead classes it restores.
 */

/** In px, as `md` and `xl` are: Tailwind sorts breakpoints per unit, so a rem one would sort apart. */
export const BRIDGE_BREAKPOINTS = { sm: '640px', lg: '1024px', '2xl': '1536px' } as const

const CHIP = 'var(--basalt-radius-chip)'
const CARD = 'var(--basalt-radius-card)'

/** Suffix to value; `''` is the bare `rounded`. A shadcn card is `rounded-xl`. */
export const BRIDGE_RADII: Readonly<Record<string, string>> = {
  '': CHIP,
  xs: CHIP,
  sm: CHIP,
  md: CHIP,
  lg: 'var(--basalt-radius-ctrl)',
  xl: CARD,
  '2xl': CARD,
  '3xl': CARD,
  '4xl': 'calc(infinity * 1px)',
}

const RAISED = 'var(--basalt-shadow-raised)'
const OVERLAY = 'var(--basalt-shadow-overlay)'

export const BRIDGE_SHADOWS: Readonly<Record<string, string>> = {
  '': RAISED,
  '2xs': RAISED,
  xs: RAISED,
  sm: RAISED,
  md: OVERLAY,
  lg: OVERLAY,
  xl: OVERLAY,
  '2xl': OVERLAY,
}

/** Tailwind's own sizes and line heights: basalt's scale has no step to map them to. */
export const BRIDGE_TYPE_STEPS: Readonly<
  Record<string, readonly [size: string, lineHeight: string]>
> = {
  xl: ['1.25rem', 'calc(1.75 / 1.25)'],
  '2xl': ['1.5rem', 'calc(2 / 1.5)'],
  '3xl': ['1.875rem', 'calc(2.25 / 1.875)'],
  '4xl': ['2.25rem', 'calc(2.5 / 2.25)'],
  '5xl': ['3rem', '1'],
  '6xl': ['3.75rem', '1'],
  '7xl': ['4.5rem', '1'],
  '8xl': ['6rem', '1'],
  '9xl': ['8rem', '1'],
}

/** shadcn's color names. `primary` is its filled button, so it moves from ink to the brand fill. */
export const BRIDGE_COLORS: Readonly<Record<string, string>> = {
  primary: 'brand-fill',
  'primary-foreground': 'on-brand',
  'card-foreground': 'ink',
  'popover-foreground': 'ink',
  'secondary-foreground': 'ink',
  'accent-foreground': 'ink',
  'destructive-foreground': 'canvas',
  sidebar: 'card',
  'sidebar-foreground': 'ink',
  'sidebar-primary': 'brand-fill',
  'sidebar-primary-foreground': 'on-brand',
  'sidebar-accent': 'hover',
  'sidebar-accent-foreground': 'ink',
  'sidebar-border': 'hairline',
  'sidebar-ring': 'brand',
}

/** `--color-*` names whose text sits on a fill: the pairs a contrast test holds. */
export const BRIDGE_PAIRS: readonly (readonly [foreground: string, fill: string])[] = [
  ['on-brand', 'brand-fill'],
  ['canvas', 'bad'],
  ['ink', 'card'],
  ['ink', 'raised'],
]
