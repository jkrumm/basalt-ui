import type { RecentListProps, RevisionListProps } from './document-list'

/**
 * Hand-authored guard for `document-list` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. The guard pins the props a caller binds.
 */

// basalt:guard requires
type CalledRecentList = {
  label: string
  items: readonly { id: string; label: string }[]
}

type CalledRevisionList = {
  label: string
  revisions: readonly { id: string; at: Date | number }[]
  selectedId: string | null
  onSelect: (id: string) => void
  onRestore?: (id: string) => void
}

export const requiresRecentList = (c: CalledRecentList): Pick<RecentListProps, 'label' | 'items'> =>
  c

export const requiresRevisionList = (
  c: CalledRevisionList,
): Pick<RevisionListProps, 'label' | 'revisions' | 'selectedId' | 'onSelect' | 'onRestore'> => c

// basalt:guard closed
// @ts-expect-error a recent document names itself: one without a `label` has no text in its row
export const unnamed: RecentListProps['items'][number] = { id: 'a' }
