/**
 * `.basalt/sources.css` before a scan. The app's stylesheet entry imports it and only the `basalt()`
 * Vite plugin writes it, so a lint on a fresh checkout read a theme that could not be built and
 * judged named classes (`z-overlay`) against the bundled grammar. The scan writes the dev server's
 * directory lines (`renderAppSources`), a build single files; neither changes the theme. An app that
 * lists its own sources (`basalt({ sources: false })`) keeps a file without the generated mark, and lint never overwrites one.
 */
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

import { appEjects } from '../../vite/ejects'
import { appClosure, installedPackage } from '../../vite/graph'
import { GENERATED_MARK, renderAppSources, SOURCES_PATH, writeSources } from '../../vite/sources'
import { filesUnder } from '../doctor/types'
import type { Project } from './engine'

/** A relative `@import` of the sources file, quoted or in `url()`. */
const SOURCES_IMPORT = /@import\s+(?:url\(\s*)?(['"])(\.{1,2}\/[^'"]*\.basalt\/sources\.css)\1/g

/** The app roots (the directories holding `.basalt/`) whose stylesheets import a sources file. */
function importedAppRoots(project: Project): Set<string> {
  const appRoots = new Set<string>()
  for (const [root] of project.roots) {
    for (const file of filesUnder(project.root, root, /\.css$/)) {
      const abs = resolve(project.root, file)
      for (const [, , specifier] of readFileSync(abs, 'utf8').matchAll(SOURCES_IMPORT)) {
        const target = resolve(dirname(abs), specifier ?? '')
        if (basename(dirname(target)) === '.basalt') appRoots.add(dirname(dirname(target)))
      }
    }
  }
  return appRoots
}

/** What `basalt()` writes for `appRoot` in dev, or null when the app cannot be read (`doctor` names why). */
function sourcesOf(appRoot: string): string | null {
  try {
    const pkgRoot = installedPackage(appRoot)
    return renderAppSources({
      appRoot,
      pkgRoot,
      closure: appClosure(appRoot, pkgRoot),
      ejected: appEjects(appRoot).ejected,
    })
  } catch {
    return null
  }
}

/** True when the app's sources file is absent or was written by `basalt()`; a hand-written one is the app's. */
const writable = (appRoot: string): boolean => {
  const path = join(appRoot, SOURCES_PATH)
  return !existsSync(path) || readFileSync(path, 'utf8').startsWith(GENERATED_MARK)
}

/**
 * Writes each imported sources file when its bytes differ. A write that fails prints one line naming
 * the file and goes on: the hook fails open, and the verdict then names why it may differ.
 */
export function syncSources(project: Project): void {
  for (const appRoot of importedAppRoots(project)) {
    if (!existsSync(appRoot) || !writable(appRoot)) continue
    const css = sourcesOf(appRoot)
    if (css === null) continue
    try {
      writeSources(appRoot, css)
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error)
      console.error(`basalt: could not write ${join(appRoot, SOURCES_PATH)}: ${why}`)
    }
  }
}
