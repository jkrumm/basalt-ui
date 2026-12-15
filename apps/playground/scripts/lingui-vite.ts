/**
 * The playground's Lingui transform for a Vite server rooted elsewhere (the package's browser tests, which bundle
 * playground source): the plugin and its config resolve from the app, as `lingui-bun.ts` does for Bun.
 */
import { lingui } from '@lingui/vite-plugin'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

export const playgroundLingui = (): Plugin[] =>
  lingui({ cwd: resolve(import.meta.dirname, '..'), macroTransform: true })
