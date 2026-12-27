---
name: col
use when: 'declaring the columns of a v3 data table: each column is a kind (`entity`, `money`, `status`, ...)'
never when: 'the table is static with no sort, filter, page or selection (use `ui/table`), or a cell needs free markup (`cell` is the recorded seam for a value no kind fits)'
instead: [Table, CellStack]
subpath: basalt-ui/table
peers: []
slots: []
---

# col

The column factory, typed by the row. Call it at module scope; it carries `T` and nothing else. The column
plan is silent in a production build, so know its three rules: more than two priority 1 columns demote to 2
by declaration order, the identity column first. The identity column is the first `entity` column, else the
first that is not `actions`; it always draws, so `show: false` on it does nothing, and a hidden column
declared before the one you meant takes the identity slot. A visible width sum above 1800 px stays reduced,
so priority 3 never shows; and above 800 px of priority 1 and 2 the trailing priority 2 columns demote to 3.
Dev builds warn, and the toolbar's Display list says from which width a priority 3 column draws (or that it
never does); `basalt-ui shot detect` names a column hidden at 1800 px or missing from every phone card
(`craft-6/hidden-column`). The folding is the reading look's: a fixed matrix that must draw every column
takes `variant: 'grid'` on `useDataTable`, which scrolls sideways beside a pinned identity column
(`columnMenu: false` drops the header menu).

## Signature

```ts
col<T>(): Col<T>
  returns Col:
    entity<K extends KeysOf<T, string>, const I extends string = K>(key: K, o?: (CommonOptions & { href?: (row: T) => LinkHref | undefined; icon?: (row: T) => IconComponent | undefined; image?: (row: T) => string | null | undefined; imageShape?: "person" | "object"; ref?: (row: T) => string | null | undefined; sub?: (row: T) => string | null | undefined; stacked?: boolean | undefined; tag?: (row: T) => EntityTag | null | undefined; mono?: boolean | undefined; subMono?: boolean | undefined; subLines?: DetailLines | undefined; wrap?: boolean | undefined; filter?: "text"; width?: "content" | number; } & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    title<const N extends string, K extends KeysOf<T, string>, const I extends string = K>(key: K, o: Omit<EntityOptions<T>, "icon" | "image"> & { type: (row: T) => N; icons: Readonly<Record<N, IconComponent>>; } & IdOf<I>): KindColumn<T, NoInfer<I>>
    person<K extends KeysOf<T, string>, const I extends string = K>(key: K, o?: (CommonOptions & { avatar?: (row: T) => string | null | undefined; role?: (row: T) => string | null | undefined; href?: (row: T) => LinkHref | undefined; filter?: "multi"; } & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    people<K extends KeysOf<T, readonly string[]>, const I extends string = K>(key: K, o?: (CommonOptions & { avatar?: (name: string, row: T) => string | null | undefined; max?: number; filter?: "multi"; } & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    tags<K extends KeysOf<T, readonly string[]>, const I extends string = K>(key: K, o?: (CommonOptions & { labels?: Readonly<Record<string, string>>; tone?: (tag: string) => Tone; icon?: (tag: string) => IconComponent | undefined; filter?: "multi"; } & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    countdown<K extends KeysOf<T, string | number | Date>, const I extends string = K>(key: K, o?: (CountdownOptions<T> & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    link<K extends KeysOf<T, string>, const I extends string = K>(key: K, o?: (CommonOptions & { href?: (row: T) => LinkHref | undefined; label?: (row: T) => string | null | undefined; icon?: (row: T) => IconComponent | undefined; filter?: "text"; } & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    text<K extends KeysOf<T, string>, const I extends string = K>(key: K, o?: (CommonOptions & { filter?: "text"; labels?: Readonly<Record<string, string>>; quiet?: boolean; } & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    number<K extends KeysOf<T, number>, const I extends string = K>(key: K, o?: (CommonOptions & FooterOption & RangeFilterOptions & FigureOptions<T> & AgeOption<T> & { unit?: string; digits?: number; tint?: (value: number, row: T) => Tone | undefined; duration?: "ms" | "s"; trend?: TrendOption<T>; of?: (row: T) => number | null | undefined; warnBelow?: number; badBelow?: number; sub?: (row: T) => string | null | undefined; } & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    money<K extends KeysOf<T, number>, const I extends string = K>(key: K, o: CommonOptions & FooterOption & RangeFilterOptions & FigureOptions<T> & { currency: string; per?: string; sub?: (row: T) => string | null | undefined; digits?: number; tone?: (value: number, row: T) => Tone | undefined; } & IdOf<I>): KindColumn<T, NoInfer<I>>
    date<K extends KeysOf<T, string | number | Date>, const I extends string = K>(key: K, o?: (DateOptions<T> & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    relativeTime<K extends KeysOf<T, string | number | Date>, const I extends string = K>(key: K, o?: (RelativeTimeOptions<T> & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    status<K extends KeysOf<T, string>, const O extends Extract<NonNullable<T[K]>, string>, const I extends string = K>(key: K, o: CommonOptions & CellIconOption<T> & { options: readonly O[]; labels?: Readonly<Record<O, string>>; definitions?: Readonly<Record<O, string>>; tone?: (value: O) => Tone; filter?: "multi"; lamp?: boolean; board?: boolean; dot?: boolean; sub?: (row: T) => string | null | undefined; tint?: (value: O, row: T) => Tone | undefined; } & AgeOption<T> & IdOf<I>): KindColumn<T, NoInfer<I>, NoInfer<O>>
    delta<K extends KeysOf<T, number>, const I extends string = K>(key: K, o: CommonOptions & RangeFilterOptions & { polarity: Delta["polarity"]; unit?: string; currency?: string; digits?: number; } & IdOf<I>): KindColumn<T, NoInfer<I>>
    meter<K extends KeysOf<T, number>, const I extends string = K>(key: K, o?: (MeterOptions<T> & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    progress<K extends KeysOf<T, number>, const I extends string = K>(key: K, o?: (CommonOptions & FooterOption & { tone?: (value: number, row: T) => Tone; filter?: "range"; digits?: number; } & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    boolean<K extends KeysOf<T, boolean>, const I extends string = K>(key: K, o?: (CommonOptions & CellIconOption<T> & { labels?: readonly [LazyLabel, LazyLabel]; filter?: "multi"; } & IdOf<I>) | undefined): KindColumn<T, NoInfer<I>>
    spark<const I extends string>(id: I, o: SparkOptions<T>): KindColumn<T, NoInfer<I>>
    select<K extends KeysOf<T, string>, const O extends Extract<NonNullable<T[K]>, string>, const I extends string = K>(key: K, o: CommonOptions & { label: (row: T) => string; options: readonly O[]; commit: (row: T, value: O) => unknown; filter?: "multi"; labels?: Readonly<Record<O, string>>; width?: number; } & IdOf<I>): KindColumn<T, NoInfer<I>>
    actions<const A extends readonly Action<T>[]>(actions: A & CheckedChords<A>, o?: { header?: string; }): KindColumn<T, never>
    cell<const Id extends string, const F extends CellFilterName | undefined = undefined, P extends DateRangeLike | undefined = undefined, A extends Aggregate = never, V extends CellValueFor<F, P, A> = CellValueFor<F, P, A>>(id: Id, o: CellOptions<T, V, F, P, A>): KindColumn<T, NoInfer<Id>>
    run<const P extends string, I, C extends KindColumn<T, `${P}.${string}`, string>>(prefix: P, items: readonly I[], o: RunOptions<T, P, I, C>): readonly C[]
    codec<C extends readonly KindColumn<T, string, string>[]>(columns: C, o?: CodecOptions<ColumnKeysOf<C>> | undefined): TableSchema<ColumnKeysOf<C>>

  SparkOptions<T>:
    // either compare + threshold + reference or form
    info?: LazyLabel  // What the column answers, one or two sentences: one mark after the header label opens it as a hint
    header?: LazyLabel | ColumnHeader  // Header text, or a label with a second line and a tone
    priority?: Priority  // What survives a narrow tier: 1 always, 2 reduced and up, 3 full only
    card?: CardSlot  // First choice of card slot; the kind's own order follows
    show?: false  // `false` declares the column hidden: it starts off, the column menu lists it unchecked, and turning it on is no edit of the table
    headerIcon?: false | IconComponent  // The icon drawn before the header text (any component with the `IconComponent` shape), where header icons are on (the grid look, or `headerIcons: true`)
    sentence: (row: T) => string
    value?: (row: T) => number | null  // The total, drawn beside the mark: the column then sorts by it
    delta?: (row: T) => Delta | null  // The change beside the mark, with its polarity
    format?: (value: number) => string  // How a point is written in a walked reading, default the compact number
    cap?: number | ((row: T) => number | undefined)  // The highest value the mark scales to: one for the column, or one per row
    width?: number  // The column's width in `ch`, never under its header
    form?: "line" | "area" | "ticks" | "bars" | "capsules"
    points: (row: T) => readonly SparkPoint[] | (row: T) => readonly MiniBarPoint[]
    compare?: (row: T) => readonly SparkPoint[]
    threshold?: SparkThreshold
    reference?: number | "mean" | { min: number; max: number; }  // A value, the `'mean'`, or a target range drawn behind every row's line
    common?: Tone

  CellOptions<T, V, F, P, A>:
    value: (row: T) => V | null
    text: (value: NoInfer<V>) => string  // What the cell says in words: required, so no reader loses the column
    render: (value: NoInfer<V>, row: T, env: CellEnv) => ReactNode
    sort?: false | CellSortName | ((a: NoInfer<V>, b: NoInfer<V>) => number)  // Default: a number or a `Date` by value, anything else by its `text`
    filter?: F  // `range` compiles for a `number` value, or a `Date` one with `picker`
    bounds?: F extends "range" ? readonly [number, number] : never  // A number range's scale: the editor adds a two-thumb slider over it
    picker?: P  // A day range's picker (`DateRangePicker` from `basalt-ui/ui/date-picker`), passed by value
    aggregate?: { fn: A; draw?: (value: number, env: CellEnv) => string; }  // The reduce over a `number` value: the footer prints `fn`, the reader may pick another, and a group row reduces its rows
    group?: boolean  // A reader may group the rows by this column, under its `text`
    header?: LazyLabel | ColumnHeader
    show?: false  // `false` declares the column hidden: it starts off, the column menu lists it unchecked, and turning it on is no edit of the table
    tint?: (value: NoInfer<V>, row: T) => Tone  // The cell's ground in a tone's tint, for the exception; `undefined` or `neutral` for the common value, which stays plain
    headerIcon?: IconComponent  // An icon drawn before the header text, where header icons are on
    info?: LazyLabel  // What the column answers, one or two sentences: one mark after the header label opens it as a hint
    card?: CardSlot  // First choice of card slot
    priority?: Priority  // What survives a narrow tier: 1 always, 2 reduced and up, 3 full only
    width?: number  // Width in `ch`
    align?: Align
    absent?: (value: NoInfer<V>) => boolean  // Which present value draws the dash and says nothing

  RunOptions<T, P, I, C>:
    key: (item: I) => string
    header: (item: I) => string | ColumnHeader
    group?: (item: I) => string
    current?: (item: I) => boolean
    column: (id: `${P}.${string}`, item: I) => C

  CodecOptions<ColumnKeysOf<C>>:
    defaults?: Pick<Partial<TableRequest<ColumnKeysOf<C>>>, "sort" | "pageSize">
    prefix?: string
```

`Delta` import from `basalt-ui/cards`: `import type { Delta } from 'basalt-ui/cards'`.

`MiniBarPoint`, `SparkPoint`, `SparkThreshold` import from `basalt-ui/charts`: `import type { MiniBarPoint, SparkPoint, SparkThreshold } from 'basalt-ui/charts'`.

`Action`, `Aggregate`, `CardSlot`, `CellOptions`, `CodecOptions`, `ColumnHeader`, `ColumnKeysOf`, `DateRangeLike`, `KindColumn`, `Priority`, `TableRequest`, `TableSchema`, `Tone` import from `basalt-ui/table`: `import type { Action, Aggregate, CardSlot, CellOptions, CodecOptions, ColumnHeader, ColumnKeysOf, DateRangeLike, KindColumn, Priority, TableRequest, TableSchema, Tone } from 'basalt-ui/table'`.

`IconComponent`, `LazyLabel`, `LinkHref` import from `basalt-ui`: `import type { IconComponent, LazyLabel, LinkHref } from 'basalt-ui'`.

## Example

```tsx
const c = col<Booking>()
const columns = [c.entity('payee', { header: 'Payee' }), c.money('amount', { currency: 'EUR' })]
```
