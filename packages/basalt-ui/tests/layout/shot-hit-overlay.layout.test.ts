/**
 * `shot detect`'s hit floor reads a control's target as its box unioned with the invisible `::after`
 * overlay the parts draw (checkbox, radio, switch, stepper), so a 16 px box with a 24 px overlay is clean
 * and a 20 px control with none, with the overlay hidden, or with one merely placed in an ancestor is `craft-6/hit-floor`.
 * A static row link whose `::after` is stretched over its row is clean.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { Viewport } from './harness'
import { finishMeasurement, measureAnchor } from '../../src/cli/shot/measure'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const DESKTOP: Viewport = { name: 'shot 1800', width: 1800, height: 1200 }

const HTML = `<!doctype html><meta charset="utf-8"><style>
  .box { display: inline-flex; width: 16px; height: 16px; position: relative; }
  .box.hit::after { content: ''; position: absolute; top: 50%; left: 50%; width: 24px; height: 24px; translate: -50% -50%; }
  .box.hidden::after { content: ''; display: none; }
  .bar { display: block; width: 100px; height: 20px; }
  .far { display: block; width: 20px; height: 20px; }
  .far::after { content: ''; position: absolute; width: 200px; height: 200px; }
  .row { position: relative; width: 300px; height: 48px; }
  .row a { display: block; width: 100px; height: 20px; }
  .row a::after { content: ''; position: absolute; inset: 0; }
  .row.paint a::after { pointer-events: none; }
</style>
<div id="root">
  <span role="checkbox" aria-label="a" class="box hit"></span>
  <span role="checkbox" aria-label="b" class="box"></span>
  <button class="box hidden" aria-label="c"></button>
  <button class="bar" aria-label="d"></button>
  <button class="far" aria-label="e"></button>
  <div class="row"><a href="#f">stretched</a></div>
  <div class="row paint"><a class="paint" href="#g">painted</a></div>
</div>`

layout('the hit floor of the in-page measurer', () => {
  test('counts the ::after overlay of a control, never a hidden one', async () => {
    const page = await openDocument(HTML, DESKTOP)
    const handle = await page.raw.$('#root')
    const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    expect((m.small ?? []).map((s) => s.replace(/^.*> /, ''))).toEqual([
      'span.box 16x16',
      'button.box 16x16',
      'button.bar 100x20',
      'button.far 20x20',
      'a.paint 100x20',
    ])
  })
})

const CLIPPED = `<!doctype html><meta charset="utf-8"><style>
  #root { position: relative; width: 400px; height: 60px; font: 14px/20px sans-serif; }
  .clip { position: absolute; left: 0; top: 0; width: 100px; height: 20px; overflow: hidden; white-space: nowrap; }
  .ell { position: absolute; left: 0; top: 30px; width: 60px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .next { position: absolute; white-space: nowrap; }
  .a { position: absolute; left: 0; top: 50px; white-space: nowrap; }
  .b { position: absolute; left: 10px; top: 50px; white-space: nowrap; }
</style>
<div id="root">
  <div class="clip"><span>a very long label that runs well past the clipping box</span></div>
  <span class="next" style="left: 150px; top: 0">next</span>
  <div class="ell">an ellipsised label that is cut to a short box by its own text-overflow</div>
  <span class="next" style="left: 80px; top: 30px">beside</span>
  <span class="a">aaa</span><span class="b">bbb</span>
</div>`

layout('the text boxes the overlap measurer reads', () => {
  test('text a clipping ancestor or an ellipsis hides is no overlap; text both shown is', async () => {
    const page = await openDocument(CLIPPED, DESKTOP)
    const handle = await page.raw.$('#root')
    const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    expect(m.overlaps ?? []).toHaveLength(1)
    expect(m.overlaps?.[0]).toContain('span.a')
    expect(m.overlaps?.[0]).toContain('span.b')
  })
})

const ESCAPES =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { position: relative; width: 400px; height: 40px; font: 14px/20px sans-serif; }\n  .card { position: static; overflow: hidden; width: 100px; height: 20px; white-space: nowrap; }\n  .esc { position: absolute; left: 110px; top: 0; white-space: nowrap; }\n  .outside { position: absolute; left: 150px; top: 0; white-space: nowrap; }\n</style>\n<div id="root">\n  <div class="card"><span>card label</span><span class="esc">escapes</span></div>\n  <span class="outside">outside</span>\n</div>'

layout('an absolute box is cut only by the overflow of its containing block', () => {
  test('a box escaping a clipping card still overlaps the text beside it', async () => {
    const page = await openDocument(ESCAPES, DESKTOP)
    const handle = await page.raw.$('#root')
    const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    expect(m.overlaps ?? []).toHaveLength(1)
    expect(m.overlaps?.[0]).toContain('span.esc')
    expect(m.overlaps?.[0]).toContain('span.outside')
  })
})

const FIXED =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { position: relative; width: 400px; height: 40px; font: 14px/20px sans-serif; }\n  .card { position: static; overflow: hidden; width: 100px; height: 20px; white-space: nowrap; }\n  .fix { position: fixed; left: 150px; top: 0; white-space: nowrap; }\n  .outside { position: absolute; left: 150px; top: 0; white-space: nowrap; }\n</style>\n<div id="root">\n  <div class="card"><span>card label</span><span class="fix">fixed</span></div>\n  <span class="outside">outside</span>\n</div>'

layout('a fixed box is cut by no overflow ancestor', () => {
  test('a fixed box escaping a clipping card still overlaps the text beside it', async () => {
    const page = await openDocument(FIXED, DESKTOP)
    const handle = await page.raw.$('#root')
    const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    expect(m.overlaps ?? []).toHaveLength(1)
    expect(m.overlaps?.[0]).toContain('span.fix')
    expect(m.overlaps?.[0]).toContain('span.outside')
  })
})

const PHONE: Viewport = { name: 'shot 390', width: 390, height: 844 }

const measureRoot = async (html: string, viewport: Viewport) => {
  const page = await openDocument(html, viewport)
  const handle = await page.raw.$('#root')
  return finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
}

// A tagged picture (`data-shot-picture`) is an absolute box with no paint: its hit box is what the measurer reads.
const COVER =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { position: relative; width: 300px; height: 120px; font: 14px/20px sans-serif; }\n  .title { margin: 0; }\n  .pic { position: absolute; left: 0; top: 0; width: 200px; height: 40px; }\n</style>\n<div id="root">\n  <h2 class="title">Heading the card covers</h2>\n  <div data-shot-picture class="pic"></div>\n</div>'

const BACKDROP =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { position: relative; width: 300px; height: 120px; font: 14px/20px sans-serif; }\n  .pic { display: block; width: 200px; height: 40px; }\n  .title { margin: -40px 0 0; }\n</style>\n<div id="root">\n  <div data-shot-picture class="pic"></div>\n  <h2 class="title">Heading on a backdrop</h2>\n</div>'

const CLIPPED_TILE =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { position: relative; width: 300px; height: 120px; font: 14px/20px sans-serif; }\n  .clip { width: 120px; height: 40px; overflow: hidden; white-space: nowrap; }\n  .tile { position: relative; width: 120px; height: 40px; border: 1px solid; }\n  .badge { position: absolute; top: -6px; right: -6px; }\n</style>\n<div id="root">\n  <div class="clip"><span class="label">a long label in a clipped tile that runs well past its edge and the whole root width, and on</span></div>\n  <div class="tile"><span class="badge">3</span></div>\n</div>'

// A picture wider than its scroller: the scroller cuts it, so it does not run out of the bordered tile around it.
const SCROLLED =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { width: 300px; font: 14px/20px sans-serif; }\n  .tile { width: 200px; height: 60px; border: 1px solid; }\n  .strip { width: 200px; height: 60px; overflow-x: auto; }\n  .pic { width: 400px; height: 40px; }\n</style>\n<div id="root">\n  <div class="tile"><div class="strip"><div data-shot-picture class="pic"></div></div></div>\n</div>'

const RUNS_OUT =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { width: 300px; font: 24px/30px sans-serif; }\n  .tile { width: 300px; height: 10px; border: 1px solid; }\n  .title { margin: 0; white-space: nowrap; }\n</style>\n<div id="root">\n  <div class="tile"><h2 class="title">Short heading runs out</h2></div>\n</div>'

layout('the picture and tile measurers', () => {
  for (const viewport of [DESKTOP, PHONE]) {
    test(`${viewport.name}: a picture over a heading is listed as covering it`, async () => {
      const m = await measureRoot(COVER, viewport)
      expect(m.coveredText ?? []).toHaveLength(1)
      expect(m.coveredText?.[0]).toContain('h2.title under div.pic')
    })
    test(`${viewport.name}: a picture behind a heading covers nothing`, async () => {
      const m = await measureRoot(BACKDROP, viewport)
      expect(m.coveredText ?? []).toHaveLength(0)
    })
    test(`${viewport.name}: a clipped label and an absolute badge on a tile leave nothing`, async () => {
      const m = await measureRoot(CLIPPED_TILE, viewport)
      expect(m.leavingTile ?? []).toHaveLength(0)
    })
    test(`${viewport.name}: a picture cut by its scroller leaves nothing`, async () => {
      const m = await measureRoot(SCROLLED, viewport)
      expect(m.leavingTile ?? []).toHaveLength(0)
    })
    test(`${viewport.name}: a heading running out of an overflow-visible tile is listed`, async () => {
      const m = await measureRoot(RUNS_OUT, viewport)
      expect(m.leavingTile ?? []).toHaveLength(1)
      expect(m.leavingTile?.[0]).toContain('h2.title leaves div.tile')
    })
  }
})

const AXES =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { position: relative; width: 400px; height: 60px; font: 14px/20px sans-serif; }\n  .col { position: absolute; left: 0; top: 0; width: 100px; height: 20px; overflow-x: clip; overflow-y: visible; white-space: nowrap; }\n  .nb { position: absolute; left: 10px; top: 25px; white-space: nowrap; }\n</style>\n<div id="root">\n  <div class="col"><span class="down" style="position: relative; top: 20px">below</span></div>\n  <span class="nb">near</span>\n</div>'
const CONTENTS =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { position: relative; width: 400px; height: 40px; font: 14px/20px sans-serif; }\n  .b { position: absolute; left: 10px; top: 0; white-space: nowrap; }\n</style>\n<div id="root">\n  <div class="dc" style="display: contents; overflow: hidden"><span class="a">aaa</span></div>\n  <span class="b">bbb</span>\n</div>'

layout('the clip reads each axis on its own and skips display: contents', () => {
  test('overflow-x: clip leaves the text below its box in y to overlap', async () => {
    const page = await openDocument(AXES, DESKTOP)
    const handle = await page.raw.$('#root')
    const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    expect(m.overlaps ?? []).toHaveLength(1)
    expect(m.overlaps?.[0]).toContain('span.down')
    expect(m.overlaps?.[0]).toContain('span.nb')
  })
  test('a display: contents wrapper with overflow hidden does not hide its text', async () => {
    const page = await openDocument(CONTENTS, DESKTOP)
    const handle = await page.raw.$('#root')
    const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    expect(m.overlaps ?? []).toHaveLength(1)
    expect(m.overlaps?.[0]).toContain('span.a')
    expect(m.overlaps?.[0]).toContain('span.b')
  })
})

const RAIL =
  '<!doctype html><meta charset="utf-8"><style>\n  #root { position: relative; width: 400px; height: 60px; font: 14px/20px sans-serif; }\n  details { position: absolute; left: 0; top: 0; white-space: nowrap; }\n  summary { display: none; }\n  .rail::details-content { content-visibility: visible; }\n  .shut { top: 30px; }\n  .over { position: absolute; left: 10px; white-space: nowrap; }\n</style>\n<div id="root">\n  <details class="rail"><summary>s</summary><span class="a">aaa</span></details>\n  <details class="shut"><summary>s</summary><span class="gone">ccc</span></details>\n  <span class="over" style="top: 0">bbb</span>\n  <span class="over" style="top: 30px">ddd</span>\n</div>'

layout('a closed details whose content the page shows is read', () => {
  test('the shown rail overlaps the text on it; a shut disclosure does not', async () => {
    const page = await openDocument(RAIL, DESKTOP)
    const handle = await page.raw.$('#root')
    const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    expect(m.overlaps ?? []).toHaveLength(1)
    expect(m.overlaps?.[0]).toContain('span.a')
    expect(m.overlaps?.[0]).toContain('span.over')
  })
})

const MOVED =
  '<!doctype html><meta charset="utf-8"><style>\n  body { margin: 0; }\n  #root { position: relative; margin: 30px 0 0 40px; width: 200px; height: 20px; }\n  .tall { height: 3000px; }\n  .open #root { margin-top: 36px; width: 260px; }\n</style>\n<div class="tall"><div id="root"></div></div>'

const FIXEDBOX =
  '<!doctype html><meta charset="utf-8"><style>\n  body { margin: 0; }\n  #root { position: fixed; left: 40px; top: 30px; width: 200px; height: 20px; }\n  .tall { height: 3000px; }\n</style>\n<div class="tall"></div><div id="root"></div>'

const SCROLLPORT =
  '<!doctype html><meta charset="utf-8"><style>\n  body { margin: 0; }\n  #port { height: 600px; overflow: auto; }\n  #root { margin: 530px 0 0 40px; width: 200px; height: 20px; }\n  .tall { height: 3000px; }\n</style>\n<div id="port"><div id="root"></div><div class="tall"></div></div>'

layout('the page place of an anchor', () => {
  test('reads left and top plus the scroll, and follows a class that shifts the box', async () => {
    const page = await openDocument(MOVED, DESKTOP)
    const read = async (): Promise<ReturnType<typeof finishMeasurement>> => {
      const handle = await page.raw.$('#root')
      return finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    }
    const rest = await read()
    expect(rest.at).toEqual({ left: 40, top: 30 })
    expect(rest.box.width).toBe(200)
    await page.raw.evaluate(() => document.documentElement.classList.add('open'))
    const open = await read()
    expect(open.at).toEqual({ left: 40, top: 36 })
    expect(open.box.width).toBe(260)
    await page.raw.evaluate(() => window.scrollTo(0, 10))
    expect((await read()).at).toEqual({ left: 40, top: 36 })
  })

  test('a fixed anchor is read where it sits in the viewport, whatever the page scroll', async () => {
    const page = await openDocument(FIXEDBOX, DESKTOP)
    const read = async (): Promise<ReturnType<typeof finishMeasurement>> => {
      const handle = await page.raw.$('#root')
      return finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    }
    const rest = await read()
    expect(rest.at).toEqual({ left: 40, top: 30 })
    await page.raw.evaluate(() => window.scrollTo(0, 300))
    expect((await read()).at).toEqual(rest.at)
  })

  test('is the same wherever a shell scrollport is scrolled to', async () => {
    const page = await openDocument(SCROLLPORT, DESKTOP)
    const read = async (): Promise<ReturnType<typeof finishMeasurement>> => {
      const handle = await page.raw.$('#root')
      return finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    }
    const rest = await read()
    expect(rest.at).toEqual({ left: 40, top: 530 })
    await page.raw.evaluate(() => document.querySelector('#port')?.scrollTo(0, 400))
    expect((await read()).at).toEqual(rest.at)
  })
})
