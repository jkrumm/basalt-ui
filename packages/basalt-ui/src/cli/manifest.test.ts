import { describe, expect, it } from 'bun:test'

import { parseManifest, serializeManifest } from './manifest'
import type { Manifest } from './manifest'

const roots = { 'apps/site': 'site', 'apps/app': 'app' }

/** A manifest text with the roots above and `marketing`; `undefined` leaves the key out. */
const text = (marketing: string[] | undefined, extra: Record<string, unknown> = {}): string =>
  JSON.stringify({ profile: 'site', version: '3.0.0', roots, marketing, ...extra })

function parsed(input: string): Manifest {
  const read = parseManifest(input)
  if (!('manifest' in read)) throw new Error(read.error)
  return read.manifest
}

function refusal(input: string): string {
  const read = parseManifest(input)
  if (!('error' in read)) throw new Error('expected the manifest to be refused')
  return read.error
}

describe('marketing paths', () => {
  it('keeps a directory and a file path under a site root', () => {
    const paths = ['apps/site/src/pages/landing', 'apps/site/src/pages/pricing.astro']
    expect(parsed(text(paths)).marketing).toEqual(paths)
  })

  it('owns a path written with a leading `./` as the one without it', () => {
    const paths = ['./apps/site/src/landing']
    expect(parsed(text(paths)).marketing).toEqual(paths)
  })

  it.each([
    ['a glob', 'apps/site/src/**'],
    ['a path outside the install', '../x'],
    ['the root itself', '.'],
    ['an inner dot segment', 'apps/site/./app/landing'],
    ['an empty segment', 'apps/site//app/landing'],
  ])('refuses %s as not a relative path', (_, entry) => {
    expect(refusal(text([entry]))).toContain('relative paths below the root, without globs')
  })

  it('refuses a path under an app root', () => {
    expect(refusal(text(['apps/app/src/landing']))).toContain('inside a `site` root')
  })

  it('refuses a path that a nested app root owns', () => {
    const nested = { 'apps/site': 'site', 'apps/site/app': 'app' }
    const input = JSON.stringify({
      profile: 'site',
      version: '3.0.0',
      roots: nested,
      marketing: ['apps/site/app/src/landing'],
    })
    expect(refusal(input)).toContain('inside a `site` root')
  })

  it('needs a site profile when no roots are declared', () => {
    const app = JSON.stringify({ profile: 'app', version: '3.0.0', marketing: ['src/landing'] })
    const site = JSON.stringify({ profile: 'site', version: '3.0.0', marketing: ['src/landing'] })
    expect(refusal(app)).toContain('inside a `site` root')
    expect(parsed(site).marketing).toEqual(['src/landing'])
  })

  it('is absent from the canonical bytes when none is declared', () => {
    expect(serializeManifest(parsed(text(undefined)))).not.toContain('marketing')
  })

  it('round-trips and is written right after bespoke', () => {
    const bytes = serializeManifest(
      parsed(text(['apps/site/src/pages/landing'], { bespoke: ['apps/site/src/map'] })),
    )
    expect(parsed(bytes).marketing).toEqual(['apps/site/src/pages/landing'])
    const keys = Object.keys(JSON.parse(bytes))
    expect(keys.indexOf('marketing')).toBe(keys.indexOf('bespoke') + 1)
  })
})
