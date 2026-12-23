import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { DEFAULT_LOCALE } from '../format/locale'
import { formatDay, isoDay } from './dates'
import { Glyph } from './glyphs'
import type { Slot } from './types'

/** What changed in a release, under one heading of your words ("Added", "Fixed"). */
export type SiteReleaseGroup = {
  label: string
  items: readonly Slot[]
}

/** One release of a changelog. */
export type SiteRelease = {
  /** The version as written ("3.1.0"); it names the release's anchor. */
  version: string
  /** The release day (a `Date` or `YYYY-MM-DD`). */
  date: Date | string
  /** The release's page, such as a tag or a GitHub release: the version links there. */
  href?: string
  /** A name for the release, drawn after the version in its heading. */
  title?: string
  /** A sentence on the release as a whole. */
  summary?: Slot
  groups: readonly SiteReleaseGroup[]
}

/** Which releases fold their changes away: both props or neither. */
type SiteChangelogFold =
  | {
      /** The releases from this index on (0 is the newest) draw their changes closed. */
      foldAfter: number
      /** The words that open a folded release's changes, such as "All changes". */
      foldLabel: string
    }
  | { foldAfter?: undefined; foldLabel?: undefined }

export type SiteChangelogProps = SiteChangelogFold & {
  /** Releases as given, newest first. */
  releases: readonly SiteRelease[]
  /** The locale dates read in. Default `en`. */
  locale?: string
  /** The heading level of each version: 2 under the page's `h1`. Default 2. */
  headingLevel?: 2 | 3
  className?: string
}

/** The anchor of a release: `release-3-1-0`. */
function releaseId(version: string): string {
  return `release-${version.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}`
}

/**
 * A changelog as static HTML: one anchored article per release with its version, title, day, summary
 * and grouped changes; the version column sits beside the notes on a wide container and above them on a
 * narrow one. From `foldAfter` on, a release draws its changes in a closed `<details>` under its
 * summary, with no script.
 *
 * @useWhen a site shows what each release changed, from its own data or a parsed CHANGELOG
 * @neverWhen the page is a single post (use `SiteArticle`), or the history lives in an app screen (use `EventList`)
 * @instead SiteArticle, EventList
 *
 * @example
 * <SiteChangelog releases={[{ version: '3.1.0', date: '2026-12-01', groups: [{ label: 'Added', items: ['A post list'] }] }]} />
 */
export function SiteChangelog({
  releases,
  locale = DEFAULT_LOCALE,
  headingLevel = 2,
  foldAfter,
  foldLabel,
  className,
}: SiteChangelogProps): ReactElement {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const Group = headingLevel === 2 ? 'h3' : 'h4'
  return (
    <div data-slot="changelog" className={cn('@container', className)}>
      <div className="flex flex-col divide-y divide-border">
        {releases.map((release, index) => {
          const groups = release.groups.map((group) => (
            <section key={group.label} className="flex flex-col gap-1.5">
              <Group className="m-0 text-sm font-medium text-muted-foreground">{group.label}</Group>
              <ul className="m-0 flex list-disc flex-col gap-1 ps-5 marker:text-faint">
                {group.items.map((item, i) => (
                  <li key={i} className="max-w-[70ch] text-foreground">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ))
          const folded = foldAfter !== undefined && index >= foldAfter && groups.length > 0
          return (
            <article
              key={release.version}
              id={releaseId(release.version)}
              className="grid scroll-mt-20 grid-cols-1 gap-x-10 gap-y-3 py-8 first:pt-0 last:pb-0 @wide:grid-cols-[10rem_minmax(0,1fr)]"
            >
              <header className="flex flex-col gap-1 @wide:sticky @wide:top-20 @wide:self-start">
                <Heading className="m-0 font-head text-lg font-semibold text-foreground">
                  {release.href === undefined ? (
                    release.version
                  ) : (
                    <a
                      href={release.href}
                      className="focus-ring rounded-chip text-inherit no-underline hover:underline"
                    >
                      {release.version}
                    </a>
                  )}
                  {release.title !== undefined && (
                    <span className="text-base font-normal text-muted-foreground">
                      {' '}
                      {release.title}
                    </span>
                  )}
                </Heading>
                <time dateTime={isoDay(release.date)} className="font-mono text-xs text-faint">
                  {formatDay(release.date, locale)}
                </time>
              </header>
              <div className="flex min-w-0 flex-col gap-4">
                {release.summary !== undefined && (
                  <p className="m-0 max-w-[60ch] text-muted-foreground">{release.summary}</p>
                )}
                {folded ? (
                  <details className="group/changes">
                    <summary className="focus-ring inline-flex cursor-pointer list-none items-center gap-1 rounded-chip text-sm text-muted-foreground hover:text-foreground pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
                      <Glyph
                        name="chevron"
                        className="size-4 shrink-0 rotate-90 group-open/changes:-rotate-90"
                      />
                      {foldLabel}
                    </summary>
                    <div className="flex flex-col gap-4 pt-3">{groups}</div>
                  </details>
                ) : (
                  groups
                )}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
