import { resolve } from 'node:path'

export const REPO_ROOT = resolve(import.meta.dirname, '../..')
/** The human reference bench's shots, one `<date>/<slug>/` folder per run (`make bench`); gitignored. */
export const IMG_BENCH = resolve(REPO_ROOT, '.design-parity/bench')
