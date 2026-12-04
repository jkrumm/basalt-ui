/**
 * A shipped preset made usable where it is not installed. `configs/oxlint-<profile>.json` extends the
 * base by the path it has in a consumer (`../../basalt-config/oxlint.json`, i.e. `node_modules/basalt-config`
 * beside `node_modules/basalt-ui`); inside this repo the same file has no such sibling. The repo's own
 * checks and tests copy a preset into a scratch project or read it from the playground, so they take the
 * text from here: the file unchanged except that `extends` points at the installed base.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const PKG = resolve(import.meta.dirname, '..')

/** The `basalt-config` this package peers with, wherever the install put it. */
export function installedBase(): string {
  for (const root of [PKG, resolve(PKG, '../..')]) {
    const file = join(root, 'node_modules/basalt-config/oxlint.json')
    if (existsSync(file)) return file
  }
  throw new Error('basalt-config is not installed: run `bun install`')
}

/** The text of `configs/oxlint-<profile>.json` with `extends` resolved to the installed base. */
export function shippedPresetText(profile: string): string {
  const preset = JSON.parse(readFileSync(join(PKG, `configs/oxlint-${profile}.json`), 'utf8')) as {
    extends?: string[]
  }
  return JSON.stringify({ ...preset, extends: [installedBase()] }, null, 2)
}
