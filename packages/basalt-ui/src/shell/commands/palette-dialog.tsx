/**
 * The open half of `CommandPalette`: the search field, the ranked list on the combobox engine and the
 * dialog (or phone sheet) around them. Loaded with `lazy()` on the first opening, so an app whose
 * palette stays closed loads no combobox; the keys live in `command-palette.tsx`.
 */
import { useRouter } from '@tanstack/react-router'
import { lazy, Suspense, useMemo, useRef, useState, useLayoutEffect } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactElement, ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { requestMainFocus } from '../../common/focus'
import { cn } from '../../core/cn'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import { createAutocompleteController } from '../../ui/base-autocomplete'
import { Autocomplete, AutocompleteInput } from '../../ui/combobox'
import { useSizeClass } from '../../page/use-size-class'
import { Button } from '../../ui/button'
import { Dialog, DialogContent } from '../../ui/dialog'
import { useSheetPresent } from '../../ui/overlay-presenter'
import { OptionListBody, useListHighlight, useOptionList } from '../../core/list/engine'
import { flatOptions, isGroup } from '../../core/list/options'
import type {
  ListGroup,
  ListItems,
  ListOption,
  TileOption,
  UnavailableOption,
} from '../../core/list/options'
import { useObjectMenu } from '../../core/object-menu'
import { isMenuKey } from '../../core/menu-key'
import { inFlow } from '../../core/in-flow'
import { PopupFrame, SuggestController } from '../../core/list/popup'
import { actionEnabled, actionReason } from '../../core/action'
import type { Action } from '../../core/action'
import type { ActionRun } from '../../core/action-run-context'
import { REASON_BUTTON, ReasonTip } from '../../core/reason-tip'
import { readLabel } from '../../core/label'
import { useLocale } from '../../core/use-locale'
import { isApplePlatform } from '../../core/chord'
import { ChordKeys } from '../../core/chord-keys'
import { ChatSign } from '../../core/chat-sign'
import { LabelText } from '../../core/label-text'
import { Marked } from '../../core/marked'
import type { CommandPaletteProps } from './command-palette'
import { SHELL_TOGGLE_RAIL, commandLabel, groupName } from './define-commands'
import { openResult, rememberRecent, useSourceRows } from './palette-sources'
import { ownActionId } from './runnable'
import type { PaletteResult, PaletteRow, PaletteSource, ShownResult } from './palette-sources'
import { defaultRank, orderByMatch } from './rank'
import type { PaletteItem } from './rank'
import { listedFrom } from './area'
import { groupOf } from './shortcut-rows'
import { useOpenAfterMount } from './use-open-after-mount'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { dialogs } from '../../core/messages/dialogs'
import { shell } from '../../core/messages/shell'

/** The palette as a bottom sheet, loaded only when the palette opens as one. */
const LazyPaletteSheet = lazy(async () => ({
  default: (await import('./palette-sheet')).PaletteSheet,
}))

const NO_SOURCES: readonly PaletteSource[] = []

/** The keys a menu takes, which the field gives up while one is on its way. */
const MENU_KEYS = /^(Arrow(Up|Down|Left|Right)|Enter)$/

/** The search field: the first focus of every opening (the dialog's own default is its Close button). */
function focusSearch(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="command-palette"] input')
}

/** A record row (a source's result, or a row of an app group) as the list draws and chooses it. */
type RecordRow = {
  row: Omit<PaletteResult, 'to'>
  choose: () => void
}

type CommandPaletteViewProps = Pick<
  CommandPaletteProps,
  | 'rank'
  | 'placeholder'
  | 'present'
  | 'sources'
  | 'groups'
  | 'actions'
  | 'mark'
  | 'preview'
  | 'rowActions'
  | 'footer'
> & {
  open: boolean
  setOpen: (open: boolean) => void
  /** Every command the keyboard can reach, as `CommandPalette` binds them. */
  runnable: readonly PaletteItem[]
  /** The `Page area` focus was in when the palette opened. */
  area: string | undefined
  railDrawn: boolean
  /** The scope's `run`: an act with `confirm` asks first, on a row's button and on Mod+Enter alike. */
  run: ActionRun
}

export function CommandPaletteView({
  open,
  setOpen,
  runnable,
  area,
  railDrawn,
  run,
  rank = defaultRank,
  placeholder,
  present,
  sources = NO_SOURCES,
  groups,
  actions,
  mark = false,
  preview,
  rowActions = 'buttons',
  footer,
}: CommandPaletteViewProps): ReactElement {
  const t = useMessages(shell, common, dialogs)
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [recentsVersion, setRecentsVersion] = useState(0)
  const highlighted = useRef<unknown>(undefined)
  // The highlighted value again as state, for the preview alone: an app without one never re-renders.
  const [previewed, setPreviewed] = useState<string | undefined>(undefined)

  // Every opening starts clean, whoever flips `open`: the chord, a row, or a controlling parent.
  useIsomorphicLayoutEffect(() => {
    if (open) setQuery('')
  }, [open])

  const rows = useMemo<readonly PaletteItem[]>(() => {
    if (!open) return []
    const listed = runnable.filter(
      (item) =>
        item.listed !== false &&
        (item.enabled?.() !== false || item.reason?.() !== undefined) &&
        listedFrom(item, area) &&
        (item.id !== SHELL_TOGGLE_RAIL || railDrawn),
    )
    // Built-in labels and groups are translated before the rank, so a reader finds them by the
    // words the list shows.
    const translated = listed.map((item) => ({
      ...item,
      label: commandLabel(t, item),
      ...(item.group !== undefined && { group: groupName(t, item.group) }),
    }))
    return rank(query, translated)
  }, [open, runnable, area, railDrawn, rank, query, t])

  // The dialog returns focus as it closes, so it closes first: what `then` focuses keeps the focus.
  // Still inside the gesture, as a clipboard write or `window.open` needs.
  const closeThen = (then: () => void): void => {
    flushSync(() => setOpen(false))
    queueMicrotask(then)
  }

  const choose = (item: PaletteItem): void => {
    // A row with a reason stays where it is: nothing runs and the palette stays open.
    if (item.reason?.() !== undefined) return
    closeThen(() => void item.run())
  }

  const openRecord = (to: ShownResult['to']): void => {
    closeThen(() => {
      requestMainFocus()
      openResult(router, to)
    })
  }

  const chooseResult = (source: PaletteSource, result: ShownResult): void => {
    rememberRecent(router, source, result)
    setRecentsVersion((version) => version + 1)
    openRecord(result.to)
  }

  const chooseRow = (row: PaletteRow): void => {
    if (row.run === undefined) return openRecord(row.to)
    closeThen(() => void row.run())
  }

  const runAction = (action: Action): void => {
    if (!actionEnabled(action, undefined)) return
    closeThen(() => {
      if (action.href !== undefined) openResult(router, action.href)
      else run(action, undefined)
    })
  }

  // A record row's actions as a menu. Each entry runs as its button does: the palette closes first.
  const [menuOn, setMenuOn] = useState<string | undefined>(undefined)
  const menu = useObjectMenu({
    enabled: true,
    groups: ({ host }) => {
      const value = host.getAttribute('data-palette-value') ?? ''
      setMenuOn(value)
      return [
        (records.get(value)?.row.actions ?? []).map((action) => menuAction(action, runAction)),
      ]
    },
  })

  // The view outlives a closing, and a menu asked for in it must not hold the next opening's keys.
  const closeMenu = menu.close
  useIsomorphicLayoutEffect(() => {
    if (!open) closeMenu()
  }, [open, closeMenu])

  const onKeyDownCapture = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    // The field's keys only: the row menu's bubble through here too.
    const field = event.target
    if (!(field instanceof HTMLInputElement) || event.nativeEvent.isComposing) return
    const value = String(highlighted.current)
    const take = (): void => {
      event.preventDefault()
      event.stopPropagation()
    }
    // A row menu asked for and still loading leaves focus here: a key meant for it moves or runs no row.
    if (menu.trigger['data-open'] !== undefined && MENU_KEYS.test(event.key)) return take()
    // Mod+Enter runs the first action of the highlighted result, before UI SDK reads it as a choice.
    if (event.key === 'Enter' && (isApplePlatform() ? event.metaKey : event.ctrlKey)) {
      const action = records.get(value)?.row.actions?.[0]
      if (action === undefined) return
      take()
      runAction(action)
      return
    }
    if (isMenuKey(event)) {
      const row = field.ownerDocument.getElementById(
        field.getAttribute('aria-activedescendant') ?? '',
      )
      if (row === null || (records.get(value)?.row.actions?.length ?? 0) === 0) return
      take()
      menu.openOn(row)
      return
    }
    const to = tileStep(event, field, value)
    if (to === undefined) return
    take()
    controller.highlight(to)
  }

  /** Where an arrow takes the highlight from a tile; undefined leaves the key to the list. */
  const tileStep = (
    event: ReactKeyboardEvent,
    field: HTMLInputElement,
    value: string,
  ): string | undefined => {
    const grid = grids.get(value)
    if (grid === undefined || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return undefined
    }
    const { columns, values } = grid
    const at = values.indexOf(value)
    const all = list.values as readonly string[]
    if (event.key === 'ArrowDown') {
      const lastRow = Math.floor(at / columns) === Math.floor((values.length - 1) / columns)
      if (!lastRow) return values[Math.min(at + columns, values.length - 1)]
      return all[(all.indexOf(values.at(-1) ?? '') + 1) % all.length]
    }
    if (event.key === 'ArrowUp') {
      if (at >= columns) return values[at - columns]
      return all.at(all.indexOf(values[0] ?? '') - 1)
    }
    // With text in the field, left and right move the caret.
    if (field.value !== '' || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) {
      return undefined
    }
    const ahead = getComputedStyle(field).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    return values[at + (event.key === ahead ? 1 : -1)] ?? value
  }

  const byId = new Map(rows.map((item) => [item.id, item]))
  const sourceRows = useSourceRows(sources, query, open, recentsVersion)
  const records = new Map<string, RecordRow>()
  const appGroups: ListGroup<string>[] = []
  const grids = new Map<string, { columns: number; values: readonly string[] }>()
  for (const group of open ? (groups?.(query.trim()) ?? []) : []) {
    const options = group.rows.map((row) => {
      const value = `group:${group.label}:${row.id}`
      records.set(value, { row, choose: () => chooseRow(row) })
      const option = toRecordOption(value, row)
      if (group.tiles === undefined) return option
      const { description: _, ...tile } = option
      return { ...tile, tile: group.tiles } satisfies ListOption<string> & TileOption
    })
    if (options.length > 0) appGroups.push({ label: group.label, options })
    if (group.tiles !== undefined) {
      const values = options.map((option) => option.value)
      for (const value of values) grids.set(value, { columns: group.tiles, values })
    }
  }
  const sourceGroups: ListGroup<string>[] = []
  for (const { source, results } of sourceRows) {
    const options = results.map((result) => {
      const value = `source:${source.id}:${result.id}`
      records.set(value, { row: result, choose: () => chooseResult(source, result) })
      return toRecordOption(value, result)
    })
    if (options.length > 0) sourceGroups.push({ label: source.label, options })
  }
  // Command groups and record groups as blocks, in list order; the ungrouped commands stay one run.
  const commandItems = toListItems(rows)
  const loose = commandItems.filter((item) => !isGroup(item))
  const blocks: ListItems<string>[] = [
    ...commandItems.flatMap((item) =>
      isGroup(item) ? [[item]] : item === loose[0] ? [loose] : [],
    ),
    ...sourceGroups.map((group) => [group]),
  ]
  // An app's own `rank` orders its commands only; records then follow them.
  const ordered =
    rank === defaultRank
      ? orderByMatch(query, blocks, (block) =>
          flatOptions(block).map((option) => byId.get(option.value) ?? option),
        )
      : [commandItems, ...sourceGroups.map((group) => [group])]
  // The actions group leads, the app's groups follow it, then the command groups and the records.
  // It is the group holding the app's own acts, found by their ids: a source or command with the same heading is not it.
  const ownActs = new Set(actions?.actions.map((action) => ownActionId(action)))
  const listItems = ordered.flat()
  const isActions = (item: ListOption<string> | ListGroup<string>): boolean =>
    isGroup(item) && item.options.some((option) => ownActs.has(option.value))
  const list = useOptionList({
    source: [
      ...listItems.filter(isActions),
      ...appGroups,
      ...listItems.filter((item) => !isActions(item)),
    ],
    query: '',
    open,
  })
  // A column is reserved on every row once one listed row fills it, so the codes and nouns align.
  const shownRows = [...records.values()].map((record) => record.row)
  const referenceColumn = shownRows.some((row) => row.reference !== undefined)
  const kindColumn =
    shownRows.some((row) => row.kind !== undefined) || rows.some((row) => row.kind !== undefined)
  const highlight = useListHighlight()
  // The first row holds the highlight whenever the query or the rows change, so Enter runs the best
  // match. UI SDK's Autocomplete highlights only typed text and keeps a row that stays listed.
  const [controller] = useState(createAutocompleteController)
  const listed = (list.values as readonly string[]).join('\n')
  useLayoutEffect(() => {
    // After the rows of this render registered themselves.
    queueMicrotask(() => controller.highlight(listed.split('\n')[0] || null))
  }, [controller, listed, query, open])
  const shown = useOpenAfterMount(open)
  const sizeClass = useSizeClass()
  const sheetPresent = useSheetPresent(present)
  // The section bar opens search as a sheet on any compact screen; `present="popup"` keeps the dialog.
  const phoneSheet = present !== 'popup' && (sheetPresent || sizeClass === 'compact')
  // A preview takes the wide form from the expanded class (1200 px); narrower, the list stands alone.
  const wide = preview !== undefined && !phoneSheet && sizeClass === 'expanded'
  // The list and the popup take the height they are given, instead of the list's own cap.
  const filled = phoneSheet || wide
  const previewRow = previewed === undefined ? undefined : records.get(previewed)?.row
  const markText = mark ? (text: string) => <Marked text={text} query={query} /> : undefined

  // In the sheet the list takes the free height, down through the body's padding to the sheet's edge.
  const body = (
    <div
      data-slot="command-palette"
      className={cn(phoneSheet && '-mb-4 flex min-h-0 flex-1 flex-col')}
      onKeyDownCapture={onKeyDownCapture}
    >
      <SuggestController value={controller}>
        <Autocomplete
          items={list.values as readonly string[]}
          mode="none"
          open
          value={query}
          onValueChange={(next, details) => {
            // a chosen row runs its command; its label is not a new search
            if (details.reason !== 'item-press') setQuery(next)
          }}
          itemToStringValue={list.textOf}
          onItemHighlighted={(value) => {
            highlighted.current = value ?? undefined
            if (preview !== undefined) setPreviewed(value ?? undefined)
          }}
          {...(filled && { className: 'flex min-h-0 flex-1 flex-col' })}
        >
          <AutocompleteInput
            className="touch-tablet:h-11"
            aria-label={t('shell.searchCommands')}
            placeholder={placeholder ?? t('shell.paletteHint')}
          />
          {/* The wide form stands the list and the preview side by side at one height, so the palette
            does not move as the highlight does. */}
          <div
            className={cn(
              wide ? 'mt-2 grid h-[min(30rem,60dvh)] grid-cols-2 grid-rows-1 gap-4' : 'contents',
            )}
          >
            <div
              data-slot="command-palette-list"
              className={cn(!wide && 'mt-2', filled && 'flex min-h-0 flex-1 flex-col')}
            >
              {/* In flow in the palette's own dialog: the listbox is the semantics, so the popup is
                no second dialog. */}
              <PopupFrame
                kind="autocomplete"
                anchor={undefined}
                role="presentation"
                render={inFlow}
                className={cn(
                  // oxlint-disable-next-line basalt/tw-off-law -- UI SDK writes the position inline, which only !important outranks; no basalt-ui gap
                  'static! relative flex flex-col overflow-hidden outline-none',
                  // Part of the dialog's surface, not a popup of its own: the dialog's width and no fill.
                  'w-full max-w-none rounded-none border-0 bg-transparent p-0 shadow-none',
                  filled ? 'min-h-0 flex-1' : 'max-h-80',
                  '[&>[data-name=option-list]]:scroll-more',
                  // Inside the scrolled list, so rows run to the sheet's edge and the last one clears it.
                  phoneSheet && '[&>[data-name=option-list]]:pb-2',
                )}
              >
                <OptionListBody
                  list={list}
                  size="lg"
                  kind="autocomplete"
                  highlight={highlight}
                  virtual={undefined}
                  mark={markText}
                  checked={false}
                  rowProps={(option) => {
                    const actions = records.get(option.value)?.row.actions
                    if (actions === undefined || actions.length === 0) return undefined
                    const { 'data-open': open, ...trigger } = menu.trigger
                    return {
                      ...trigger,
                      'data-palette-value': option.value,
                      ...(option.value === menuOn && open !== undefined && { 'data-open': open }),
                    }
                  }}
                  trailing={(option) => {
                    const record = records.get(option.value)
                    const command = record === undefined ? byId.get(option.value) : undefined
                    // A chord that does nothing now is not printed.
                    const steps = command?.reason?.() === undefined ? (command?.steps ?? []) : []
                    const chord = steps.length > 0 ? <ChordKeys steps={steps} /> : undefined
                    return (
                      <RowTrailing
                        actions={rowActions === 'menu' ? undefined : record?.row.actions}
                        reference={
                          record?.row.reference ??
                          (command?.toChat === true ? (
                            <>
                              <ChatSign />
                              {chord}
                            </>
                          ) : (
                            chord
                          ))
                        }
                        kind={record === undefined ? command?.kind : record.row.kind}
                        referenceColumn={referenceColumn}
                        kindColumn={kindColumn}
                        // The sheet is too narrow for the wide columns: its cells are narrower or take their own width.
                        aligned={!phoneSheet}
                        onAction={runAction}
                      />
                    )
                  }}
                  onRowClick={(option) => {
                    const record = records.get(option.value)
                    if (record !== undefined) return record.choose()
                    const item = byId.get(option.value)
                    if (item !== undefined) choose(item)
                  }}
                />
              </PopupFrame>
            </div>
            {wide && (
              <section
                // A new row starts at its own top.
                key={previewed}
                data-slot="command-palette-preview"
                aria-label={t('shell.preview')}
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scroll region takes focus so the keyboard can scroll it
                tabIndex={0}
                className="min-h-0 min-w-0 overflow-y-auto border-l border-border pt-2.5 pl-4 text-sm wrap-break-word"
              >
                {previewRow !== undefined && preview(previewRow, query.trim())}
              </section>
            )}
          </div>
        </Autocomplete>
      </SuggestController>
      {footer !== undefined && (
        <div
          data-slot="command-palette-footer"
          className={cn(
            'mt-2 shrink-0 border-t border-border pt-2 text-xs text-muted-foreground',
            phoneSheet && 'pb-4',
          )}
        >
          {footer}
        </div>
      )}
      {menu.popup}
    </div>
  )

  // The section bar opens search as a bottom sheet on a phone: the input sits at its
  // top, above the keyboard, and the rows scroll under it.
  if (phoneSheet) {
    return (
      <Suspense fallback={null}>
        <LazyPaletteSheet open={open} onOpenChange={setOpen}>
          {body}
        </LazyPaletteSheet>
      </Suspense>
    )
  }

  return (
    <Dialog open={shown} onOpenChange={setOpen}>
      {/* Anchored near the top, not centred: the list changes height with the query, the field stays put. */}
      <DialogContent
        title={t('common.search')}
        {...(wide && { size: 'wide' as const })}
        initialFocus={focusSearch}
        className="mt-[10dvh] max-h-[calc(90dvh-2rem)] self-start"
      >
        {body}
      </DialogContent>
    </Dialog>
  )
}

/** A row action as a menu entry: the palette runs it, so it closes first and asks outside itself. */
function menuAction(action: Action, run: (action: Action) => void): Action {
  const { href: _, run: __, confirm: ___, ...shown } = action
  return { ...shown, run: () => run(action) }
}

/** A record as a list option: its title, with the detail line and icon when it has them. */
function toRecordOption(
  value: string,
  row: Pick<ShownResult, 'title' | 'detail' | 'icon'>,
): ListOption<string> {
  return {
    value,
    label: row.title,
    ...(row.detail !== undefined && { description: row.detail }),
    ...(row.icon !== undefined && { icon: row.icon }),
  }
}

/**
 * A row's end: one small ghost button per action, then the reference column (a record's code or a
 * command's keys), then the kind column.
 */
function RowTrailing({
  actions,
  reference,
  kind,
  referenceColumn,
  kindColumn,
  aligned,
  onAction,
}: {
  actions: readonly Action[] | undefined
  reference: ReactNode
  kind: string | undefined
  referenceColumn: boolean
  kindColumn: boolean
  aligned: boolean
  onAction: (action: Action) => void
}): ReactElement {
  return (
    <>
      {actions?.map((action) => (
        <RowAction key={action.id} action={action} onAction={onAction} />
      ))}
      {referenceColumn ? (
        <span
          data-slot="command-palette-reference"
          className={cn('shrink-0 font-mono text-xs text-muted-foreground', aligned && 'min-w-28')}
        >
          {/* A code is cut at the column's width; a command's keys widen it instead. */}
          {typeof reference === 'string' ? (
            <span className="block max-w-28 truncate">{reference}</span>
          ) : (
            reference
          )}
        </span>
      ) : (
        reference
      )}
      {kindColumn && (
        <span
          data-slot="command-palette-kind"
          className={cn(
            'shrink-0 truncate text-right text-xs text-muted-foreground',
            // Fixed in the sheet too, only narrower: a row with no kind keeps its keys on the column.
            aligned ? 'w-20' : 'w-14',
          )}
        >
          {kind}
        </span>
      )}
    </>
  )
}

/** One of a result's trailing buttons; with a reason it is grey, its reason in its tip. */
function RowAction({
  action,
  onAction,
}: {
  action: Action
  onAction: (action: Action) => void
}): ReactElement {
  const locale = useLocale()
  const reason = actionReason(action, undefined)
  return (
    <ReasonTip title={readLabel(action.label, locale)} reason={reason}>
      {(describe) => (
        <Button
          variant="ghost"
          size="sm"
          tabIndex={-1}
          {...(reason !== undefined && REASON_BUTTON)}
          {...describe}
          onClick={(event) => {
            event.stopPropagation()
            onAction(action)
          }}
        >
          <LabelText label={action.label} />
        </Button>
      )}
    </ReasonTip>
  )
}

/**
 * The palette's ranked rows as list items: one group per `group`, placed where the rank first
 * reaches it, so the best match's group leads; rows with no group form one loose run the same way.
 */
function toListItems(rows: readonly PaletteItem[]): ListItems<string> {
  const runs = new Map<string | undefined, ListOption<string>[]>()
  for (const item of rows) {
    const reason = item.reason?.()
    const line = reason ?? item.note?.()
    const option: ListOption<string> & UnavailableOption = {
      value: item.id,
      label: item.label,
      ...(line !== undefined && { description: line }),
      ...(reason !== undefined && { unavailable: true }),
      ...(item.icon !== undefined && { icon: item.icon }),
      ...(item.keywords !== undefined && { keywords: item.keywords }),
    }
    const group = groupOf(item)
    const run = runs.get(group)
    if (run === undefined) runs.set(group, [option])
    else run.push(option)
  }
  return [...runs].flatMap(([label, options]): ListItems<string> =>
    label === undefined ? options : [{ label, options } satisfies ListGroup<string>],
  )
}
