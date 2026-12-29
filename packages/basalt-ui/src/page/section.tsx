import { useId } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { InfoGlyph, InfoText } from '../core/info-hint'
import { headingSlug } from '../core/slug'
import type { ControlHandle } from '../core/ports'
import { SlotHomeContext } from '../core/slot-home'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/collapsible'
import type { SectionProps } from './contract'
import { isEmptyTabs, renderTabs } from './page-tabs'

/**
 * A titled part of a page: an `h2`, an optional controls slot on the same row and the body, or with
 * `headingLevel={3}` (or 4) a quiet sub-heading for a part of a section: small and muted, its body
 * closer, its `summary` in tabular figures (a count). `quiet` asks for either look at any level. The
 * section is a named region and a scroll anchor: its `id` is the slug of `title`, and its scroll
 * margin is `--basalt-page-sticky-top`, so a `#hash` jump, a skip link or `scrollIntoView` lands the
 * heading just below the page band instead of under it. Outside a `Page` the offset is zero.
 *
 * `tabs` is the section's view switch: `{ state, label }` of an enum field draws a tab strip
 * bound to it, a `ControlsSlot` renders as is.
 *
 * `info` puts the card head's definition glyph beside the title, `count` how many the section holds,
 * and `divided` rules a hairline under the row (`above`: over the section, in the page's gap). `end`
 * holds one link or one read line at the far end. There is no other free node: words go in
 * `summary`, a control in `controls` (`filters.custom` for your own) or `tabs`.
 *
 * `summary` is one line beside the title, shown while the section is collapsed too. `collapsible`
 * makes the heading the trigger of a region around the body: `defaultOpen` for an uncontrolled
 * section (open unless `false`), `state` (a boolean field) for one the URL or the device remembers;
 * `state` wins.
 *
 * `controls` is the section's own control home (a range for one widget, a view switch): it never
 * holds page-wide filters, which belong to the `PageBar`.
 *
 * @useWhen a page has several parts that each need a heading, their own controls or an anchor
 * @neverWhen the part is a single card (the card has its own title) or the heading restates the page title
 * @instead ChartCard, DataPanel, Card
 *
 * @example
 * <Section title="Latency" controls={filters([widgetRange])}>
 *   <ChartCard title="p95" chart={…} />
 * </Section>
 */
export function Section<K extends string = string>(props: SectionProps<K>): ReactElement {
  const { collapsible } = props
  if (collapsible === undefined) return <SectionFrame {...props} />
  const { state, defaultOpen } = collapsible
  return state === undefined ? (
    <SectionFrame {...props} collapse={{ defaultOpen: defaultOpen ?? true }} />
  ) : (
    <BoundSection {...props} state={state} />
  )
}

type Collapse = { defaultOpen?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void }

function BoundSection<K extends string>({
  state,
  ...props
}: SectionProps<K> & { state: ControlHandle<boolean> }): ReactElement {
  const [open, setOpen] = state.useValue()
  return <SectionFrame {...props} collapse={{ open, onOpenChange: setOpen }} />
}

function Chevron(): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-icon shrink-0 text-muted-foreground transition-[transform,color] group-hover:text-foreground group-data-open:rotate-180 motion-reduce:transition-none"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 6l4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function SectionFrame<K extends string>({
  title,
  summary,
  controls,
  tabs,
  children,
  headingLevel = 2,
  quiet,
  info,
  divided,
  count,
  end,
  collapse,
}: SectionProps<K> & { collapse?: Collapse }): ReactElement {
  const headingId = useId()
  const anchor = headingSlug(title)
  const Heading = `h${headingLevel}` as const
  const sub = quiet ?? headingLevel > 2
  const stack = cn('flex min-w-0 flex-col', sub ? 'gap-2' : 'gap-3')
  const heading = (
    <Heading
      id={headingId}
      className={cn(
        'm-0 min-w-0',
        sub
          ? 'text-sm font-medium text-muted-foreground'
          : 'font-head text-md font-semibold tracking-tight word-head text-foreground',
      )}
    >
      {collapse === undefined ? (
        title
      ) : (
        <CollapsibleTrigger className="group inline-flex max-w-full items-center gap-2 text-left font-[inherit]">
          <span className="min-w-0 transition-colors group-hover:text-foreground motion-reduce:transition-none">
            {title}
          </span>
          <Chevron />
        </CollapsibleTrigger>
      )}
    </Heading>
  )
  const header = (
    <header
      className={cn(
        'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2',
        divided === true && 'border-b border-border pb-2',
      )}
    >
      <div
        className={cn('flex min-w-0 flex-1 flex-wrap items-baseline', sub ? 'gap-x-2' : 'gap-x-3')}
      >
        {info === undefined || info.length === 0 ? (
          heading
        ) : (
          <div className="flex min-w-0 items-center gap-1">
            {heading}
            <InfoGlyph title={title} className="-my-0.5">
              <InfoText info={info} />
            </InfoGlyph>
          </div>
        )}
        {count !== undefined && (
          <span data-slot="section-count" className="text-sm text-muted-foreground tabular-nums">
            {count}
          </span>
        )}
        {summary !== undefined && summary !== '' && (
          <p
            data-slot="section-summary"
            className={cn('m-0 min-w-0 text-sm text-muted-foreground', sub && 'tabular-nums')}
          >
            {summary}
          </p>
        )}
      </div>
      {!isEmptyTabs(tabs) && (
        <div
          data-slot="section-tabs"
          className="flex min-w-0 items-center @max-regular:block @max-regular:basis-full"
        >
          {renderTabs(tabs, 'segment')}
        </div>
      )}
      {controls !== undefined && controls.count > 0 && (
        <div data-slot="section-controls" className="flex min-w-0 flex-wrap items-center gap-2">
          <SlotHomeContext value="section-header">{controls.render()}</SlotHomeContext>
        </div>
      )}
      {end !== undefined && end !== null && end !== false && (
        <div data-slot="section-end" className="ms-auto min-w-0 text-sm text-muted-foreground">
          {end}
        </div>
      )}
    </header>
  )
  return (
    <section
      id={anchor === '' ? undefined : anchor}
      data-slot="section"
      aria-labelledby={headingId}
      className={cn(
        stack,
        'scroll-mt-(--basalt-page-sticky-top)',
        // Half the page's gap up, so the line stands between the two sections and moves no pixel.
        divided === 'above' &&
          'relative before:absolute before:inset-x-0 before:top-[calc(var(--basalt-page-gap,--spacing(4))*-0.5)] before:border-t before:border-border',
      )}
    >
      {collapse === undefined ? (
        <>
          {header}
          {children}
        </>
      ) : (
        <Collapsible {...collapse} className={stack}>
          {header}
          <CollapsibleContent>{children}</CollapsibleContent>
        </Collapsible>
      )}
    </section>
  )
}
