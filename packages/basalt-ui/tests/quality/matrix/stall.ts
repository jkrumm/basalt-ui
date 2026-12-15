/**
 * The page stall (Issue 7252): now and then headless Chromium stops drawing a page's frames after a
 * viewport resize of the overflow sweep. Its timers run and a new page in the same browser draws; that
 * page never does again (3 of 2766 cells on a hosted runner, each after the resize from 768 to 1440).
 * The findings of such a page say nothing, so the cell runs once more on a new one.
 */

/** What `quality.overflow` throws for a stalled page. */
export const STALLED = 'the page stopped drawing frames'

export const stalled = (failures: readonly string[]): boolean =>
  failures.some((failure) => failure.includes(STALLED))

/** Runs a cell, and once more on a stall, which it logs. A second stall is the cell's failure. */
export async function retryOnStall(
  cell: string,
  attempt: () => Promise<string[]>,
  log: (line: string) => void = (line) => void process.stdout.write(`${line}\n`),
): Promise<string[]> {
  const first = await attempt()
  if (!stalled(first)) return first
  log(
    `matrix-stall ${cell}: ${first.find((failure) => failure.includes(STALLED))}; running it again`,
  )
  return attempt()
}
