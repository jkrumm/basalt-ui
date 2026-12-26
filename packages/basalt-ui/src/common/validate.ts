/**
 * The once-only dev diagnostic (Blueprint audit §3, isomorphic finding F-ERR-1): a misuse that
 * renders something the caller did not mean is said once and the component renders on.
 */

/**
 * Module-level so the once-per-message promise survives a re-render, a remount, and a second
 * instance of the same component. A dev warning is about the CODE, and printing it per render is
 * how a real warning gets scrolled out of the console. Keyed by `component` + message, so two
 * different faults in one component both get said.
 */
const reported = new Set<string>()

/**
 * Dev-only: `console.error`s `message` ONCE per `(component, message)` pair, and is a no-op in
 * production. The gate is a literal `process.env.NODE_ENV` read, which every bundler
 * constant-folds, so the whole body disappears from a production build (see `dev-gate.test.ts`).
 *
 * **The dedup key is `${component} ${message}`, and nothing else** — not the instance, not the
 * props. Two instances of one component producing the SAME message say it once between them. A
 * caller that wants it said per instance has to embed the identifying context IN the message (the
 * title, the persist key, the field name).
 */
export function reportOnce(component: string, message: string): void {
  if (process.env.NODE_ENV === 'production') return
  const key = `${component} ${message}`
  if (reported.has(key)) return
  reported.add(key)
  console.error(message)
}
