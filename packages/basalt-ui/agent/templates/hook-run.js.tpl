// Managed by basalt-ui: `basalt-ui sync` rewrites this file. It runs `node .basalt/hook.mjs <event>`
// for a harness whose hooks are functions in its own process, with the frozen event JSON on stdin.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// This file sits two directories below the install, beside .basalt/.
const SHIM = fileURLToPath(new URL('../../.basalt/hook.mjs', import.meta.url))
const TIMEOUT_MS = 60_000
const told = new Set()

/** A note the first time its session hears it, then nothing: only what reaches the model counts. */
function once(session, note) {
  const key = `${session}\0${note}`
  if (note === undefined || told.has(key)) return undefined
  told.add(key)
  return note
}

/** The `additionalContext` the shim wrote on stdout, which it sends once per session itself. */
function contextOf(stdout) {
  try {
    return JSON.parse(stdout).hookSpecificOutput.additionalContext
  } catch {
    return undefined
  }
}

/**
 * One shim run; it never throws, since a throw would deny the edit. `block` is exit 2 with its
 * findings. `context` is what the shim tells the model on exit 0. `note` is why the shim itself did
 * not run: the edit is allowed.
 */
function runShim(event, payload) {
  return new Promise((done) => {
    const failed = (how) =>
      done({
        note: `basalt hook: the shim did not run (${how}), so the edit is allowed. Install the dependencies, then run basalt-ui doctor.`,
      })
    try {
      const child = spawn('node', [SHIM, event], {
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: TIMEOUT_MS,
      })
      let stdout = ''
      let stderr = ''
      child.stdout.setEncoding('utf8')
      child.stdout.on('data', (chunk) => (stdout += chunk))
      child.stderr.setEncoding('utf8')
      child.stderr.on('data', (chunk) => (stderr += chunk))
      child.stdin.on('error', () => {})
      child.on('error', (error) => failed(error.code ?? error.message))
      child.on('close', (status, signal) => {
        const said = stderr.trim()
        if (status === 2) done({ block: said || 'basalt hook: denied.' })
        else if (status !== 0) failed(signal ?? `exit ${status}`)
        // On exit 0 only the shim's own context is news; a runtime warning is not.
        else done({ context: contextOf(stdout) })
      })
      child.stdin.end(JSON.stringify(payload))
    } catch (error) {
      failed(error instanceof Error ? error.message : String(error))
    }
  })
}
