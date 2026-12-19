import type { DocumentTabsProps } from './document-tabs'

/**
 * Hand-authored guard for `document-tabs` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. The guard pins the props a caller binds.
 */

// basalt:guard requires
type CalledTab = { id: string; label: string; pinned?: boolean }
type CalledDocumentTabs = {
  label: string
  tabs: readonly CalledTab[]
  activeId: string
  onSelect: (id: string) => void
  onClose: (id: string) => void
  onMove: (move: { id: string; from: number; to: number }) => void
  onPin: (id: string, pinned: boolean) => void
  onCloseOthers?: (id: string) => void
}

export const requiresDocumentTabs = (
  c: CalledDocumentTabs,
): Pick<
  DocumentTabsProps,
  'label' | 'tabs' | 'activeId' | 'onSelect' | 'onClose' | 'onMove' | 'onPin' | 'onCloseOthers'
> => c

// basalt:guard closed
// @ts-expect-error a tab names its document: one without a `label` has no name in the strip
export const unnamed: DocumentTabsProps['tabs'][number] = { id: 'a' }
