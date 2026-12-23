/**
 * The palette's rows and its rank. The ranking itself is the one every list uses
 * (`src/core/list/rank.ts`); this module keeps the palette's row type.
 */
import { defaultRank } from '../../core/list/rank'
import type { Rankable, RankFn as ListRankFn } from '../../core/list/rank'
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

/**
 * The default order of the palette's command and record blocks: the block with the best match for the
 * query leads, so a record that matches at a word start beats a command matched by scattered letters.
 * A tie, and an empty query, keep the order given (commands first).
 */
export function orderByMatch<Block>(
  query: string,
  blocks: readonly Block[],
  rowsOf: (block: Block) => readonly Rankable[],
): readonly Block[] {
  const ranked = defaultRank(query, blocks.flatMap(rowsOf))
  const place = new Map(ranked.map((row, index) => [row, index]))
  // An empty query ranks nothing: every row keeps its index, so the blocks keep their order.
  const first = (block: Block): number =>
    Math.min(ranked.length, ...rowsOf(block).map((row) => place.get(row) ?? ranked.length))
  return blocks.toSorted((x, y) => first(x) - first(y))
}

/** Orders and filters the palette's items for a query. An empty query arrives as `''`. */
export type RankFn = ListRankFn<PaletteItem>
