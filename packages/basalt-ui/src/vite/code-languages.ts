/**
 * `basalt({ codeLanguages })`: the grammars `CodeBlock` ships. A dynamic import in a reachable module
 * is a chunk in the build whatever the app shows, so only build time can drop one: this replaces the
 * package's `content/grammars` module with the declared loaders. It does so in the build, in the dev
 * server and in the dep optimizer (which pre-bundles basalt-ui), and bundles basalt-ui for SSR, so a
 * server render never colors a fence the browser leaves plain.
 */
import { join } from 'node:path'
import type { Plugin } from 'vite'

import { normalizeLang } from '../content/grammar-names'
import { LANG_LOADERS } from '../content/grammars'

/** The keys one shell grammar answers to: declaring any of them declares all. */
const SHELL = ['bash', 'sh', 'zsh']

const posix = (path: string): string => path.replaceAll('\\', '/')

/** The loader keys the declared names keep; throws on a name `CodeBlock` has no grammar for. */
export function grammarKeys(declared: readonly string[]): string[] {
  const keys = new Set<string>()
  for (const name of declared) {
    const key = normalizeLang(name)
    if (!Object.hasOwn(LANG_LOADERS, key)) {
      throw new Error(
        `basalt-ui: codeLanguages: no grammar for "${name}". CodeBlock ships: ` +
          `${Object.keys(LANG_LOADERS).join(', ')}.`,
      )
    }
    for (const kept of SHELL.includes(key) ? SHELL : [key]) keys.add(kept)
  }
  return [...keys].toSorted()
}

/** The shell keys all load `shellscript` itself: their own modules are one-line re-export chunks. */
function grammarsModule(keys: readonly string[]): string {
  const entries = keys.map((key) => {
    const grammar = SHELL.includes(key) ? 'shellscript' : key
    return `  ${key}: () => import('@shikijs/langs/${grammar}'),\n`
  })
  return `export const LANG_LOADERS = {\n${entries.join('')}}\n`
}

/** `pkgRoot` is read late: the Vite root, and so the installed package, is known after `config`. */
export function codeLanguagesPlugin(
  declared: readonly string[],
  pkgRoot: (viteRoot: string | undefined) => string,
): Plugin {
  const keys = grammarKeys(declared)
  let targets: string[] = []
  const swap: Plugin = {
    // The list is part of the name because the name enters the dep optimizer's cache hash.
    name: `basalt:code-languages(${keys.join(',')})`,
    load(id) {
      return targets.includes(posix(id.split('?')[0] ?? id)) ? grammarsModule(keys) : null
    },
  }
  return {
    ...swap,
    enforce: 'pre',
    config(config) {
      const root = pkgRoot(config.root)
      targets = ['dist/content/grammars.js', 'src/content/grammars.ts'].map((file) =>
        posix(join(root, file)),
      )
      return {
        ssr: { noExternal: ['basalt-ui'] },
        optimizeDeps: { rolldownOptions: { plugins: [swap] } },
      }
    },
  }
}
