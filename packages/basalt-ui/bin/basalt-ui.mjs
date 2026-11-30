#!/usr/bin/env node
/**
 * basalt-ui CLI entry. Dispatches subcommands to the built CLI (../dist/cli/index.js) via `run()`,
 * which returns a number or Promise<number> — this entry is the ONLY place that calls process.exit,
 * so the exported command functions stay free of process side effects.
 */
import { run } from '../dist/cli/index.js'

// A pipe takes stdout asynchronously, and `process.exit` drops what has not drained (a large
// `migrate --json` ended mid-string): the empty write calls back once everything before it is out.
const exit = (code) => process.stdout.write('', () => process.exit(code))

const result = run(process.argv.slice(2))
if (typeof result === 'number') {
  exit(result)
} else {
  result.then(exit)
}
