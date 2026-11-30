#!/usr/bin/env bun
/**
 * A step that failed is proven fixed before the rest of it runs again. The unit suite does this for its processes
 * (scripts/unit-order.ts); this does it for `make layout-fast`: the files of the failed tests run first. A slot minute
 * spent on a run that fails is lost, and a fix that is not whole fails again at the same late test: this moves that test
 * to the front, so the second red costs seconds, not the minutes the first one took to reach it.
 *
 * The order is the only thing it changes: every file still runs in the same run, and a green run clears the memory.
 * The memory is node_modules/.cache/failed-<name>.json of this checkout. It fails open: an unreadable memory is none,
 * and a run that printed no failure leaves none.
 *
 * Usage:
 *   bun scripts/failed-first.ts order <name> <item...>        every item, the remembered ones first (space separated)
 *   bun scripts/failed-first.ts run <name> -- <cmd...>
 *       runs the command with its output passed through; on exit 0 forgets, on a failure remembers the files `bun test`
 *       printed as failed (a `<file>:` header, then `(fail)`)
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

import { parseFailedFiles } from './unit-order'

// eslint-disable-next-line no-control-regex -- bun colors its output on a terminal
const ANSI = /\u001b\[[0-9;]*m/g
const HEADER = /^(\S+\.(?:test|spec)\.[cm]?[jt]sx?):\s*$/

/** The files a `bun test` output says failed: the header printed before a failing test. */
export function parseFailures(output: string): string[] {
  const failed = new Set<string>()
  let current: string | null = null
  for (const raw of output.split('\n')) {
    const line = raw.replace(ANSI, '').trimEnd()
    const header = HEADER.exec(line)
    if (header) {
      current = header[1] ?? null
      continue
    }
    if (line.startsWith('(fail) ') && current !== null) failed.add(current)
  }
  return [...failed]
}

const norm = (item: string): string => item.replace(/^\.\//, '')

/** The items in `failed` first, then the others, each part in its own order. */
export function failedItemsFirst(items: readonly string[], failed: ReadonlySet<string>): string[] {
  const hit = (item: string): boolean => failed.has(norm(item))
  return [...items.filter(hit), ...items.filter((item) => !hit(item))]
}

const memoryFile = (name: string): string => `node_modules/.cache/failed-${name}.json`

function recall(name: string): Set<string> {
  const file = memoryFile(name)
  return parseFailedFiles(existsSync(file) ? readFileSync(file, 'utf8') : '')
}

function remember(name: string, items: readonly string[]): void {
  if (items.length === 0) {
    rmSync(memoryFile(name), { force: true })
    return
  }
  mkdirSync('node_modules/.cache', { recursive: true })
  writeFileSync(memoryFile(name), JSON.stringify(items))
}

/** Runs the command, passes its output through and returns its exit code and everything it printed. */
async function tee(cmd: string[]): Promise<{ code: number; output: string }> {
  const proc = Bun.spawn(cmd, { stdin: 'inherit', stdout: 'pipe', stderr: 'pipe' })
  let output = ''
  const pump = async (
    stream: ReadableStream<Uint8Array>,
    sink: NodeJS.WriteStream,
  ): Promise<void> => {
    const decoder = new TextDecoder()
    for await (const chunk of stream) {
      sink.write(chunk)
      output += decoder.decode(chunk, { stream: true })
    }
  }
  await Promise.all([pump(proc.stdout, process.stdout), pump(proc.stderr, process.stderr)])
  return { code: await proc.exited, output }
}

function usage(text: string): never {
  process.stderr.write(`usage: failed-first.ts ${text}\n`)
  process.exit(2)
}

if (import.meta.main) {
  process.chdir(new URL('..', import.meta.url).pathname)
  const [verb, name, ...args] = process.argv.slice(2)
  if (!name) usage('order|run <name> ...')
  if (verb === 'order') {
    process.stdout.write(`${failedItemsFirst(args, recall(name)).join(' ')}\n`)
  } else if (verb === 'run') {
    const [separator, ...cmd] = args
    if (separator !== '--' || cmd.length === 0) usage('run <name> -- <cmd...>')
    const { code, output } = await tee(cmd)
    remember(name, code === 0 ? [] : parseFailures(output))
    process.exit(code)
  } else {
    usage('order|run <name> ...')
  }
}
