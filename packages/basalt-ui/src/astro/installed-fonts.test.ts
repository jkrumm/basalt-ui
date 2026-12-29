import { describe, expect, it } from 'bun:test'
import { existsSync } from 'node:fs'
import { basename } from 'node:path'

import { BASALT_FONTS } from './fonts'
import { installedFontProvider } from './installed-fonts'

const files = (subsets: string[], familyName: string): string[] =>
  installedFontProvider(subsets)
    .resolveFont({ familyName })
    .fonts.map((face) => basename(face.src[0]?.url ?? ''))

describe('the installed faces', () => {
  it('gives every declared family a file on disk for each subset', () => {
    const provider = installedFontProvider(['latin', 'latin-ext'])
    for (const { name } of BASALT_FONTS) {
      const { fonts } = provider.resolveFont({ familyName: name })
      expect(fonts.map((face) => face.meta.subset)).toEqual(['latin', 'latin-ext'])
      for (const face of fonts) expect(existsSync(face.src[0]?.url ?? '')).toBe(true)
    }
  })

  // A dev dependency resolves here and is absent from every consumer's install.
  it('reads only packages basalt-ui installs with itself, at exact versions', async () => {
    const { dependencies } = await Bun.file(new URL('../../package.json', import.meta.url)).json()
    for (const id of ['nunito-sans', 'hubot-sans', 'jetbrains-mono'])
      expect(dependencies[`@fontsource-variable/${id}`]).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('takes the file that holds every axis of its family', () => {
    expect(files(['latin'], 'Nunito Sans')).toEqual(['nunito-sans-latin-full-normal.woff2'])
    expect(files(['latin'], 'Hubot Sans')).toEqual(['hubot-sans-latin-wdth-normal.woff2'])
    expect(files(['latin'], 'JetBrains Mono')).toEqual(['jetbrains-mono-latin-wght-normal.woff2'])
  })

  it('leaves out a subset a family lacks and keeps latin for a family with none asked', () => {
    expect(files(['latin', 'cyrillic'], 'Hubot Sans')).toEqual([
      'hubot-sans-latin-wdth-normal.woff2',
    ])
    expect(files(['cyrillic'], 'Hubot Sans')).toEqual(['hubot-sans-latin-wdth-normal.woff2'])
    expect(files(['cyrillic'], 'Nunito Sans')).toEqual(['nunito-sans-cyrillic-full-normal.woff2'])
  })
})
