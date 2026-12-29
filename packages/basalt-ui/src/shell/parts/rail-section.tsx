/**
 * One rail section: a label band over its rows.
 *
 * Spacing is the section's own: the first section sits 6 px under the viewport top, every later one
 * 16 px under the section above (`mt-4`), in the expanded and the collapsed rail alike. The label
 * band is display-none in the collapsed rail, so a seam there is exactly the 16 px.
 *
 * A collapsible section folds through a persisted flag (`rail-folds.ts`). The fold hides the rows
 * with `data-folded`, NOT the `hidden` attribute: the collapsed rail has no header, and with it no
 * way to unfold, so a container query overrides the fold there and the rows are shown. The rows
 * stay mounted either way.
 */
import { useId } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../../core/cn'
import { isLit } from '../core/badges'
import type { RailSection } from '../core/projector'
import { ActiveCueDot, FoldChevron } from './fold-chevron'
import { RailRowView } from './rail-rows'
import { NavBadgeMark } from './nav-badge'
import { dotFill } from './rail-text'
import { setSectionFold } from './rail-folds'
import { useMessages } from '../../core/messages/use-messages'
import { shell } from '../../core/messages/shell'

/** The pointer and focus floor of a label band that folds its rows. */
const FOLD =
  'relative rounded-ctrl pointer-coarse:min-w-11 focus-ring text-start hover:text-muted-foreground after:absolute after:inset-x-0 after:top-1/2 after:h-full after:min-h-6 after:-translate-y-1/2 pointer-coarse:after:min-h-11'

const LABEL =
  'flex h-6 touch-tablet:h-11 w-full items-center gap-1.5 px-2.5 text-micro font-medium tracking-wide text-faint uppercase @max-[120px]:hidden'

/** The folded header's badge: the rollup of what the hidden rows carry. */
function Rollup({ section }: { section: RailSection }): ReactElement | null {
  const { rollup } = section
  if (!isLit(rollup)) return null
  if ('dot' in rollup) {
    return (
      <span
        data-slot="shell-rail-section-rollup"
        aria-hidden="true"
        className={cn(
          'ms-auto size-1.5 rounded-full',
          dotFill(section.tone, 'bg-muted-foreground'),
        )}
      />
    )
  }
  return (
    <span data-slot="shell-rail-section-rollup" aria-hidden="true" className="ms-auto flex">
      <NavBadgeMark
        badge={{ ...rollup, ...(section.tone !== 'neutral' && { tone: section.tone }) }}
      />
    </span>
  )
}

function Header({
  section,
  rowsId,
  labelId,
}: {
  section: RailSection
  rowsId: string
  labelId: string
}): ReactElement | null {
  const t = useMessages(shell)
  if (section.label === '') return null
  if (!section.collapsible) {
    return (
      <h2 id={labelId} data-slot="shell-rail-section-label" className={LABEL}>
        {section.label}
      </h2>
    )
  }
  const cue = section.folded && section.containsActive
  return (
    <button
      type="button"
      id={labelId}
      data-slot="shell-rail-section-label"
      aria-expanded={!section.folded}
      aria-controls={rowsId}
      {...(cue && { 'data-contains-active': '' })}
      onClick={() => setSectionFold(section.id, !section.folded)}
      className={cn(LABEL, FOLD)}
    >
      <span className="truncate">{section.label}</span>
      <FoldChevron open={!section.folded} />
      {cue && (
        <>
          <ActiveCueDot slot="shell-rail-section-cue" />
          <span className="sr-only">{t('shell.containsActive')}</span>
        </>
      )}
      {section.folded && <Rollup section={section} />}
    </button>
  )
}

export function RailSectionView({
  section: declared,
  first,
}: {
  section: RailSection
  first: boolean
}): ReactElement {
  // An unlabelled section has no header, so nothing could ever unfold it: it is never folded.
  const section: RailSection =
    declared.label === '' && declared.collapsible
      ? { ...declared, collapsible: false, folded: false }
      : declared
  const rowsId = useId()
  const labelId = useId()
  const rows = (
    <ul
      id={rowsId}
      data-slot="shell-rail-section-rows"
      data-folded={section.folded}
      className="flex flex-col gap-px data-[folded=true]:hidden @max-[120px]:data-[folded=true]:flex"
    >
      {section.rows.map((row) => (
        <li key={row.id}>
          <RailRowView row={row} />
        </li>
      ))}
    </ul>
  )
  const className = cn('flex flex-col', first ? 'mt-1.5' : 'mt-4')
  return (
    <section
      data-slot="shell-rail-section"
      data-section={section.id}
      // Named by its heading, never by an `aria-label` (see `rail-rows.tsx`: no repeated destination names).
      aria-labelledby={section.label === '' ? undefined : labelId}
      className={className}
    >
      <Header section={section} rowsId={rowsId} labelId={labelId} />
      {rows}
    </section>
  )
}
