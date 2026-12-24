/**
 * A digit in a heading keeps its width on an Astro site: the heading's `font-stretch` must not squeeze the
 * Head Digits face. The Fonts API's Fontsource provider serves Nunito Sans with every axis (`full`, the width
 * one among them), unlike the weight-only file of `fonts.css`, so the face here is the one the component writes.
 */
import { expect, it } from 'vitest'
// @ts-expect-error Vite's ?url suffix, typed by no tsconfig here
import nunito from '@fontsource-variable/nunito-sans/files/nunito-sans-latin-full-normal.woff2?url'
// @ts-expect-error Vite's ?raw suffix, the same
import component from '../../src/astro/BasaltFonts.astro?raw'

const face = /`(@font-face\{font-family:'Head Digits'[^`]*)`/.exec(component)?.[1] ?? ''

async function width(stretch: string): Promise<number> {
  const text = document.createElement('span')
  text.textContent = '6337'
  text.style.cssText = `font: 700 100px 'Head Digits'; white-space: nowrap; font-stretch: ${stretch}`
  document.body.append(text)
  const faces = await document.fonts.load("700 100px 'Head Digits'", '6337')
  expect(faces.map((loaded) => loaded.status)).toEqual(['loaded'])
  const measured = text.getBoundingClientRect().width
  text.remove()
  return measured
}

it('draws "6337" at one width in a heading and in the body', async () => {
  const style = document.createElement('style')
  style.textContent = face.replace('${latin}', nunito)
  document.head.append(style)
  expect(await width('88%')).toBe(await width('100%'))
})
