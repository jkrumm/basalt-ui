/**
 * Stacks PNG tiles of one width into one PNG, one decoded tile in memory at a time. A PNG's scanlines are filtered
 * against the row above, so every row but a tile's first is copied as it is; the first was filtered against
 * zeros, which only holds at the top of the picture, so it is unfiltered and written as filter 0.
 */
import { closeSync, openSync, readFileSync, writeSync } from 'node:fs'
import { once } from 'node:events'
import { createDeflate, crc32, inflateSync } from 'node:zlib'

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
/** Bytes per pixel of the two 8-bit color types Chromium writes: RGB and RGBA. */
const BYTES: Readonly<Record<number, number>> = { 2: 3, 6: 4 }

type Tile = { header: Buffer; data: Buffer }

function readTile(path: string): Tile {
  const png = readFileSync(path)
  if (!png.subarray(0, 8).equals(SIGNATURE)) throw new Error(`${path} is not a PNG`)
  let header: Buffer | undefined
  const data: Buffer[] = []
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at)
    const type = png.toString('latin1', at + 4, at + 8)
    const body = png.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') header = body
    if (type === 'IDAT') data.push(body)
    at += length + 12
  }
  if (!header || header[8] !== 8 || header[12] !== 0 || !BYTES[header[9] ?? -1])
    throw new Error(`${path}: not an 8-bit non-interlaced RGB(A) PNG`)
  return { header, data: Buffer.concat(data) }
}

/** Undoes the filter of the first `count` scanlines in place, with zeros above the first: each is left as filter 0. */
function unfilter(rows: Buffer, stride: number, bpp: number, count: number): void {
  for (let row = 0; row < count; row++) {
    const at = row * (stride + 1)
    const filter = rows[at]
    for (let i = 1; i <= stride; i++) {
      const left = i > bpp ? (rows[at + i - bpp] ?? 0) : 0
      const up = row > 0 ? (rows[at + i - stride - 1] ?? 0) : 0
      const upLeft = row > 0 && i > bpp ? (rows[at + i - bpp - stride - 1] ?? 0) : 0
      let guess = 0
      if (filter === 1) guess = left
      else if (filter === 2) guess = up
      else if (filter === 3) guess = (left + up) >> 1
      else if (filter === 4) guess = paeth(left, up, upLeft)
      rows[at + i] = (rows[at + i] ?? 0) + guess
    }
    rows[at] = 0
  }
}

function paeth(left: number, up: number, upLeft: number): number {
  const base = left + up - upLeft
  const toLeft = Math.abs(base - left)
  const toUp = Math.abs(base - up)
  const toUpLeft = Math.abs(base - upLeft)
  if (toLeft <= toUp && toLeft <= toUpLeft) return left
  return toUp <= toUpLeft ? up : upLeft
}

/** Unfiltered RGB scanlines as opaque RGBA ones. */
function opaque(rows: Buffer, width: number, height: number): Buffer {
  const out = Buffer.alloc(height * (width * 4 + 1), 255)
  for (let row = 0; row < height; row++) {
    let from = row * (width * 3 + 1) + 1
    let to = row * (width * 4 + 1)
    out[to++] = 0
    for (let x = 0; x < width; x++, from += 3, to += 4) {
      out[to] = rows[from] ?? 0
      out[to + 1] = rows[from + 1] ?? 0
      out[to + 2] = rows[from + 2] ?? 0
    }
  }
  return out
}

/** A tile's scanlines in the joined picture's color type, ready to follow the tile above. */
function scanlines(tile: Tile, color: number): Buffer {
  const width = tile.header.readUInt32BE(0)
  const height = tile.header.readUInt32BE(4)
  const bpp = BYTES[tile.header[9] ?? 0] ?? 4
  const rows = inflateSync(tile.data)
  const widen = tile.header[9] !== color
  unfilter(rows, width * bpp, bpp, widen ? height : 1)
  return widen ? opaque(rows, width, height) : rows
}

function chunk(type: string, body: Buffer): Buffer {
  const out = Buffer.alloc(body.length + 12)
  out.writeUInt32BE(body.length, 0)
  out.write(type, 4, 'latin1')
  body.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8)
  return out
}

export async function stitch(sources: readonly string[], path: string): Promise<void> {
  const tiles = sources.map(readTile)
  const first = tiles[0]
  if (!first) throw new Error(`no tiles to stitch into ${path}`)
  const width = first.header.readUInt32BE(0)
  const odd = tiles.findIndex((tile) => tile.header.readUInt32BE(0) !== width)
  if (odd > 0) throw new Error(`${sources[odd]}: its width differs from the first tile's`)
  // Chromium writes an opaque picture as RGB and one with any transparency as RGBA, so tiles can differ.
  const color = tiles.some((tile) => tile.header[9] === 6) ? 6 : 2
  const header = Buffer.from(first.header)
  header[9] = color
  header.writeUInt32BE(
    tiles.reduce((sum, tile) => sum + tile.header.readUInt32BE(4), 0),
    4,
  )
  const file = openSync(path, 'w')
  const deflate = createDeflate()
  deflate.on('data', (part: Buffer) => writeSync(file, chunk('IDAT', part)))
  try {
    writeSync(file, SIGNATURE)
    writeSync(file, chunk('IHDR', header))
    for (const tile of tiles)
      if (!deflate.write(scanlines(tile, color))) await once(deflate, 'drain')
    deflate.end()
    await once(deflate, 'end')
    writeSync(file, chunk('IEND', Buffer.alloc(0)))
  } finally {
    closeSync(file)
  }
}
