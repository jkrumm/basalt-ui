/**
 * The test-runner spike's measurement: the ten layout files under today's runner, Playwright's component
 * gallery and Vitest Browser Mode, runs strictly one after the other. Run it from anywhere:
 *
 *   bun packages/basalt-ui/tests/layout-spike/bench.ts            # 3 x 5 runs, parity, 20 mutation runs
 *   bun packages/basalt-ui/tests/layout-spike/bench.ts --only today,vitest --no-mutate
 *
 * Cold is run 1 after `rm -rf node_modules/.vite node_modules/.cache` in a fresh process, warm the median
 * of runs 2 to 5, flake the tests that fail in one run and pass in another. Each run takes a factory test
 * slot (where `factory` exists) and is timed inside it, so waiting for the slot is not counted.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { loadavg, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { MUTATIONS } from './mutations'

const ROOT = resolve(import.meta.dirname, '../../../..')
const SPIKE = 'packages/basalt-ui/tests/layout-spike'
const LAYOUT = 'packages/basalt-ui/tests/layout'
const FILES = [
  'static-tabs',
  'page-bar-tabs',
  'option-list',
  'ui-context-menu',
  'ui-date',
  'meter-links',
  'toast-shell',
  'remote-pad',
  'shell-slots',
  'kit-expr14-stat-card',
] as const
const BIN = 'packages/basalt-ui/node_modules/.bin'
const RUNS = 5

type Name = 'today' | 'gallery' | 'vitest'
/** Test key (`file > describe > title`) to passed. */
type Outcomes = Map<string, boolean>

const RUNNERS: Record<
  Name,
  {
    label: string
    port: string | null
    command: (report: string) => { argv: string[]; env: Record<string, string> }
    read: (report: string) => Outcomes
  }
> = {
  today: {
    label: 'today (bun test + playwright-core)',
    port: null,
    command: (report) => ({
      argv: [
        process.execPath,
        `--config=./${LAYOUT}/bunfig.toml`,
        'test',
        '--timeout',
        '60000',
        '--reporter=junit',
        `--reporter-outfile=${report}`,
        ...FILES.map((file) => `./${LAYOUT}/${file}.layout.test.ts`),
      ],
      env: {},
    }),
    read: readJunit,
  },
  gallery: {
    label: 'Playwright gallery',
    port: `${SPIKE}/parts.spec.ts`,
    command: (report) => ({
      argv: [`${BIN}/playwright`, 'test', '-c', `${SPIKE}/playwright.config.ts`],
      env: { PLAYWRIGHT_JSON_OUTPUT_NAME: report },
    }),
    read: readPlaywright,
  },
  vitest: {
    label: 'Vitest Browser Mode',
    port: `${SPIKE}/parts.browser.test.tsx`,
    command: (report) => ({
      argv: [
        `${BIN}/vitest`,
        'run',
        '-c',
        `${SPIKE}/vitest.config.ts`,
        '--reporter=default',
        '--reporter=json',
        `--outputFile=${report}`,
      ],
      env: {},
    }),
    read: readVitest,
  },
}

const unescape = (text: string): string =>
  text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&')

/** Bun's JUnit: one testsuite per file, one nested per describe, testcases inside. */
function readJunit(report: string): Outcomes {
  const outcomes: Outcomes = new Map()
  const suites: string[] = []
  const tags = /<(\/?)(testsuite|testcase)\b([^>]*?)(\/?)>|<(failure|skipped)\b/g
  let last = ''
  for (const match of readFileSync(report, 'utf8').matchAll(tags)) {
    const [, closing, tag, attributes = '', selfClosing, child] = match
    if (child !== undefined) {
      outcomes.set(last, false)
      continue
    }
    if (closing === '/') {
      if (tag === 'testsuite') suites.pop()
      continue
    }
    const name = unescape(/\bname="([^"]*)"/.exec(attributes)?.[1] ?? '')
    if (tag === 'testsuite') {
      if (selfClosing !== '/') suites.push(name.replace(/^.*\//, '').replace('.layout.test.ts', ''))
    } else {
      last = [...suites, name].join(' > ')
      outcomes.set(last, true)
    }
  }
  return outcomes
}

type PlaywrightSuite = {
  title: string
  specs?: { title: string; ok: boolean }[]
  suites?: PlaywrightSuite[]
}

function readPlaywright(report: string): Outcomes {
  const outcomes: Outcomes = new Map()
  const walk = (suite: PlaywrightSuite, path: string[]): void => {
    for (const spec of suite.specs ?? []) outcomes.set([...path, spec.title].join(' > '), spec.ok)
    for (const child of suite.suites ?? []) walk(child, [...path, child.title])
  }
  const json = JSON.parse(readFileSync(report, 'utf8')) as { suites: PlaywrightSuite[] }
  // The outermost suite is the spec file itself.
  for (const suite of json.suites) walk(suite, [])
  return outcomes
}

function readVitest(report: string): Outcomes {
  const json = JSON.parse(readFileSync(report, 'utf8')) as {
    testResults: {
      assertionResults: { ancestorTitles: string[]; title: string; status: string }[]
    }[]
  }
  const outcomes: Outcomes = new Map()
  for (const file of json.testResults)
    for (const test of file.assertionResults)
      outcomes.set(
        [...test.ancestorTitles.filter(Boolean), test.title].join(' > '),
        test.status === 'passed',
      )
  return outcomes
}

type Run = { seconds: number; outcomes: Outcomes; load: number }

const scratch = mkdtempSync(join(tmpdir(), 'spike-bench-'))
const slotted = Bun.which('factory') !== null

function runOnce(name: Name, label: string): Run {
  const report = join(scratch, `${name}-${label}.report`)
  const timing = join(scratch, `${name}-${label}.json`)
  const { argv, env } = RUNNERS[name].command(report)
  const timed = [process.execPath, import.meta.path, '--timed', timing, '--', ...argv]
  const child = Bun.spawnSync(
    slotted ? ['factory', 'slot', 'run', '--name', `spike ${name}`, '--', ...timed] : timed,
    { cwd: ROOT, env: { ...process.env, ...env }, stdout: 'pipe', stderr: 'pipe' },
  )
  const log = `${child.stdout.toString()}\n${child.stderr.toString()}`
  writeFileSync(join(scratch, `${name}-${label}.log`), log)
  let run: Run
  try {
    const { seconds, load } = JSON.parse(readFileSync(timing, 'utf8')) as {
      seconds: number
      load: number
    }
    run = { seconds, load, outcomes: RUNNERS[name].read(report) }
  } catch (error) {
    throw new Error(`${name} ${label} left no report:\n${log.slice(-4000)}`, { cause: error })
  }
  const failed = [...run.outcomes].filter(([, ok]) => !ok).length
  console.error(
    `${name} ${label}: ${run.seconds.toFixed(1)} s, ${run.outcomes.size} tests, ${failed} failed, load ${run.load.toFixed(1)}`,
  )
  return run
}

/** `expect(` calls written per file: the originals one file each, a port's sections by their markers. */
function assertionCalls(port: string | null): Map<string, number> {
  const count = (source: string): number =>
    source.replaceAll(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').match(/\bexpect(\.poll|\.soft)?\(/g)
      ?.length ?? 0
  if (port === null)
    return new Map(
      FILES.map((f) => [f, count(readFileSync(join(ROOT, LAYOUT, `${f}.layout.test.ts`), 'utf8'))]),
    )
  const sections = readFileSync(join(ROOT, port), 'utf8').split(/^\/\/ == file: (\S+) ==$/m)
  const counts = new Map<string, number>()
  for (let i = 1; i < sections.length; i += 2) counts.set(sections[i]!, count(sections[i + 1]!))
  return counts
}

const namesOf = (run: Run, file: string): string[] =>
  [...run.outcomes.keys()].filter((key) => key.startsWith(`${file} > `)).sort()

const sum = (values: Iterable<number>): number => [...values].reduce((a, b) => a + b, 0)

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length / 2
  return sorted.length % 2 === 1 ? sorted[Math.floor(mid)]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

/** One changed expected value per file must turn its one test red, and reverting it green again. */
function mutationPairs(name: Name, green: Run): number {
  const port = join(ROOT, RUNNERS[name].port!)
  const original = readFileSync(port, 'utf8')
  let pairs = 0
  try {
    for (const mutation of MUTATIONS) {
      const { find, replace } = mutation
      if (original.split(find).length !== 2)
        throw new Error(`${name} ${mutation.file}: \`${find}\` is not exactly once in the port`)
      writeFileSync(
        port,
        original.replace(find, () => replace),
      )
      const red = runOnce(name, `mutate-${mutation.file}`)
      writeFileSync(port, original)
      const failed = [...red.outcomes].filter(([, ok]) => !ok).map(([key]) => key)
      const ok =
        failed.length === 1 &&
        failed[0] === mutation.test &&
        green.outcomes.get(mutation.test) === true
      console.error(
        `${name} mutation ${mutation.file}: ${ok ? 'red and green' : 'NOT'} ${failed.join(' | ')}`,
      )
      if (ok) pairs++
    }
  } finally {
    writeFileSync(port, original)
  }
  return pairs
}

function bench(only: Name[], mutate: boolean): void {
  const results = new Map<Name, Run[]>()
  for (const name of only) {
    for (const dir of ['node_modules', 'packages/basalt-ui/node_modules'])
      for (const cache of ['.vite', '.cache'])
        rmSync(join(ROOT, dir, cache), { recursive: true, force: true })
    results.set(
      name,
      Array.from({ length: RUNS }, (_, i) => runOnce(name, `run${i + 1}`)),
    )
  }

  const baseline = results.get('today')?.[0]
  const originals = assertionCalls(null)
  const rows: string[] = []
  for (const [name, runs] of results) {
    const keys = new Set(runs.flatMap((run) => [...run.outcomes.keys()]))
    const flaky = [...keys].filter(
      (key) => new Set(runs.map((run) => run.outcomes.get(key) ?? false)).size > 1,
    )
    const failed = [...keys].filter((key) => runs.every((run) => run.outcomes.get(key) !== true))
    if (flaky.length > 0) console.error(`${name} flaky: ${flaky.join(' | ')}`)
    if (failed.length > 0) console.error(`${name} failed every run: ${failed.join(' | ')}`)

    const calls = assertionCalls(RUNNERS[name].port)
    let parity = `${runs[0]!.outcomes.size} tests, ${sum(calls.values())} assertions`
    if (name !== 'today' && baseline) {
      const off = FILES.filter(
        (file) =>
          calls.get(file) !== originals.get(file) ||
          namesOf(runs[0]!, file).join('\n') !== namesOf(baseline, file).join('\n'),
      )
      for (const file of off)
        console.error(
          `${name} ${file}: ${calls.get(file)}/${originals.get(file)} assertions, tests ${namesOf(runs[0]!, file).join(' ; ')}`,
        )
      parity += `, ${FILES.length - off.length}/${FILES.length} files equal`
    }
    const pairs =
      mutate && name !== 'today' ? `${mutationPairs(name, runs[0]!)}/${MUTATIONS.length}` : '-'
    const seconds = runs.map((run) => run.seconds)
    rows.push(
      `| ${RUNNERS[name].label} | ${seconds[0]!.toFixed(1)} | ${median(seconds.slice(1)).toFixed(1)} | ${flaky.length} | ${parity} | ${pairs} |`,
    )
  }

  if (baseline) {
    console.log('\n| File | Tests | Assertion calls |')
    console.log('|-|-|-|')
    for (const file of FILES)
      console.log(`| ${file} | ${namesOf(baseline, file).length} | ${originals.get(file)} |`)
  }
  console.log('\n| Runner | Cold s | Warm s | Flaky tests in 5 runs | Parity | Mutation pairs |')
  console.log('|-|-|-|-|-|-|')
  console.log(rows.join('\n'))
  console.log(
    `\nRuns (s): ${[...results].map(([n, runs]) => `${n} ${runs.map((r) => r.seconds.toFixed(1)).join('/')}`).join('; ')}`,
  )
  console.log(`Reports: ${scratch}`)
}

const args = process.argv.slice(2)
if (args[0] === '--timed') {
  // The inner half of one run, inside the slot: time the command alone.
  const [, timing, , ...argv] = args
  const load = loadavg()[0]!
  const started = performance.now()
  const child = Bun.spawnSync(argv, { stdout: 'inherit', stderr: 'inherit' })
  writeFileSync(timing!, JSON.stringify({ seconds: (performance.now() - started) / 1000, load }))
  process.exit(child.exitCode)
}
const only = args.includes('--only')
  ? (args[args.indexOf('--only') + 1]!.split(',') as Name[])
  : (['today', 'gallery', 'vitest'] as Name[])
bench(only, !args.includes('--no-mutate'))
