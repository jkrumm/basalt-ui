/**
 * The files of scripts/proof.ts's pictures: the one lookup by scheme, viewport and format, which fails the build
 * on an id or a file proof.json does not hold.
 */
import proof from "../data/proof.json";

const files = import.meta.glob<string>("../assets/proof/*.{avif,webp}", {
  eager: true,
  query: "?url",
  import: "default",
});

export type ProofPicture = (typeof proof.pictures)[number];

export function proofPicture(id: string): ProofPicture {
  const picture = proof.pictures.find((candidate) => candidate.id === id);
  if (picture === undefined) throw new Error(`proof.json has no picture "${id}"`);
  return picture;
}

export function proofFile(
  picture: ProofPicture,
  scheme: string,
  viewport: string,
  format: string,
): { url: string; width: number; height: number } {
  const file = picture.files.find(
    (candidate) =>
      candidate.scheme === scheme && candidate.viewport === viewport && candidate.format === format,
  );
  const url = file === undefined ? undefined : files[`../assets/proof/${file.file}`];
  if (file === undefined || url === undefined) {
    throw new Error(`proof.json: ${picture.id} lacks a ${scheme} ${viewport} ${format}`);
  }
  return { url, width: file.width, height: file.height };
}
