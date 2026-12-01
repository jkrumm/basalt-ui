/** The notes list's domain: the note as the list reads it and the note types it offers. */
export const NOTE_TYPES = ['call', 'meeting', 'quality', 'email', 'memo'] as const
export type NoteType = (typeof NOTE_TYPES)[number]

export type Note = {
  id: string
  title: string
  type: NoteType
  body: string
  supplierId: string
  supplier: string
  part: string
  author: string
  /** The time the note was last updated, as an ISO string. */
  updated: string
}
