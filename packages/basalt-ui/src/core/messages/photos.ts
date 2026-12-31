import type { BasaltMessages } from './index'

/**
 * The photo viewer's strings (`photos/photo-stage`); its retry button is `common.retry`.
 *
 * - `photos.stage`: the accessible name of the focusable stage;
 * - `photos.failed`: the notice over a photo that did not load.
 */
export type PhotosMessages = Record<'photos.stage' | 'photos.failed', string>

export const photos = {
  'photos.stage': 'Photo viewer',
  'photos.failed': 'This photo did not load',
} satisfies Partial<BasaltMessages>
