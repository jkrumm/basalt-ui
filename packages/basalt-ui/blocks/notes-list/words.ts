/**
 * The words the notes list writes: its type tabs, search, table, record and the new-note action.
 * The English here is the default; a consumer passes `words` to translate them.
 */
export const NOTES_LIST_WORDS = {
  all: 'All notes',
  noteType: {
    call: 'Call',
    meeting: 'Meeting',
    quality: 'Quality issue',
    email: 'Email',
    memo: 'Memo',
  },
  tabsLabel: 'Note types',
  search: { label: 'Search notes', placeholder: 'Title, text or supplier' },
  newNote: 'New note',
  table: {
    label: 'Notes',
    empty: 'No note matches the search. Try a supplier or a part number.',
    columns: {
      note: 'Note',
      preview: 'Preview',
      supplier: 'Supplier',
      part: 'Part',
      author: 'Author',
      updated: 'Updated',
    },
  },
  facts: {
    type: 'Type',
    supplier: 'Supplier',
    part: 'Part',
    author: 'Author',
    updated: 'Updated',
  },
}

export type NotesListWords = typeof NOTES_LIST_WORDS
