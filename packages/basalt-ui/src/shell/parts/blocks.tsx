/**
 * The rail's blocks: declared data (law C13) painted as rows. One DOM for every width; the rail is
 * a size container, so the collapsed form is a container variant on the rail's own width
 * (`@max-[120px]`, between the 48 px collapsed and 240 px expanded rail). A block never reads the
 * rail state in JS: hiding is CSS only, so a custom block keeps its state when the rail collapses.
 *
 * - `progress`: label, percent, a track. Collapsed it paints nothing itself: its ring rides the
 *   settings row (`RailSettings ring`).
 * - `list`: named groups and rows (`rail-list.tsx`); collapsed, an icon with its sign that opens them.
 * - `custom`: `render(box)` mounted verbatim. Named by `collapsed`, the collapsed rail shows its icon
 *   (with its status dot) opening the same node in a popover. With `href` the whole node is one link.
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../../core/cn'
import { useFormat } from '../../core/format'
import { AppLink } from '../../core/link'
import { useSizeClass } from '../../page/use-size-class'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { Progress } from '../../ui/progress'
import { Tooltip } from '../../ui/tooltip'
import { useMessages } from '../../core/messages/use-messages'
import { shell } from '../../core/messages/shell'
import { devAssertOnce } from '../core/badges'
import { listSign, RailList, SIGN_FILL, signWord } from './rail-list'
import type { ListBlock } from './rail-list'
import type { RailBlock, ShellBox } from '../contract'
import type { RailBlockRow } from '../core/projector'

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

type CustomBlock = Extract<RailBlock, { kind: 'custom' }>

const TONE_DOT: Record<NonNullable<NonNullable<CustomBlock['collapsed']>['dot']>, string> = {
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
}

const LABEL = 'min-w-0 flex-1 truncate text-micro font-medium uppercase tracking-wide text-faint'
const RAIL_ICON_BUTTON =
  'relative size-8 place-items-center rounded-ctrl text-muted-foreground hover:bg-accent hover:text-foreground'
/** The collapsed-rail trigger: absent expanded, a centred 32 px icon button collapsed. */
const RAIL_TRIGGER = cn('hidden @max-[120px]:grid @max-[120px]:mx-auto', RAIL_ICON_BUTTON)

/** `value` is a fraction, 0 to 1. The collapsed rail shows no row: the ring is on the settings row. */
function ProgressBlock({
  row,
  block,
}: {
  row: RailBlockRow
  block: Extract<RailBlock, { kind: 'progress' }>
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
  return (
    <div
      data-slot="shell-rail-block"
      data-rail={row.rail}
      className={cn('flex flex-col', '@max-[120px]:hidden')}
    >
      <div className="flex w-full flex-col gap-1.5 rounded-ctrl px-2.5 py-1.5 text-start">
        {inner}
      </div>
    </div>
  )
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
function CustomBlockView({
  row,
  block,
}: {
  row: RailBlockRow
  block: CustomBlock
}): ReactElement | null {
  const sizeClass = useSizeClass()
  const [open, setOpen] = useState(false)
  // An untyped caller can still leave `render` out.
  if (typeof block.render !== 'function') {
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

/**
 * A list: inline in the open rail, and in the collapsed one an icon, wearing the worst sign of its
 * groups, that opens the same list in a popover.
 */
function ListBlockView({ row, block }: { row: RailBlockRow; block: ListBlock }): ReactElement {
  const [open, setOpen] = useState(false)
  const t = useMessages(shell)
  const sign = listSign(block.groups)
  const label = sign === undefined ? block.label : `${block.label}, ${signWord(sign, t)}`
  const Icon = block.icon
  return (
    <div
      data-slot="shell-rail-block"
      data-kind="list"
      data-block={row.id}
      data-rail={row.rail}
      className="flex flex-col"
    >
      {/* Under the sections it opens as one does, with their gap. */}
      <div className={cn('@max-[120px]:hidden', row.placement === 'nav' && 'mt-4')}>
        <RailList block={block} />
      </div>
      <Popover open={open} onOpenChange={setOpen}>
        <Tooltip label={label} side="right">
          <PopoverTrigger aria-label={label} className={RAIL_TRIGGER}>
            <Icon className="size-icon" aria-hidden />
            {sign !== undefined && (
              <span
                aria-hidden="true"
                data-slot="shell-rail-block-dot"
                data-tone={sign}
                className={cn('absolute end-1 top-1 size-2 rounded-full', SIGN_FILL[sign])}
              />
            )}
          </PopoverTrigger>
        </Tooltip>
        <PopoverContent
          aria-label={block.label}
          side="right"
          align="start"
          className="max-h-[70dvh] w-64 overflow-y-auto p-1.5"
        >
          <RailList block={block} onFollow={() => setOpen(false)} />
        </PopoverContent>
      </Popover>
    </div>
  )
}

/** One block, whichever kind it is. The rail places it; this decides only the paint. */
export function RailBlockView({ row }: { row: RailBlockRow }): ReactElement | null {
  const { block } = row
  if (block.kind === 'progress') return <ProgressBlock row={row} block={block} />
  if (block.kind === 'list') return <ListBlockView row={row} block={block} />
  return <CustomBlockView row={row} block={block} />
}
