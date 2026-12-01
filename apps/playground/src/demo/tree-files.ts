/**
 * The file tree of the Tree kit page: a generated monorepo of about 10,000 nodes with git-like
 * statuses, and the immutable edits the page applies (rename, create, duplicate, remove, move).
 */
import { msg, plural } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'
import type { useLingui } from '@lingui/react/macro'
import type { TreeBadge, TreeMove } from 'basalt-ui/ui/tree'

type Translate = ReturnType<typeof useLingui>['t']

export type FileStatus = 'modified' | 'added' | 'untracked' | 'deleted'

export type FileNode = {
  id: string
  name: string
  children?: readonly FileNode[]
  status?: FileStatus
}

const PACKAGES = [
  'api',
  'web',
  'admin',
  'billing',
  'search',
  'mail',
  'auth',
  'analytics',
  'editor',
  'storage',
  'jobs',
  'design',
]
const FOLDERS = ['components', 'hooks', 'routes', 'lib', 'styles', 'tests', 'fixtures', 'docs']
const SUBFOLDERS = ['forms', 'tables', 'charts', 'layout', 'nav', 'shared']
const WORDS = [
  'account',
  'invoice',
  'session',
  'report',
  'filter',
  'summary',
  'profile',
  'upload',
  'search',
  'export',
  'notice',
  'timeline',
  'budget',
  'ledger',
  'policy',
  'review',
  'status',
]
const EXTENSIONS: Readonly<Record<string, string>> = {
  styles: 'css',
  docs: 'md',
  tests: 'test.ts',
  fixtures: 'json',
}

const statusOf = (n: number): FileStatus | undefined => {
  if (n % 401 === 0) return 'deleted'
  if (n % 251 === 0) return 'untracked'
  if (n % 113 === 0) return 'added'
  if (n % 37 === 0) return 'modified'
  return undefined
}

/** The generated repository: 12 packages, 8 folders each, 6 subfolders each, 17 files each (10,476 nodes). */
export function generateFiles(): FileNode[] {
  let n = 0
  return PACKAGES.map((pkg) => ({
    id: pkg,
    name: pkg,
    children: FOLDERS.map((folder) => ({
      id: `${pkg}/${folder}`,
      name: folder,
      children: SUBFOLDERS.map((sub) => ({
        id: `${pkg}/${folder}/${sub}`,
        name: sub,
        children: WORDS.map((word) => {
          n += 1
          const name = `${word}-${sub}.${EXTENSIONS[folder] ?? 'tsx'}`
          const status = statusOf(n)
          return {
            id: `${pkg}/${folder}/${sub}/${name}`,
            name,
            ...(status !== undefined && { status }),
          }
        }),
      })),
    })),
  }))
}

export const countNodes = (nodes: readonly FileNode[]): number =>
  nodes.reduce((sum, node) => sum + 1 + countNodes(node.children ?? []), 0)

const LETTER: Readonly<
  Record<FileStatus, { label: MessageDescriptor; tone: 'warn' | 'good' | 'info' | 'bad' }>
> = {
  modified: { label: msg`Modified`, tone: 'warn' },
  added: { label: msg`Added`, tone: 'good' },
  untracked: { label: msg`Untracked`, tone: 'info' },
  deleted: { label: msg`Deleted`, tone: 'bad' },
}

/** Changed files below each folder, counted once per edit of the tree. */
export function changeCounts(nodes: readonly FileNode[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()
  const walk = (node: FileNode): number => {
    if (node.children === undefined) return node.status === undefined ? 0 : 1
    const total = node.children.reduce((sum, child) => sum + walk(child), 0)
    if (total > 0) counts.set(node.id, total)
    return total
  }
  for (const node of nodes) walk(node)
  return counts
}

/** A file's status word, or a folder's count of changed files below it, named for the reader. */
export function badgeOf(
  node: FileNode,
  counts: ReadonlyMap<string, number>,
  t: Translate,
): TreeBadge | undefined {
  if (node.status !== undefined) {
    const { label, tone } = LETTER[node.status]
    return { label: t(label), tone }
  }
  const count = counts.get(node.id)
  if (count === undefined) return undefined
  return {
    count,
    label: t(msg`${plural(count, { one: '# changed file', other: '# changed files' })}`),
  }
}

const mapTree = (nodes: readonly FileNode[], fn: (node: FileNode) => FileNode | null): FileNode[] =>
  nodes.flatMap((node) => {
    const next = fn(node)
    if (next === null) return []
    return [next.children === undefined ? next : { ...next, children: mapTree(next.children, fn) }]
  })

export const renameNode = (nodes: readonly FileNode[], id: string, name: string): FileNode[] =>
  mapTree(nodes, (node) => (node.id === id ? { ...node, name } : node))

export const removeNodes = (nodes: readonly FileNode[], ids: ReadonlySet<string>): FileNode[] =>
  mapTree(nodes, (node) => (ids.has(node.id) ? null : node))

function find(nodes: readonly FileNode[], id: string): FileNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node
    const below = find(node.children ?? [], id)
    if (below !== undefined) return below
  }
  return undefined
}

/** Inserts `added` under `parent` (`null`: the top level) at `index`. */
export function insertNodes(
  nodes: readonly FileNode[],
  parent: string | null,
  index: number,
  added: readonly FileNode[],
): FileNode[] {
  if (parent === null) return nodes.toSpliced(index, 0, ...added)
  return mapTree(nodes, (node) =>
    node.id === parent
      ? { ...node, children: (node.children ?? []).toSpliced(index, 0, ...added) }
      : node,
  )
}

/** The tree after a drag or a Move to: the nodes leave their parents and land at the target. */
export function moveNodes(nodes: readonly FileNode[], move: TreeMove): FileNode[] {
  const moved = move.ids.flatMap((id) => {
    const node = find(nodes, id)
    return node === undefined ? [] : [node]
  })
  const siblings = move.parent === null ? nodes : (find(nodes, move.parent)?.children ?? [])
  const before = siblings.slice(0, move.index).filter((node) => move.ids.includes(node.id)).length
  const without = removeNodes(nodes, new Set(move.ids))
  return insertNodes(without, move.parent, move.index - before, moved)
}

let created = 0

/** A new file or folder, named for rename right away. */
export function newNode(kind: 'file' | 'folder', parent: string | null): FileNode {
  created += 1
  const name = kind === 'file' ? `untitled-${created}.ts` : `folder-${created}`
  const id = `${parent ?? ''}/${name}#${created}`
  return kind === 'file' ? { id, name, status: 'untracked' } : { id, name, children: [] }
}

/** Copies of `ids` placed right after each original. */
export function duplicateNodes(nodes: readonly FileNode[], ids: readonly string[]): FileNode[] {
  const copy = (node: FileNode): FileNode => {
    created += 1
    return {
      ...node,
      id: `${node.id}#copy${created}`,
      name: node.name.replace(/(\.[^.]+)?$/, (ext) => ` copy${ext}`),
      ...(node.children !== undefined && { children: node.children.map(copy) }),
    }
  }
  const walk = (list: readonly FileNode[]): FileNode[] =>
    list.flatMap((node) => {
      const own = node.children === undefined ? node : { ...node, children: walk(node.children) }
      return ids.includes(node.id) ? [own, copy(node)] : [own]
    })
  return walk(nodes)
}
