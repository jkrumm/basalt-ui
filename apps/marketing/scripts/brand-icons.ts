/**
 * The brand's icon files, drawn from the one mark: `bun apps/marketing/scripts/brand-icons.ts` rewrites
 * `public/apple-touch-icon.png` (180 x 180) and `public/favicon.ico` (two PNG images, 16 x 16 and 32 x 32)
 * from `public/hand/mark-512.webp`, so the next mark change is one command.
 */
import { join } from "node:path";

const PUBLIC = join(import.meta.dir, "..", "public");
const SOURCE = join(PUBLIC, "hand", "mark-512.webp");
const SIZES = [16, 32] as const;

const png = async (bytes: Uint8Array, size: number): Promise<Uint8Array> =>
  new Bun.Image(bytes).resize(size, size).png().bytes();

/** An ICO container of PNG images: header, one 16-byte directory entry per image, then the images. */
const ico = (images: { size: number; data: Uint8Array }[]): Uint8Array => {
  const head = 6 + 16 * images.length;
  const out = new Uint8Array(head + images.reduce((sum, image) => sum + image.data.length, 0));
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, images.length, true);
  let offset = head;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    view.setUint8(at, size);
    view.setUint8(at + 1, size);
    view.setUint8(at + 2, 0);
    view.setUint8(at + 3, 0);
    view.setUint16(at + 4, 1, true);
    view.setUint16(at + 6, 32, true);
    view.setUint32(at + 8, data.length, true);
    view.setUint32(at + 12, offset, true);
    out.set(data, offset);
    offset += data.length;
  });
  return out;
};

const source = new Uint8Array(await Bun.file(SOURCE).arrayBuffer());
const touchPath = join(PUBLIC, "apple-touch-icon.png");
const icoPath = join(PUBLIC, "favicon.ico");
await Bun.write(touchPath, await png(source, 180));
await Bun.write(
  icoPath,
  ico(await Promise.all(SIZES.map(async (size) => ({ size, data: await png(source, size) })))),
);
console.log(touchPath);
console.log(icoPath);
