/**
 * What a build of an app feeds into `reachedModules`: each `basalt-ui` import, with the names it
 * takes, of the app, its workspace libraries and the installed packages composing basalt-ui.
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'

import { appFiles, subpathOf } from './graph'
import type { InstalledConsumer } from './graph'
import { fileAt, statements } from './reach'
import type { ModuleImport } from './reach'

/**
 * A specifier whose module draws: a gated subpath, or a `core` module, which no gate tracks and an
 * ejected primitive takes its option rows and popup from. The rest is tooling: `basalt-ui/vite` in
 * a Vite config would bring the plugin, the linter and the CLI into the sheet.
 */
const draws = (specifier: string): boolean =>
  specifier === 'basalt-ui' ||
  specifier.startsWith('basalt-ui/core/') ||
  (specifier.startsWith('basalt-ui/') && subpathOf(specifier) !== null)

/**
 * The imports, read from each scanned file and from every file a relative import leads to beyond
 * them (a sibling directory of the Vite root, a source folder named `build`), file by file.
 */
export function appModules(root: string, consumers: readonly InstalledConsumer[]): ModuleImport[] {
  const modules: ModuleImport[] = []
  const files = new Set([...appFiles(root), ...consumers.flatMap((consumer) => consumer.files)])
  // A Set's iterator visits what the loop adds.
  for (const file of files) {
    for (const { specifier, names } of statements(readFileSync(file, 'utf8'))) {
      if (draws(specifier)) modules.push({ specifier, names })
      if (!specifier.startsWith('.')) continue
      const target = fileAt(resolve(dirname(file), specifier.replace(/\?.*$/, '')))
      if (target !== null && !target.split(sep).includes('node_modules')) files.add(target)
    }
  }
  return modules
}
