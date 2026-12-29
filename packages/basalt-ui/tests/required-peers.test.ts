/**
 * Peer declaration invariants (MAINTAINING.md § Dependencies): zero required peers, and what an app
 * may not import is a dependency.
 *
 * Every declared peer carries `optional: true`, because npm states optionality per package and never
 * per subpath (rb `3517e01` is the frozen-install failure a required set reopens). Which peer a
 * subpath still needs is asserted by `scripts/surface-gates.ts` over the built dist graph; this file
 * pins the manifest and the rule that splits it.
 *
 * Run: bun test packages/basalt-ui/tests/required-peers.test.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'bun:test'
import { REQUIRED_PEERS, SUBPATH_REQUIRED_PEERS } from '../scripts/surface-gates'
import { isRefusedPackage } from '../src/lint/rules/structure/import-boundary'
import { SURFACES } from '../src/surfaces'

const pkgRoot = join(import.meta.dir, '..')

/**
 * Engines no lint form refuses, each with why an app may import it (and then declares it itself).
 * Every other dependency is one `basalt/import-boundary` refuses in app code.
 */
const APP_MAY_IMPORT: Readonly<Record<string, string>> = {
  '@pierre/diffs':
    'DiffView draws one file from its patch; comments on lines and views over many files are the renderer, which an app drives itself',
  '@shikijs/langs': 'a site config names grammars for its own build-time highlighting',
  '@shikijs/themes': 'a site config names themes for its own build-time highlighting',
  '@shikijs/transformers':
    'a site config adds transformers of its own for its build-time highlighting',
  shiki: 'a site config names themes for its own build-time highlighting',
  'remark-gfm': 'an MDX config takes it as a plugin',
  '@tanstack/react-table': 'column types and helpers are legal; the hook is refused',
  'd3-hierarchy': 'a custom chart mark may lay out a tree, as the engine mark does',
  'd3-scale': 'a custom chart mark may compute a scale',
  'pdfjs-dist': 'DocumentViewer takes the URL of the worker module, which the app imports',
  'class-variance-authority': 'an app and every ejected primitive write cva variants',
  'eventsource-parser': 'a plain parser with no basalt part around it for app code',
  '@fontsource-variable/hubot-sans':
    'one of the three faces, which `basaltAstro()` reads and `fonts.css` is copied from; an app takes the faces through those',
  '@fontsource-variable/jetbrains-mono':
    'one of the three faces, which `basaltAstro()` reads and `fonts.css` is copied from; an app takes the faces through those',
  '@fontsource-variable/nunito-sans':
    'one of the three faces, which `basaltAstro()` reads and `fonts.css` is copied from; an app takes the faces through those',
  yaml: 'a plain parser the CLI reads pnpm-workspace.yaml with; no basalt part wraps it for app code',
}

describe('peer declarations', () => {
  const pkg = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8')) as {
    peerDependencies?: Record<string, string>
    peerDependenciesMeta?: Record<string, { optional?: boolean }>
  }
  const peerDeps = pkg.peerDependencies ?? {}
  const peerMeta = pkg.peerDependenciesMeta ?? {}

  it('declares peers at all, so the empty-required assertion below is not vacuous', () => {
    expect(Object.keys(peerDeps).length).toBeGreaterThan(0)
  })

  it('the required set is empty', () => {
    expect(REQUIRED_PEERS).toEqual([])
    const nonOptional = Object.keys(peerDeps).filter((peer) => peerMeta[peer]?.optional !== true)
    expect(nonOptional).toEqual([])
  })

  it('no peerDependenciesMeta entry names a peer that is not declared', () => {
    expect(Object.keys(peerMeta).filter((peer) => !(peer in peerDeps))).toEqual([])
  })

  it('lists no surface peer that is not a declared peer, so the contract table names no engine', () => {
    const stated = Object.values(SURFACES).flatMap((spec) =>
      'optionalPeers' in spec ? [...spec.optionalPeers] : [],
    )
    expect(stated.filter((name) => !(name in peerDeps))).toEqual([])
  })

  it('declares react, react-dom and every subpath-required peer', () => {
    const subpathPeers = Object.values(SUBPATH_REQUIRED_PEERS).flat()
    for (const peer of ['react', 'react-dom', ...subpathPeers]) {
      expect(peer in peerDeps).toBe(true)
    }
  })
})

describe('runtime dependencies (an engine is a dependency, never a peer)', () => {
  const pkg = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
    peerDependencies: Record<string, string>
  }
  const dependencies = Object.keys(pkg.dependencies)

  it('no peer is a package the import boundary refuses in app code', () => {
    expect(Object.keys(pkg.peerDependencies).filter(isRefusedPackage)).toEqual([])
  })

  it('every dependency is refused in app code, or says why an app may import it', () => {
    expect(dependencies.filter((name) => !isRefusedPackage(name)).toSorted()).toEqual(
      Object.keys(APP_MAY_IMPORT).toSorted(),
    )
  })

  it('declares a dependency in one field only', () => {
    expect(
      dependencies.filter((name) => name in pkg.peerDependencies || name in pkg.devDependencies),
    ).toEqual([])
  })
})
