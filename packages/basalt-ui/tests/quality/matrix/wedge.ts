/**
 * A headless Chromium page can stop drawing for good while its timers run and other pages in the same Chrome
 * draw: the step that waits on a frame never returns, and the cell runs into its timeout. Such a page says
 * nothing about the product, so its cell runs once more on a fresh page.
 */

/** What the watch needs of a Playwright page. */
export interface WatchedPage {
  evaluate(fn: () => Promise<void>): Promise<unknown>
  context(): { close(): Promise<unknown> }
}

export interface Watch {
  /** How long one frame may take before the page counts as wedged: above any honest step's main-thread work. */
  frameMs: number
  /** The pause between two looks at a running cell. */
  everyMs: number
}

const WATCH: Watch = { frameMs: 20_000, everyMs: 5_000 }

/** False only where no answer comes in `frameMs`: an evaluate that throws (a navigation, a closed page) says nothing. */
function draws(page: WatchedPage, frameMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), frameMs)
    const answered = (): void => {
      clearTimeout(timer)
      resolve(true)
    }
    void page
      .evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())))
      .then(answered, answered)
  })
}

/** The cell's answer, or `wedged` once its page no longer draws, whether the cell hangs on it or failed on it. */
async function watched<P extends WatchedPage, T>(
  page: P,
  cell: (page: P) => Promise<T>,
  watch: Watch,
): Promise<{ result: T } | 'wedged'> {
  let timer: ReturnType<typeof setTimeout> | undefined
  let over = false
  const stalls = new Promise<'wedged'>((resolve) => {
    const look = async (): Promise<void> => {
      const alive = await draws(page, watch.frameMs)
      if (over) return
      if (alive) timer = setTimeout(look, watch.everyMs)
      else resolve('wedged')
    }
    timer = setTimeout(look, watch.everyMs)
  })
  const work = cell(page).then(
    (result) => ({ result }),
    async (error: unknown) => {
      if (await draws(page, watch.frameMs)) throw error
      return 'wedged' as const
    },
  )
  try {
    return await Promise.race([work, stalls])
  } finally {
    over = true
    clearTimeout(timer)
  }
}

/**
 * Runs `cell` on a page from `open` and closes it. Where that page stops drawing, the cell runs once more
 * on a fresh one, whose answer stands. A cell that returns a non-empty list is looked at too: a wedged page
 * fails its steps as well as hanging them.
 */
export async function onDrawingPage<P extends WatchedPage>(
  open: () => Promise<P>,
  cell: (page: P) => Promise<string[]>,
  watch: Watch = WATCH,
): Promise<string[]> {
  const first = await open()
  try {
    const answer = await watched(first, cell, watch)
    if (answer !== 'wedged') {
      if (answer.result.length === 0 || (await draws(first, watch.frameMs))) return answer.result
    }
  } finally {
    // Not awaited: a wedged renderer may never answer the close, and closing fails the abandoned cell's calls.
    void first
      .context()
      .close()
      .catch(() => {})
  }
  process.stdout.write('matrix: a page stopped drawing, its cell runs once more on a fresh page\n')
  const second = await open()
  try {
    return await cell(second)
  } finally {
    await second.context().close()
  }
}
