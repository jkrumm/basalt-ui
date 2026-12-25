/**
 * The rail's blocks: declared data (law C13) painted as rows. One DOM for every width; the rail is
 * a size container, so the collapsed form is a container variant on the rail's own width
 * (`@max-[120px]`, between the 48 px collapsed and 240 px expanded rail). A block never reads the
 * rail state in JS: hiding is CSS only, so a custom block keeps its state when the rail collapses.
 *
 * - `list`: micro-label, optional count, rows; `max` plus an ephemeral "Show more"; the fold is
 *   persisted. On the collapsed rail a `dot` list is one icon (with a dot) opening the rows in a
 *   popover.
 * - `progress`: label, percent, a track. Collapsed it paints nothing itself: its ring rides the
 *   settings row (`RailSettings ring`).
 * - `custom`: `render(box)` mounted verbatim. Named by `collapsed`, the collapsed rail shows its icon
 *   (with its status dot) opening the same node in a popover. With `href` the whole node is one link.
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../../core/cn'
import { useFormat } from '../../core/format'
import { persisted } from '../../core/persisted'
import { AppLink } from '../../core/link'
import type { IconComponent, LinkHref } from '../../core/ports'
import { useSizeClass } from '../../page/use-size-class'
import { CountBadge } from '../../ui/badge'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../../ui/collapsible'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { Progress } from '../../ui/progress'
import { Tooltip } from '../../ui/tooltip'
import { devAssertOnce } from '../core/badges'
import type { ShellBox } from '../contract'
import { FoldChevron } from './fold-chevron'
import { FOLD_VERSION } from '../core/block-model'
import type {
  BlockTone,
  CoreBlockItem,
  CoreListBlock,
  CoreProgressBlock,
} from '../core/block-model'
import type { RailBlockRow } from '../core/projector'
import { useMessages } from '../../core/messages/use-messages'
import { shell } from '../../core/messages/shell'

/*
 * The rail is 48 px collapsed and 240 px expanded; the collapsed form keys off `@max-[120px]`.
 * Write that variant as a literal in every class string: Tailwind's scanner reads source text, so a
 * class built by interpolating the variant never reaches the stylesheet.
 */

/**
 * The box a custom block renders into: one control row (32 px) high, like a header `custom`
 * action. It is a hint, not a clip: the block keeps whatever height it needs.
 */
export const BLOCK_BOX_HEIGHT = 32

const TONE_DOT: Record<BlockTone, string> = {
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
}

const LABEL = 'min-w-0 flex-1 truncate text-micro font-medium uppercase tracking-wide text-faint'
const ROW =
  'flex h-7 w-full min-w-0 items-center gap-2 rounded-ctrl px-2.5 text-start text-sm text-muted-foreground'
const ROW_BUTTON = 'hover:bg-accent hover:text-foreground focus-ring'
const RAIL_ICON_BUTTON =
  'relative size-8 place-items-center rounded-ctrl text-muted-foreground hover:bg-accent hover:text-foreground'
/** The collapsed-rail trigger: absent expanded, a centred 32 px icon button collapsed. */
const RAIL_TRIGGER = cn('hidden @max-[120px]:grid @max-[120px]:mx-auto', RAIL_ICON_BUTTON)

function ItemLead({ item }: { item: CoreBlockItem }): ReactElement | null {
  const Icon = item.icon
  if (Icon !== undefined) return <Icon className="size-icon shrink-0" aria-hidden />
  if (item.tone === undefined) return null
  return (
    <span
      aria-hidden="true"
      data-tone={item.tone}
      className={cn('size-2 shrink-0 rounded-full', TONE_DOT[item.tone])}
    />
  )
}

function BlockItem({ item }: { item: CoreBlockItem }): ReactElement {
  const body = (
    <>
      <ItemLead item={item} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.meta !== undefined && (
        <span className="shrink-0 text-xs text-faint tabular-nums">{item.meta}</span>
      )}
    </>
  )
  // A row with nowhere to go is text: a keyboard walk must not stop on a dead control.
  if (item.onClick === undefined) {
    return (
      <div data-slot="shell-rail-block-item" className={ROW}>
        {body}
      </div>
    )
  }
  return (
    <button
      type="button"
      data-slot="shell-rail-block-item"
      className={cn(ROW, ROW_BUTTON)}
      onClick={item.onClick}
    >
      {body}
    </button>
  )
}

/** The rows and the "Show more" toggle. The toggle is ephemeral: a reach, not a preference. */
function ListItems({ block, visible }: { block: CoreListBlock; visible: number }): ReactElement {
  const t = useMessages(shell)
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? block.items.length : visible
  return (
    <div className="flex flex-col gap-px">
      {block.items.slice(0, shown).map((item) => (
        <BlockItem key={item.id} item={item} />
      ))}
      {(visible < block.items.length || showAll) && (
        <button
          type="button"
          aria-expanded={showAll}
          className={cn(ROW, ROW_BUTTON, 'text-xs')}
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? t('shell.showLess') : t('shell.showMore')}
        </button>
      )}
    </div>
  )
}

function ListBlock({ row, block }: { row: RailBlockRow; block: CoreListBlock }): ReactElement {
  const [folded, setFolded] = persisted<boolean>(row.foldKey, {
    version: FOLD_VERSION,
    initial: false,
  }).useValue()
  const visible = row.visibleCount ?? block.items.length
  const Icon = row.rail === 'dot' ? block.icon : undefined
  const header = (
    <>
      <span className={LABEL}>{block.label}</span>
      {block.count !== undefined && block.count > 0 && <CountBadge count={block.count} />}
    </>
  )

  return (
    <div
      data-slot="shell-rail-block"
      data-rail={row.rail}
      className={cn('flex flex-col', Icon === undefined && '@max-[120px]:hidden')}
    >
      <div className={cn('flex flex-col', Icon !== undefined && '@max-[120px]:hidden')}>
        {block.collapsible === true ? (
          <Collapsible open={!folded} onOpenChange={(open) => setFolded(!open)}>
            <CollapsibleTrigger className={cn(ROW, ROW_BUTTON, 'h-6')}>
              {header}
              <FoldChevron open={!folded} />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ListItems block={block} visible={visible} />
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <>
            <div className={cn(ROW, 'h-6')}>{header}</div>
            <ListItems block={block} visible={visible} />
          </>
        )}
      </div>
      {Icon !== undefined && (
        <Popover>
          <PopoverTrigger aria-label={block.label} className={RAIL_TRIGGER}>
            <Icon className="size-icon" aria-hidden />
            <span
              aria-hidden="true"
              data-slot="shell-rail-block-dot"
              className="absolute end-1 top-1 size-2 rounded-full bg-brand-fill"
            />
          </PopoverTrigger>
          <PopoverContent aria-label={block.label} side="right" align="start" className="w-64 p-2">
            <ListItems block={block} visible={visible} />
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

/** `value` is a fraction, 0 to 1. The collapsed rail shows no row: the ring is on the settings row. */
function ProgressBlock({
  row,
  block,
}: {
  row: RailBlockRow
  block: CoreProgressBlock
}): ReactElement {
  const format = useFormat()
  const fraction = Math.min(1, Math.max(0, block.value))
  const inner = (
    <>
      <span className="flex items-baseline justify-between gap-2">
        <span className={LABEL}>{block.label}</span>
        <span className="shrink-0 text-xs text-faint tabular-nums">{format.percent(fraction)}</span>
      </span>
      <Progress value={fraction * 100} aria-label={block.label} />
    </>
  )
  const frame = 'flex w-full flex-col gap-1.5 rounded-ctrl px-2.5 py-1.5 text-start'
  return (
    <div
      data-slot="shell-rail-block"
      data-rail={row.rail}
      className={cn('flex flex-col', '@max-[120px]:hidden')}
    >
      {block.onClick !== undefined ? (
        <button
          type="button"
          className={cn(frame, 'hover:bg-accent focus-ring')}
          onClick={block.onClick}
        >
          {inner}
        </button>
      ) : (
        <div className={frame}>{inner}</div>
      )}
    </div>
  )
}

/** What a custom block carries at runtime: the frozen `RailBlock` has it, `CoreBlock` omits it. */
type CustomBlockShape = {
  collapsed?: { label: string; icon: IconComponent; dot?: BlockTone }
  render?: (box: ShellBox) => ReactNode
  href?: LinkHref
  current?: boolean
}

const BLOCK_LINK =
  'block w-full min-w-0 rounded-ctrl text-foreground hover:bg-accent focus-ring aria-[current=page]:bg-selected'

/** What a reader could focus or press: none of it stands inside a block that is itself one link. */
const CONTROLS =
  'a[href], button, input, select, textarea, summary, audio[controls], video[controls], [role="button"], [role="link"], [role="switch"], [role="checkbox"], [role="slider"], [role="tab"], [tabindex]:not([tabindex="-1"]), [contenteditable]:not([contenteditable="false"])'

/** The body of a linked block, watched in dev for a control inside the link. */
function LinkedBody({ id, children }: { id: string; children: ReactNode }): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [warn] = useState(() =>
    devAssertOnce(
      (tag: string) =>
        `[basalt] AppShell: rail block "${id}" has an href, so it is one link, but a <${tag}> stands inside it. Remove the control or drop the href.`,
    ),
  )
  useEffect(() => {
    const control = ref.current?.querySelector(CONTROLS)
    if (control) warn(control.tagName.toLowerCase())
  })
  return <div ref={ref}>{children}</div>
}

/**
 * Mounted inline and never unmounted by the collapsed rail (hiding is CSS only, so the node keeps
 * its state). A named block adds a collapsed-rail icon opening a second mount of the node in a
 * popover, while open. The box is `{ height: 32, sizeClass }` and nothing clips the node.
 */
function CustomBlock({ row }: { row: RailBlockRow }): ReactElement | null {
  const sizeClass = useSizeClass()
  const [open, setOpen] = useState(false)
  const block = row.block as unknown as CustomBlockShape
  if (block.render === undefined) {
    if (process.env.NODE_ENV !== 'production') {
      // eslint-disable-next-line no-console -- dev-only diagnostic
      console.warn(`[basalt] AppShell: custom block "${row.id}" has no render function.`)
    }
    return null
  }
  const box: ShellBox = { height: BLOCK_BOX_HEIGHT, sizeClass }
  const Icon = row.rail === 'icon' ? block.collapsed?.icon : undefined
  const label = block.collapsed?.label
  const named = Icon !== undefined && label !== undefined
  const { href, current, render } = block
  const body = (): ReactNode => {
    if (href === undefined) return render(box)
    return (
      <AppLink
        data-slot="shell-rail-block-link"
        href={href}
        {...(current === true && { 'aria-current': 'page' as const })}
        className={BLOCK_LINK}
        onClick={() => setOpen(false)}
      >
        <LinkedBody id={row.id}>{render(box)}</LinkedBody>
      </AppLink>
    )
  }
  const tone = block.collapsed?.dot
  const trigger = named && (
    <PopoverTrigger
      aria-label={label}
      {...(current === true && { 'data-current': '' })}
      className={
        current === true
          ? cn(RAIL_TRIGGER, 'data-current:bg-selected data-current:text-foreground')
          : RAIL_TRIGGER
      }
    >
      <Icon className="size-icon" aria-hidden />
      {tone !== undefined && (
        <span
          aria-hidden="true"
          data-slot="shell-rail-block-dot"
          data-tone={tone}
          className={cn('absolute end-1 top-1 size-2 rounded-full', TONE_DOT[tone])}
        />
      )}
    </PopoverTrigger>
  )
  // A block at the top, a linked one and one with a dot say their label on the icon.
  const tipped = row.placement === 'top' || href !== undefined || tone !== undefined
  return (
    <div
      data-slot="shell-rail-block"
      data-kind="custom"
      data-block={row.id}
      data-rail={row.rail}
      className={cn('flex flex-col', !named && '@max-[120px]:hidden')}
    >
      <div className={cn(named && '@max-[120px]:hidden')}>{body()}</div>
      {trigger && (
        <Popover open={open} onOpenChange={setOpen}>
          {tipped ? (
            <Tooltip label={label} side="right">
              {trigger}
            </Tooltip>
          ) : (
            trigger
          )}
          <PopoverContent aria-label={label} side="right" align="start" className="w-64 p-2">
            {body()}
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

/** One block, whichever kind it is. The rail places it; this decides only the paint. */
export function RailBlockView({ row }: { row: RailBlockRow }): ReactElement | null {
  const { block } = row
  if (block.kind === 'list') return <ListBlock row={row} block={block} />
  if (block.kind === 'progress') return <ProgressBlock row={row} block={block} />
  return <CustomBlock row={row} />
}
