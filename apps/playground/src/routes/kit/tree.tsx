import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { useFormat, useControl } from 'basalt-ui'
import { Facts, Page, PageBar, Section, SplitPage } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { DataPanel } from 'basalt-ui/cards'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { DocumentTabs } from 'basalt-ui/ui/document-tabs'
import type { DocumentTab } from 'basalt-ui/ui/document-tabs'
import { Tree, treePrefs } from 'basalt-ui/ui/tree'
import { Archive, Book, Bookmark, Code, Flag, Image, Star } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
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
  modified: msg`Modified`,
  added: msg`Added`,
  untracked: msg`Untracked`,
  deleted: msg`Deleted`,
}

type Summary = {
  id: string
  name: string
  modified: number
  added: number
  untracked: number
  deleted: number
}

const tally = (node: FileNode, into: Summary): void => {
  if (node.status !== undefined) into[node.status] += 1
  for (const child of node.children ?? []) tally(child, into)
}

/** One row per package: how many of its files changed, by kind. The answer before a file is open. */
const summaryOf = (nodes: readonly FileNode[]): Summary[] =>
  nodes.map((node) => {
    const row = { id: node.id, name: node.name, modified: 0, added: 0, untracked: 0, deleted: 0 }
    tally(node, row)
    return row
  })

const c = col<Summary>()

/** The changes of the repository by package, at rest beside the tree. */
function Changes({ files }: { files: readonly FileNode[] }): ReactElement {
  const { t } = useLingui()
  const table = useDataTable({
    id: 'kit-tree-changes',
    label: t`Changes by package`,
    columns: [
      c.entity('name', { header: label(msg`Package`) }),
      c.number('modified', { header: label(msg`Modified`), footer: 'sum' }),
      c.number('added', { header: label(msg`Added`), footer: 'sum' }),
      c.number('untracked', { header: label(msg`Untracked`), footer: 'sum' }),
      c.number('deleted', { header: label(msg`Deleted`), footer: 'sum' }),
    ],
    data: summaryOf(files),
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
  })
  const rows = summaryOf(files)
  const changed = rows.reduce(
    (sum, row) => sum + row.modified + row.added + row.untracked + row.deleted,
    0,
  )
  return (
    <DataPanel
      title={t`Changes by package`}
      subtitle={t`${changed} changed files in the working tree`}
      bodySize={{ rows: rows.length + 2 }}
      body={() => <DataTable table={table} />}
    />
  )
}

/** An open file of the strip: the host keeps these in order, pinned ones first. */
type Opened = { id: string; pinned: boolean }

/** `id`'s pin set to `pinned`, moved to the end of the pinned run (or just after it on unpin). */
function pinOf(opened: readonly Opened[], id: string, pinned: boolean): Opened[] {
  const rest = opened.filter((o) => o.id !== id)
  const lead = rest.filter((o) => o.pinned).length
  return rest.toSpliced(lead, 0, { id, pinned })
}

function findFile(nodes: readonly FileNode[], id: string): FileNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node
    const below = findFile(node.children ?? [], id)
    if (below !== undefined) return below
  }
  return undefined
}

/**
 * Tree over a generated repository of about 10,000 nodes: status words on files and changed-file
 * counts on folders, rename in place (F2), drag and Move to, new file and folder, duplicate, delete,
 * favorites above the tree, hidden files and a custom icon and color per node, all on this device.
 */
function TreeRoute(): ReactElement {
  const { t } = useLingui()
  const [files, setFiles] = useState(generateFiles)
  const [open, setOpen] = useControl(store.field.file)
  const [opened, setOpened] = useState<readonly Opened[]>([])
  const counts = changeCounts(files)
  const f = useFormat()
  const nodeCount = f.number(countNodes(files))
  const file = open === '' ? undefined : findFile(files, open)
  // A tab per open file that is still in the tree; a folder shows its detail and opens no tab.
  const tabs = opened.flatMap((o): DocumentTab[] => {
    const node = findFile(files, o.id)
    return node === undefined ? [] : [{ id: o.id, label: node.name, pinned: o.pinned }]
  })
  // A file the tree no longer has leaves the strip, so an index of `tabs` is an index of `opened`.
  const alive = (all: readonly Opened[]): Opened[] =>
    all.filter((o) => findFile(files, o.id) !== undefined)
  const show = (id: string): void => {
    setOpen(id)
    if (findFile(files, id)?.children !== undefined) return
    setOpened((all) =>
      all.some((o) => o.id === id) ? all : [...alive(all), { id, pinned: false }],
    )
  }
  const close = (id: string): void => {
    const index = tabs.findIndex((tab) => tab.id === id)
    setOpened((all) => alive(all).filter((o) => o.id !== id))
    if (id !== open) return
    const next = tabs[index + 1] ?? tabs[index - 1]
    if (next === undefined) store.field.file.clear()
    else setOpen(next.id)
  }
  return (
    <Page area="kit-tree" fill>
      <PageBar title={t`Repository`} />
      <SplitPage
        scroll="panes"
        resize={{ id: 'kit-tree', initial: 340 }}
        selected={file !== undefined}
        onBack={store.field.file.clear}
        backLabel={t`Files`}
        list={() => (
          <div data-shot="files-tree" className="h-full min-h-0">
            <Tree
              label={t`Files, ${nodeCount} nodes`}
              items={files}
              itemLabel={(f) => f.name}
              itemChildren={(f) => f.children}
              itemPath={(f) => f.id.replace(/#.*$/, '')}
              badge={(f) => badgeOf(f, counts, t)}
              active={open === '' ? undefined : open}
              onActiveChange={show}
              prefs={filePrefs}
              icons={ICONS}
              selection="multiple"
              defaultExpanded={['api', 'api/components', 'api/components/forms']}
              edit={{
                rename: (f, name) => setFiles((all) => renameNode(all, f.id, name)),
                move: (move) => setFiles((all) => moveNodes(all, move)),
                remove: (gone) =>
                  setFiles((all) => removeNodes(all, new Set(gone.map((f) => f.id)))),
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
          </div>
        )}
        detail={() => (
          <div className="flex min-h-0 flex-col gap-3">
            {tabs.length > 0 && (
              <DocumentTabs
                label={t`Open files`}
                tabs={tabs}
                activeId={open}
                onSelect={setOpen}
                onClose={close}
                onMove={({ from, to }) =>
                  setOpened((all) => {
                    const live = alive(all)
                    return live.toSpliced(from, 1).toSpliced(to, 0, live[from]!)
                  })
                }
                onPin={(id, pinned) => setOpened((all) => pinOf(alive(all), id, pinned))}
                onCloseOthers={(id) => {
                  setOpened((all) => alive(all).filter((o) => o.id === id || o.pinned))
                  // The shown file keeps its tab, or the file that stays takes the detail.
                  if (tabs.some((tab) => tab.id === open && tab.id !== id && tab.pinned !== true))
                    setOpen(id)
                }}
              />
            )}
            {file === undefined ? (
              <div data-shot="changes" data-shot-absent="rest">
                <Changes files={files} />
              </div>
            ) : (
              <Section title={file.name}>
                <Facts
                  rows={[
                    { label: t`Path`, value: file.id.replace(/#.*$/, '') },
                    {
                      label: t`Kind`,
                      value: file.children === undefined ? t`File` : t`Folder`,
                    },
                    {
                      label: t`Status`,
                      value:
                        file.status === undefined ? t`Unchanged` : t(STATUS_WORDS[file.status]),
                    },
                    ...(file.children === undefined
                      ? []
                      : [{ label: t`Changed below`, value: String(counts.get(file.id) ?? 0) }]),
                  ]}
                />
              </Section>
            )}
          </div>
        )}
      />
    </Page>
  )
}

export const Route = createFileRoute('/kit/tree')({
  staticData: { title: label(msg`Tree`) },
  validateSearch: store.validateSearch,
  component: TreeRoute,
})
