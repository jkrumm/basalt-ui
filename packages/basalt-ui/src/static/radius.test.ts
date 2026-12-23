import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** The theme resets `--radius-*`, so a Tailwind size name has no rule: the radii are card, inset, ctrl and chip. */
test('no shipped source names a radius the theme does not declare', () => {
  const src = join(import.meta.dirname, '..')
  const offences = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((name) => /(?<!\.test)\.tsx?$/.test(name) && !/^(cli|tokens)\//.test(name))
    .filter((name) =>
      /\brounded(-[a-z]{1,2})?-(sm|md|lg|xl)\b/.test(readFileSync(join(src, name), 'utf8')),
    )
  expect(offences).toEqual([])
})
