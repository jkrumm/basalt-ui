import { createFileRoute } from '@tanstack/react-router'
import { useFormat } from 'basalt-ui'
import { Facts, Page, PageBar, Section, SplitPage, EmptyState } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { Tree, treePrefs } from 'basalt-ui/ui/tree'
import { Archive, Book, Bookmark, Code, Flag, Image, Star } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import {
  badgeOf,
  changeCounts,
  countNodes,
  duplicateNodes,
  generateFiles,
  insertNodes,
  moveNodes,
  newNode,
  removeNodes,
  renameNode,
} from '../../demo/tree-files'
import type { FileNode } from '../../demo/tree-files'

const store = defineControls({
  id: 'kit-tree',
  scope: 'page',
  fields: { file: field.string('', { history: 'push' }) },
})

/** Favorites, hidden files, icons, colors, sort and open folders: on this device. */
const filePrefs = treePrefs('kit-files')

const ICONS = {
  star: Star,
  bookmark: Bookmark,
  flag: Flag,
  code: Code,
  book: Book,
  image: Image,
  archive: Archive,
}

const STATUS_WORDS = {
  modified: 'Modified',
  added: 'Added',
  untracked: 'Untracked',
  deleted: 'Deleted',
} as const

function findFile(nodes: readonly FileNode[], id: string): FileNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node
    const below = findFile(node.children ?? [], id)
    if (below !== undefined) return below
  }
  return undefined
}

/**
 * Tree over a generated repository of about 10,000 nodes: status letters on files and changed-file
 * counts on folders, rename in place (F2), drag and Move to, new file and folder, duplicate, delete,
 * favorites above the tree, hidden files and a custom icon and color per node, all on this device.
 */
function TreeRoute(): ReactElement {
  const [files, setFiles] = useState(generateFiles)
  const [open, setOpen] = store.field.file.use()
  const counts = changeCounts(files)
  const f = useFormat()
  const file = open === '' ? undefined : findFile(files, open)
  return (
    <Page area="kit-tree" fill>
      <PageBar title="Repository" />
      <SplitPage
        scroll="panes"
        selected={file !== undefined}
        onBack={store.field.file.clear}
        backLabel="Files"
        list={() => (
          <Tree
            label={`Files, ${f.number(countNodes(files))} nodes`}
            items={files}
            itemLabel={(f) => f.name}
            itemChildren={(f) => f.children}
            itemPath={(f) => f.id.replace(/#.*$/, '')}
            badge={(f) => badgeOf(f, counts)}
            active={open === '' ? undefined : open}
            onActiveChange={setOpen}
            prefs={filePrefs}
            icons={ICONS}
            selection="multiple"
            edit={{
              rename: (f, name) => setFiles((all) => renameNode(all, f.id, name)),
              move: (move) => setFiles((all) => moveNodes(all, move)),
              remove: (gone) => setFiles((all) => removeNodes(all, new Set(gone.map((f) => f.id)))),
              duplicate: (copies) =>
                setFiles((all) =>
                  duplicateNodes(
                    all,
                    copies.map((f) => f.id),
                  ),
                ),
              create: ({ parent, kind }) => {
                const node = newNode(kind, parent?.id ?? null)
                setFiles((all) => insertNodes(all, parent?.id ?? null, 0, [node]))
                return node.id
              },
            }}
          />
        )}
        detail={() =>
          file === undefined ? (
            <EmptyState cause="Open a file to see its path and status." tier="section" />
          ) : (
            <Section title={file.name}>
              <Facts
                rows={[
                  { label: 'Path', value: file.id.replace(/#.*$/, '') },
                  { label: 'Kind', value: file.children === undefined ? 'File' : 'Folder' },
                  {
                    label: 'Status',
                    value: file.status === undefined ? 'Unchanged' : STATUS_WORDS[file.status],
                  },
                  ...(file.children === undefined
                    ? []
                    : [{ label: 'Changed below', value: String(counts.get(file.id) ?? 0) }]),
                ]}
              />
            </Section>
          )
        }
      />
    </Page>
  )
}

export const Route = createFileRoute('/kit/tree')({
  staticData: { title: 'Tree' },
  component: TreeRoute,
})
