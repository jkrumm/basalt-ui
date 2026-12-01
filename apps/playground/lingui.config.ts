/**
 * The playground's message catalogues: one `.po` per language and route group under `src/locales`,
 * each its own lazy chunk (`src/demo/catalogues.ts`). `bun run extract` writes them, `bun run check`
 * compiles them strictly. `GLOSSARY.md` is read before a translation.
 */
import { defineConfig } from '@lingui/conf'
import { formatter } from '@lingui/format-po'

const src = (...paths: string[]): string[] => paths.map((path) => `<rootDir>/src/${path}`)

const GROUPS = {
  tour: src(
    'routes/table.tsx',
    'routes/charts.tsx',
    'routes/kit/board.tsx',
    'routes/kit/dashboard.tsx',
    'routes/kit/content.tsx',
    'routes/kit/states.tsx',
    'demo/charts',
  ),
  ref: src('routes/ref', 'demo/ref-*'),
  forms: src('routes/kit/forms'),
  reach: src('routes/kit/reach', 'demo/reach-*', 'queries/reach-*'),
  kit: src('routes/kit'),
} as const

/** What a more specific group above already holds. */
const without: Partial<Record<keyof typeof GROUPS, string[]>> = {
  kit: [...GROUPS.tour, ...GROUPS.forms, ...GROUPS.reach],
}

/** Tests, and the recipes the package docs print, which bind no catalogue. */
const UNTRANSLATED = ['**/*.test.*', ...src('recipes')]

export default defineConfig({
  sourceLocale: 'en',
  locales: ['en', 'de', 'es', 'fr', 'zh-Hans'],
  orderBy: 'messageId',
  // No line numbers: a catalogue changes only when a message does, not when code above it moves.
  format: formatter({ lineNumbers: false }),
  catalogs: [
    ...(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((name) => ({
      path: `<rootDir>/src/locales/${name}/{locale}`,
      include: [...GROUPS[name]],
      exclude: [...UNTRANSLATED, ...(without[name] ?? [])],
    })),
    {
      path: '<rootDir>/src/locales/shell/{locale}',
      include: ['<rootDir>/src'],
      exclude: [...UNTRANSLATED, ...Object.values(GROUPS).flat()],
    },
  ],
})
