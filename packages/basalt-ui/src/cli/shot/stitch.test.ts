import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync, inflateSync } from 'node:zlib'

import { BAND_PX, snapPage } from './capture'
import { resolvePlaywright, ShotError, withBrowser } from './playwright'
import type { PwBrowser, PwPage } from './playwright'
import { stitch } from './stitch'

const out = mkdtempSync(join(tmpdir(), 'basalt-stitch-'))
afterAll(() => rmSync(out, { recursive: true, force: true }))

const chunk = (type: string, body: Buffer): Buffer => {
  const bytes = Buffer.concat([Buffer.alloc(4), Buffer.from(type), body, Buffer.alloc(4)])
  bytes.writeUInt32BE(body.length, 0)
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4)
  return bytes
}

const paeth = (a: number, b: number, c: number): number => {
  const p = a + b - c
  const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)]
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

/** What PNG filter `type` predicts for one byte. */
const predict = (type: number, left: number, up: number, upLeft: number): number =>
  [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][type] ?? 0

/** An 8-bit RGB (`bpp` 3) or RGBA (4) PNG of `rows`, row `y` written with filter `filters[y]`. */
function encode(rows: number[][], filters: number[], bpp = 3): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE((rows[0]?.length ?? 0) / bpp, 0)
  header.writeUInt32BE(rows.length, 4)
  header.set([8, bpp === 4 ? 6 : 2], 8)
  const data = rows.flatMap((row, y) => {
    const type = filters[y] ?? 0
    const up = (i: number): number => rows[y - 1]?.[i] ?? 0
    return [
      type,
      ...row.map((v, i) => (v - predict(type, row[i - bpp] ?? 0, up(i), up(i - bpp))) & 255),
    ]
  })
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.from(data))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** The pixels of an 8-bit RGB or RGBA PNG, every filter undone. */
function decode(png: Buffer): { width: number; height: number; rows: number[][] } {
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  const bpp = png[25] === 6 ? 4 : 3
  const data: Buffer[] = []
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    const body = png.subarray(at + 8, at + 8 + png.readUInt32BE(at))
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(body)
  }
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * bpp
  const rows: number[][] = []
  for (let y = 0; y < height; y++) {
    const at = y * (stride + 1)
    const row: number[] = []
    for (let i = 0; i < stride; i++)
      row.push(
        ((raw[at + 1 + i] ?? 0) +
          predict(
            raw[at] ?? 0,
            row[i - bpp] ?? 0,
            rows[y - 1]?.[i] ?? 0,
            rows[y - 1]?.[i - bpp] ?? 0,
          )) &
          255,
      )
    rows.push(row)
  }
  return { width, height, rows }
}

const save = (name: string, png: Buffer): string => {
  const path = join(out, name)
  writeFileSync(path, png)
  return path
}

describe('stitch', () => {
  test('tiles stack to the picture, whichever filter a tile starts with', async () => {
    const rows = Array.from({ length: 15 }, (_, y) =>
      Array.from({ length: 12 }, (_, i) => (y * 37 + i * 11) % 256),
    )
    // Three rows a tile, each tile starting on another filter (0 to 4).
    const tiles = [0, 1, 2, 3, 4].map((type) =>
      save(`t${type}.png`, encode(rows.slice(type * 3, type * 3 + 3), [type, 2, 4])),
    )
    const path = join(out, 'joined.png')
    await stitch(tiles, path)
    expect(decode(readFileSync(path))).toEqual({ width: 4, height: 15, rows })
  })

  test('an opaque tile joins a transparent one as RGBA', async () => {
    const opaque = [
      [1, 2, 3, 4, 5, 6],
      [7, 9, 200, 3, 2, 1],
    ]
    const clear = [[9, 8, 7, 0, 6, 5, 4, 128]]
    const path = join(out, 'mixed.png')
    await stitch(
      [save('rgb.png', encode(opaque, [4, 3])), save('rgba.png', encode(clear, [2], 4))],
      path,
    )
    expect(decode(readFileSync(path)).rows).toEqual([
      [1, 2, 3, 255, 4, 5, 6, 255],
      [7, 9, 200, 255, 3, 2, 1, 255],
      ...clear,
    ])
  })

  test('a tile of another width is refused', async () => {
    const one = save('one.png', encode([[1, 2, 3]], [0]))
    const two = save('two.png', encode([[1, 2, 3, 4, 5, 6]], [0]))
    await expect(stitch([one, two], join(out, 'no.png'))).rejects.toThrow('differs')
  })
})

/** A tall page with what a band could tear: a fixed bar, a sticky head, a gradient across the seam. */
const TALL = `<body style="margin:0;font:16px monospace">
<div style="position:fixed;top:0;left:0;right:0;height:30px;background:rgb(200,0,0)"></div>
<h1 style="position:sticky;top:40px;margin:0;background:rgb(0,0,200);color:white">sticky</h1>
<div style="height:5000px;background:linear-gradient(white,black)"></div>
${'<p>a line of text that runs on</p>'.repeat(40)}</body>`

describe('snapPage on a real page', () => {
  test('writes in bands what one full-page screenshot reads', async () => {
    const pw = resolvePlaywright(import.meta.dirname)
    if (!pw) {
      if (process.env['CI']) throw new Error('no Playwright to run the real-Chrome tests in CI')
      return
    }
    try {
      await withBrowser<PwBrowser, void>(pw, async (browser) => {
        const context = await browser.newContext({
          viewport: { width: 800, height: 600 },
          deviceScaleFactor: 1,
          isMobile: false,
          hasTouch: false,
          colorScheme: 'light',
          reducedMotion: 'reduce',
        })
        const page: PwPage = await context.newPage()
        await page.setContent(TALL, { waitUntil: 'load' })
        const whole = join(out, 'whole.png')
        await page.screenshot({
          path: whole,
          fullPage: true,
          animations: 'disabled',
          caret: 'hide',
        })
        const shots = mkdtempSync(join(out, 'banded-'))
        const tops: (number | undefined)[] = []
        const screenshot = page.screenshot.bind(page)
        page.screenshot = (options) => {
          tops.push(options.clip?.y)
          return screenshot(options)
        }
        await snapPage(page, join(shots, 'page.png'))
        const banded = decode(readFileSync(join(shots, 'page.png')))
        expect(banded.height).toBeGreaterThan(2 * BAND_PX)
        // One screenshot per band, never the whole page at once.
        const bands = Math.ceil(banded.height / BAND_PX)
        expect(tops).toEqual(Array.from({ length: bands }, (_, i) => i * BAND_PX))
        // Chrome rounds a gradient one level differently when it clips a band: a seam must match within one level.
        const full = decode(readFileSync(whole))
        expect({ width: banded.width, height: banded.height }).toEqual({
          width: full.width,
          height: full.height,
        })
        const worst = banded.rows.reduce(
          (max, row, y) =>
            row.reduce((m, v, i) => Math.max(m, Math.abs(v - (full.rows[y]?.[i] ?? 255))), max),
          0,
        )
        expect(worst).toBeLessThanOrEqual(1)
        // The bands are removed once they are stitched.
        expect(readdirSync(shots)).toEqual(['page.png'])
      })
    } catch (error) {
      if (!(error instanceof ShotError) || process.env['CI']) throw error
    }
  }, 120_000)
})
