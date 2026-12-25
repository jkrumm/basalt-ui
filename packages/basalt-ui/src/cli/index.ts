/**
 * basalt-ui CLI — the dispatcher. Each command is its own file and what they share is `project.ts`;
 * no command imports this file. Runs under Node 22.18 or newer (it loads the `.ts` series file through
 * Node's type stripping) and under Bun: no `Bun` global and no `bun`-module import on any path.
 * The CLI's one package import is `yaml`, for pnpm-workspace.yaml (`project.ts`).
 */
import { SKILL_NAMES } from '../surfaces'
import { diagram } from './diagram'
import { docs, parts } from './docs'
import { doctor } from './doctor'
import { add } from './add'
import { ADD_HELP } from './add/help'
import { eject } from './eject'
import { EJECT_HELP } from './eject/help'
import { COMMAND_OPTIONS, SYNOPSIS, USAGE, commandUsage, unknownFlag } from './help'
import { init } from './init/index'
import { installRoot } from './init/steps'
import { isHookCall, lint } from './lint'
import { migrate } from './migrate'
import { packageRoot, readFrameworkVersion } from './project'
import { shot } from './shot'
import { sync } from './sync'
import { fontsCss, normalizeColorFunctions, noteRecordedSheet, tokensCss } from './tokens-css'

/**
 * CLI dispatcher — parses argv (subcommand + flags) and returns the command's exit code. The bin
 * entry is the ONLY caller that translates this to process.exit, so init/sync/checkTheme stay free
 * of process side effects and are safe to import and call from tests.
 *
 * `--help` / `-h` (on ANY subcommand) and the bare `help` command short-circuit BEFORE dispatch —
 * checked first, so a mutating command (`sync`, `init`) never runs just because the caller only
 * asked to read about it.
 *
 */
export function run(argv: string[], cwd: string = process.cwd()): number | Promise<number> {
  const [cmd, ...flags] = argv
  if (
    cmd === 'help' ||
    cmd === '--help' ||
    cmd === '-h' ||
    flags.includes('--help') ||
    flags.includes('-h')
  ) {
    // A command prints its own help, an unknown one the synopsis, no command everything.
    if (cmd === undefined || cmd === 'help' || cmd === '--help' || cmd === '-h') console.log(USAGE)
    else if (cmd === 'add') console.log(ADD_HELP)
    else if (cmd === 'eject') console.log(EJECT_HELP)
    else {
      const block = commandUsage(cmd)
      const usage = cmd === 'init' ? block : `Usage: basalt-ui ${block}`
      console.log(block === null ? SYNOPSIS : usage)
    }
    return 0
  }
  // Before dispatch, like --help: it answers "which basalt-ui is running" as one bare line.
  if (cmd === '--version' || cmd === '-v' || cmd === 'version') {
    console.log(readFrameworkVersion(packageRoot()))
    return 0
  }
  // `lint --hook` is exempt: a hook that exits 1 reads as a pass, so it answers its own bad flags with 2.
  if (cmd !== undefined && !(cmd === 'lint' && isHookCall(flags))) {
    const bad = unknownFlag(cmd, flags)
    if (bad !== null) {
      const accepted = Object.keys(COMMAND_OPTIONS[cmd] ?? {}).map((k) => `--${k}`)
      console.error(
        `basalt-ui ${cmd}: unrecognized flag '${bad}'. ` +
          `Accepted: ${accepted.join(' ') || '(none)'} --help\n`,
      )
      return 1
    }
  }
  switch (cmd) {
    case 'init':
      return init(flags, cwd)
    case 'sync':
      return sync({ force: flags.includes('--force'), check: flags.includes('--check') }, cwd)
    case 'remove':
      return sync({ remove: true, force: flags.includes('--force') }, cwd)
    case 'doctor':
      return doctor(cwd, flags)
    case 'tokens:css': {
      const code = tokensCss(flags, cwd)
      if (code === 0) noteRecordedSheet(flags, cwd, installRoot(cwd))
      return code
    }
    case 'fonts:css':
      return fontsCss(flags, cwd)
    case 'diagram':
      return diagram(flags, cwd)
    case 'shot':
      return shot(flags, cwd)
    case 'migrate':
      return migrate(flags, cwd, packageRoot())
    case 'docs':
      return docs(flags, packageRoot())
    case 'parts':
      return parts(flags, packageRoot(), cwd)
    case 'eject':
      return eject(flags, cwd)
    case 'add':
      return add(flags, cwd)
    case 'lint':
      return lint(flags, cwd)
    default:
      // Named, not just implied by a usage dump: a full-screen help block with no error line reads
      // like the command ran and chose to print help. Reported by a consumer who passed
      // `"doctor --from 2.30.0"` as ONE argument and could not tell what had been rejected.
      console.error(
        cmd === undefined
          ? 'basalt-ui: no command given.\n'
          : `basalt-ui: unknown command '${cmd}'.\n`,
      )
      console.error(SYNOPSIS)
      return 1
  }
}

// What the tests and the tarball-parity gate (`scripts/check-tarball-parity.mjs`) read from the entry.
export { SKILL_NAMES, fontsCss, normalizeColorFunctions, tokensCss }
export { shippedSources } from './sync/render'
