/**
 * The axe run of both browser tiers. It loads no vitest, node or playwright module, because a layout file (Bun) and a
 * story file (Vitest) both import it: each hands over its page and the axe source it read itself.
 */
type AxeNode = {
  readonly html: string
  readonly target: string[]
  readonly failureSummary: string
  readonly any: { readonly message: string }[]
}

export type AxeViolation = {
  readonly id: string
  readonly impact: string | null
  readonly nodes: AxeNode[]
}

type Run = {
  /** What axe reads: a selector, or the document without the selectors in `exclude`. The whole document by default. */
  readonly context?: string | { readonly exclude: string[][] }
  /** axe's own run options (`runOnly`, `rules`). */
  readonly options?: object
  /** The impacts that count, or `'all'`. Serious and critical by default. */
  readonly impacts?: readonly string[] | 'all'
}

/** What the runner needs of a page: both tiers' `LayoutPage` has it. */
export type AxePage = {
  readonly raw: {
    addScriptTag(options: { content: string }): Promise<unknown>
    evaluate(fn: (run: Run) => Promise<AxeViolation[]>, run: Run): Promise<AxeViolation[]>
  }
}

/** Puts axe on the page, runs it and returns the violations whose impact counts. */
export async function axeViolations(
  page: AxePage,
  axeSource: string,
  { context, options = {}, impacts = ['serious', 'critical'] }: Run = {},
): Promise<AxeViolation[]> {
  await page.raw.addScriptTag({ content: axeSource })
  // Runs in the page, so it closes over nothing of this module.
  return page.raw.evaluate(
    async (run) => {
      // an overlay fades in, under reduced motion too, and axe would read its ink halfway there.
      // Only what the clock ends is waited for: a scroll-driven animation (ArticleProgress) finishes
      // at the end of the scroll and an infinite or paused one never, so those hang the run.
      await Promise.all(
        document
          .getAnimations()
          .filter(
            (a) =>
              a.timeline instanceof DocumentTimeline &&
              a.playState === 'running' &&
              a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY,
          )
          .map((a) => a.finished.catch(() => undefined)),
      )
      const { axe } = window as unknown as {
        axe: {
          run: (context: unknown, options: unknown) => Promise<{ violations: AxeViolation[] }>
        }
      }
      const { violations } = await axe.run(run.context ?? document, run.options)
      return violations
        .filter(({ impact }) => run.impacts === 'all' || run.impacts?.includes(impact ?? ''))
        .map(({ id, impact, nodes }) => ({
          id,
          impact,
          nodes: nodes.map(({ html, target, failureSummary, any }) => ({
            html,
            target,
            failureSummary,
            any: any.map(({ message }) => ({ message })),
          })),
        }))
    },
    { ...(context !== undefined && { context }), options, impacts },
  )
}
