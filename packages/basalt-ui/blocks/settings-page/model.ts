/** The settings page's pane keys and the option values its panes read; their words are in `words.ts`. */
export const SECTIONS = ['reordering', 'notifications', 'appearance', 'workspace'] as const
export type SectionId = (typeof SECTIONS)[number]

export const POLICIES = ['point', 'minmax', 'manual'] as const

export const WAREHOUSES = ['main', 'line-2', 'quarantine'] as const

export const EVENTS = ['low', 'out', 'late', 'confirmed', 'quality'] as const

export const CHANNELS = ['email', 'app', 'digest'] as const
