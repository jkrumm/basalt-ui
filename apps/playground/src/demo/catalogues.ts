/**
 * The catalogues of `lingui.config.ts`, one lazy chunk per group and language, and the groups a
 * path reads. The `shell` group is the frame and everything no other group holds, so every page
 * reads it; a route adds its own before it renders (`routes/__root.tsx`).
 */
export const CATALOGUES = {
  shell: {
    en: () => import('../locales/shell/en.po'),
    de: () => import('../locales/shell/de.po'),
    es: () => import('../locales/shell/es.po'),
    fr: () => import('../locales/shell/fr.po'),
    'zh-Hans': () => import('../locales/shell/zh-Hans.po'),
  },
  tour: {
    en: () => import('../locales/tour/en.po'),
    de: () => import('../locales/tour/de.po'),
    es: () => import('../locales/tour/es.po'),
    fr: () => import('../locales/tour/fr.po'),
    'zh-Hans': () => import('../locales/tour/zh-Hans.po'),
  },
  ref: {
    en: () => import('../locales/ref/en.po'),
    de: () => import('../locales/ref/de.po'),
    es: () => import('../locales/ref/es.po'),
    fr: () => import('../locales/ref/fr.po'),
    'zh-Hans': () => import('../locales/ref/zh-Hans.po'),
  },
  forms: {
    en: () => import('../locales/forms/en.po'),
    de: () => import('../locales/forms/de.po'),
    es: () => import('../locales/forms/es.po'),
    fr: () => import('../locales/forms/fr.po'),
    'zh-Hans': () => import('../locales/forms/zh-Hans.po'),
  },
  reach: {
    en: () => import('../locales/reach/en.po'),
    de: () => import('../locales/reach/de.po'),
    es: () => import('../locales/reach/es.po'),
    fr: () => import('../locales/reach/fr.po'),
    'zh-Hans': () => import('../locales/reach/zh-Hans.po'),
  },
  kit: {
    en: () => import('../locales/kit/en.po'),
    de: () => import('../locales/kit/de.po'),
    es: () => import('../locales/kit/es.po'),
    fr: () => import('../locales/kit/fr.po'),
    'zh-Hans': () => import('../locales/kit/zh-Hans.po'),
  },
} as const

export type Group = keyof typeof CATALOGUES
export type Language = keyof (typeof CATALOGUES)['shell']

/** The tour pages outside `/ref` and `/kit/forms`. */
const TOUR_PATHS = [
  '/table',
  '/charts',
  '/kit/board',
  '/kit/dashboard',
  '/kit/content',
  '/kit/states',
]

const under = (path: string, root: string): boolean => path === root || path.startsWith(`${root}/`)

/** The groups `path` reads besides `shell`. */
export function groupsOf(path: string): Group[] {
  // The start page's company reads the inventory domain's words.
  if (path === '/') return ['ref']
  if (TOUR_PATHS.some((root) => under(path, root))) return ['tour']
  if (under(path, '/ref')) return ['ref']
  if (under(path, '/kit/forms')) return ['forms']
  if (under(path, '/kit/reach')) return ['reach']
  // The account settings draw the forms' parts too.
  if (under(path, '/kit/account')) return ['kit', 'forms']
  // The looks pair draws the inventory's parts, with its words.
  if (under(path, '/kit/looks')) return ['kit', 'ref']
  if (under(path, '/kit')) return ['kit']
  return []
}
