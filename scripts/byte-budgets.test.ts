import { describe, expect, test } from 'bun:test'
import { byteReads, siteTouched } from './byte-budgets'

const SRC = 'packages/basalt-ui/src/ui/button.tsx'

describe('check-site-bytes', () => {
  // a dist left behind switches on unit tests that fail from the repo root, in the step that runs after this one
  test('leaves no built site behind, red or green', async () => {
    const makefile = await Bun.file(new URL('../Makefile', import.meta.url)).text()
    const recipe = makefile.split('\ncheck-site-bytes:\n')[1]!.split('\n\n')[0]!
    expect(recipe.split('rm -rf apps/marketing/dist')).toHaveLength(3)
  })
})

describe('byteReads', () => {
  test('a package source change reads every part and the site', () => {
    expect(byteReads('ASTRO_PARTS=all ASTRO_SITE=1', [SRC])).toEqual([
      ['check-astro-bytes', 'ASTRO_PARTS=all'],
      ['check-site-bytes'],
    ])
  })

  test('a reached set reads those parts alone', () => {
    expect(
      byteReads('ASTRO_PARTS=button,card ASTRO_SITE=0', ['apps/playground-astro/src/x.ts']),
    ).toEqual([['check-astro-bytes', 'ASTRO_PARTS=button,card']])
  })

  test('a change that reaches no page reads nothing', () => {
    expect(byteReads('skip', ['docs/release.md'])).toEqual([])
    expect(byteReads('ASTRO_PARTS=none ASTRO_SITE=1', [])).toEqual([])
  })

  test('a selection it cannot read is red, never an empty one', () => {
    expect(() => byteReads('', [])).toThrow()
  })

  test('tests and prose move no byte of the site', () => {
    expect(
      siteTouched(['packages/basalt-ui/src/ui/button.test.tsx', 'apps/marketing/AGENTS.md']),
    ).toBe(false)
    expect(siteTouched(['apps/marketing/src/pages/index.astro'])).toBe(true)
    expect(siteTouched(['bun.lock'])).toBe(true)
    expect(siteTouched(['packages/basalt-ui/tsup.config.ts'])).toBe(true)
  })
})
