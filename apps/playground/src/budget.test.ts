import { describe, expect, it } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const MAX_ROUTE_FILES = 12
// One file's ceiling, not a total: a branch goes red only for a file it wrote, never for lines
// other branches landed.
const MAX_DEMO_FILE_LINES = 800

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? filesUnder(path) : [path]
  })

const lineCount = (path: string): number => readFileSync(path, 'utf8').split('\n').length

describe('playground budget', () => {
  it(`keeps src/routes to ${MAX_ROUTE_FILES} files`, () => {
    // routes/cycle/ hosts the improvement cycles' builds (docs/v3/CYCLES.md) whose state lives in
    // the URL, which the scenario route drops: cycle evidence, not demo routes.
    // routes/kit/ is the reference gallery, one page per capability, and routes/ref/ the reference
    // pages, one per archetype on one domain: none of them demo sprawl.
    const files = filesUnder(join(import.meta.dir, 'routes')).filter(
      (f) =>
        !['cycle', 'kit', 'ref'].some((dir) =>
          f.startsWith(join(import.meta.dir, 'routes', dir) + sep),
        ),
    )
    expect(files.length, `src/routes has ${files.length} files`).toBeLessThanOrEqual(
      MAX_ROUTE_FILES,
    )
  })

  it(`keeps each src/demo + src/scenarios file under ${MAX_DEMO_FILE_LINES} non-test lines`, () => {
    const files = [
      ...filesUnder(join(import.meta.dir, 'demo')),
      ...filesUnder(join(import.meta.dir, 'scenarios')),
    ].filter((f) => /\.(ts|tsx|css)$/.test(f) && !f.includes('.test.'))
    const over = files
      .map((f) => ({ path: relative(import.meta.dir, f), lines: lineCount(f) }))
      .filter(({ lines }) => lines > MAX_DEMO_FILE_LINES)
      .map(({ path, lines }) => `${path} has ${lines} non-test lines`)
    expect(over, `files over ${MAX_DEMO_FILE_LINES} non-test lines`).toEqual([])
  })
})
