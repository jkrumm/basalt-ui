/**
 * `ModelPicker`: which model (or models) answers, on the list engine. UI SDK's Combobox with the
 * search inside the popup, the engine's grouped rows and checks, and a count footer when several may
 * be chosen. With `effort` the choice is two short lists in one menu instead. The models are
 * `ListOption`s the app passes; nothing here knows a provider.
 *
 * `ChoiceCombobox` is the popup half without the model's words: `Composer` draws its other pickers
 * with it.
 */
import { useRef, useState } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { Combobox, ComboboxInput, ComboboxTrigger } from '../core/list/combobox'
import { OptionListBody, useListRoot } from '../core/list/engine'
import { flatOptions, isGroup } from '../core/list/options'
import type { ListItems, ListOption, ListSource, ProposedOption } from '../core/list/options'
import { defaultRank } from '../core/list/rank'
import type { RankFn } from '../core/list/rank'
import { ai } from '../core/messages/ai'
import { base } from '../core/messages/base'
import { PopupFrame, ListCombobox } from '../core/list/popup'
import { useMessages } from '../core/messages/use-messages'
import { Button, buttonVariants } from '../ui/button'
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '../ui/menu'
import { ChevronGlyph } from './glyphs'

type Single = {
  multiple?: false
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
}

type Multiple = {
  multiple: true
  value?: readonly string[]
  defaultValue?: readonly string[]
  onValueChange?: (value: string[]) => void
}

/** The choice the app would make, marked in the open list with the app's own words. */
export type ModelProposal = {
  value: string
  /** "Proposed", "the factory's choice". */
  label: string
}

/** A second choice made beside the model: how long it thinks. */
export type ModelEffort = {
  /** Heads the effort's rows: "How long it thinks". */
  label: string
  options: readonly ListOption<string>[]
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string) => void
  proposed?: ModelProposal | undefined
}

type Shared = {
  /** Names the trigger: "Model". */
  'aria-label': string
  /** Shown in the trigger while nothing is chosen. */
  placeholder?: string
  disabled?: boolean
  /** Marks one model as the proposed one. */
  proposed?: ModelProposal | undefined
  /** One line under the list: what a change of choice does. */
  note?: string | undefined
  /** Layout only (`ml-auto`). */
  className?: string
}

export type ModelPickerProps = Shared &
  (
    | ((Single | Multiple) & {
        /** The models as options, grouped by provider or family (`{ label, options }`), or a loader. */
        options: ListSource<string>
        /** Orders and filters the models for the search text. Default `defaultRank`. */
        rank?: RankFn<ListOption<string>> | undefined
        effort?: never
      })
    | (Single & {
        /** With `effort` the models are a short static list, drawn without a search. */
        options: ListItems<string>
        rank?: never
        /** A second choice in the same popup, named in the trigger beside the model. */
        effort: ModelEffort
      })
  )

/**
 * A model picker: a quiet trigger naming the choice, a popup with a search, the models in their
 * groups with a check, and with `multiple` a footer counting the choice ("3 models selected"). Each
 * row draws the option's name and its `description`; `proposed` marks one and `note` sits at the
 * foot. With `effort` it is one menu of the models and how long they think, and the trigger reads
 * "Opus, medium".
 *
 * @useWhen a person picks the model, or several to compare, that answers a prompt; it sits in the Composer's footer through `model`
 * @neverWhen the choice is no model (use Select or Combobox from basalt-ui/ui)
 * @instead Select, Combobox
 *
 * @example
 * <ModelPicker
 *   aria-label="Model"
 *   options={[{ value: 'opus', label: 'Opus', description: 'Plans and hard causes' }]}
 *   value={model}
 *   onValueChange={setModel}
 *   effort={{ label: 'How long it thinks', options: efforts, value: effort, onValueChange: setEffort }}
 *   proposed={{ value: 'opus', label: 'Proposed' }}
 *   note="From your next message on"
 * />
 */
export function ModelPicker(props: ModelPickerProps): ReactElement {
  const t = useMessages(ai)
  if (props.effort !== undefined) return <ModelMenu {...props} />
  const { proposed } = props
  return (
    <ChoiceCombobox
      {...props}
      options={proposed === undefined ? props.options : markProposed(props.options, proposed)}
      searchLabel={t('ai.modelSearch')}
      footer={(count) => (
        <>
          {props.multiple === true && (
            <output
              data-slot="model-picker-count"
              className="border-t border-border px-3 py-2 text-xs text-muted-foreground tabular-nums"
            >
              {t('ai.modelsSelected', count)}
            </output>
          )}
          {props.note !== undefined && <Note>{props.note}</Note>}
        </>
      )}
    />
  )
}

function Note({ children }: { children: string }): ReactElement {
  return (
    <p
      data-slot="model-picker-note"
      className="border-t border-border px-3 py-2 text-xs text-muted-foreground"
    >
      {children}
    </p>
  )
}

function markItems(items: ListItems<string>, proposed: ModelProposal): ListItems<string> {
  const mark = (option: ListOption<string>): ListOption<string> & ProposedOption =>
    option.value === proposed.value ? { ...option, proposal: proposed.label } : option
  return items.map((item) =>
    isGroup(item) ? { ...item, options: item.options.map(mark) } : mark(item),
  )
}

function markProposed(source: ListSource<string>, proposed: ModelProposal): ListSource<string> {
  if (typeof source !== 'function') return markItems(source, proposed)
  return async (query, context) => markItems(await source(query, context), proposed)
}

const textOfOption = (option: ListOption<string> | undefined): string | undefined =>
  option === undefined ? undefined : typeof option.label === 'string' ? option.label : option.value

function MenuRows({
  options,
  proposed,
}: {
  options: readonly ListOption<string>[]
  proposed: ModelProposal | undefined
}): ReactElement {
  return (
    <>
      {options.map((option) => (
        <MenuRadioItem key={option.value} value={option.value} disabled={option.disabled}>
          <span className="flex min-w-0 flex-1 flex-col text-start">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate">{option.label}</span>
              {proposed?.value === option.value && (
                <span
                  data-slot="model-picker-proposed"
                  className="shrink-0 text-xs text-muted-foreground"
                >
                  {proposed.label}
                </span>
              )}
            </span>
            {option.description !== undefined && (
              <span className="text-xs text-muted-foreground">{option.description}</span>
            )}
          </span>
        </MenuRadioItem>
      ))}
    </>
  )
}

/** The model and its effort as two radio groups of one menu. */
function ModelMenu(props: Extract<ModelPickerProps, { effort: ModelEffort }>): ReactElement {
  const { options, effort, placeholder, proposed, note, disabled, className } = props
  const label = props['aria-label']
  const [ownModel, setOwnModel] = useState(props.defaultValue ?? null)
  const [ownEffort, setOwnEffort] = useState(effort.defaultValue ?? null)
  const model = props.value !== undefined ? props.value : ownModel
  const level = effort.value !== undefined ? effort.value : ownEffort
  const named = textOfOption(flatOptions(options).find((option) => option.value === model))
  const thinks = textOfOption(effort.options.find((option) => option.value === level))
  const shown =
    named === undefined
      ? undefined
      : thinks === undefined
        ? named
        : `${named}, ${thinks.toLocaleLowerCase()}`
  const loose = options.filter((item) => !isGroup(item))
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            {...(disabled !== undefined && { disabled })}
            aria-label={shown === undefined ? label : `${label}: ${shown}`}
          />
        }
        className={cn('max-w-56 min-w-0 shrink', className)}
      >
        <span className={cn('truncate', shown === undefined && 'text-muted-foreground')}>
          {shown ?? placeholder ?? label}
        </span>
        <span className="text-muted-foreground">
          <ChevronGlyph open />
        </span>
      </MenuTrigger>
      <MenuContent aria-label={label} className="w-72">
        <MenuRadioGroup
          value={model ?? ''}
          onValueChange={(next: string) => {
            setOwnModel(next)
            props.onValueChange?.(next)
          }}
        >
          <MenuRows options={loose as readonly ListOption<string>[]} proposed={proposed} />
          {options.filter(isGroup).map((group) => (
            <MenuGroup key={group.label} label={group.label}>
              <MenuRows options={group.options} proposed={proposed} />
            </MenuGroup>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuRadioGroup
          value={level ?? ''}
          onValueChange={(next: string) => {
            setOwnEffort(next)
            effort.onValueChange?.(next)
          }}
        >
          <MenuGroup label={effort.label}>
            <MenuRows options={effort.options} proposed={effort.proposed} />
          </MenuGroup>
        </MenuRadioGroup>
        {note !== undefined && (
          <>
            <MenuSeparator />
            <p data-slot="model-picker-note" className="px-2 py-1.5 text-xs text-muted-foreground">
              {note}
            </p>
          </>
        )}
      </MenuContent>
    </Menu>
  )
}

export type ChoiceComboboxProps = (Single | Multiple) & {
  'aria-label': string
  options: ListSource<string>
  rank?: RankFn<ListOption<string>> | undefined
  placeholder?: string | undefined
  disabled?: boolean | undefined
  className?: string | undefined
  /** A quiet word before the choice in the trigger ("For"). */
  prefix?: string | undefined
  searchLabel: string
  footer?: ((count: number) => ReactNode) | undefined
}

/** A quiet trigger naming the choice and a popup with a search over the options. */
export function ChoiceCombobox(props: ChoiceComboboxProps): ReactElement {
  const { options, rank, placeholder, disabled, className, multiple, prefix } = props
  const t = useMessages(ai, base)
  const label = props['aria-label']
  const { list, highlight, selectedIndex, virtual, root } = useListRoot({
    options: options as ListSource<unknown>,
    rank: (rank ?? defaultRank) as RankFn<ListOption<unknown>>,
    multiple: multiple === true,
    value: props.value,
    defaultValue: props.defaultValue,
    onValueChange: props.onValueChange,
    searchInPopup: true,
  })
  const chosen: readonly unknown[] = Array.isArray(root.value)
    ? root.value
    : root.value === null || root.value === undefined
      ? []
      : [root.value]
  const first = chosen[0]
  // the popup is placed against the trigger: UI SDK's own anchor is the search field, which stands in it
  const anchor = useRef<HTMLButtonElement | null>(null)
  return (
    <ListCombobox
      {...(root as unknown as ComponentProps<typeof Combobox>)}
      {...(disabled !== undefined && { disabled })}
      button={() => anchor.current}
    >
      <ComboboxTrigger
        ref={anchor}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/role-has-required-aria-props -- a button that opens a listbox is a combobox; UI SDK writes its aria-expanded and aria-controls
        role="combobox"
        aria-label={label}
        data-name="model-picker"
        className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'max-w-48', className)}
      >
        {prefix !== undefined && <span className="text-muted-foreground">{prefix}</span>}
        {first === undefined ? (
          <span className="truncate text-muted-foreground">{placeholder ?? label}</span>
        ) : (
          <span className="truncate">
            {chosen.length > 1 ? t('ai.models', chosen.length) : list.textOf(first)}
          </span>
        )}
        <span className="text-muted-foreground">
          <ChevronGlyph open />
        </span>
      </ComboboxTrigger>
      <PopupFrame
        kind="combobox"
        anchor={anchor}
        align="start"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a popover with a search field is a dialog, and UI SDK draws the element
        role="dialog"
        aria-label={t('base.popup.list')}
        data-name="model-picker-content"
        className="flex max-h-(--available-height) w-72 max-w-(--available-width) flex-col overflow-hidden rounded-ctrl border border-border bg-popover shadow-overlay outline-none"
      >
        <div className="border-b border-border p-1">
          <ComboboxInput
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- the person opened this search field
            autoFocus
            aria-label={props.searchLabel}
            placeholder={props.searchLabel}
            className="h-ctl w-full rounded-chip bg-transparent px-2 text-sm text-foreground outline-none placeholder:text-faint"
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-1">
          <OptionListBody
            list={list}
            size="md"
            kind="combobox"
            highlight={highlight}
            virtual={virtual}
            selectedIndex={selectedIndex}
          />
        </div>
        {props.footer?.(chosen.length)}
      </PopupFrame>
    </ListCombobox>
  )
}
