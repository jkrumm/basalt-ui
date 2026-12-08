/**
 * The open half of `CommandPalette`: the search field, the ranked list on the combobox engine and the
 * dialog (or phone sheet) around them. Loaded with `lazy()` on the first opening, so an app whose
 * palette stays closed loads no combobox; the keys live in `command-palette.tsx`.
 */
import { useRouter } from '@tanstack/react-router'
import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactElement } from 'react'
import { requestMainFocus } from '../../common/focus'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import { Autocomplete, AutocompleteInput } from '../../ui/combobox'
import { useSizeClass } from '../../page/use-size-class'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { Dialog, DialogContent } from '../../ui/dialog'
import { useSheetPresent } from '../../ui/overlay-presenter'
import { OptionListBody, useListHighlight, useOptionList } from '../../core/list/engine'
import type { ListGroup, ListItems, ListOption } from '../../core/list/options'
import { PopupFrame } from '../../core/list/popup'
import type { Action } from '../../core/action'
import { isApplePlatform } from '../../core/chord'
import { ChordKeys } from '../../core/chord-keys'
import { LabelText } from '../../core/label-text'
import type { CommandPaletteProps } from './command-palette'
import { SHELL_TOGGLE_RAIL, commandLabel, groupName, paletteName } from './define-commands'
import { openResult, rememberRecent, useSourceRows } from './palette-sources'
import type { PaletteSource, ShownResult } from './palette-sources'
import { defaultRank } from './rank'
import type { PaletteItem } from './rank'
import { groupOf } from './shortcut-rows'
import { useOpenAfterMount } from './use-open-after-mount'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { shell } from '../../core/messages/shell'

/** The palette as a bottom sheet, loaded only when the palette opens as one. */
const LazyPaletteSheet = lazy(async () => ({
  default: (await import('./palette-sheet')).PaletteSheet,
}))

const NO_SOURCES: readonly PaletteSource[] = []

/** The search field: the first focus of every opening (the dialog's own default is its Close button). */
function focusSearch(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="command-palette"] input')
}

/** A source row's result with the source it came from. */
type SourceHit = { source: PaletteSource; result: ShownResult }

type CommandPaletteViewProps = Pick<
  CommandPaletteProps,
  'rank' | 'placeholder' | 'present' | 'sources'
> & {
  open: boolean
  setOpen: (open: boolean) => void
  /** Every command the keyboard can reach, as `CommandPalette` binds them. */
  runnable: readonly PaletteItem[]
  /** The `Page area` focus was in when the palette opened. */
  area: string | undefined
  railDrawn: boolean
}

export function CommandPaletteView({
  open,
  setOpen,
  runnable,
  area,
  railDrawn,
  rank = defaultRank,
  placeholder,
  present,
  sources = NO_SOURCES,
}: CommandPaletteViewProps): ReactElement {
  const t = useMessages(shell, common)
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [listHost, setListHost] = useState<HTMLDivElement | null>(null)
  const [recentsVersion, setRecentsVersion] = useState(0)
  const highlighted = useRef<unknown>(undefined)

  // Every opening starts clean, whoever flips `open`: the chord, a row, or a controlling parent.
  useIsomorphicLayoutEffect(() => {
    if (open) setQuery('')
  }, [open])

  const rows = useMemo<readonly PaletteItem[]>(() => {
    if (!open) return []
    const listed = runnable.filter(
      (item) =>
        item.listed !== false &&
        item.enabled?.() !== false &&
        (item.area === undefined || item.area === area) &&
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

  const choose = (item: PaletteItem): void => {
    setOpen(false)
    queueMicrotask(() => void item.run())
  }

  const chooseResult = ({ source, result }: SourceHit): void => {
    rememberRecent(router, source, result)
    setRecentsVersion((version) => version + 1)
    setOpen(false)
    queueMicrotask(() => {
      requestMainFocus()
      openResult(router, result.to)
    })
  }

  const runAction = (action: Action): void => {
    if (action.enabled?.() === false) return
    setOpen(false)
    queueMicrotask(() => {
      if (action.href !== undefined) openResult(router, action.href)
      else void action.run()
    })
  }

  // Mod+Enter runs the first action of the highlighted result, before Base UI reads it as a choice.
  const onKeyDownCapture = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' || !(isApplePlatform() ? event.metaKey : event.ctrlKey)) return
    const hit = resultByValue.get(String(highlighted.current))
    const action = hit?.result.actions?.[0]
    if (action === undefined) return
    event.preventDefault()
    event.stopPropagation()
    runAction(action)
  }

  const byId = new Map(rows.map((item) => [item.id, item]))
  const sourceRows = useSourceRows(sources, query, open, recentsVersion)
  const resultByValue = new Map<string, SourceHit>()
  const sourceGroups: ListGroup<string>[] = []
  for (const { source, results } of sourceRows) {
    const options = results.map((result): ListOption<string> => {
      const value = `source:${source.id}:${result.id}`
      resultByValue.set(value, { source, result })
      return {
        value,
        label: result.title,
        ...(result.detail !== undefined && { description: result.detail }),
        ...(result.icon !== undefined && { icon: result.icon }),
      }
    })
    if (options.length > 0) sourceGroups.push({ label: source.label, options })
  }
  const list = useOptionList({
    source: [...toListItems(rows), ...sourceGroups],
    query: '',
    open,
  })
  const highlight = useListHighlight()
  const shown = useOpenAfterMount(open)
  const sizeClass = useSizeClass()
  const sheetPresent = useSheetPresent(present)
  // The section bar opens search as a sheet on any compact screen; `present="popup"` keeps the dialog.
  const phoneSheet = present !== 'popup' && (sheetPresent || sizeClass === 'compact')

  const body = (
    <div data-slot="command-palette" onKeyDownCapture={onKeyDownCapture}>
      <Autocomplete
        items={list.values as readonly string[]}
        mode="none"
        inline
        open
        autoHighlight="always"
        value={query}
        onValueChange={setQuery}
        itemToStringValue={list.textOf}
        onItemHighlighted={(value) => {
          highlighted.current = value
        }}
      >
        <AutocompleteInput
          aria-label={t('shell.searchCommands')}
          placeholder={placeholder ?? t('shell.paletteHint')}
        />
        {/* Inline in the palette's own dialog: the listbox is the semantics, so the popup is no second dialog. */}
        <PopupFrame
          kind="autocomplete"
          slot="autocomplete-content"
          className="relative max-h-80 overflow-y-auto outline-none"
          container={listHost ?? undefined}
          popupProps={{ role: 'presentation' }}
        >
          <OptionListBody
            list={list}
            size="lg"
            kind="autocomplete"
            highlight={highlight}
            virtual={undefined}
            checked={false}
            trailing={(option) => {
              const hit = resultByValue.get(option.value)
              if (hit !== undefined)
                return <ResultTrailing result={hit.result} onAction={runAction} />
              const steps = byId.get(option.value)?.steps ?? []
              return steps.length > 0 ? <ChordKeys steps={steps} /> : null
            }}
            onRowClick={(option) => {
              const hit = resultByValue.get(option.value)
              if (hit !== undefined) return chooseResult(hit)
              const item = byId.get(option.value)
              if (item !== undefined) choose(item)
            }}
          />
        </PopupFrame>
      </Autocomplete>
      {/* The popup's positioner is pulled back into the flow: the palette is a list, not a dropdown. */}
      <div
        ref={setListHost}
        data-slot="command-palette-list"
        className="mt-2 [&>*>*]:static! [&>*>*]:transform-none! [&>*>*]:translate-none!"
      />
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
      <DialogContent title={paletteName(t)} initialFocus={focusSearch}>
        {body}
      </DialogContent>
    </Dialog>
  )
}

/** A result row's end: its kind as a chip, then one small ghost button per action. */
function ResultTrailing({
  result,
  onAction,
}: {
  result: ShownResult
  onAction: (action: Action) => void
}): ReactElement | null {
  const { kind, actions } = result
  if (kind === undefined && (actions === undefined || actions.length === 0)) return null
  return (
    <>
      {kind !== undefined && <Badge>{kind}</Badge>}
      {actions?.map((action) => (
        <Button
          key={action.id}
          variant="ghost"
          size="sm"
          tabIndex={-1}
          onClick={(event) => {
            event.stopPropagation()
            onAction(action)
          }}
        >
          <LabelText label={action.label} />
        </Button>
      ))}
    </>
  )
}

/**
 * The palette's ranked rows as list items: one group per `group`, placed where the rank first
 * reaches it, so the best match's group leads; rows with no group form one loose run the same way.
 */
function toListItems(rows: readonly PaletteItem[]): ListItems<string> {
  const runs = new Map<string | undefined, ListOption<string>[]>()
  for (const item of rows) {
    const option: ListOption<string> = {
      value: item.id,
      label: item.label,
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
