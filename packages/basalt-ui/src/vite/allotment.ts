/**
 * The subpath allotment `basalt()` gates on: per runtime subpath its peers, its lazy peers and the other
 * subpaths it imports at runtime (`.` for every layer above core, plus the declared L4 edges), the L4
 * composite directories and every allotted primitive with its own extra peers.
 *
 * Hand-authored data, pinned by `allotment.test.ts` against `src/surfaces.ts` and the peer table of
 * `scripts/surface-gates.ts`, and by `scripts/gen-contract.test.ts` against the composites' real
 * imports (`docs/v3/CONTRACT.md` renders the same facts). A subpath peer added elsewhere and not here
 * fails there. An engine (a `dependencies` entry) is no peer: it is installed with the package.
 */
export type SubpathAllotment = {
  /** Peers every import of the subpath needs installed. */
  peers: string[]
  /** Other subpaths it imports at runtime: `.` for every layer above core, plus declared edges. */
  reaches: string[]
}

export type Allotment = {
  /** Runtime subpath (`.`, `ui`, `router`, …) -> its allotment. */
  subpaths: Record<string, SubpathAllotment>
  /** The L4 composite subpaths: `optimizeDeps.exclude` targets once an app ejects. */
  composites: string[]
  /** Every shipped primitive (`basalt-ui/ui/<name>`). */
  primitives: string[]
}

export const ALLOTMENT: Allotment = {
  subpaths: {
    '.': {
      peers: ['react'],
      reaches: [],
    },
    ui: {
      peers: ['react-dom'],
      reaches: ['.'],
    },
    router: {
      peers: ['@tanstack/react-router'],
      reaches: ['.'],
    },
    data: {
      peers: ['@tanstack/react-query'],
      reaches: ['.'],
    },
    form: {
      peers: ['@tanstack/react-form'],
      reaches: ['.', 'controls'],
    },
    motion: {
      peers: ['motion'],
      reaches: ['.'],
    },
    page: {
      peers: ['react'],
      reaches: ['.'],
    },
    shell: {
      peers: ['@tanstack/react-router'],
      reaches: ['.', 'page', 'router'],
    },
    cards: {
      peers: ['react'],
      reaches: ['.'],
    },
    controls: {
      peers: ['react'],
      reaches: ['.'],
    },
    // The layouts and the detail sheet import `cards` and `page`: a table app needs both `@source` units.
    table: {
      peers: [],
      reaches: ['.', 'controls', 'cards', 'page'],
    },
    charts: {
      peers: [],
      reaches: ['.'],
    },
    content: {
      peers: [],
      reaches: ['.'],
    },
    diff: {
      peers: [],
      reaches: ['.'],
    },
    ai: {
      peers: [],
      reaches: ['.', 'content'],
    },
    photos: {
      peers: ['react'],
      reaches: ['.'],
    },
    // The site's search island: it takes only `cn` from core, so it needs no `@source` but its own.
    search: {
      peers: ['react', 'react-dom'],
      reaches: [],
    },
  },
  composites: [
    'page',
    'shell',
    'cards',
    'controls',
    'form',
    'table',
    'charts',
    'content',
    'diff',
    'ai',
    'photos',
  ],
  primitives: [
    'button',
    'input',
    'textarea',
    'number-field',
    'select',
    'native-select',
    'combobox',
    'checkbox',
    'radio-group',
    'switch',
    'slider',
    'segmented',
    'field',
    'dialog',
    'sheet',
    'popover',
    'tooltip',
    'menu',
    'context-menu',
    'toast',
    'tabs',
    'accordion',
    'collapsible',
    'card',
    'table',
    'scroll-area',
    'separator',
    'skeleton',
    'badge',
    'status',
    'alert',
    'kbd',
    'progress',
    'meter',
    'toolbar',
    'num',
    'date-picker',
    'calendar',
    'resizable',
    'virtual-list',
    'sortable-list',
    'tree',
    'remote-pad',
    'suggest-input',
    'lightbox',
    'document-tabs',
    'document-list',
    'avatar',
    'checkbox-matrix',
    'choice-card',
    'control-group',
    'copy-button',
    'entity',
    'file-upload',
    'info-hint',
    'one-time-code',
    'password-input',
    'photo',
    'quick-picks',
    'swatch-picker',
    'tag-input',
    'smart-input',
    'confirm-dialog',
    'belt',
    'change-mark',
  ],
}
