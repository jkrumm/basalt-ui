/**
 * The palette's rows and its rank. The ranking itself is the one every list uses
 * (`src/core/list/rank.ts`); this module keeps the palette's row type.
 */
import type { RankFn as ListRankFn } from '../../core/list/rank'
import { readLabel, readOptionalLabel } from '../../core/label'
import type { CommandEntry } from './define-commands'

export { defaultRank } from '../../core/list/rank'

/**
 * A row of the palette: a declared command, a built-in or a nav destination, its label, group and
 * keywords read at the provider's locale.
 */
export type PaletteItem = Pick<
  CommandEntry,
  'id' | 'icon' | 'steps' | 'chord' | 'area' | 'enabled' | 'listed' | 'run' | 'destructive'
> & {
  readonly label: string
  readonly group?: string | undefined
  readonly kind?: string | undefined
  readonly keywords?: readonly string[] | undefined
  /** A live action on the reader's record (a table's row): it beats a command on the same chord. */
  readonly bound?: boolean | undefined
}

/** A command entry as a palette row, its label, group and keywords read at `locale`. */
export function paletteItemOf(entry: CommandEntry, locale?: string): PaletteItem {
  const { label, group, kind, keywords, ...rest } = entry
  return {
    ...rest,
    label: readLabel(label, locale),
    group: readOptionalLabel(group, locale),
    kind: readOptionalLabel(kind, locale),
    keywords: keywords?.map((word) => readLabel(word, locale)),
  }
}

/** Orders and filters the palette's items for a query. An empty query arrives as `''`. */
export type RankFn = ListRankFn<PaletteItem>
