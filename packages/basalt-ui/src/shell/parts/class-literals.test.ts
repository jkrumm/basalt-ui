/**
 * Tailwind reads class names from source text. A variant built by interpolation
 * (`${COLLAPSED}:grid`) never reaches the app stylesheet, so the class silently does nothing in a
 * consumer's build (the collapsed rail's custom block was 0 px high). Every class string in the
 * shell parts writes its variant as a literal.
 */
import { expect, test } from 'bun:test'
import { Glob } from 'bun'

test('no shell part builds a class variant from a template', async () => {
  const offenders: string[] = []
  for (const path of new Glob('**/*.tsx').scanSync({ cwd: import.meta.dir })) {
    if (path.includes('.test.')) continue
    const text = await Bun.file(`${import.meta.dir}/${path}`).text()
    for (const hit of text.matchAll(/\$\{[A-Za-z_.]+\}:[a-z[(-]/g))
      offenders.push(`${path}: ${hit[0]}`)
  }
  expect(offenders).toEqual([])
})
