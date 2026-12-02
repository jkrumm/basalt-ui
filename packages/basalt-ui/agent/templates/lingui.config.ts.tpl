/**
 * The message catalogues: one `.po` per language in `src/locales`, the source language first.
 * `lingui extract --clean` writes them, `lingui compile --strict` fails on a message with no
 * translation, and both run in `check`. The compiled `src/locales/*.js` is the CLI's own output: the
 * app loads the `.po` files, so it is ignored by git, the linter and the formatter.
 *
 * Scaffold written by `basalt-ui init --locales` to `lingui.config.ts`. This file is yours — `basalt-ui sync` will not overwrite it.
 */
import { defineConfig } from '@lingui/cli'
import { formatter } from '@lingui/format-po'

export default defineConfig({
  sourceLocale: '{{SOURCE}}',
  locales: {{LOCALES}},
  // No origins: a catalogue changes only when a message does, not when code above it moves.
  format: formatter({ origins: false }),
  catalogs: [{ path: '<rootDir>/src/locales/{locale}', include: ['<rootDir>/src'] }],
})
