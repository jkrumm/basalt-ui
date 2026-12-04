import { useFormat } from 'basalt-ui'
import type { QueryStateLike } from 'basalt-ui/cards'
import { Facts, Page, PageBar } from 'basalt-ui/page'
import type { NavTarget } from 'basalt-ui'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { EntityChip } from 'basalt-ui/ui/entity'
import { Factory, Mail, NotebookPen, Phone, StickyNote, TriangleAlert, Users } from 'lucide-react'
import type { ReactElement } from 'react'
import { NOTE_TYPES } from './model'
import type { Note, NoteType } from './model'
import { NOTES_LIST_WORDS } from './words'
import type { NotesListWords } from './words'

const ICONS: Record<NoteType, typeof Phone> = {
  call: Phone,
  meeting: Users,
  quality: TriangleAlert,
  email: Mail,
  memo: StickyNote,
}

/** The tab, the search and the open note live in the address: a shared link opens the same note. The route wires it. */
export const notesControls = defineControls({
  id: 'ref-notes',
  scope: 'page',
  fields: {
    type: field
      .enum(['all', ...NOTE_TYPES], 'all')
      .labels({ all: NOTES_LIST_WORDS.all, ...NOTES_LIST_WORDS.noteType }),
    search: field.string(''),
    note: field.string(''),
  },
})

const c = col<Note>()

/** One note as its record: what the peek, the window and the page all show. */
function NoteDetail({
  note,
  now,
  supplierHref,
  words,
}: {
  note: Note
  now: number
  supplierHref: (supplierId: string) => NavTarget
  words: NotesListWords
}): ReactElement {
  const f = useFormat()
  return (
    <div data-shot="note" className="flex flex-col gap-4">
      <Facts
        rows={[
          { label: words.facts.type, value: words.noteType[note.type] },
          {
            label: words.facts.supplier,
            value: (
              <EntityChip
                label={note.supplier}
                href={supplierHref(note.supplierId)}
                avatar={{ shape: 'object', icon: Factory }}
              />
            ),
          },
          { label: words.facts.part, value: note.part },
          { label: words.facts.author, value: note.author },
          { label: words.facts.updated, value: f.relative(Date.parse(note.updated), now) },
        ]}
      />
      <p className="m-0 text-sm text-pretty">{note.body}</p>
    </div>
  )
}

export type NotesListProps = {
  /** The notes query state: its rows and its phase. */
  notes: QueryStateLike & { data?: readonly Note[] | undefined }
  /** The reading time in ms, for the relative times. */
  now: number
  /** The link to a supplier's record. */
  supplierHref: (supplierId: string) => NavTarget
  /** Starts a new note, the page's primary action. */
  onNew: () => void
  /** The words the page writes; the English default when none is passed. */
  words?: NotesListWords
}

/**
 * The reference list in the notes shape: a title with its type icon, a quiet preview, linked
 * records and no tick column; a row opens the note as a side panel, a window or the page, with
 * previous and next through the rows.
 */
export function NotesList({
  notes: query,
  now,
  supplierHref,
  onNew,
  words = NOTES_LIST_WORDS,
}: NotesListProps): ReactElement {
  const values = notesControls.useValues()
  const needle = values.search.trim().toLowerCase()
  const notes = query.data
  const matched = (notes ?? []).filter(
    (n) =>
      needle === '' ||
      n.title.toLowerCase().includes(needle) ||
      n.body.toLowerCase().includes(needle) ||
      n.supplier.toLowerCase().includes(needle),
  )
  const rows = values.type === 'all' ? matched : matched.filter((n) => n.type === values.type)
  const countOf = (type: NoteType): number => matched.filter((n) => n.type === type).length
  const t = useDataTable<Note>({
    id: 'ref-notes',
    label: words.table.label,
    columns: [
      c.title('title', { header: words.table.columns.note, type: (n) => n.type, icons: ICONS }),
      c.text('body', { header: words.table.columns.preview, quiet: true }),
      c.link('supplier', {
        header: words.table.columns.supplier,
        href: (n) => supplierHref(n.supplierId),
      }),
      c.text('part', { header: words.table.columns.part }),
      c.person('author', { header: words.table.columns.author }),
      c.relativeTime('updated', { header: words.table.columns.updated }),
    ],
    data: notes === undefined ? undefined : rows,
    phase: query,
    bodyRows: 24,
    getRowId: (n) => n.id,
    mode: { kind: 'client' },
    now,
    empty: { cause: words.table.empty },
    detail: (note) => (
      <NoteDetail note={note} now={now} supplierHref={supplierHref} words={words} />
    ),
    detailTitle: (note) => note.title,
    detailState: notesControls.field.note,
  })
  return (
    <Page area="ref-notes" fill>
      <PageBar
        tabs={{
          state: notesControls.field.type,
          label: words.tabsLabel,
          labels: { all: words.all, ...words.noteType },
          badges:
            notes === undefined
              ? {}
              : {
                  all: { count: matched.length },
                  call: { count: countOf('call') },
                  meeting: { count: countOf('meeting') },
                  quality: { count: countOf('quality'), attention: countOf('quality') > 0 },
                  email: { count: countOf('email') },
                  memo: { count: countOf('memo') },
                },
        }}
        search={{
          state: notesControls.field.search,
          label: words.search.label,
          placeholder: words.search.placeholder,
        }}
        actions={[
          {
            id: 'new',
            label: words.newNote,
            icon: NotebookPen,
            primary: true,
            onClick: onNew,
          },
        ]}
      />
      <div data-shot="notes" className="flex min-h-0 flex-1 flex-col">
        <DataTable table={t} />
      </div>
    </Page>
  )
}
