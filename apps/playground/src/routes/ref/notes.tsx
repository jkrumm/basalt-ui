import { msg } from '@lingui/core/macro'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { shotState } from 'basalt-ui/data'
import { navTarget } from 'basalt-ui/router'
import type { ReactElement } from 'react'
import {
  NotesList,
  notesControls,
} from '../../../../../packages/basalt-ui/blocks/notes-list/NotesList'
import { label } from '../../demo/i18n'
import { TODAY } from '../../demo/ref-inventory'
import { useNotesWords } from '../../demo/ref-words'
import { notesQuery } from '../../queries/ref-inventory'
import { unwired } from '../../demo/unwired'

function NotesRoute(): ReactElement {
  const query = shotState(useQuery(notesQuery))
  const words = useNotesWords()
  return (
    <NotesList
      notes={query}
      now={TODAY}
      supplierHref={(supplierId) =>
        navTarget(linkOptions({ to: '/ref/suppliers/$id', params: { id: supplierId } }))
      }
      onNew={unwired}
      words={words}
    />
  )
}

export const Route = createFileRoute('/ref/notes')({
  staticData: { title: label(msg`Notes`) },
  validateSearch: notesControls.validateSearch,
  search: { middlewares: notesControls.middlewares },
  component: NotesRoute,
})
