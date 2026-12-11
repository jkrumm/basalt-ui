import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'

import { renderSiteClasses, SITE_CLASSES_PATH } from './gen-site-classes'
import { siteClasses } from './site-classes'

describe('site-classes', () => {
  it('equals the output regenerated from static.css (run gen-site-classes.ts --write on drift)', () => {
    expect(readFileSync(SITE_CLASSES_PATH, 'utf8')).toBe(renderSiteClasses())
  })

  it('names the package utilities and theme classes a site island writes', () => {
    for (const name of [
      'focus-ring',
      'min-h-ctl',
      'size-icon',
      'rounded-ctrl',
      'rounded-*-chip',
      'duration-fast',
    ])
      expect(siteClasses as readonly string[]).toContain(name)
  })
})
