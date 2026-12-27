/**
 * The server side of `page.ts`: one Vitest command that runs a Playwright call on the story frame, so a ported
 * test drives the frame with the same engine calls (auto-wait, real input, the same selectors) as the layout tier.
 */
import type { ElementHandle, Frame, Locator, Page } from 'playwright'
import type { BrowserCommand, BrowserCommandContext } from 'vitest/node'
import { readScaleInPage } from '../../src/cli/shot/capture'
import { detectFindings } from '../../src/cli/shot/detect'
import type { ShotMetrics } from '../../src/cli/shot/types'

export type Step = readonly [method: 'locator' | 'filter' | 'nth' | 'getByText', arg: unknown]

const handles = new Map<number, ElementHandle>()
let handleId = 0

/** A function's source back into a function, so Playwright ships and calls it. */
const revive = (source: string): ((arg: unknown) => unknown) =>
  new Function(`return (${source})`)() as (arg: unknown) => unknown

async function storyFrame(context: BrowserCommandContext): Promise<Frame> {
  const tester = await context.frame()
  const frame = tester.childFrames().find((child) => child.name() === 'story')
  if (!frame) throw new Error('browser tier: no story frame is open')
  return frame
}

/** A point of the story's viewport in the coordinates the page's mouse and touch take. */
async function onPage(frame: Frame, x: number, y: number): Promise<{ x: number; y: number }> {
  const box = (await (await frame.frameElement()).boundingBox())!
  const width = await frame.evaluate(() => window.innerWidth)
  const scale = box.width / width
  return { x: box.x + x * scale, y: box.y + y * scale }
}

function chain(frame: Frame, steps: readonly Step[]): Locator {
  let at = frame.locator(':root')
  for (const [i, [method, arg]] of steps.entries()) {
    if (method === 'locator')
      at = i === 0 ? frame.locator(arg as string) : at.locator(arg as string)
    else if (method === 'filter') at = at.filter(arg as { hasText: string })
    else if (method === 'getByText') at = at.getByText(...(arg as [string, { exact: boolean }]))
    else at = at.nth(arg as number)
  }
  return at
}

async function tap(page: Page, frame: Frame, selector: string): Promise<void> {
  // The actionability checks of a click, without the click.
  await frame.click(selector, { trial: true })
  const box = (await (await frame.$(selector))!.boundingBox())!
  const session = await page.context().newCDPSession(page)
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await session.detach()
}

/**
 * A finger dragged up from the element's middle by `distance` px, as touch events: the browser's own
 * scroll answers them. `Input.synthesizeScrollGesture` moves nothing in the Linux headless shell.
 */
async function swipeUp(
  page: Page,
  frame: Frame,
  selector: string,
  distance: number,
): Promise<void> {
  const box = (await (await frame.$(selector))!.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const session = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: at === undefined ? [] : [{ x, y: at }],
    })
  await send('touchStart', y)
  for (let step = 1; step <= 8; step++) await send('touchMove', y - (distance * step) / 8)
  await send('touchEnd')
  await session.detach()
}

type Ops = Record<string, (frame: Frame, page: Page, ...args: never[]) => Promise<unknown>>

const ops: Ops = {
  evaluate: (frame, _page, source: string, arg: unknown) => frame.evaluate(revive(source), arg),
  waitForFunction: async (frame, _page, source: string, arg: unknown) => {
    await frame.waitForFunction(revive(source), arg)
  },
  evalOn: (frame, _page, selector: string, source: string, arg: unknown) =>
    frame.$eval(selector, revive(source) as never, arg),
  evalAll: (frame, _page, selector: string, source: string, arg: unknown) =>
    frame.$$eval(selector, revive(source) as never, arg),
  waitForSelector: async (frame, _page, selector: string, options?: object) => {
    await frame.waitForSelector(selector, options)
  },
  click: (frame, _page, selector: string, options?: object) => frame.click(selector, options),
  dblclick: (frame, _page, selector: string) => frame.dblclick(selector),
  dragAndDrop: (frame, _page, source: string, target: string, options?: object) =>
    frame.dragAndDrop(source, target, options),
  tap: (frame, page, selector: string) => tap(page, frame, selector),
  swipeUp: (frame, page, selector: string, distance: number) =>
    swipeUp(page, frame, selector, distance),
  focus: (frame, _page, selector: string) => frame.focus(selector),
  hover: (frame, _page, selector: string, options?: object) => frame.hover(selector, options),
  fill: (frame, _page, selector: string, value: string) => frame.fill(selector, value),
  getAttribute: (frame, _page, selector: string, name: string) =>
    frame.getAttribute(selector, name),
  textContent: (frame, _page, selector: string) => frame.textContent(selector),
  inputValue: (frame, _page, selector: string, options?: object) =>
    frame.inputValue(selector, options),
  addScriptTag: async (frame, _page, options: { content: string }) => {
    await frame.addScriptTag(options)
  },
  waitForTimeout: (frame, _page, ms: number) => frame.waitForTimeout(ms),
  locator: (frame, _page, steps: Step[], method: string, source?: string, arg?: unknown) => {
    const at = chain(frame, steps)
    if (method === 'evaluate') return at.evaluate(revive(source!) as never, arg)
    if (method === 'evaluateAll') return at.evaluateAll(revive(source!) as never, arg)
    return (at as unknown as Record<string, () => Promise<unknown>>)[method]!()
  },
  queryAll: async (frame, _page, selector: string) =>
    (await frame.$$(selector)).map((handle) => {
      handles.set(++handleId, handle)
      return handleId
    }),
  handleClick: (_frame, _page, id: number) => handles.get(id)!.click(),
  // `shot`'s own modules import node, so the two calls a test makes of them run on this side.
  readScale: (frame) => frame.evaluate(readScaleInPage),
  detectFindings: async (_frame, _page, metrics: ShotMetrics) => detectFindings(metrics),
  keyboardPress: (_frame, page, key: string) => page.keyboard.press(key),
  keyboardType: (_frame, page, text: string) => page.keyboard.type(text),
  mouseMove: async (frame, page, x: number, y: number, options?: { steps?: number }) => {
    const at = await onPage(frame, x, y)
    await page.mouse.move(at.x, at.y, options)
  },
  mouseClick: async (frame, page, x: number, y: number) => {
    const at = await onPage(frame, x, y)
    await page.mouse.click(at.x, at.y)
  },
  mouseWheel: (_frame, page, dx: number, dy: number) => page.mouse.wheel(dx, dy),
  mouseDown: (_frame, page) => page.mouse.down(),
  mouseUp: (_frame, page) => page.mouse.up(),
  emulateMedia: (_frame, page, options: object) => page.emulateMedia(options),
  // An element's pixels, as the base64 of a PNG the test decodes in its own page (a test cannot read a file).
  screenshotData: async (frame, _page, selector: string) =>
    (await frame.locator(selector).first().screenshot()).toString('base64'),
  // The whole story document, not the tester page around it.
  screenshot: async (frame, _page, options: { path: string }) => {
    await frame.locator(':root').screenshot({ path: options.path })
  },
}

export const story: BrowserCommand<[op: string, ...args: unknown[]]> = async (
  context,
  op,
  ...args
) => {
  // A new page's mouse hovers nothing; the tier's one page keeps it where the last test left it.
  if (op === 'reset') {
    handles.clear()
    await context.page.mouse.up()
    await context.page.mouse.move(-1, -1)
    return null
  }
  const run = ops[op]!
  const result = await run(await storyFrame(context), context.page, ...(args as never[]))
  return result ?? null
}
