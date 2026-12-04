/**
 * `.basalt/sources.css` before a scan. The app's stylesheet entry imports it and only the `basalt()`
 * Vite plugin writes it, so a lint on a fresh checkout read a theme that could not be built and
 * judged named classes (`z-overlay`) against the bundled grammar. The scan writes the same bytes the
 * plugin would, so its verdict is the one a build leaves behind.
 */
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'

import { appEjects } from '../../vite/ejects'
import {
  closureOf,
  installedPackage,
  packageGraph,
  scanImports,
  shippedPrimitives,
} from '../../vite/graph'
import { renderSources, writeSources } from '../../vite/sources'
import type { Project } from './engine'
import { rootFiles } from './engine'

/** A relative `@import` of the sources file, quoted or in `url()`. */
const SOURCES_IMPORT = /@import\s+(?:url\(\s*)?(['"])(\.{1,2}\/[^'"]*\.basalt\/sources\.css)\1/g

/** The app roots (the directories holding `.basalt/`) whose stylesheets import a sources file. */
function importedAppRoots(project: Project): Set<string> {
  const appRoots = new Set<string>()
  for (const file of rootFiles(project).filter((f) => f.endsWith('.css'))) {
    const abs = resolve(project.root, file)
    for (const [, , specifier] of readFileSync(abs, 'utf8').matchAll(SOURCES_IMPORT)) {
      const target = resolve(dirname(abs), specifier ?? '')
      if (basename(dirname(target)) === '.basalt') appRoots.add(dirname(dirname(target)))
    }
  }
  return appRoots
}

/**
 * Writes each imported sources file when its bytes differ from what `basalt()` would write. An app
 * that cannot be read (a malformed manifest, no installed package) is left alone: `doctor` names it.
 */
export function syncSources(project: Project): void {
  for (const appRoot of importedAppRoots(project)) {
    if (!existsSync(appRoot)) continue
    try {
      const pkgRoot = installedPackage(appRoot)
      const css = renderSources({
        appRoot,
        pkgRoot,
        closure: closureOf(scanImports(appRoot), packageGraph(pkgRoot)),
        shipped: shippedPrimitives(pkgRoot),
        ejected: appEjects(appRoot).ejected.map((e) => e.name),
      })
      writeSources(appRoot, css)
    } catch {
      continue
    }
  }
}
