/**
 * `col<T>()`: columns are kinds, not cell renderers (docs/v3/concepts/data-table.md sections 1.3
 * and 5). A kind constructor decides alignment, numerals, width, sort, filter, card slot and
 * default priority; the options carry data and closures only. The result is a branded
 * `KindColumn<T>`, so a raw TanStack column or a free `cell` is a type error, and an option a kind
 * does not take throws in dev naming the column (I16).
 *
 * Columns are plain per-render values: closures over app state are free and identity does not
 * matter. `c.codec(columns)` reads ids, kinds and status options off the column list the table
 * draws, so that list sits at module scope.
 */
import type { ReactNode } from 'react'
import type {
  MiniBarPoint,
  SparklineProps,
  SparkPoint,
  SparkThreshold,
} from '../../core/mark-types'
import { MiniBarsView } from '../../core/spark/mini-bars'
import { SparklineView } from '../../core/spark/sparkline'
import type { Format } from '../../core/format'
import type { Delta, IconComponent, LinkHref, Tone } from '../../core/ports'
import type { Action } from '../../core/action'
import { readLabel, readOptionalLabel } from '../../core/label'
import type { LazyLabel } from '../../core/label'
import type { CheckedChords } from '../../core/chord'
import { Meter } from '../../ui/meter'
import type { MeterSegment } from '../../ui/meter'
import type { CardSlot, ColumnKeysOf, DateRangeLike, KindColumn, Priority } from '../contract'
import { codec } from './kinds-codec'
import type { CodecOptions, TableSchema } from './kinds-codec'
import {
  Absent,
  BooleanCell,
  CountdownCell,
  DateCell,
  DeltaCell,
  EntityCell,
  FigureCell,
  LampCell,
  LinkCell,
  MeterCell,
  PartsCell,
  SparkBeside,
  SparkCell,
  WithAge,
  WithUnit,
  countdownDays,
  linkLabel,
  PeopleCell,
  PersonCell,
  QuietText,
  RelativeTimeCell,
  StatusCell,
  TagsCell,
  WithIcon,
  dateLabel,
  deltaFlat,
  deltaLabel,
  formatMoney,
  durationText,
  formatNumber,
  TONE_INK,
  isAbsent,
  toInstant,
} from './kinds-cells'
import type { DateColumnStyle, EntityTag } from './kinds-cells'
import type { DetailLines } from '../../cards/detail-lines'
import { TRUE_MINUS } from '../../format/shared'
import { SubLine } from './cell-parts'
import { KIND_DEFAULTS, KIND_SPEC, hasInfo, specOf } from './kinds-spec'
import { KIND_ICONS } from './kind-icons'
import type {
  Aggregate,
  Align,
  BuiltColumn,
  CellEnv,
  FooterSpec,
  KindName,
  KindSpec,
  KindWords,
  Width,
} from './kinds-spec'

export type { CellCodecKind, CodecKind, CodecOptions, TableSchema } from './kinds-codec'
export { engineColumn } from './kinds-engine'
export type { EngineColumn } from './kinds-engine'
export { specOf } from './kinds-spec'

// ---- Option types -------------------------------------------------------------------------

/** Keys of `T` whose value is assignable to `V` (absent allowed): the key is checked against the kind. */
export type KeysOf<T, V> = {
  [K in keyof T & string]-?: T[K] extends V | null | undefined ? K : never
}[keyof T & string]

/** The strings field `K` of `T` holds: what an option of its `status` or `select` column may be. */
export type ValueOf<T, K extends keyof T> = Extract<NonNullable<T[K]>, string>

/** Options every keyed kind takes. */
export type CommonOptions = {
  /**
   * Header text, or a label with a second line and a tone. Default: the id in sentence case
   * (`createdAt` is `Created at`). A function of the locale is read with the provider's locale.
   */
  header?: LazyLabel | ColumnHeader
  /** Column id when it differs from the key (two columns over one field). */
  id?: string
  /** What survives a narrow tier: 1 always, 2 reduced and up, 3 full only. */
  priority?: Priority
  /** First choice of card slot; the kind's own order follows. */
  card?: CardSlot
  /** `false` declares the column hidden: it starts off, the column menu lists it unchecked, and turning it on is no edit of the table. */
  show?: false
  /** `false` turns sorting off for this column. */
  sortable?: false
  /**
   * The icon drawn before the header text (any component with the `IconComponent` shape), where header
   * icons are on (the grid look, or `headerIcons: true`). Every kind but `cell` and `actions` has its own
   * by default; `false` draws none.
   */
  headerIcon?: IconComponent | false
  /** What the column answers, one or two sentences: one mark after the header label opens it as a hint. */
  info?: LazyLabel
}

/**
 * A quiet second value after a cell's first (`number`, `status`): an instant drawn as its age
 * (`3 hr`, `2.1 days`) in a slot of its own width, so the first values line up down the column.
 * `label` names it for assistive tech (`Open since` is heard as `Open since 3 hours ago`).
 */
export type AgeOption<T> = {
  age?: { at: (row: T) => string | number | Date | null | undefined; label?: string }
}

/**
 * A value cell's leading icon, per row (`status`, `boolean`, `date`, `relativeTime`), the same
 * option `entity` takes: a status icon takes the dot's place in its tone, a boolean icon the check
 * or cross, a date icon sits before the date.
 */
type CellIconOption<T> = {
  /** The cell's icon for this row: a status icon replaces the dot, a boolean icon the check or cross. */
  icon?: (row: T) => IconComponent | undefined
}

export type EntityOptions<T> = CommonOptions & {
  href?: (row: T) => LinkHref | undefined
  icon?: (row: T) => IconComponent | undefined
  /** A logo or photo URL drawn as a face before the name, 16 px or the 28 px tile of `stacked` (initials while it loads or when absent); wins over `icon`. */
  image?: (row: T) => string | null | undefined
  /** `'object'` (default) is a rounded square for a company or logo; `'person'` a circle. */
  imageShape?: 'person' | 'object'
  /** A short reference (`INV-0042`) in muted mono beside the name. */
  ref?: (row: T) => string | null | undefined
  sub?: (row: T) => string | null | undefined
  /** Two lines: the sub under the name, and the `image` or `icon` as a 28 px tile beside both. */
  stacked?: boolean | undefined
  /** A state of the record as a chip beside the name (`Paused`); nothing when absent. With `stacked` the name stays one line, and on a phone the chip ends the sub's line. */
  tag?: (row: T) => EntityTag | null | undefined
  /** The name is a time or an id: drawn in the mono face with tabular numerals. */
  mono?: boolean | undefined
  /** The secondary text is a time or an id: drawn in the mono face with tabular numerals. */
  subMono?: boolean | undefined
  /**
   * Let the `sub` wrap instead of truncating to one line: `'all'` wraps it whole (a phone list row reads a
   * long descriptor at 390 px), a number clamps it to that many lines. The same choice as a bar list's `detailLines`.
   * A windowed (virtual) table keeps its sub on one line, and the option does nothing there.
   */
  subLines?: DetailLines | undefined
  /**
   * `false` keeps the name on one line with an ellipsis at every container width, so a list of long titles holds
   * one row height. `true` shows it whole on as many lines as it takes, a phone card's title line included.
   * Default: the name wraps in a table's column and in a stacked phone row, and is one line on any other
   * phone card. A windowed (virtual) table keeps one row size, so `true` does nothing there.
   */
  wrap?: boolean | undefined
  filter?: 'text'
  /**
   * `'content'` sizes the column to its widest loaded value, name or sub line (floor 18ch, cap
   * 40ch), instead of a flexible share of what the other columns leave; with free width it grows past the
   * cap to its longest value, and with no uncapped column beside it takes the rest. As the table's identity column
   * it narrows to 24ch before another column leaves a narrow table. A number is the column's floor
   * in `ch` (default 18, never under its header): it still takes a share of the free width, so a
   * name column in a 350 px card asks for 8 and the columns beside it keep their room.
   */
  width?: 'content' | number
}
export type TextOptions = CommonOptions & {
  filter?: 'text'
  /** The text of a stored value in the cell and the phone card; the stored value without an entry. Sort and search read the stored value. */
  labels?: Readonly<Record<string, string>>
  /** A muted one-line preview: secondary ink, truncated, never wrapped. */
  quiet?: boolean
}

/** A typed leading icon: `type` names the row's kind, `icons` draws it; a kind with no icon shows none. */
export type TitleOptions<T, K extends string> = Omit<EntityOptions<T>, 'icon' | 'image'> & {
  type: (row: T) => K
  icons: Readonly<Record<K, IconComponent>>
}
export type PersonOptions<T> = CommonOptions & {
  /** The face's image URL; initials show while it loads or when absent. */
  avatar?: (row: T) => string | null | undefined
  /** Muted text after the name: a job title, a team. */
  role?: (row: T) => string | null | undefined
  href?: (row: T) => LinkHref | undefined
  /** `'multi'` filters by a checklist of the names the rows hold. */
  filter?: 'multi'
}
export type PeopleOptions<T> = CommonOptions & {
  /** The face's image URL of one name. */
  avatar?: (name: string, row: T) => string | null | undefined
  /** Faces shown before the `+N`. Default 4. */
  max?: number
  filter?: 'multi'
}
export type TagsOptions = CommonOptions & {
  /** The text of a stored tag; the tag itself without an entry. */
  labels?: Readonly<Record<string, string>>
  /** The chip's tone, from the status tone map. Default neutral. */
  tone?: (tag: string) => Tone
  /** An icon drawn before the chip's text, per tag. */
  icon?: (tag: string) => IconComponent | undefined
  /** `'multi'` filters by a checklist of the tags the rows hold; a row passes on any of its tags. */
  filter?: 'multi'
}
/**
 * A date as its distance from today. Thresholds are days: the text is `bad` at or below `bad`
 * (default -1: overdue), `warn` at or below `warn`, plain above, and the date itself once the
 * distance passes `horizon` (default 60).
 */
export type CountdownOptions<T = unknown> = CommonOptions &
  DateFilterOptions & {
    bad?: number
    warn?: number
    horizon?: number
    /**
     * The cell's own words for a distance in days (negative past): a spent budget is `Spent`, not
     * `12 days late`. `undefined` keeps the default words, or the date past the horizon.
     */
    label?: (days: number, row: T) => string | null | undefined
  }
export type LinkOptions<T> = CommonOptions & {
  /** A record link or in-app path; without it the value's own URL or address is the destination. */
  href?: (row: T) => LinkHref | undefined
  /** What is printed for the row; without it the value minus its scheme. */
  label?: (row: T) => string | null | undefined
  icon?: (row: T) => IconComponent | undefined
  filter?: 'text'
}
/** A numeric kind's footer: client mode reduces the filtered rows, server mode reads `totals`. */
export type FooterOption = { footer?: Aggregate }
/**
 * A numeric column's range filter: `filter: 'range'` filters by a min and a max, and `bounds`
 * (the lowest and highest value the column can hold) adds a two-thumb slider over that scale.
 */
export type RangeFilterOptions = { filter?: 'range'; bounds?: readonly [number, number] }
/**
 * A date column's range filter: `filter: 'range'` with the day picker it draws, passed by value so
 * `./table` adds no peer (`DateRangePicker` from `basalt-ui/ui/date-picker`).
 */
export type DateFilterOptions =
  | { filter?: undefined; picker?: undefined }
  | { filter: 'range'; picker: DateRangeLike }
/**
 * A figure against the value before it: an arrow up, down or flat (a change within `flat`, a share
 * of the value before, default 0.1), toned good or bad by `better`, with the comparison in words
 * for assistive tech and on hover (`down from 4.2 hr the 7 days before`, `against` the last words).
 */
export type TrendOption<T> = {
  before: (row: T) => number | null | undefined
  better: 'lower' | 'higher'
  flat?: number
  against?: string
}
/** What a `number` or `money` figure takes besides its value. */
type FigureOptions<T> = {
  /**
   * A toned, signed change under the figure, the words as given (`+12%`, `New`); the sign sets the
   * arrow and `polarity` the tone. Where `c.spark` and `StatCard` take the same shape.
   */
  delta?: (row: T) => Delta | null | undefined
  /** The figure in the compact notation (`12.4K`), one fraction digit unless `digits` says otherwise. */
  compact?: boolean | undefined
}

export type NumberOptions<T = unknown> = CommonOptions &
  FooterOption &
  RangeFilterOptions &
  FigureOptions<T> &
  AgeOption<T> & {
    unit?: string
    digits?: number
    /**
     * The cell's ground in a tone's tint, for the exception (`bad` on an overrun); `undefined` or
     * `neutral` for the common value, which stays plain. Only `good`, `warn`, `bad` and `info` tint.
     * With `of`, `value` is the part, not the share.
     */
    tint?: (value: number, row: T) => Tone | undefined
    /** The value is a span in this unit, written in its one largest unit: `30 min`, `1.4 hr`, `2 days`. */
    duration?: 'ms' | 's'
    trend?: TrendOption<T>
    /**
     * The whole the value is a part of: the cell writes `11/12`, sorts and range-filters by the share
     * (0 to 1), and takes no `footer`. A row whose whole is absent or zero draws the dash.
     */
    of?: (row: T) => number | null | undefined
    /** With `of`: a share below this is drawn in the warn ink (`1`: anything under full). */
    warnBelow?: number
    /** With `of`: a share below this is drawn in the bad ink. */
    badBelow?: number
    /** A muted second line under the figure (`85% of budget`, `+4.2% vs last week`); the phone card keeps the figure. */
    sub?: (row: T) => string | null | undefined
  }
export type MoneyOptions<T = unknown> = CommonOptions &
  FooterOption &
  RangeFilterOptions &
  FigureOptions<T> & {
    currency: string
    /**
     * The period the figure is a rate over (`mo`): the header names `EUR/mo`, and the phone card
     * prints it after each figure (`1,100.00 EUR/mo`).
     */
    per?: string
    /** A muted second line under the figure (`85% of $77.5K`); the phone card keeps the figure. */
    sub?: (row: T) => string | null | undefined
    /** Fraction digits of the figure (`0` writes whole euros); default: the currency's own (2 for EUR, 0 for JPY). */
    digits?: number
    /**
     * The ink of the figure from its value and row (`bad` on an overdrawn balance); `undefined`
     * keeps the body ink. The sub line, the delta and the footer keep theirs.
     */
    tone?: (value: number, row: T) => Tone | undefined
  }
export type DateOptions<T = unknown> = CommonOptions &
  DateFilterOptions &
  CellIconOption<T> & {
    /** `short` by default; `time` prints the time of day and `dateTime` the day with its time. */
    style?: DateColumnStyle
    /** The column's width in `ch`, never under its header. Default 12; 20 with `style: 'dateTime'`. */
    width?: number
    /** The date is an id-like time: drawn in the mono face with tabular numerals, in the cell and on its phone card line. Default: the body face with tabular numerals, like a date elsewhere on the page. */
    mono?: boolean | undefined
  }
export type RelativeTimeOptions<T = unknown> = CommonOptions &
  DateFilterOptions &
  CellIconOption<T> & {
    /** The relative time is an id-like time: drawn in the mono face with tabular numerals, in the cell and on its phone card line. Default: the body face with tabular numerals. */
    mono?: boolean | undefined
  }
export type StatusOptions<O extends string = string, T = unknown> = CommonOptions &
  CellIconOption<T> & {
    options: readonly O[]
    /** The text of each option in the cell, the phone card and the column filter; the stored value without it. */
    labels?: Readonly<Record<O, string>>
    /**
     * What each value means, one or two plain sentences. They sit in the header's info hint, one line
     * 'Label: definition' per option in `options` order, under the column's `info` when it has one; the
     * cell and the phone card are unchanged. The hint opens on hover, keyboard focus and a press, so a
     * phone reaches it.
     */
    definitions?: Readonly<Record<O, string>>
    /** Receives the closed option union `options` declares, so a `Record<Option, Tone>` indexes without a cast. */
    tone?: (value: O) => Tone
    /** `'multi'` filters by a checklist of the options; the user can also rank them from the header. */
    filter?: 'multi'
    /** The toned dot alone, its word for assistive tech and on hover: a column of states read by color at a glance. */
    lamp?: boolean
    /**
     * The board layout may stand on this column, read-only: one lane per option, and no card moves.
     * For a state something else owns; a state the reader changes by drag is `c.select`.
     */
    board?: boolean
    /**
     * `false` writes the word alone, in the cell, the phone card and the filter list: a category
     * (a reason, an origin) beside the one column that is a state. `tone` then colors an `icon` only,
     * and the column no longer takes the phone card's answer as a mark. `lamp` keeps its dot.
     */
    dot?: boolean
    /** A muted second line under the status (the last run's duration); a phone card keeps the status. */
    sub?: (row: T) => string | null | undefined
    /**
     * The cell's ground in a tone's tint, for the exception (`bad` on a missed visit); `undefined` or
     * `neutral` for the common value, which stays plain. Only `good`, `warn`, `bad` and `info` tint.
     */
    tint?: (value: O, row: T) => Tone | undefined
  } & AgeOption<T>
export type DeltaOptions = CommonOptions &
  RangeFilterOptions & {
    polarity: Delta['polarity']
    unit?: string
    /** A money change: `+€50.00` in the currency's own digits, like `c.money`; wins over `unit`. */
    currency?: string
    /** Fraction digits of the change, at least and at most (`1`: `+4.0`); a change that rounds to zero draws the dash. */
    digits?: number
  }
/** One toned part of a stacked meter: its name, its tone (one for the column or one per row) and its count. */
export type MeterPartOption<T> = {
  label: string
  tone: Tone | ((row: T) => Tone)
  value: (row: T) => number | null | undefined
}
/**
 * `max` is the scale, the same for every row or one per row (a plan's rows, a host's seats). With
 * `parts` the key is the total, drawn beside one track of toned parts. With `segments` the key is
 * the count of states that are met and the cell draws one segment per state under that count
 * (`caption`, default `2/3`) and an optional `verdict` word. `target` marks one row's target on the
 * track with the value beside it (a bullet bar), `tone` colors one row's fill and `format` writes
 * the values. `fraction` writes the readout as `455/472`. In parts and segments the `common` tone
 * (default `good`) and `neutral` are quiet. `sentence` is the cell mark's accessible name; the
 * default names the column, the value and the target, and with `segments` the column, the row's
 * `verdict` (when it has one) and the caption. A per-row `max` sorts and range-filters by
 * the share (0 to 1); `filter: 'range'` otherwise filters over the meter's own scale, 0 to `max`.
 */
export type MeterOptions<T = unknown> = CommonOptions & {
  /**
   * The column's width in `ch` (default 14, never under its header). A meter that must share a
   * 350 px card with a name and a text column asks for 8.
   */
  width?: number
  max?: number | ((row: T) => number | null | undefined)
  format?: (value: number) => string
  sentence?: (row: T) => string
  filter?: 'range'
} & (
    | {
        target?: (row: T) => number | null | undefined
        tone?: (value: number, row: T) => Tone
        fraction?: boolean
        parts?: never
        segments?: never
        caption?: never
        verdict?: never
        common?: never
      }
    | {
        parts: readonly MeterPartOption<T>[]
        common?: Tone
        target?: never
        tone?: never
        fraction?: never
        segments?: never
        caption?: never
        verdict?: never
      }
    | {
        segments: (row: T) => readonly MeterSegment[]
        caption?: (row: T) => string
        verdict?: (row: T) => string | undefined
        common?: Tone
        target?: never
        tone?: never
        fraction?: never
        parts?: never
      }
  )
/**
 * A share from 0 to 1 drawn as a thin bar with its percent label. `footer` reduces the shares of the
 * filtered rows (`mean` is the usual one); `filter: 'range'` filters in percent, 0 to 100.
 */
export type ProgressOptions<T = unknown> = CommonOptions &
  FooterOption & {
    /** The bar's fill tone for one row's share (0 to 1). Default neutral. */
    tone?: (value: number, row: T) => Tone
    filter?: 'range'
    /** Fraction digits of the percent (`1`: `95.8%`). Default: none. */
    digits?: number
  }
/** `filter: 'multi'` filters by Yes or No (the two `labels`). */
export type BooleanOptions<T = unknown> = CommonOptions &
  CellIconOption<T> & {
    labels?: readonly [LazyLabel, LazyLabel]
    filter?: 'multi'
  }
/**
 * A small chart per row, typed as data: `form` is `line` (default) or `area` (a `Sparkline`, with
 * `compare` and `threshold`), or `bars`, `ticks` or `capsules` (`MiniBars`: a tracker or mini bars,
 * a tone per point). `ticks` and `capsules` are walkable: arrow keys step the items and the figure
 * beside reads the focused one. `value` is the total beside the mark (the column then sorts by it),
 * `delta` a change beside it. `sentence` is each cell mark's accessible name.
 */
export type SparkOptions<T> = Omit<CommonOptions, 'id' | 'sortable'> & {
  sentence: (row: T) => string
  /** The total, drawn beside the mark: the column then sorts by it. */
  value?: (row: T) => number | null | undefined
  /** The change beside the mark, with its polarity. */
  delta?: (row: T) => Delta | null | undefined
  /** How a point is written in a walked reading, default the compact number. */
  format?: (value: number) => string
  /** The highest value the mark scales to: one for the column, or one per row. */
  cap?: number | ((row: T) => number | undefined)
  /**
   * The column's width in `ch`, never under its header. Default 22; 24 with a `value` or `delta`, 40
   * walked. A narrow trend lets a wide table keep every column.
   */
  width?: number
} & (
    | {
        form?: 'line' | 'area'
        points: (row: T) => readonly SparkPoint[]
        compare?: (row: T) => readonly SparkPoint[] | undefined
        threshold?: SparkThreshold
        /** A value, the `'mean'`, or a target range drawn behind every row's line. */
        reference?: SparklineProps['reference']
        common?: never
      }
    | {
        form: 'bars' | 'ticks' | 'capsules'
        points: (row: T) => readonly MiniBarPoint[]
        common?: Tone
        compare?: never
        threshold?: never
        reference?: never
      }
  )
export type SelectOptions<T, O extends string = string> = CommonOptions & {
  label: (row: T) => string
  /** The values the cell edits between: each one a value of the column's field. */
  options: readonly O[]
  /** Receives the closed option union `options` declares. */
  commit: (row: T, value: O) => unknown
  filter?: 'multi'
  /** The text of each option in the cell, the list, the phone card and the filter; the stored value without it. */
  labels?: Readonly<Record<O, string>>
  /** Width in `ch`. Default: the longest option and the control's chevron. */
  width?: number
}
/** A named sort of an own cell: figures and instants by value, words by their text. */
export type CellSortName = 'basic' | 'alphanumeric' | 'datetime'

/** The filter of an own cell: `text` and `multi` match what `text` writes, `range` its value. */
export type CellFilterName = 'text' | 'multi' | 'range'

/**
 * The value an own cell's facets need: a range is over a `number` (a `Date` with a `picker`, compared
 * by calendar day) and a reduce over a `number`. A value of another type is a compile error on `value`.
 */
export type CellValueFor<F, P, A> = (F extends 'range'
  ? P extends DateRangeLike
    ? Date
    : number
  : unknown) &
  ([A] extends [never] ? unknown : number)

/**
 * An own cell, for a value no kind fits. The engine reads `value`; `text` is what search, the phone
 * card, export, the text and multi filters and a group row read; `render` draws the cell from the
 * same value. Draw with the shipped parts (`CellStack`, `CellMeta`, `ui/*`): the lint rules keep
 * running inside `render`, so a bar, ring or tick sized by hand is still a finding. `F`, `P` and `A`
 * are read off `filter`, `picker` and `aggregate.fn`; `V` off `value`, checked against them.
 */
export type CellOptions<
  T,
  V,
  F extends CellFilterName | undefined = undefined,
  P extends DateRangeLike | undefined = undefined,
  A extends Aggregate = never,
> = {
  value: (row: T) => V | null | undefined
  /** What the cell says in words: required, so no reader loses the column. */
  text: (value: NoInfer<V>) => string
  render: (value: NoInfer<V>, row: T, env: CellEnv) => ReactNode
  /** Default: a number or a `Date` by value, anything else by its `text`. `false` turns sorting off. */
  sort?: CellSortName | ((a: NoInfer<V>, b: NoInfer<V>) => number) | false
  /** `range` compiles for a `number` value, or a `Date` one with `picker`. */
  filter?: F
  /** A number range's scale: the editor adds a two-thumb slider over it. */
  bounds?: F extends 'range' ? readonly [number, number] : never
  /** A day range's picker (`DateRangePicker` from `basalt-ui/ui/date-picker`), passed by value. */
  picker?: P
  /**
   * The reduce over a `number` value: the footer prints `fn`, the reader may pick another, and a
   * group row reduces its rows. `draw` writes the result (default: the number).
   */
  aggregate?: { fn: A; draw?: (value: number, env: CellEnv) => string }
  /** A reader may group the rows by this column, under its `text`. */
  group?: boolean
  header?: LazyLabel | ColumnHeader
  /** `false` declares the column hidden: it starts off, the column menu lists it unchecked, and turning it on is no edit of the table. */
  show?: false
  /**
   * The cell's ground in a tone's tint, for the exception; `undefined` or `neutral` for the common
   * value, which stays plain. Only `good`, `warn`, `bad` and `info` tint.
   */
  tint?: (value: NoInfer<V>, row: T) => Tone | undefined
  /** An icon drawn before the header text, where header icons are on. */
  headerIcon?: IconComponent
  /** What the column answers, one or two sentences: one mark after the header label opens it as a hint. */
  info?: LazyLabel
  /** First choice of card slot. Default `meta`. */
  card?: CardSlot
  /** What survives a narrow tier: 1 always, 2 reduced and up, 3 full only. Default 2. */
  priority?: Priority
  /** Width in `ch`. Default 12. */
  width?: number
  align?: Align
  /**
   * Which present value draws the dash and says nothing. Default: an empty array. `null`, `undefined`
   * and `NaN` are always absent; `() => false` draws an empty list through `render`.
   */
  absent?: (value: NoInfer<V>) => boolean
}

/** What the implementation reads: every facet at its widest. */
type AnyCellOptions<T> = CellOptions<
  T,
  unknown,
  CellFilterName | undefined,
  DateRangeLike | undefined,
  Aggregate
>

/** The `id` option of a keyed kind, kept as a literal: the column's id when it differs from the key. */
type IdOf<I extends string> = { id?: I }

/**
 * A column's header: a string, or a label with a second line under it (a weekday under a date) and a
 * tone, drawn as the header's ground in the tone's tint, never as ink. Never a node: the plan sizes a
 * header from its text and the phone card names a value by its label.
 */
export type ColumnHeader = { label: LazyLabel; sub?: LazyLabel; tone?: Tone }

/**
 * A run of generated columns, one per item (the days of a matrix, the months of a year). Each id is
 * `<prefix>.<key(item)>`; `column` builds the item's column from that id (`c.cell(id, ...)`), and the
 * run sets its header. `group` names the header drawn over neighbouring columns that share it (the
 * month over its days); `current` marks the one column the reader stands in (today).
 */
export type RunOptions<T, P extends string, I, C extends KindColumn<T, string, string>> = {
  key: (item: I) => string
  header: (item: I) => string | ColumnHeader
  group?: (item: I) => string
  current?: (item: I) => boolean
  column: (id: `${P}.${string}`, item: I) => C
}

/**
 * The kind constructors of `col<T>()`. Each returns its id in the type (the key, or the `id` option),
 * so `useDataTable` checks `group.by`, the state handle and the codec against the columns it draws.
 */
export type Col<T> = {
  entity<K extends KeysOf<T, string>, const I extends string = K>(
    key: K,
    o?: EntityOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  /** An entity whose leading icon is picked per row from a typed map, for records of mixed kinds in one list. */
  title<const N extends string, K extends KeysOf<T, string>, const I extends string = K>(
    key: K,
    o: TitleOptions<T, N> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  /** A face and a name, with an optional muted role. */
  person<K extends KeysOf<T, string>, const I extends string = K>(
    key: K,
    o?: PersonOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  /** Several people as overlapping faces. */
  people<K extends KeysOf<T, readonly string[]>, const I extends string = K>(
    key: K,
    o?: PeopleOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  /** Chips on one line, a `+N` for the ones that do not fit. */
  tags<K extends KeysOf<T, readonly string[]>, const I extends string = K>(
    key: K,
    o?: TagsOptions & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  /** A date as `26 days late` or `in 4 days`, toned by declared thresholds. */
  countdown<K extends KeysOf<T, string | number | Date>, const I extends string = K>(
    key: K,
    o?: CountdownOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  /** A URL, an address or a record link as quiet text. */
  link<K extends KeysOf<T, string>, const I extends string = K>(
    key: K,
    o?: LinkOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  text<K extends KeysOf<T, string>, const I extends string = K>(
    key: K,
    o?: TextOptions & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  number<K extends KeysOf<T, number>, const I extends string = K>(
    key: K,
    o?: NumberOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  money<K extends KeysOf<T, number>, const I extends string = K>(
    key: K,
    o: MoneyOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  date<K extends KeysOf<T, string | number | Date>, const I extends string = K>(
    key: K,
    o?: DateOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  relativeTime<K extends KeysOf<T, string | number | Date>, const I extends string = K>(
    key: K,
    o?: RelativeTimeOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  /** Its `options` are values of the field, and what its filter holds in the type of the table's state. */
  status<K extends KeysOf<T, string>, const O extends ValueOf<T, K>, const I extends string = K>(
    key: K,
    o: StatusOptions<O, T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>, NoInfer<O>>
  delta<K extends KeysOf<T, number>, const I extends string = K>(
    key: K,
    o: DeltaOptions & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  meter<K extends KeysOf<T, number>, const I extends string = K>(
    key: K,
    o?: MeterOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  /** A share from 0 to 1 as a thin bar with its percent label. */
  progress<K extends KeysOf<T, number>, const I extends string = K>(
    key: K,
    o?: ProgressOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  boolean<K extends KeysOf<T, boolean>, const I extends string = K>(
    key: K,
    o?: BooleanOptions<T> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  spark<const I extends string>(id: I, o: SparkOptions<T>): KindColumn<T, NoInfer<I>>
  select<K extends KeysOf<T, string>, const O extends ValueOf<T, K>, const I extends string = K>(
    key: K,
    o: SelectOptions<T, O> & IdOf<I>,
  ): KindColumn<T, NoInfer<I>>
  /** The row actions: the "..." menu, the right-click menu, and the palette and chords on the reader's row. A reserved chord does not compile. */
  actions<const A extends readonly Action<T>[]>(
    actions: A & CheckedChords<A>,
    o?: { header?: string },
  ): KindColumn<T, never>
  /**
   * An own cell, for a value no kind fits: typed from `value`, it sorts, filters, reduces, groups,
   * exports and reads in the phone card like a kind. A seam: `lint --stats` records each use.
   */
  cell<
    const Id extends string,
    const F extends CellFilterName | undefined = undefined,
    P extends DateRangeLike | undefined = undefined,
    A extends Aggregate = never,
    V extends CellValueFor<F, P, A> = CellValueFor<F, P, A>,
  >(
    id: Id,
    o: CellOptions<T, V, F, P, A>,
  ): KindColumn<T, NoInfer<Id>>
  /**
   * Generated columns, one per item, ids `<prefix>.<key>`: spread them into the column list. A group
   * header row draws over neighbours that share `group`; `current` marks today's column. A matrix
   * that must show every one takes `variant: 'grid'` on `useDataTable`: the reading look drops
   * columns by `priority`.
   *
   * @example
   * ...c.run('day', days, {
   *   key: (d) => d.iso,
   *   group: (d) => d.month,
   *   header: (d) => ({ label: d.date, sub: d.weekday }),
   *   current: (d) => d.iso === today,
   *   column: (id, d) => c.cell(id, { value: (r) => r.days[d.iso], text, render, width: 4 }),
   * })
   */
  run<const P extends string, I, C extends KindColumn<T, `${P}.${string}`, string>>(
    prefix: P,
    items: readonly I[],
    o: RunOptions<T, P, I, C>,
  ): readonly C[]
  /**
   * The table's state schema, read off its column list: ids, kinds and a status column's options, so
   * `tableCodec` writes and reads only what the columns hold. Build the list at module scope and pass
   * the same list, or one that adds columns to it, to `useDataTable`: a codec over a column the list
   * lacks does not compile there, and an added column has no sort and no column filter.
   */
  codec<C extends readonly KindColumn<T, string, string>[]>(
    columns: C,
    o?: CodecOptions<ColumnKeysOf<C>>,
  ): TableSchema<ColumnKeysOf<C>>
}

/** The implementation's view of `Col<T>`: ids as plain strings; `col` hands it out as `Col<T>`. */
type ColImpl<T> = {
  entity(key: KeysOf<T, string>, o?: EntityOptions<T>): KindColumn<T>
  /** An entity whose leading icon is picked per row from a typed map, for records of mixed kinds in one list. */
  title<const K extends string>(key: KeysOf<T, string>, o: TitleOptions<T, K>): KindColumn<T>
  /** A face and a name, with an optional muted role. */
  person(key: KeysOf<T, string>, o?: PersonOptions<T>): KindColumn<T>
  /** Several people as overlapping faces. */
  people(key: KeysOf<T, readonly string[]>, o?: PeopleOptions<T>): KindColumn<T>
  /** Chips on one line, a `+N` for the ones that do not fit. */
  tags(key: KeysOf<T, readonly string[]>, o?: TagsOptions): KindColumn<T>
  /** A date as `26 days late` or `in 4 days`, toned by declared thresholds. */
  countdown(key: KeysOf<T, string | number | Date>, o?: CountdownOptions<T>): KindColumn<T>
  /** A URL, an address or a record link as quiet text. */
  link(key: KeysOf<T, string>, o?: LinkOptions<T>): KindColumn<T>
  text(key: KeysOf<T, string>, o?: TextOptions): KindColumn<T>
  number(key: KeysOf<T, number>, o?: NumberOptions<T>): KindColumn<T>
  money(key: KeysOf<T, number>, o: MoneyOptions<T>): KindColumn<T>
  date(key: KeysOf<T, string | number | Date>, o?: DateOptions<T>): KindColumn<T>
  relativeTime(key: KeysOf<T, string | number | Date>, o?: RelativeTimeOptions<T>): KindColumn<T>
  status<const O extends string>(key: KeysOf<T, string>, o: StatusOptions<O, T>): KindColumn<T>
  delta(key: KeysOf<T, number>, o: DeltaOptions): KindColumn<T>
  meter(key: KeysOf<T, number>, o?: MeterOptions<T>): KindColumn<T>
  /** A share from 0 to 1 as a thin bar with its percent label. */
  progress(key: KeysOf<T, number>, o?: ProgressOptions<T>): KindColumn<T>
  boolean(key: KeysOf<T, boolean>, o?: BooleanOptions<T>): KindColumn<T>
  spark(id: string, o: SparkOptions<T>): KindColumn<T>
  select(key: KeysOf<T, string>, o: SelectOptions<T>): KindColumn<T>
  /** The row actions: the "..." menu, the right-click menu, and the palette and chords on the reader's row. A reserved chord does not compile. */
  actions<const A extends readonly Action<T>[]>(
    actions: A & CheckedChords<A>,
    o?: { header?: string },
  ): KindColumn<T>
  /**
   * An own cell, for a value no kind fits: typed from `value`, it sorts, filters, reduces, groups,
   * exports and reads in the phone card like a kind. A seam: `lint --stats` records each use.
   */
  cell<
    const F extends CellFilterName | undefined = undefined,
    P extends DateRangeLike | undefined = undefined,
    A extends Aggregate = never,
    V extends CellValueFor<F, P, A> = CellValueFor<F, P, A>,
  >(
    id: string,
    o: CellOptions<T, V, F, P, A>,
  ): KindColumn<T>
  codec(columns: readonly KindColumn<T>[], o?: CodecOptions): TableSchema
  run<I>(
    prefix: string,
    items: readonly I[],
    o: RunOptions<T, string, I, KindColumn<T>>,
  ): readonly KindColumn<T>[]
}

// ---- Dev validation -----------------------------------------------------------------------

const COMMON = [
  'header',
  'id',
  'priority',
  'card',
  'sortable',
  'show',
  'headerIcon',
  'info',
] as const

/** Allowed and required option keys per kind; anything else throws in dev naming the column. */
const OPTION_KEYS: Readonly<
  Record<KindName, { allowed: readonly string[]; required: readonly string[] }>
> = {
  entity: {
    allowed: [
      ...COMMON,
      'href',
      'icon',
      'image',
      'imageShape',
      'ref',
      'sub',
      'stacked',
      'tag',
      'mono',
      'subMono',
      'subLines',
      'wrap',
      'filter',
      'width',
    ],
    required: [],
  },
  person: {
    allowed: [...COMMON, 'avatar', 'role', 'href', 'max', 'filter'],
    required: [],
  },
  tags: { allowed: [...COMMON, 'labels', 'tone', 'filter', 'icon'], required: [] },
  countdown: {
    allowed: [...COMMON, 'bad', 'warn', 'horizon', 'filter', 'picker', 'label'],
    required: [],
  },
  link: { allowed: [...COMMON, 'href', 'label', 'icon', 'filter'], required: [] },
  text: { allowed: [...COMMON, 'filter', 'labels', 'quiet'], required: [] },
  number: {
    allowed: [
      ...COMMON,
      'unit',
      'digits',
      'footer',
      'filter',
      'bounds',
      'duration',
      'trend',
      'of',
      'warnBelow',
      'badBelow',
      'age',
      'sub',
      'delta',
      'compact',
      'tint',
    ],
    required: [],
  },
  money: {
    allowed: [
      ...COMMON,
      'currency',
      'per',
      'digits',
      'footer',
      'filter',
      'bounds',
      'sub',
      'delta',
      'compact',
      'tone',
    ],
    required: ['currency'],
  },
  date: {
    allowed: [...COMMON, 'style', 'width', 'filter', 'picker', 'icon', 'mono'],
    required: [],
  },
  relativeTime: { allowed: [...COMMON, 'filter', 'picker', 'icon', 'mono'], required: [] },
  status: {
    allowed: [
      ...COMMON,
      'options',
      'labels',
      'definitions',
      'tone',
      'filter',
      'icon',
      'lamp',
      'board',
      'dot',
      'age',
      'tint',
      'sub',
    ],
    required: ['options'],
  },
  delta: {
    allowed: [...COMMON, 'polarity', 'unit', 'currency', 'digits', 'filter', 'bounds'],
    required: ['polarity'],
  },
  meter: {
    allowed: [
      ...COMMON,
      'width',
      'max',
      'format',
      'sentence',
      'filter',
      'target',
      'tone',
      'fraction',
      'parts',
      'segments',
      'caption',
      'verdict',
      'common',
    ],
    required: [],
  },
  progress: { allowed: [...COMMON, 'tone', 'footer', 'filter', 'digits'], required: [] },
  boolean: { allowed: [...COMMON, 'labels', 'filter', 'icon'], required: [] },
  spark: {
    allowed: [
      'header',
      'show',
      'headerIcon',
      'info',
      'priority',
      'card',
      'form',
      'points',
      'sentence',
      'compare',
      'threshold',
      'reference',
      'common',
      'value',
      'delta',
      'format',
      'cap',
      'width',
    ],
    required: ['points', 'sentence'],
  },
  select: {
    allowed: [...COMMON, 'label', 'options', 'commit', 'filter', 'labels', 'width'],
    required: ['label', 'options', 'commit'],
  },
  actions: { allowed: ['header'], required: [] },
  cell: {
    allowed: [
      'value',
      'text',
      'render',
      'sort',
      'filter',
      'bounds',
      'picker',
      'aggregate',
      'group',
      'header',
      'show',
      'headerIcon',
      'info',
      'card',
      'priority',
      'width',
      'align',
      'tint',
      'absent',
    ],
    required: ['value', 'text', 'render'],
  },
}

const CARD_SLOTS: readonly CardSlot[] = [
  'title',
  'subtitle',
  'badge',
  'value',
  'meta',
  'edit',
  'detail',
  'hidden',
]

/** Closed values a wrong literal can still reach at runtime (`as` casts, untyped callers). */
const OPTION_VALUES: Readonly<Record<string, readonly unknown[]>> = {
  priority: [1, 2, 3],
  card: CARD_SLOTS,
  sortable: [false],
  polarity: ['up-good', 'up-bad', 'neutral'],
  align: ['start', 'end', 'center'],
  style: ['short', 'long', 'month', 'weekday', 'day', 'time', 'dateTime'],
  form: ['line', 'area', 'bars', 'ticks', 'capsules'],
  footer: ['sum', 'mean', 'min', 'max', 'count'],
  imageShape: ['person', 'object'],
  duration: ['ms', 's'],
  lamp: [true, false],
  board: [true, false],
  dot: [true, false],
  wrap: [true, false],
  fraction: [true, false],
}

/** The footer spec of a numeric kind, or nothing when the column declares no `footer`. */
function footerOf<T>(
  fn: Aggregate | undefined,
  draw: FooterSpec['draw'],
): { spec?: Partial<KindSpec<T>> } {
  return fn === undefined ? {} : { spec: { footer: { fn, draw } } }
}

const FILTER_VALUES: Partial<Record<KindName, readonly string[]>> = {
  entity: ['text'],
  person: ['multi'],
  tags: ['multi'],
  countdown: ['range'],
  link: ['text'],
  text: ['text'],
  status: ['multi'],
  select: ['multi'],
  boolean: ['multi'],
  number: ['range'],
  money: ['range'],
  delta: ['range'],
  meter: ['range'],
  progress: ['range'],
  cell: ['text', 'multi', 'range'],
  date: ['range'],
  relativeTime: ['range'],
}

function fail(kind: KindName, id: string, message: string): never {
  throw new Error(`basalt-ui/table: c.${kind}('${id}') ${message}`)
}

function validate(kind: KindName, id: string, options: object | undefined): void {
  if (process.env.NODE_ENV === 'production') return
  const { allowed, required } = OPTION_KEYS[kind]
  const given = (options ?? {}) as Record<string, unknown>
  for (const key of Object.keys(given)) {
    if (!allowed.includes(key)) {
      fail(kind, id, `got unknown option "${key}"; it takes ${allowed.join(', ')}`)
    }
    const value = given[key]
    if (value === undefined) continue
    const closed = key === 'filter' ? FILTER_VALUES[kind] : OPTION_VALUES[key]
    if (closed !== undefined && !closed.includes(value)) {
      fail(
        kind,
        id,
        `got ${key}=${JSON.stringify(value)}; expected one of ${closed.map((v) => JSON.stringify(v)).join(', ')}`,
      )
    }
  }
  for (const key of required) {
    if (given[key] === undefined) fail(kind, id, `needs the option "${key}"`)
  }
  const width = given['width']
  const widthOk =
    width === undefined ||
    (width === 'content' && kind === 'entity') ||
    (typeof width === 'number' && Number.isFinite(width) && width > 0)
  if (!widthOk)
    fail(
      kind,
      id,
      `got width=${JSON.stringify(width)}; expected ${kind === 'entity' ? '"content" or ' : ''}a width in ch above 0`,
    )
  if (
    (kind === 'date' || kind === 'relativeTime' || kind === 'countdown') &&
    given['filter'] === 'range'
  ) {
    if (typeof given['picker'] !== 'function') {
      fail(
        kind,
        id,
        'has filter: "range" and needs the option "picker" (DateRangePicker from basalt-ui/ui/date-picker)',
      )
    }
  }
  if (given['of'] !== undefined) {
    if (given['footer'] !== undefined)
      fail(kind, id, 'has "of" and takes no "footer": a sum of shares is no total')
    if (given['duration'] !== undefined)
      fail(kind, id, 'has "of" and "duration": a fraction is a count of a count')
  } else if (given['warnBelow'] !== undefined || given['badBelow'] !== undefined) {
    fail(
      kind,
      id,
      'has "warnBelow" or "badBelow" and needs "of": the thresholds are shares of a whole',
    )
  }
  if (kind === 'cell') validateCell(id, given)
  if (kind === 'meter') {
    const forms = ['parts', 'segments'].filter((key) => given[key] !== undefined)
    if (forms.length > 1) fail(kind, id, 'has "parts" and "segments": a meter takes one form')
    const [form] = forms
    const scaleOnly = ['target', 'tone', 'fraction'].find((key) => given[key] !== undefined)
    if (form !== undefined && scaleOnly !== undefined)
      fail(kind, id, `has "${form}" and "${scaleOnly}": a "${form}" meter takes no "${scaleOnly}"`)
    const stripOnly = ['caption', 'verdict'].find((key) => given[key] !== undefined)
    if (form !== 'segments' && stripOnly !== undefined)
      fail(kind, id, `has "${stripOnly}" and needs "segments"`)
    if (form === 'segments' && given['filter'] === 'range' && typeof given['max'] !== 'number')
      fail(kind, id, 'has "segments" and filter: "range", which needs a numeric "max" (the states)')
  }
  if (kind === 'spark') {
    const bars = ['bars', 'ticks', 'capsules'].includes(given['form'] as string)
    const lineOnly = ['compare', 'threshold', 'reference'].find((key) => given[key] !== undefined)
    if (bars && lineOnly !== undefined)
      fail(kind, id, `has "${lineOnly}": only a line or an area takes it`)
  }
  const bounds = given['bounds']
  if (bounds !== undefined) {
    const ok =
      Array.isArray(bounds) &&
      bounds.length === 2 &&
      bounds.every((b) => typeof b === 'number' && Number.isFinite(b)) &&
      (bounds[0] as number) < (bounds[1] as number)
    if (!ok)
      fail(
        kind,
        id,
        `got bounds=${JSON.stringify(bounds)}; expected [lowest, highest] with lowest below highest`,
      )
  }
}

/** An own cell's width in `ch` when it names none, `KIND_DEFAULTS.cell`'s. */
const CELL_CH = 12
const CELL_SORTS: readonly string[] = ['basic', 'alphanumeric', 'datetime']
const AGGREGATES: readonly string[] = ['sum', 'mean', 'min', 'max', 'count']

/** The checks of `c.cell` a cast or an untyped caller can still reach. */
function validateCell(id: string, given: Record<string, unknown>): void {
  for (const key of ['value', 'text', 'render'] as const) {
    if (typeof given[key] !== 'function') fail('cell', id, `needs "${key}" as a function`)
  }
  const sort = given['sort']
  if (
    sort !== undefined &&
    sort !== false &&
    typeof sort !== 'function' &&
    !CELL_SORTS.includes(sort as string)
  )
    fail(
      'cell',
      id,
      `got sort=${JSON.stringify(sort)}; expected ${CELL_SORTS.join(', ')}, a comparator or false`,
    )
  if (
    given['filter'] !== 'range' &&
    (given['bounds'] !== undefined || given['picker'] !== undefined)
  )
    fail('cell', id, 'has "bounds" or "picker" and needs filter: "range"')
  if (given['bounds'] !== undefined && given['picker'] !== undefined)
    fail('cell', id, 'has "bounds" and "picker": a range is over numbers or over days, never both')
  if (given['picker'] !== undefined && typeof given['picker'] !== 'function')
    fail(
      'cell',
      id,
      'got a "picker" that is no component (DateRangePicker from basalt-ui/ui/date-picker)',
    )
  const aggregate = given['aggregate'] as { fn?: unknown; draw?: unknown } | undefined
  if (aggregate !== undefined) {
    if (!AGGREGATES.includes(aggregate.fn as string))
      fail(
        'cell',
        id,
        `got aggregate.fn=${JSON.stringify(aggregate.fn)}; expected one of ${AGGREGATES.join(', ')}`,
      )
    if (aggregate.draw !== undefined && typeof aggregate.draw !== 'function')
      fail('cell', id, 'got an aggregate.draw that is no function')
  }
}

/** The spec fields of a numeric range filter (`bounds` only with `filter: 'range'`). */
function rangeFilter<T>(o: RangeFilterOptions | undefined): Partial<KindSpec<T>> {
  if (o?.filter !== 'range') return {}
  return { filter: 'range', ...(o.bounds !== undefined && { bounds: o.bounds }) }
}

/** The spec fields of a date range filter: the operator and the picker its editor draws. */
function dateFilter<T>(o: DateFilterOptions | undefined): Partial<KindSpec<T>> {
  return o?.filter === 'range' ? { filter: 'range', picker: o.picker } : {}
}

/**
 * The sort of an own cell: a comparator over its values, so a value of any shape sorts. Default: a
 * number or a `Date` by value, anything else by its `text` in the locale's order with numeric
 * collation (`Item 2` before `Item 10`). The engine puts an absent value last before the comparator sees it.
 */
function cellSort<T, V>(
  sort: CellSortName | ((a: V, b: V) => number) | false | undefined,
  text: (value: V) => string,
): KindSpec<T>['sort'] {
  if (sort === false) return null
  if (typeof sort === 'function') return { compare: (a, b) => sort(a as V, b as V) }
  if (sort !== undefined) return { fn: sort }
  return {
    compare: (a, b, format) => {
      if (typeof a === 'number' && typeof b === 'number') return a - b
      if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime()
      return format.compare(text(a as V), text(b as V))
    },
  }
}

// ---- Building -----------------------------------------------------------------------------

/** `createdAt` and `created_at` read `Created at`. */
export function humanize(id: string): string {
  const words = id
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * A label's text at `locale`. Without a locale (a column being defined, often at import time, before
 * any catalogue is active) a lazy label is not called: the caller falls back to its own default and
 * `relabel` reads the label at the provider's locale at render.
 */
const wordAt = (label: LazyLabel | undefined, locale?: string): string | undefined =>
  typeof label === 'function' && locale === undefined ? undefined : readOptionalLabel(label, locale)

/** A header's label at `locale`, from its text or its `ColumnHeader`; see {@link wordAt}. */
const labelOf = (
  header: LazyLabel | ColumnHeader | undefined,
  locale?: string,
): string | undefined => wordAt(typeof header === 'object' ? header.label : header, locale)

/** Whether any of a column's header words is a function of the locale. */
const lazyHeader = (common: { header?: unknown; info?: unknown }): boolean => {
  const header = common.header
  if (typeof header === 'function' || typeof common.info === 'function') return true
  if (typeof header !== 'object' || header === null) return false
  const named = header as ColumnHeader
  return typeof named.label === 'function' || typeof named.sub === 'function'
}

/** The unit belongs in the header: `Amount (EUR)`. A header that already names it is kept. */
export function withUnit(header: string, unit: string | undefined): string {
  if (unit === undefined || unit === '' || header.includes(unit)) return header
  return `${header} (${unit})`
}

type Base<T> = {
  kind: KindName
  id: string
  header: string
  /** The header text at a locale, where it differs from the declared label read there (a unit suffix). */
  headerAt?: (locale: string) => string
  /** More of the spec to read in the provider's language (a boolean's words). */
  relabel?: (locale: string, words: KindWords) => Partial<KindSpec<T>>
  value: (row: T) => unknown
  common?: CommonOptions | undefined
  draw: ((value: unknown, row: T, env: CellEnv) => ReactNode) | null
  /** What the cell shows of a present value, for search; the stored value is searched beside it. */
  text?: (value: unknown, row: T, format: Format, now: number, zone?: string) => string
  /** Renders even when the value is absent (`spark`). */
  always?: boolean
  /** Which value draws the dash; default `isAbsent`. */
  absent?: (value: unknown) => boolean
  extra?: Partial<KindSpec<T>>
}

/**
 * Room beside a header's text in `ch`: one state mark (the sort arrow or the filter mark) and its gap.
 * With the icon's room that is the 5 ch a header kept before it lost its standing controls, so floors
 * and tiers hold; a column both sorted and filtered may trim its label (its `title` shows it whole).
 */
const HEADER_CHROME_CH = 2
/** A header asks for floor room up to this many `ch`; a longer one truncates (its title shows it whole). */
const HEADER_MAX_CH = 24
/** A header icon's room in `ch`: 16 px and its 6 px gap. Counted whether or not the table draws icons (`headerIcons` is read at draw time), so a floor never depends on the table. */
const HEADER_ICON_CH = 3
/** A header's info mark: 24 px and its gap, in `ch`. */
const HEADER_INFO_CH = 3
/** The age slot after a cell's first value: 60 px and its gap, in `ch`. */
const AGE_CH = 8
/** A trend arrow after a figure: 14 px and its gap, in `ch`. */
const TREND_CH = 3
/** A select's padding and chevron around its value, in `ch`. */
const SELECT_CHROME_CH = 5
/** The widest a select sizes itself to its options, in `ch`; `width` goes past it. */
const SELECT_MAX_CH = 32
/** The width of a `dateTime` column that names none, in `ch`. */
const DATE_TIME_CH = 20

/** A status icon is wider than the dot it replaces by this many `ch`. */
const STATUS_ICON_EXTRA_CH = 1

/** A `text` column whose widest loaded value is at most this many `ch` sizes to it; a longer one stays flexible. */
const SHORT_TEXT_MAX_CH = 24

/** The dot and its gap beside a status word, in `ch` (8 px dot, 6 px gap, at 8 px a `ch`). */
const STATUS_DOT_CH = 2

/** A column's floor counts its own header, unit suffix included, so a roomy row shows it whole. */
function floorOf(width: Width, header: string, chrome: number = HEADER_CHROME_CH): Width {
  if (width === 'icon') return width
  const want = Math.min(HEADER_MAX_CH + chrome - HEADER_CHROME_CH, header.length + chrome)
  return want > width.ch ? { ...width, ch: want } : width
}

function build<T>(b: Base<T>): KindColumn<T> {
  const defaults = KIND_DEFAULTS[b.kind]
  const common = b.common ?? {}
  // A two-line header asks for the room of its longer line.
  const named = typeof common.header === 'object' ? common.header : undefined
  // A lazy sub line or info keeps its place (its room and its mark) with an empty word until `relabel`.
  const sub = wordAt(named?.sub) ?? (named?.sub === undefined ? undefined : '')
  const info = wordAt(common.info) ?? (common.info === undefined ? undefined : '')
  const floorText = sub !== undefined && sub.length > b.header.length ? sub : b.header
  const icon =
    common.headerIcon === false ? undefined : (common.headerIcon ?? KIND_ICONS[b.kind] ?? undefined)
  const sort =
    common.sortable === false || defaults.sort === null || defaults.sort === 'declared'
      ? null
      : defaults.sort === 'options'
        ? { compare: byOption(b.extra?.options ?? []) }
        : { fn: defaults.sort }
  const draw = b.draw
  const render =
    draw === null
      ? null
      : b.always === true
        ? (row: T, env: CellEnv) => draw(undefined, row, env)
        : (row: T, env: CellEnv) => {
            const value = b.value(row)
            return (b.absent ?? isAbsent)(value) ? <Absent /> : draw(value, row, env)
          }
  const spec: KindSpec<T> = {
    id: b.id,
    kind: b.kind,
    header: b.header,
    ...(sub !== undefined && { headerSub: sub }),
    ...(named?.tone !== undefined && { headerTone: named.tone }),
    ...(icon !== undefined && { headerIcon: icon }),
    ...(info !== undefined && { info }),
    ...(common.show === false && { hidden: true as const }),
    ...(b.kind !== 'spark' && b.kind !== 'actions' && { search: searchOf(b) }),
    value: b.value,
    align: defaults.align,
    numerals: defaults.numerals,
    wrap: defaults.wrap,
    width: floorOf(defaults.width, floorText),
    sort,
    filter: null,
    card: common.card === undefined ? defaults.card : [common.card, ...defaults.card],
    ...(common.card !== undefined && { cardFirst: true }),
    priority: common.priority ?? defaults.priority,
    pin: b.kind === 'actions' ? 'end' : null,
    render,
    ...b.extra,
  }
  // A header keeps room for its icon and its state marks, so neither ever cuts its label.
  const chrome =
    HEADER_CHROME_CH +
    (spec.headerIcon === undefined ? 0 : HEADER_ICON_CH) +
    (hasInfo(spec) ? HEADER_INFO_CH : 0)
  if (chrome !== HEADER_CHROME_CH) spec.width = floorOf(spec.width, floorText, chrome)
  // A lazy header word is read again at the provider's locale by `useDataTable`; the floor above is
  // sized from the id's words and an empty sub or info (a longer label truncates, its title whole).
  if (lazyHeader(common) || b.relabel !== undefined) {
    const headerAt = b.headerAt ?? ((locale: string) => labelOf(common.header, locale) ?? b.header)
    const relabel = b.relabel
    spec.relabel = (locale, words) => ({
      header: headerAt(locale),
      ...(named?.sub !== undefined && { headerSub: readLabel(named.sub, locale) }),
      ...(common.info !== undefined && { info: readLabel(common.info, locale) }),
      ...relabel?.(locale, words),
    })
  }
  const column: BuiltColumn<T> = { __brand: 'KindColumn', id: b.id, [KIND_SPEC]: spec }
  return column
}

/** A figure in the compact notation (`12.4K`), one fraction digit unless the column names its own. */
function compactFigure(format: Format, value: number, digits: number | undefined): string {
  return format
    .number(value, { notation: 'compact', maximumFractionDigits: digits ?? 1 })
    .replaceAll('-', TRUE_MINUS)
}

/** The search text of a row: what the cell shows, then the stored value, one per line. */
function searchOf<T>(
  b: Pick<Base<T>, 'value' | 'text' | 'absent'>,
): (row: T, format: Format, now: number, zone?: string) => string {
  return (row, format, now, zone) => {
    const value = b.value(row)
    if ((b.absent ?? isAbsent)(value)) return ''
    // An invalid Date draws the dash in its cell; its stored text is empty here, never a throw.
    const raw =
      value instanceof Date
        ? Number.isNaN(value.getTime())
          ? ''
          : value.toISOString()
        : String(value)
    const shown = b.text?.(value, row, format, now, zone)
    return shown === undefined || shown === '' ? raw : `${shown}\n${raw}`
  }
}

/** A date value as its cell writes it, and its ISO day, so `2026-11-03` finds a timestamp too. */
function dateText(value: unknown, format: Format, style: DateColumnStyle): string {
  const label = dateLabel(value, format, style)
  return label === null ? '' : `${label.text}\n${label.iso.slice(0, 10)}`
}

/** A share as a percent, rounded past float noise so a range end of `70` matches `0.7`. */
const toPercent = (share: number): number => Math.round(share * 1e8) / 1e6

/** A meter's readout as a fraction of its scale: `455/472`. */
const meterFraction = (format: Format, value: number, of: number): string =>
  `${format.number(value)}/${format.number(of)}`

/** A maybe-null string as the optional string a cell prop takes. */
const hold = (value: string | null | undefined): string | undefined => value ?? undefined

/** Two list cells by their entries read as one line, so the first name decides. */
function compareLists(a: unknown, b: unknown, format: Format): number {
  return format.compare(listLine(a), listLine(b))
}

const listLine = (v: unknown): string => (Array.isArray(v) ? v.join(', ') : String(v ?? ''))

function byOption(options: readonly string[]): (a: unknown, b: unknown) => number {
  const rank = (v: unknown) => {
    const index = options.indexOf(String(v))
    return index === -1 ? options.length : index
  }
  return (a, b) => rank(a) - rank(b)
}

const read =
  <T,>(key: string) =>
  (row: T): unknown =>
    (row as Record<string, unknown>)[key]

function keyed<T>(
  kind: KindName,
  key: string,
  o: CommonOptions | undefined,
  draw: Base<T>['draw'],
  extra?: {
    header?: (base: string) => string
    spec?: Partial<KindSpec<T>>
    text?: Base<T>['text']
    relabel?: Base<T>['relabel']
  },
): KindColumn<T> {
  const id = o?.id ?? key
  validate(kind, id, o)
  const headerAt = (locale?: string): string => {
    const base = labelOf(o?.header, locale) ?? humanize(id)
    return extra?.header?.(base) ?? base
  }
  return build<T>({
    kind,
    id,
    header: headerAt(),
    headerAt,
    value: read<T>(key),
    common: o,
    draw,
    ...(extra?.text !== undefined && { text: extra.text }),
    ...(extra?.relabel !== undefined && { relabel: extra.relabel }),
    ...(extra?.spec === undefined ? {} : { extra: extra.spec }),
  })
}

/**
 * The column factory, typed by the row. Call it at module scope; it carries `T` and nothing else. The column
 * plan is silent in a production build, so know its three rules: more than two priority 1 columns demote to 2
 * by declaration order, the identity column first. The identity column is the first `entity` column, else the
 * first that is not `actions`; it always draws, so `show: false` on it does nothing, and a hidden column
 * declared before the one you meant takes the identity slot. A visible width sum above 1800 px stays reduced,
 * so priority 3 never shows; and above 800 px of priority 1 and 2 the trailing priority 2 columns demote to 3.
 * Dev builds warn, and the toolbar's Display list says from which width a priority 3 column draws (or that it
 * never does); `basalt-ui shot detect` names a column hidden at 1800 px or missing from every phone card
 * (`craft-6/hidden-column`). The folding is the reading look's: a fixed matrix that must draw every column
 * takes `variant: 'grid'` on `useDataTable`, which scrolls sideways beside a pinned identity column
 * (`columnMenu: false` drops the header menu).
 *
 * @useWhen declaring the columns of a v3 data table: each column is a kind (`entity`, `money`, `status`, ...)
 * @neverWhen the table is static with no sort, filter, page or selection (use `ui/table`), or a cell needs free markup (`cell` is the recorded seam for a value no kind fits)
 * @instead Table, CellStack
 *
 * @example
 * const c = col<Booking>()
 * const columns = [c.entity('payee', { header: 'Payee' }), c.money('amount', { currency: 'EUR' })]
 */
export function col<T>(): Col<T> {
  const columns: ColImpl<T> = {
    entity: (key, o) => {
      // one record's cell; `own` keeps the facts a group heading drops
      const draw = (v: string, row: T, own: boolean): ReactNode => (
        <EntityCell
          value={v}
          href={o?.href?.(row)}
          icon={o?.icon?.(row)}
          image={
            o?.image === undefined
              ? undefined
              : { src: hold(o.image(row)), shape: o.imageShape ?? 'object' }
          }
          id={hold(o?.ref?.(row))}
          sub={o?.sub?.(row) ?? undefined}
          tag={own ? (o?.tag?.(row) ?? undefined) : undefined}
          stacked={own && o?.stacked === true}
          mono={o?.mono === true}
          subMono={o?.subMono === true}
          subLines={o?.subLines}
          wrap={o?.wrap}
        />
      )
      return keyed<T>('entity', key, o, (v, row) => draw(String(v), row, true), {
        text: (_v, row) => o?.sub?.(row) ?? '',
        spec: {
          heading: (row: T) => draw(String(read<T>(key)(row)), row, false),
          ...(o?.href !== undefined && { address: o.href }),
          filter: o?.filter === 'text' ? 'contains' : null,
          ...(o?.sub !== undefined && { sub: true }),
          ...(typeof o?.width === 'number' && {
            width: floorOf({ ch: o.width, flex: true }, labelOf(o.header) ?? humanize(o.id ?? key)),
          }),
          ...((o?.width === 'content' || o?.width === undefined) && {
            content: {
              ...(o?.width === undefined && { gridOnly: true as const }),
              measure: (row: T) =>
                Math.max(
                  String(read<T>(key)(row) ?? '').length +
                    (o?.icon === undefined && o?.image === undefined
                      ? 0
                      : o.stacked === true
                        ? 5
                        : 3) +
                    ((o?.ref?.(row)?.length ?? -1) + 1) +
                    // a chip: its words and its padding
                    ((o?.tag?.(row)?.label.length ?? -3) + 3),
                  o?.sub?.(row)?.length ?? 0,
                ),
            },
          }),
        },
      })
    },
    title: <const K extends string>(key: KeysOf<T, string>, o: TitleOptions<T, K>) => {
      const { type, icons, ...entity } = o
      return columns.entity(key, { ...entity, icon: (row: T) => icons[type(row)] })
    },
    person: (key, o) =>
      keyed<T>(
        'person',
        key,
        o,
        (v, row) => (
          <PersonCell
            name={String(v)}
            src={hold(o?.avatar?.(row))}
            role={hold(o?.role?.(row))}
            href={o?.href?.(row)}
          />
        ),
        {
          text: (_v, row) => o?.role?.(row) ?? '',
          spec: {
            // the shown text above is the role; the cell's value is the name
            copy: (row: T) => String(read<T>(key)(row)),
            ...(o?.href !== undefined && { address: o.href }),
            ...(o?.role !== undefined && {
              width: floorOf({ ch: 28, flex: false }, humanize(o?.id ?? key)),
            }),
            filter: o?.filter === 'multi' ? 'anyOf' : null,
          },
        },
      ),
    people: (key, o) => {
      const headerAt = (locale: string): string =>
        labelOf(o?.header, locale) ?? humanize(o?.id ?? key)
      return keyed<T>(
        'person',
        key,
        o,
        (v, row, env) => (
          <PeopleCell
            label={headerAt(env.format.locale)}
            max={o?.max ?? 4}
            people={(v as readonly string[]).map((name) => {
              const src = o?.avatar?.(name, row)
              return src === null || src === undefined ? { name } : { name, src }
            })}
          />
        ),
        {
          spec: {
            copy: (row: T) => (read<T>(key)(row) as readonly string[]).join(', '),
            sort: { compare: compareLists },
            filter: o?.filter === 'multi' ? 'anyOf' : null,
          },
        },
      )
    },
    tags: (key, o) =>
      keyed<T>(
        'tags',
        key,
        o,
        (v) => (
          <TagsCell
            tags={v as readonly string[]}
            labels={o?.labels}
            tone={o?.tone}
            icon={o?.icon}
          />
        ),
        {
          text: (v) => (v as readonly string[]).map((tag) => o?.labels?.[tag] ?? tag).join('\n'),
          spec: {
            copy: (row: T) =>
              (read<T>(key)(row) as readonly string[])
                .map((tag) => o?.labels?.[tag] ?? tag)
                .join(', '),
            sort: { compare: compareLists },
            ...(o?.labels !== undefined && { labels: o.labels }),
            ...(o?.tone !== undefined && { tone: o.tone }),
            filter: o?.filter === 'multi' ? 'anyOf' : null,
          },
        },
      ),
    countdown: (key, o) => {
      const label = o?.label
      const limits = { bad: o?.bad ?? -1, warn: o?.warn, horizon: o?.horizon ?? 60 }
      return keyed<T>(
        'countdown',
        key,
        o,
        (v, row, env) => (
          <CountdownCell
            value={v}
            format={env.format}
            now={env.now}
            zone={env.zone}
            limits={limits}
            words={label === undefined ? undefined : (days) => label(days, row)}
          />
        ),
        {
          // the column's own words lead (the shown text), the date they stand for is searched beside them
          text: (v, row, format, now, zone) => {
            const days = label === undefined ? null : countdownDays(v, now, zone)
            const own = days === null ? undefined : label?.(days, row)
            const date = dateText(v, format, 'short')
            return own === undefined || own === null ? date : `${own}\n${date}`
          },
          spec: {
            ...dateFilter<T>(o),
            // a day group's heading is one day, never one row's own words
            ...(label !== undefined && {
              headingText: (row: T, format: Format) =>
                dateText(read<T>(key)(row), format, 'short').split('\n')[0] ?? '',
              heading: (row: T, env: CellEnv) => (
                <CountdownCell
                  value={read<T>(key)(row)}
                  format={env.format}
                  now={env.now}
                  zone={env.zone}
                  limits={limits}
                />
              ),
            }),
          },
        },
      )
    },
    link: (key, o) =>
      keyed<T>(
        'link',
        key,
        o,
        (v, row) => (
          <LinkCell
            text={String(v)}
            label={hold(o?.label?.(row))}
            href={o?.href?.(row)}
            icon={o?.icon?.(row)}
          />
        ),
        {
          text: (_v, row) => o?.label?.(row) ?? '',
          spec: {
            ...(o?.href !== undefined && { address: o.href }),
            filter: o?.filter === 'text' ? 'contains' : null,
            // sized to its widest loaded URL: a link cut short is a link that cannot be read
            content: {
              measure: (row: T) =>
                (o?.label?.(row) ?? linkLabel(String(read<T>(key)(row) ?? ''))).length +
                (o?.icon === undefined ? 0 : 2),
            },
          },
        },
      ),
    text: (key, o) =>
      keyed<T>(
        'text',
        key,
        o,
        (v) =>
          o?.quiet === true ? (
            <QuietText text={o?.labels?.[String(v)] ?? String(v)} />
          ) : (
            (o?.labels?.[String(v)] ?? String(v))
          ),
        {
          text: (v) => o?.labels?.[String(v)] ?? '',
          spec: {
            // every line of it, where the shown text above is the first
            copy: (row: T) => {
              const value = String(read<T>(key)(row))
              return o?.labels?.[value] ?? value
            },
            // a preview wants the room the other columns leave
            ...(o?.quiet === true && { wrap: false, width: { ch: 32, flex: true } }),
            filter: o?.filter === 'text' ? 'contains' : null,
            content: {
              measure: (row: T) => {
                const value = read<T>(key)(row)
                return isAbsent(value) ? 1 : (o?.labels?.[String(value)] ?? String(value)).length
              },
              short: {
                // the header's own floor, with room for its icon and state marks as floorOf gives it
                minCh:
                  Math.min(
                    HEADER_MAX_CH,
                    (labelOf(o?.header) ?? humanize(o?.id ?? key)).length + HEADER_CHROME_CH,
                  ) + (o?.headerIcon === false ? 0 : HEADER_ICON_CH),
                maxCh: SHORT_TEXT_MAX_CH,
              },
            },
          },
        },
      ),
    number: (key, o) => {
      const scale = o?.duration === 's' ? 1000 : 1
      const write = (format: Format, v: number): string =>
        o?.duration !== undefined
          ? durationText(format, v * scale)
          : o?.compact === true
            ? compactFigure(format, v, o.digits)
            : formatNumber(format, v, o?.digits)
      // A duration names its unit in the figure; every other unit rides the header.
      const unit = o?.duration === undefined ? o?.unit : undefined
      const whole = o?.of
      const part = read<T>(key)
      const wholeOf = (row: T): number | null => {
        const value = whole?.(row)
        return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
      }
      const shareOf = (row: T): number | null => {
        const value = part(row)
        const of = wholeOf(row)
        return typeof value === 'number' && of !== null ? value / of : null
      }
      const toneOf = (share: number): Tone =>
        o?.badBelow !== undefined && share < o.badBelow
          ? 'bad'
          : o?.warnBelow !== undefined && share < o.warnBelow
            ? 'warn'
            : 'neutral'
      const fractionText = (format: Format, v: number, of: number): string =>
        `${formatNumber(format, v, o?.digits)}/${formatNumber(format, of, o?.digits)}`
      const header = withUnit(labelOf(o?.header) ?? humanize(o?.id ?? key), o?.unit)
      const slotted = o?.trend !== undefined || o?.age !== undefined
      // the figure's own room (a fraction is `455/472`), then a slot each for the arrow and the age
      const ch =
        (whole === undefined ? 10 : 7) +
        (o?.trend === undefined ? 0 : TREND_CH) +
        (o?.age === undefined ? 0 : AGE_CH)
      /** The slots after the figure; a value of `null` keeps them empty. */
      const slots = (row: T, env: CellEnv, value: number | null) => ({
        trend:
          o?.trend === undefined
            ? undefined
            : {
                value,
                spec: {
                  before: o.trend.before(row),
                  better: o.trend.better,
                  flat: o.trend.flat ?? 0.1,
                  against: o.trend.against,
                  write: (n: number) => write(env.format, n),
                },
              },
        age:
          o?.age === undefined
            ? undefined
            : { at: value === null ? null : o.age.at(row), label: o.age.label },
      })
      const figure = (v: unknown, row: T, env: CellEnv): ReactNode => {
        const of = wholeOf(row)
        const present =
          typeof v === 'number' && Number.isFinite(v) && (whole === undefined || of !== null)
        if (!present) {
          // A figure with trailing slots keeps them when absent, so its dash sits under the figures.
          if (!slotted) return isAbsent(v) || typeof v === 'number' ? <Absent /> : String(v)
          return (
            <FigureCell
              text={<Absent />}
              {...slots(row, env, null)}
              format={env.format}
              now={env.now}
            />
          )
        }
        const { trend, age } = slots(row, env, v)
        if (whole !== undefined && of !== null) {
          return (
            <FigureCell
              text={fractionText(env.format, v, of)}
              fraction={{ part: v, whole: of }}
              tone={toneOf(v / of)}
              trend={trend}
              age={age}
              format={env.format}
              now={env.now}
            />
          )
        }
        const text = write(env.format, v)
        if (!slotted) return <WithUnit unit={unit}>{text}</WithUnit>
        return (
          <FigureCell
            text={text}
            unit={unit}
            trend={trend}
            age={age}
            format={env.format}
            now={env.now}
          />
        )
      }
      const draw = (v: unknown, row: T, env: CellEnv): ReactNode => (
        <SubLine sub={o?.sub?.(row)} delta={o?.delta?.(row)}>
          {figure(v, row, env)}
        </SubLine>
      )
      return keyed<T>('number', key, o, draw, {
        header: (h) => withUnit(h, o?.unit),
        text: (v, row, format) => {
          if (typeof v !== 'number') return ''
          const of = wholeOf(row)
          return whole === undefined
            ? write(format, v)
            : of === null
              ? ''
              : fractionText(format, v, of)
        },
        spec: {
          ...(unit !== undefined && whole === undefined && { unit }),
          ...(slotted && {
            render: (row: T, env: CellEnv) => draw(part(row), row, env),
            trail: o?.trend === undefined ? 'age' : o?.age === undefined ? 'trend' : 'both',
          }),
          ...(whole !== undefined && { value: shareOf }),
          ...((slotted || whole !== undefined) && { width: floorOf({ ch, flex: false }, header) }),
          // a part without its whole draws the dash, which takes no ground
          ...(o?.tint !== undefined && {
            tint: tintOf<T>(
              (row) => (whole !== undefined && wholeOf(row) === null ? null : part(row)),
              o.tint as Tint<T>,
            ),
          }),
          drawTotal: (v, env) => write(env.format, v),
          ...footerOf<T>(o?.footer, (v, env) => write(env.format, v)).spec,
          ...rangeFilter<T>(o),
        },
      })
    },
    money: (key, o) => {
      const write = (format: Format, v: number): string =>
        o.compact === true
          ? compactFigure(format, v, o.digits)
          : formatMoney(format, v, o.currency, o.digits)
      const unit = o.per ? `${o.currency}/${o.per}` : o.currency
      const figure = (v: number, row: T, format: Format): ReactNode => {
        const drawn = <WithUnit unit={unit}>{write(format, v)}</WithUnit>
        const tone = o.tone?.(v, row)
        return tone === undefined ? (
          drawn
        ) : (
          <span data-tone={tone} className={TONE_INK[tone]}>
            {drawn}
          </span>
        )
      }
      return keyed<T>(
        'money',
        key,
        o,
        (v, row, env) => (
          <SubLine sub={o.sub?.(row)} delta={o.delta?.(row)}>
            {typeof v === 'number' ? figure(v, row, env.format) : String(v)}
          </SubLine>
        ),
        {
          header: (h) => withUnit(h, unit),
          text: (v, _row, format) => (typeof v === 'number' ? write(format, v) : ''),
          spec: {
            unit,
            currency: o.currency,
            drawTotal: (v, env) => write(env.format, v),
            ...footerOf<T>(o?.footer, (v, env) => write(env.format, v)).spec,
            ...rangeFilter<T>(o),
          },
        },
      )
    },
    date: (key, o) => {
      // A day and its time is longer than the kind's 12 ch.
      const ch = o?.width ?? (o?.style === 'dateTime' ? DATE_TIME_CH : undefined)
      return keyed<T>(
        'date',
        key,
        o,
        (v, row, env) => (
          <WithIcon icon={o?.icon?.(row)}>
            <DateCell
              value={v}
              format={env.format}
              style={o?.style ?? 'short'}
              mono={o?.mono === true}
            />
          </WithIcon>
        ),
        {
          text: (v, _row, format) => dateText(v, format, o?.style ?? 'short'),
          spec: {
            ...dateFilter<T>(o),
            ...(ch !== undefined && {
              width: floorOf({ ch, flex: false }, labelOf(o?.header) ?? humanize(o?.id ?? key)),
            }),
          },
        },
      )
    },
    relativeTime: (key, o) =>
      keyed<T>(
        'relativeTime',
        key,
        o,
        (v, row, env) => (
          <WithIcon icon={o?.icon?.(row)}>
            <RelativeTimeCell value={v} format={env.format} now={env.now} mono={o?.mono === true} />
          </WithIcon>
        ),
        {
          // what the cell shows (`3 days ago`, at the table's clock) and the date it stands for
          text: (v, _row, format, now) => {
            const instant = toInstant(v)
            const relative = instant === null ? '' : format.relative(instant, now)
            return `${relative}\n${dateText(v, format, 'long')}`
          },
          spec: dateFilter<T>(o),
        },
      ),
    status: <const O extends string>(key: KeysOf<T, string>, o: StatusOptions<O, T>) => {
      // The word alone: no dot in the cell, the card or the filter list, and no mark on the card.
      const plain = o?.dot === false && o.lamp !== true
      return keyed<T>(
        'status',
        key,
        o,
        // A cell holds the stored value, which the column's `options` name as a closed list.
        (v, row, env) => {
          const word = o.labels?.[String(v) as O] ?? String(v)
          const tone = o.tone?.(String(v) as O) ?? 'neutral'
          const age = o.age === undefined ? undefined : { at: o.age.at(row), label: o.age.label }
          const state =
            o.lamp === true ? (
              <LampCell value={word} tone={tone} age={age} format={env.format} now={env.now} />
            ) : (
              <StatusCell value={word} tone={tone} icon={o.icon?.(row)} dot={!plain} />
            )
          const cell =
            o.lamp === true || age === undefined ? (
              state
            ) : (
              <WithAge age={age} format={env.format} now={env.now}>
                {state}
              </WithAge>
            )
          return <SubLine sub={o.sub?.(row)}>{cell}</SubLine>
        },
        {
          text: (v) => o.labels?.[String(v) as O] ?? '',
          spec: {
            heading: (row: T) => {
              const v = String(read<T>(key)(row))
              const word = o.labels?.[v as O] ?? v
              const tone = o.tone?.(v as O) ?? 'neutral'
              return <StatusCell value={word} tone={tone} icon={o.icon?.(row)} dot={!plain} />
            },
            // The options are a closed list, so the widest word is known before a row loads.
            width: floorOf(
              {
                // a lamp is its dot alone; an age takes its own slot after the state
                ch:
                  (o?.lamp === true
                    ? STATUS_DOT_CH
                    : Math.max(
                        0,
                        ...(o?.options ?? []).map(
                          (option) =>
                            (o?.labels?.[option] ?? option).length +
                            (plain ? 0 : STATUS_DOT_CH) +
                            (o?.icon === undefined ? 0 : STATUS_ICON_EXTRA_CH),
                        ),
                      )) + (o?.age === undefined ? 0 : AGE_CH),
                flex: false,
              },
              labelOf(o?.header) ?? humanize(o?.id ?? key),
            ),
            options: o?.options ?? [],
            ...(o?.board === true && { board: true }),
            ...(o?.labels !== undefined && { labels: o.labels }),
            ...(o?.definitions !== undefined && { definitions: o.definitions }),
            ...(plain && { plain }),
            // A tone draws as the filter list's dot, so a column of words hands it none.
            ...(!plain && o?.tone !== undefined && { tone: o.tone as (value: string) => Tone }),
            ...(o?.tint !== undefined && { tint: tintOf<T>(read<T>(key), o.tint as Tint<T>) }),
            filter: o?.filter === 'multi' ? 'anyOf' : null,
          },
        },
      )
    },
    delta: (key, o) =>
      keyed<T>(
        'delta',
        key,
        o,
        (v, _row, env) =>
          typeof v === 'number' ? (
            <DeltaCell
              value={v}
              polarity={o.polarity}
              format={env.format}
              unit={o.unit}
              currency={o.currency}
              digits={o.digits}
            />
          ) : (
            String(v)
          ),
        {
          text: (v, _row, format) =>
            // a zero change draws the dash, so it has no shown text
            typeof v === 'number' && !deltaFlat(v, o.digits, o.currency)
              ? deltaLabel(format, v, o.unit, o.currency, o.digits)
              : '',
          spec: {
            copy: (row: T, format: Format) => {
              const v = read<T>(key)(row)
              return typeof v === 'number' && !deltaFlat(v, o.digits, o.currency)
                ? deltaLabel(format, v, o.unit, o.currency, o.digits)
                : ''
            },
            ...rangeFilter<T>(o),
          },
        },
      ),
    meter: (key, o) => {
      const id = o?.id ?? key
      const label = labelOf(o?.header) ?? humanize(id)
      const max = o?.max
      const perRow = typeof max === 'function'
      const maxOf = (row: T): number | null => {
        const value = typeof max === 'function' ? max(row) : (max ?? 1)
        return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
      }
      const raw = read<T>(key)
      const shareOf = (row: T): number | null => {
        const value = raw(row)
        const of = maxOf(row)
        return typeof value === 'number' && of !== null ? value / of : null
      }
      const strip = o?.parts !== undefined || o?.segments !== undefined
      return keyed<T>(
        'meter',
        key,
        o,
        (v, row, env) => {
          if (typeof v !== 'number') return String(v)
          const name = labelOf(o?.header, env.format.locale) ?? label
          if (o?.segments !== undefined) {
            const segments = o.segments(row)
            const caption = o.caption?.(row) ?? meterFraction(env.format, v, segments.length)
            const verdict = o.verdict?.(row)
            // The verdict is drawn hidden from assistive tech, so the name says it.
            const said = verdict ? `${verdict}, ${caption}` : caption
            return (
              <Meter
                sentence={o.sentence?.(row) ?? `${name}: ${said}`}
                segments={segments}
                caption={caption}
                {...(verdict !== undefined && { verdict })}
                {...(o.common !== undefined && { common: o.common })}
              />
            )
          }
          if (o?.parts !== undefined) {
            return (
              <PartsCell
                label={name}
                total={v}
                max={maxOf(row) ?? v}
                format={o.format ?? env.format.number}
                sentence={o.sentence?.(row)}
                common={o.common}
                fixed={perRow || max === undefined}
                parts={o.parts.map((part) => {
                  const value = part.value(row)
                  return {
                    label: part.label,
                    tone: typeof part.tone === 'function' ? part.tone(row) : part.tone,
                    value: typeof value === 'number' && Number.isFinite(value) ? value : 0,
                  }
                })}
              />
            )
          }
          const of = maxOf(row)
          if (of === null) return <Absent />
          const target = o?.target?.(row)
          const write =
            o?.fraction === true
              ? (n: number) => meterFraction(env.format, n, of)
              : (o?.format ?? env.format.number)
          return (
            <MeterCell
              label={name}
              value={v}
              max={of}
              tone={o?.tone?.(v, row)}
              target={typeof target === 'number' && Number.isFinite(target) ? target : undefined}
              sentence={o?.sentence?.(row)}
              write={write}
              // per column, so a row without a target keeps the track's end where the others have it
              fixed={perRow || o?.fraction === true || o?.target !== undefined}
            />
          )
        },
        {
          ...(o?.fraction === true && {
            text: (v: unknown, row: T, format: Format) => {
              const of = maxOf(row)
              return typeof v === 'number' && of !== null ? meterFraction(format, v, of) : ''
            },
          }),
          spec: {
            // the readout the cell draws: the caption of segments, the total of parts, else the figure
            copy: (row: T, format: Format) => {
              const v = raw(row)
              if (typeof v !== 'number') return String(v)
              if (o?.segments !== undefined) {
                return o.caption?.(row) ?? meterFraction(format, v, o.segments(row).length)
              }
              const write = o?.format ?? format.number
              if (o?.parts !== undefined) return write(v)
              const of = maxOf(row)
              if (of === null) return ''
              return o?.fraction === true ? meterFraction(format, v, of) : write(v)
            },
            ...(perRow && { value: shareOf }),
            // a track keeps room beside a readout of one figure (a total) or of two (a fraction)
            ...((strip || o?.fraction === true || o?.target !== undefined) && {
              width: floorOf({ ch: o?.parts === undefined ? 13 : 14, flex: false }, label),
            }),
            ...(o?.width !== undefined && { width: floorOf({ ch: o.width, flex: false }, label) }),
            ...(o?.filter === 'range' &&
              rangeFilter<T>({
                filter: 'range',
                bounds: [0, perRow ? 1 : typeof max === 'number' ? max : 1],
              })),
          },
        },
      )
    },
    progress: (key, o) => {
      const part = read<T>(key)
      const label = labelOf(o?.header) ?? humanize(o?.id ?? key)
      // the sort, range filter and footers read the share in percent; the cell reads the share
      const percentOf = (row: T): number | null => {
        const share = part(row)
        return typeof share === 'number' && Number.isFinite(share) ? toPercent(share) : null
      }
      const digits = o?.digits
      const percent = (format: Format, share: number): string =>
        format.percent(
          share,
          digits === undefined
            ? undefined
            : { minimumFractionDigits: digits, maximumFractionDigits: digits },
        )
      return keyed<T>(
        'progress',
        key,
        o,
        (v, row, env) => {
          if (typeof v !== 'number' || !Number.isFinite(v)) return <Absent />
          const text = percent(env.format, v)
          return (
            <MeterCell
              label={labelOf(o?.header, env.format.locale) ?? label}
              value={Math.min(1, Math.max(0, v))}
              max={1}
              tone={o?.tone?.(v, row)}
              write={() => text}
              fixed
            />
          )
        },
        {
          text: (v, _row, format) =>
            typeof v === 'number' && Number.isFinite(v) ? percent(format, v) : '',
          spec: {
            value: percentOf,
            ...(o?.filter === 'range' && { filter: 'range' as const, bounds: [0, 100] as const }),
            drawTotal: (v, env) => percent(env.format, v / 100),
            ...footerOf<T>(o?.footer, (v, env) => percent(env.format, v / 100)).spec,
          },
        },
      )
    },
    boolean: (key, o) => {
      const given = o?.labels
      const multi = o?.filter === 'multi'
      // Unnamed, the two words are the provider's, which `relabel` brings; until then the stored value reads.
      const at = (locale: string | undefined, words: KindWords | undefined): [string, string] =>
        given === undefined
          ? [words?.yes ?? 'true', words?.no ?? 'false']
          : [
              wordAt(given[0], locale) ?? words?.yes ?? 'true',
              wordAt(given[1], locale) ?? words?.no ?? 'false',
            ]
      const reads = ([yes, no]: [string, string]) => {
        const text = (v: unknown): string => (v === true ? yes : no)
        return { text, labels: { true: yes, false: no } }
      }
      const declared = reads(at(undefined, undefined))
      const lazy =
        given === undefined || typeof given[0] === 'function' || typeof given[1] === 'function'
      return keyed<T>(
        'boolean',
        key,
        o,
        (v, row, env) => (
          <BooleanCell
            value={v === true}
            labels={
              given === undefined
                ? undefined
                : [readLabel(given[0], env.format.locale), readLabel(given[1], env.format.locale)]
            }
            icon={o?.icon?.(row)}
          />
        ),
        {
          text: declared.text,
          spec: multi
            ? { filter: 'anyOf', options: ['true', 'false'], labels: declared.labels }
            : {},
          ...(lazy && {
            relabel: (locale: string, words: KindWords) => {
              const { text, labels } = reads(at(locale, words))
              return {
                search: searchOf<T>({ value: read<T>(key), text }),
                ...(multi && { labels }),
              }
            },
          }),
        },
      )
    },
    spark: (id, o) => {
      validate('spark', id, o)
      const total = o.value
      const header = labelOf(o.header) ?? humanize(id)
      const walks = o.form === 'ticks' || o.form === 'capsules'
      const beside = total !== undefined || o.delta !== undefined
      return build<T>({
        kind: 'spark',
        id,
        header,
        value: total ?? (() => undefined),
        common: o,
        always: true,
        draw: (_v, row, env) => {
          const points = o.points(row)
          if (points.length === 0 && !beside) return <Absent />
          const value = total?.(row)
          const delta = o.delta?.(row)
          return (
            <SparkCell
              walks={walks}
              beside={
                beside ? (
                  <SparkBeside
                    total={
                      total === undefined ? undefined : typeof value === 'number' &&
                        Number.isFinite(value) ? (
                        env.format.number(value)
                      ) : (
                        <Absent />
                      )
                    }
                    delta={delta ?? undefined}
                  />
                ) : undefined
              }
              mark={(onRead) => {
                // A row with nothing to draw still shows its figure beside.
                if (points.length === 0) return <Absent />
                const cap = typeof o.cap === 'function' ? o.cap(row) : o.cap
                const shared = {
                  sentence: o.sentence(row),
                  height: env.box.height,
                  ...(o.format !== undefined && { format: o.format }),
                  ...(cap !== undefined && { cap }),
                }
                if (o.form === undefined || o.form === 'line' || o.form === 'area') {
                  return (
                    <SparklineView
                      {...shared}
                      form={o.form ?? 'line'}
                      points={o.points(row)}
                      compare={o.compare?.(row)}
                      threshold={o.threshold}
                      {...(o.reference !== undefined && { reference: o.reference })}
                      onRead={onRead}
                    />
                  )
                }
                return (
                  <MiniBarsView
                    {...shared}
                    form={o.form}
                    points={o.points(row)}
                    {...(o.common !== undefined && { common: o.common })}
                    onRead={onRead}
                    tabStop={env.tabbable !== false}
                  />
                )
              }}
            />
          )
        },
        extra: {
          // the total beside the mark; a spark with none has no value a reader could paste
          copy: (row: T, format: Format) => {
            const value = total?.(row)
            return typeof value === 'number' && Number.isFinite(value) ? format.number(value) : ''
          },
          // the total is the mark's figure: the column sorts by it. A walked strip keeps its reading's room.
          ...(total !== undefined && { sort: { fn: 'basic' as const } }),
          ...((beside || walks) && {
            width: floorOf({ ch: walks ? 40 : 24, flex: false }, header),
          }),
          ...(o.width !== undefined && { width: floorOf({ ch: o.width, flex: false }, header) }),
        },
      })
    },
    select: (key, o) => {
      const labels = o.labels
      const wordOf = (value: string): string => labels?.[value] ?? value
      const header = labelOf(o.header) ?? humanize(o.id ?? key)
      // the longest option and the control around it, so no value is cut at rest
      const longest = Math.max(0, ...o.options.map((option) => wordOf(option).length))
      const width = floorOf(
        {
          ch:
            o.width ??
            Math.min(
              SELECT_MAX_CH,
              Math.max(KIND_DEFAULTS.select.minCh, longest + SELECT_CHROME_CH),
            ),
          flex: false,
        },
        header,
      )
      return keyed<T>('select', key, o, (v) => wordOf(String(v)), {
        // what the cell shows and the control's name: search reads both
        text: (v, row) => `${wordOf(String(v))}\n${o.label(row)}`,
        spec: {
          width,
          ...(labels !== undefined && { labels }),
          edit: {
            label: o.label,
            options: o.options,
            commit: o.commit,
            ...(labels !== undefined && { labels }),
          },
          ...(o.filter === 'multi' && { filter: 'anyOf', options: o.options }),
        },
      })
    },
    actions: (actions, o) => {
      validate('actions', 'actions', o)
      return build<T>({
        kind: 'actions',
        id: 'actions',
        // Unnamed, it is announced by `table.actionsHeader`, which the head reads at the provider.
        header: labelOf(o?.header) ?? '',
        value: () => undefined,
        draw: null,
        extra: { actions },
      })
    },
    cell: ((id: string, o: AnyCellOptions<T>) => {
      validate('cell', id, o)
      const own = o.absent
      const absent = (v: unknown): boolean =>
        v === null || v === undefined || Number.isNaN(v) || (own?.(v) ?? isAbsent(v))
      const read = (row: T): unknown => {
        const v = o.value(row)
        return absent(v) ? undefined : v
      }
      const say = (row: T): string => {
        const v = read(row)
        return v === undefined ? '' : o.text(v)
      }
      const header = labelOf(o.header) ?? humanize(id)
      const range = o.filter === 'range'
      const day = range && o.picker !== undefined
      const aggregate = o.aggregate
      const total =
        aggregate === undefined
          ? undefined
          : (n: number, env: CellEnv): string =>
              aggregate.draw === undefined ? env.format.number(n) : aggregate.draw(n, env)
      const width = floorOf({ ch: o.width ?? CELL_CH, flex: false }, header)
      return build<T>({
        kind: 'cell',
        id,
        header,
        value: (row) => (own === undefined ? o.value(row) : read(row)),
        absent: own === undefined ? isAbsent : (v) => v === null || v === undefined,
        common: {
          ...(o.header !== undefined && { header: o.header }),
          headerIcon: o.headerIcon ?? false,
          ...(o.show === false && { show: false as const }),
          ...(o.card !== undefined && { card: o.card }),
          ...(o.priority !== undefined && { priority: o.priority }),
          ...(o.info !== undefined && { info: o.info }),
        },
        draw: (v, row, env) => o.render(v, row, env),
        extra: {
          search: (row) => say(row),
          text: (row) => say(row),
          ...(own !== undefined && { absent }),
          valueText: (v) => (v === undefined || v === null || absent(v) ? '' : o.text(v)),
          sort: cellSort<T, unknown>(o.sort, o.text),
          filter:
            o.filter === 'text'
              ? 'contains'
              : o.filter === 'multi'
                ? 'anyOf'
                : range
                  ? 'range'
                  : null,
          ...((o.filter === 'text' || o.filter === 'multi') && { filterText: say }),
          ...(o.bounds !== undefined && { bounds: o.bounds }),
          ...(o.picker !== undefined && { picker: o.picker }),
          ...(day && { day: true }),
          ...(o.group === true && { groupable: true }),
          ...(o.tint !== undefined && { tint: tintOf<T>(read, o.tint as Tint<T>) }),
          ...(total !== undefined && { drawTotal: total }),
          ...(aggregate !== undefined &&
            total !== undefined && { footer: { fn: aggregate.fn, draw: total } }),
          align: o.align ?? 'start',
          width,
          bareWidth: { ch: o.width ?? CELL_CH, flex: false },
        },
      })
    }) as ColImpl<T>['cell'],
    run: (prefix, items, o) =>
      items.map((item) => {
        const column = o.column(`${prefix}.${o.key(item)}`, item)
        const header = o.header(item)
        const lazyLabel = typeof header === 'object' ? header.label : header
        const lazySub = typeof header === 'object' ? header.sub : undefined
        // A run is built where the data is, often before a catalogue is active: a lazy word waits for `relabel`.
        const label = wordAt(lazyLabel) ?? humanize(String(o.key(item)))
        const sub = wordAt(lazySub) ?? (lazySub === undefined ? undefined : '')
        const spec = specOf(column)
        const floorText = sub !== undefined && sub.length > label.length ? sub : label
        const run: KindSpec<T> = {
          ...spec,
          header: label,
          ...(sub !== undefined && { headerSub: sub }),
          ...(typeof header === 'object' &&
            header.tone !== undefined && { headerTone: header.tone }),
          ...(o.group !== undefined && { group: o.group(item) }),
          ...(o.current?.(item) === true && { current: true }),
          // The column's own relabel names its own header, so the run's header is read again after it.
          ...((spec.relabel !== undefined ||
            typeof lazyLabel === 'function' ||
            typeof lazySub === 'function') && {
            relabel: (locale: string, words: KindWords) => ({
              ...spec.relabel?.(locale, words),
              header: readLabel(lazyLabel, locale),
              ...(lazySub !== undefined && { headerSub: readLabel(lazySub, locale) }),
            }),
          }),
          // The cell's declared width, floored by the header the run sets (and its icon and info mark), not by its id.
          // A column that neither sorts nor filters draws no state mark, so it keeps no room for one.
          width: floorOf(
            spec.bareWidth ?? spec.width,
            floorText,
            (spec.sort === null && spec.filter === null ? 0 : HEADER_CHROME_CH) +
              (spec.headerIcon === undefined ? 0 : HEADER_ICON_CH) +
              (hasInfo(spec) ? HEADER_INFO_CH : 0),
          ),
        }
        const built: BuiltColumn<T> = { __brand: 'KindColumn', id: column.id, [KIND_SPEC]: run }
        return built
      }),
    codec: (list, o) => codec(list, o),
  }
  // The implementation reads ids as plain strings; each constructor writes the id its signature names.
  return columns as Col<T>
}

/** A tint over a column's value: the tone of a present value, nothing for an absent one. */
type Tint<T> = (value: unknown, row: T) => Tone | undefined

function tintOf<T>(value: (row: T) => unknown, tint: Tint<T>): (row: T) => Tone | undefined {
  return (row) => {
    const v = value(row)
    // the reader of the column already says what is absent; an own cell's empty list is a value
    return v === undefined || v === null || Number.isNaN(v) ? undefined : tint(v, row)
  }
}
