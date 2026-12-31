/**
 * The section bar: full width at the bottom, one slot per nav section or marked item (`model.ts`
 * picks them; its icon, its name, the summed badge of its rows), then More when the rail behind it
 * holds anything the bar does not. A slot of one destination is a link; any other opens its tray. The bar is the shell's footer row, so main ends where it begins; a focused
 * text field takes it out of the way of the keyboard.
 */
import type { ReactElement } from 'react'
import { useRouter } from '@tanstack/react-router'
import { cn } from '../../../../core/cn'
import { useFormat } from '../../../../core/format'
import type { Format } from '../../../../core/format'
import { AppLink } from '../../../../core/link'
import { targetHref } from '../../../../router/nav-target'
import type { PhoneBarAction } from '../../../contract'
import { SlotLink } from './host'
import type { BarModel, BarSection } from './model'
import { DestinationGlyph, IconBadge, MoreGlyph, badgedLabel } from './parts'
import { useMessages } from '../../../../core/messages/use-messages'
import type { Translate } from '../../../../core/messages/use-messages'
import { isLit } from '../../../core/badges'
import { common } from '../../../../core/messages/common'
import { shell } from '../../../../core/messages/shell'

const TAB =
  'group/tab relative flex min-h-11 min-w-0 flex-1 basis-0 touch-manipulation select-none flex-col items-center justify-center gap-1 text-muted-foreground outline-none focus-ring data-active:text-foreground data-open:text-foreground [-webkit-tap-highlight-color:transparent]'

const PILL =
  'relative inline-flex h-8 w-14 shrink-0 items-center justify-center rounded-full transition-colors duration-fast ease-standard group-active/tab:bg-accent group-data-active/tab:bg-selected group-data-open/tab:bg-accent motion-reduce:transition-none'

const LABEL =
  'max-w-full shrink-0 truncate px-1 text-micro leading-none font-medium group-data-active/tab:font-semibold'

const ACT =
  'group/act inline-flex size-11 touch-manipulation select-none items-center justify-center rounded-full bg-brand-fill text-on-brand shadow-raised outline-none focus-ring active:opacity-80 [-webkit-tap-highlight-color:transparent]'

/** The act: a round 44 px button in its own place of the row. It is no destination, so never current. */
function ActionPlace({ action }: { action: PhoneBarAction }): ReactElement {
  const router = useRouter()
  const Icon = action.icon
  const glyph = <Icon className="size-6" aria-hidden />
  // As a path, not a target: the router's Link would call itself current on its own page.
  const href =
    action.href === undefined || typeof action.href === 'string'
      ? action.href
      : targetHref(router, action.href)
  return (
    <div className="flex min-w-0 flex-1 basis-0 items-center justify-center">
      {href === undefined ? (
        <button
          type="button"
          data-slot="shell-phone-action"
          aria-label={action.label}
          className={ACT}
          onClick={action.onPress}
        >
          {glyph}
        </button>
      ) : (
        <AppLink
          data-slot="shell-phone-action"
          href={href}
          aria-label={action.label}
          className={ACT}
        >
          {glyph}
        </AppLink>
      )}
    </div>
  )
}

function Face({
  glyph,
  label,
  badge,
  flat,
}: {
  glyph: ReactElement
  label: string
  badge: BarSection['badge']
  /** A glyph that is all in its middle row (More's dots): the count sits above it. */
  flat?: boolean
}) {
  return (
    <>
      {/* First in the DOM, last on screen: the visible text reads `Staging 16`, as the name does. */}
      <span className={cn(LABEL, 'order-last')}>{label}</span>
      {isLit(badge) && ' '}
      <span className={PILL}>
        {/* The box reaches as far as the badge hangs, so no box's content spills out of it: `expectShellInvariants` reads a spill as a clipped part. */}
        <span className="relative -mx-2 inline-flex px-2">
          {glyph}
          <IconBadge badge={badge} flat={flat} />
        </span>
      </span>
    </>
  )
}

/**
 * The slot's accessible name: the full label, and the caption where the label does not hold it
 * (label-in-name). A drawn count follows the caption, so there the label must end in the caption.
 */
function spokenName(section: BarSection, t: Translate<typeof shell>, format: Format): string {
  const { label, caption, badge } = section
  const full = label.toLowerCase()
  const short = caption.toLowerCase()
  const counted = isLit(badge) && 'count' in badge
  if (counted ? full.endsWith(short) : full.includes(short)) {
    return badgedLabel(label, badge, t, format)
  }
  return counted
    ? `${badgedLabel(caption, badge, t, format)}, ${label}`
    : badgedLabel(`${caption}, ${label}`, badge, t, format)
}

export type SectionBarProps = {
  model: BarModel
  /** The section whose list is open, if any. */
  openId: string | null
  /** The id of the list a section slot controls. */
  listId: string
  onSection: (section: BarSection, slot: HTMLElement) => void
  /** Whether the rail behind More holds anything the bar does not: More is drawn only then. */
  showMore: boolean
  moreOpen: boolean
  onMore: () => void
  action?: PhoneBarAction | undefined
  /** A text field has focus: the bar steps out of the keyboard's way. */
  hidden: boolean
  /** The bar's box, for the drawer's geometry: it ends where the bar begins. */
  hostRef?: (el: HTMLElement | null) => void
}

export function SectionBar({
  model,
  openId,
  listId,
  onSection,
  moreOpen,
  onMore,
  hidden,
  hostRef,
  showMore,
  action,
}: SectionBarProps): ReactElement {
  const t = useMessages(shell, common)
  const format = useFormat()
  // The act stands in the middle of the places, More counted.
  const actionAt = Math.floor((model.sections.length + (showMore ? 1 : 0)) / 2)
  const places = model.sections.map((section) => {
    const face = (
      <Face
        glyph={<DestinationGlyph icon={section.icon} short={section.caption} />}
        label={section.caption}
        badge={section.badge}
      />
    )
    const label = spokenName(section, t, format)
    if (section.only !== undefined) {
      return (
        <SlotLink key={section.id} row={section.only} label={label} className={TAB}>
          {face}
        </SlotLink>
      )
    }
    const open = openId === section.id
    return (
      <button
        key={section.id}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        data-active={section.active ? '' : undefined}
        data-open={open ? '' : undefined}
        className={TAB}
        onClick={(event) => onSection(section, event.currentTarget)}
      >
        {face}
      </button>
    )
  })
  if (action !== undefined) {
    places.splice(actionAt, 0, <ActionPlace key="basalt:action" action={action} />)
  }
  return (
    <div
      ref={hostRef}
      data-slot="shell-phone-bar-host"
      data-hidden={hidden ? '' : undefined}
      className={cn('relative z-chrome flex flex-col data-hidden:hidden')}
    >
      {/* The row is 51 px (with the 1 px hairline, 52): its labels centre in it. Below it, the home indicator's inset less 12 px, never under 8 px. */}
      <div className="border-t border-border bg-card group-data-[material=glass]/shell:bg-transparent pb-[max(8px,calc(var(--basalt-phone-safe-b)_-_12px))] ps-(--basalt-phone-safe-l) pe-(--basalt-phone-safe-r)">
        <nav
          data-slot="shell-phone-bar"
          aria-label={t('common.primary')}
          className="flex h-[51px] items-stretch px-1"
        >
          {places}
          {showMore && (
            <button
              type="button"
              data-slot="shell-phone-more"
              aria-label={badgedLabel(t('common.more'), model.more.badge, t, format)}
              aria-expanded={moreOpen}
              data-active={model.more.active ? '' : undefined}
              data-open={moreOpen ? '' : undefined}
              // More gives focus back here; after a tap or a drag, with no ring.
              className={cn(TAB, 'data-quiet-focus:focus-visible:outline-none')}
              onClick={onMore}
            >
              <Face glyph={<MoreGlyph />} label={t('common.more')} badge={model.more.badge} flat />
            </button>
          )}
        </nav>
      </div>
    </div>
  )
}
