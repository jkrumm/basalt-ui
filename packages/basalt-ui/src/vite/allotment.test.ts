import { describe, expect, it } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { REACT_PEERS, SUBPATH_REQUIRED_PEERS } from '../../scripts/surface-gates'
import { SURFACES } from '../surfaces'
import { ALLOTMENT } from './allotment'
import { VITE_DOC_PATH, renderViteDoc } from './doc'
import { closureOf, packageGraph, requiredPeers, subpathOf } from './graph'
import type { PackageGraph } from './graph'

const SRC = fileURLToPath(new URL('..', import.meta.url))

describe('allotment', () => {
  it('holds the peers the surface gates require, subpath by subpath', () => {
    for (const [key, entry] of Object.entries(ALLOTMENT.subpaths)) {
      const required = SUBPATH_REQUIRED_PEERS[key === '.' ? '.' : `./${key}`] ?? []
      const own = entry.peers.filter((p) => !REACT_PEERS.includes(p))
      if (key === 'ui') continue
      expect(own.toSorted(), key).toEqual([...required].toSorted())
    }
  })

  it('names only subpaths and optional peers the registry knows', () => {
    for (const key of Object.keys(ALLOTMENT.subpaths)) {
      expect(SURFACES, key).toHaveProperty([key === '.' ? '.' : `./${key === 'ui' ? 'ui/*' : key}`])
    }
    for (const dir of ALLOTMENT.composites) expect(ALLOTMENT.subpaths[dir], dir).toBeDefined()
  })

  it('allots every subpath that draws, or an app gets the part and none of its classes', () => {
    const drawing = Object.entries(SURFACES)
      .filter(([, surface]) => surface.layer === 'ui')
      .map(([key]) => key.slice(2))
      .filter((dir) => /^[a-z]+$/.test(dir) && existsSync(`${SRC}${dir}`))
      .filter((dir) =>
        readdirSync(`${SRC}${dir}`)
          .filter((file) => /^[a-z0-9-]+\.tsx$/.test(file))
          .some((file) => /\bclassName="/.test(readFileSync(`${SRC}${dir}/${file}`, 'utf8'))),
      )
    expect(drawing).toContain('photos')
    // `static` is wired by `basaltAstro()`, which writes its own sources.
    expect(drawing.filter((dir) => ALLOTMENT.subpaths[dir] === undefined)).toEqual(['static'])
  })

  it('allots every shipped src/ui primitive and names a src directory for every composite', () => {
    const modules = readdirSync(`${SRC}ui`)
      .filter((f) => /^[a-z0-9-]+\.tsx$/.test(f))
      .map((f) => f.replace(/\.tsx$/, ''))
    expect(ALLOTMENT.primitives.toSorted()).toEqual(modules.toSorted())
    for (const dir of ALLOTMENT.composites)
      expect(readdirSync(`${SRC}${dir}`).length).toBeGreaterThan(0)
  })

  it('states no peer for a primitive: their engines ship with the package', () => {
    expect(SURFACES['./ui/*']).not.toHaveProperty('optionalPeers')
  })

  it('reads the seventeen runtime subpaths and their declared edges', () => {
    expect(Object.keys(ALLOTMENT.subpaths)).toHaveLength(17)
    expect(ALLOTMENT.subpaths['ai']?.reaches).toEqual(['.', 'content'])
    expect(ALLOTMENT.subpaths['shell']?.reaches).toEqual(['.', 'page', 'router'])
  })
})

describe('closure', () => {
  const graph: PackageGraph = {
    siblings: new Map([
      ['dialog', ['button']],
      ['button', []],
      ['date-picker', ['popover']],
      ['popover', []],
    ]),
    composites: new Map([['cards', ['card']]]),
  }

  it('follows declared edges, composite -> primitive and primitive -> sibling', () => {
    expect(closureOf(['shell', 'ui/dialog'], graph)).toEqual({
      subpaths: ['.', 'page', 'router', 'shell', 'ui'],
      primitives: ['button', 'dialog'],
    })
    expect(closureOf(['cards'], graph).primitives).toEqual(['card'])
  })

  it('names the import that needs each peer', () => {
    const peers = requiredPeers(closureOf(['ui/date-picker', 'shell', 'data'], graph))
    expect(peers.get('react-dom')).toBe('basalt-ui/ui/date-picker')
    expect(peers.get('@tanstack/react-query')).toBe('basalt-ui/data')
    expect(peers.get('@tanstack/react-router')).toBe('basalt-ui/router')
    expect(peers.has('react-day-picker')).toBe(false)
  })

  it('reads composite -> primitive edges from this package, relative spelling included', () => {
    const real = packageGraph(fileURLToPath(new URL('../..', import.meta.url)))
    // src/cards/stat-card.tsx imports '../ui/card'; src/ui/dialog.tsx imports './button'.
    expect(real.composites.get('cards')).toContain('card')
    expect(real.siblings.get('dialog')).toContain('button')
    expect(closureOf(['cards'], real).subpaths).toContain('ui')
    // An app whose only buttons are a remote pad's still gets Button's classes.
    expect(closureOf(['ui/remote-pad'], real).primitives).toEqual(['button', 'remote-pad'])
    expect(closureOf(['ui/copy-button'], real).primitives).toContain('button')
    // PhotoStage draws Button, so an app that imports only the photo parts needs its classes.
    expect(closureOf(['photos'], real).primitives).toContain('button')
  })

  it('names every primitive a subpath imports, or an app gets the part and none of its classes', () => {
    const real = packageGraph(fileURLToPath(new URL('../..', import.meta.url)))
    for (const key of Object.keys(ALLOTMENT.subpaths)) {
      // `ui` is the primitives themselves; `.` is src/index.ts, over the shared core.
      if (key === 'ui' || key === '.') continue
      const imported = readdirSync(`${SRC}${key}`, { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.tsx?$/.test(file))
        .filter((file) => !/\.(?:test|type-test|type-guard|cases|d)\.tsx?$/.test(file))
        .flatMap((file) => [
          ...readFileSync(`${SRC}${key}/${file}`, 'utf8').matchAll(
            /['"](?:\.\.\/)+ui\/([a-z0-9-]+)['"]/g,
          ),
        ])
        .map(([, name]) => name ?? '')
        .filter((name) => ALLOTMENT.primitives.includes(name))
      expect(closureOf([key], real).primitives, key).toEqual(expect.arrayContaining(imported))
    }
    expect(closureOf(['form'], real).primitives).toEqual(
      expect.arrayContaining(['input', 'number-field', 'select', 'field', 'switch']),
    )
  })

  it('tracks only runtime subpaths', () => {
    expect(subpathOf('basalt-ui')).toBe('.')
    expect(subpathOf('basalt-ui/ui/button')).toBe('ui/button')
    expect(subpathOf('basalt-ui/cards')).toBe('cards')
    expect(subpathOf('basalt-ui/tokens.css')).toBeNull()
    expect(subpathOf('basalt-ui/vite')).toBeNull()
    expect(subpathOf('basalt-ui/ui')).toBeNull()
  })
})

describe('docs/vite.md', () => {
  it('is generated from src/vite/doc.ts (regenerate: bun packages/basalt-ui/src/vite/doc.ts)', () => {
    expect(readFileSync(VITE_DOC_PATH, 'utf8')).toBe(renderViteDoc())
  })
})
